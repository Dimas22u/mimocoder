"""Agent loop that chats with MiMo and executes tool calls.

The agent exposes a small set of high-leverage tools that let it explore and
modify the workspace: ``list_files``, ``read_file``, ``write_file``,
``delete_path``, ``run_command``, ``search_text``. Tool calls are streamed
back to the client as Server-Sent Events so the UI can render the agent's
reasoning, file edits, and shell output in real time.
"""
from __future__ import annotations

import json
from collections.abc import AsyncIterator
from typing import Any

from openai import AsyncOpenAI

from .config import MimoSettings
from .workspace import (
    WorkspaceError,
    delete_path,
    list_tree,
    read_file,
    run_command,
    search_text,
    write_file,
)

SYSTEM_PROMPT = """You are MimoCoder, an autonomous coding agent powered by Xiaomi MiMo.

You operate inside a sandboxed project workspace. To make any change you MUST call tools — never claim you edited a file without calling write_file. Plan briefly, then act.

Style:
- Be concise. Skip filler. Show reasoning only when it materially helps the user.
- When the user asks for a feature, first list_files, read the most relevant files, then write_file with the full new contents. Avoid touching unrelated files.
- After every set of edits, summarize what changed in 1-3 bullet points.
- For multi-file changes, call write_file multiple times in sequence rather than batching.
- When the user asks a question that does not require code changes, answer directly without calling tools."""


TOOLS: list[dict[str, Any]] = [
    {
        "type": "function",
        "function": {
            "name": "list_files",
            "description": "List every file and directory in the workspace.",
            "parameters": {"type": "object", "properties": {}, "required": []},
        },
    },
    {
        "type": "function",
        "function": {
            "name": "read_file",
            "description": "Read the UTF-8 contents of a file in the workspace.",
            "parameters": {
                "type": "object",
                "properties": {
                    "path": {"type": "string", "description": "Path relative to the workspace root."}
                },
                "required": ["path"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "write_file",
            "description": "Create or overwrite a file with the given UTF-8 contents.",
            "parameters": {
                "type": "object",
                "properties": {
                    "path": {"type": "string", "description": "Path relative to the workspace root."},
                    "content": {"type": "string", "description": "Full new file content."},
                },
                "required": ["path", "content"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "delete_path",
            "description": "Delete a file or directory from the workspace.",
            "parameters": {
                "type": "object",
                "properties": {"path": {"type": "string"}},
                "required": ["path"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "run_command",
            "description": (
                "Run a shell command inside the workspace dir. Use for tests, "
                "builds, or quick scripts. Output is truncated to 20KB."
            ),
            "parameters": {
                "type": "object",
                "properties": {
                    "command": {"type": "string", "description": "Shell command to execute."},
                    "timeout": {"type": "integer", "description": "Seconds before kill (default 30)."},
                },
                "required": ["command"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "search_text",
            "description": "Plain-text search across all workspace files.",
            "parameters": {
                "type": "object",
                "properties": {
                    "query": {"type": "string"},
                    "max_results": {"type": "integer"},
                },
                "required": ["query"],
            },
        },
    },
]


def _execute_tool(name: str, arguments: dict[str, Any]) -> dict[str, Any]:
    try:
        if name == "list_files":
            nodes = list_tree()
            return {
                "ok": True,
                "files": [
                    {"path": n.path, "is_dir": n.is_dir, "size": n.size} for n in nodes
                ],
            }
        if name == "read_file":
            content = read_file(arguments["path"])
            return {"ok": True, "path": arguments["path"], "content": content}
        if name == "write_file":
            written = write_file(arguments["path"], arguments["content"])
            return {"ok": True, "path": arguments["path"], "bytes_written": written}
        if name == "delete_path":
            delete_path(arguments["path"])
            return {"ok": True, "path": arguments["path"]}
        if name == "run_command":
            timeout = int(arguments.get("timeout", 30))
            result = run_command(arguments["command"], timeout=timeout)
            return {"ok": True, **result}
        if name == "search_text":
            results = search_text(
                arguments["query"], max_results=int(arguments.get("max_results", 50))
            )
            return {"ok": True, "matches": results}
        return {"ok": False, "error": f"unknown tool: {name}"}
    except WorkspaceError as exc:
        return {"ok": False, "error": str(exc)}
    except Exception as exc:  # noqa: BLE001 - surface any error to the model
        return {"ok": False, "error": f"{type(exc).__name__}: {exc}"}


def _sse(event: str, data: Any) -> bytes:
    payload = json.dumps(data, ensure_ascii=False)
    return f"event: {event}\ndata: {payload}\n\n".encode("utf-8")


def _build_client(settings: MimoSettings) -> AsyncOpenAI:
    return AsyncOpenAI(api_key=settings.api_key, base_url=settings.base_url)


async def _stream_completion(
    client: AsyncOpenAI,
    model: str,
    messages: list[dict[str, Any]],
) -> AsyncIterator[bytes]:
    """Stream a single MiMo completion and yield SSE chunks for the client.

    Yields a synthetic ``__assistant_message__`` dict at the end so the caller
    can append the assembled tool-calling assistant turn to the conversation.
    """
    stream = await client.chat.completions.create(
        model=model,
        messages=messages,
        tools=TOOLS,
        stream=True,
    )

    text_parts: list[str] = []
    # Tool calls arrive as deltas keyed by index; assemble incrementally.
    tool_call_buffer: dict[int, dict[str, Any]] = {}

    async for chunk in stream:
        if not chunk.choices:
            continue
        delta = chunk.choices[0].delta

        if delta.content:
            text_parts.append(delta.content)
            yield _sse("token", {"text": delta.content})

        if delta.tool_calls:
            for tc in delta.tool_calls:
                idx = tc.index
                slot = tool_call_buffer.setdefault(
                    idx,
                    {
                        "id": None,
                        "type": "function",
                        "function": {"name": "", "arguments": ""},
                    },
                )
                if tc.id:
                    slot["id"] = tc.id
                if tc.function:
                    if tc.function.name:
                        slot["function"]["name"] += tc.function.name
                    if tc.function.arguments:
                        slot["function"]["arguments"] += tc.function.arguments

    assistant_msg: dict[str, Any] = {"role": "assistant"}
    full_text = "".join(text_parts)
    if full_text:
        assistant_msg["content"] = full_text
    else:
        assistant_msg["content"] = None
    if tool_call_buffer:
        assistant_msg["tool_calls"] = [
            tool_call_buffer[i] for i in sorted(tool_call_buffer.keys())
        ]
    yield _sse("__assistant_message__", assistant_msg)


async def run_agent(
    *,
    messages: list[dict[str, Any]],
    settings: MimoSettings,
    max_turns: int = 12,
) -> AsyncIterator[bytes]:
    """Run the agent loop until the model stops calling tools."""
    if not settings.is_configured:
        yield _sse(
            "error",
            {"message": "MiMo API key is not configured. Open Settings and add one."},
        )
        return

    client = _build_client(settings)
    convo: list[dict[str, Any]] = [{"role": "system", "content": SYSTEM_PROMPT}, *messages]

    for turn in range(max_turns):
        assistant_msg: dict[str, Any] | None = None
        try:
            async for chunk in _stream_completion(client, settings.model, convo):
                if chunk.startswith(b"event: __assistant_message__"):
                    _, _, data_part = chunk.partition(b"data: ")
                    assistant_msg = json.loads(data_part.strip())
                    continue
                yield chunk
        except Exception as exc:  # noqa: BLE001
            yield _sse("error", {"message": f"{type(exc).__name__}: {exc}"})
            return

        if assistant_msg is None:
            yield _sse("error", {"message": "model returned no message"})
            return

        convo.append(assistant_msg)

        tool_calls = assistant_msg.get("tool_calls") or []
        if not tool_calls:
            yield _sse("done", {"turns": turn + 1})
            return

        for tc in tool_calls:
            name = tc["function"]["name"]
            raw_args = tc["function"]["arguments"] or "{}"
            try:
                args = json.loads(raw_args)
            except json.JSONDecodeError:
                args = {}
            yield _sse(
                "tool_call",
                {"id": tc["id"], "name": name, "arguments": args},
            )
            result = _execute_tool(name, args)
            yield _sse(
                "tool_result",
                {"id": tc["id"], "name": name, "result": result},
            )
            convo.append(
                {
                    "role": "tool",
                    "tool_call_id": tc["id"],
                    "name": name,
                    "content": json.dumps(result, ensure_ascii=False)[:60_000],
                }
            )

    yield _sse("error", {"message": f"agent stopped after {max_turns} turns"})
