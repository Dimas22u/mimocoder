# MimoCoder

> An open-source, browser-based AI coding agent powered by **[Xiaomi MiMo](https://mimo.xiaomi.com/)**.
>
> Three panes — file tree, Monaco editor, streaming chat — wired to a FastAPI agent loop that lets MiMo read, write, search, and execute code in a sandboxed workspace via real OpenAI-style **function calling**.

![architecture](docs/architecture.svg)

---

## Why MimoCoder

`mimo-v2.5-pro` is Xiaomi's flagship **agentic coding model**: 1.02T-parameter MoE, 1M-token context, deeply optimized for long-horizon, tool-heavy software engineering (it scored a perfect 233/233 on the [SysY compiler-in-Rust benchmark](https://mimo.xiaomi.com/mimo-v2-5-pro)). MimoCoder is a minimal, hackable harness for putting that capability in front of users:

- **OpenAI-compatible.** MiMo speaks the standard `/v1/chat/completions` contract — MimoCoder just points the `openai` SDK at `https://api.xiaomimimo.com/v1`.
- **Tool-driven.** The agent doesn't just generate code — it actually edits files in your project via `read_file`, `write_file`, `delete_path`, `run_command`, `search_text`, and `list_files`.
- **Streamed reasoning.** SSE pipes every token, every tool call, and every tool result straight to the UI as the agent works.
- **Bring your own key.** Drop a MiMo API key into the Settings panel; nothing leaves your browser except the request to MiMo itself.

## Stack

| Layer    | Tech                                                                       |
| -------- | -------------------------------------------------------------------------- |
| Frontend | Vite + React + TypeScript, Tailwind, Monaco editor, Zustand, Lucide        |
| Backend  | FastAPI (Python 3.12), `openai` async client, Server-Sent Events           |
| Model    | `mimo-v2.5-pro` (default) via `https://api.xiaomimimo.com/v1`              |
| Workspace | Sandboxed dir on disk; every path is canonicalised inside `WORKSPACE_DIR` |

## Tools the agent can call

| Tool          | Description                                                |
| ------------- | ---------------------------------------------------------- |
| `list_files`  | List every file/dir in the workspace.                      |
| `read_file`   | Read a UTF-8 file (max 1 MB).                              |
| `write_file`  | Create or overwrite a file (max 1 MB).                     |
| `delete_path` | Delete a file or directory.                                |
| `run_command` | Execute a shell command (capped at 30s, 20 KB output).     |
| `search_text` | Plain-text search across the workspace (returns line hits). |

The full schema lives in [`backend/app/agent.py`](backend/app/agent.py).

## Quickstart

### 1. Clone

```bash
git clone https://github.com/comlat12/mimocoder.git
cd mimocoder
```

### 2. Backend

```bash
cd backend
poetry install
cp .env.example .env  # optional — you can also set the key in the UI
poetry run fastapi dev app/main.py --port 8000
```

### 3. Frontend (in another shell)

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:5173, click **Settings** in the top right, paste your MiMo API key from <https://platform.xiaomimimo.com/#/console/plan-manage>, and hit **Save**.

### 4. Try it

Type a prompt like:

> Build a tiny task-tracker CLI in Python: `tasks add "..."`, `tasks list`, `tasks done <id>`. Persist to `tasks.json`. Then run it twice to demo.

You'll see MimoCoder:

1. Plan the work in plain text.
2. Call `write_file` for each module.
3. Call `run_command python tasks.py add ...` to execute.
4. Stream the stdout back into the chat.

Every tool call is collapsible so you can audit exactly what changed.

## Configuration

| Var                   | Default                          | Description                                     |
| --------------------- | -------------------------------- | ----------------------------------------------- |
| `MIMO_API_KEY`        | _(empty)_                        | MiMo platform key. UI key takes precedence.     |
| `MIMO_BASE_URL`       | `https://api.xiaomimimo.com/v1`  | OpenAI-compatible endpoint.                     |
| `MIMO_MODEL`          | `mimo-v2.5-pro`                  | Default model id.                               |
| `MIMOCODER_WORKSPACE` | `backend/workspace`              | Where the agent's sandboxed files live.         |
| `VITE_API_BASE`       | `http://localhost:8000`          | Frontend → backend URL.                         |

Models exposed in the Settings dropdown: `mimo-v2.5-pro`, `mimo-v2.5`, `mimo-v2-pro`, `mimo-v2-flash`. Any other id MiMo serves works too — just type it in.

## Architecture

```text
                ┌─────────────────────────────┐
                │        React + Monaco        │
                │  ┌──────┬──────────┬──────┐  │
                │  │Tree  │ Editor   │ Chat │  │
                │  └──────┴──────────┴──────┘  │
                └──────────────┬──────────────┘
                  fetch + SSE  │
                ┌──────────────▼──────────────┐
                │      FastAPI agent loop      │
                │  ┌────────────────────────┐  │
                │  │ Tool dispatcher         │  │
                │  │  • list/read/write     │  │
                │  │  • run_command         │  │
                │  │  • search_text         │  │
                │  └──────────┬─────────────┘  │
                └─────────────┼───────────────┘
                              │ openai SDK
                ┌─────────────▼───────────────┐
                │   MiMo /v1/chat/completions │
                │       mimo-v2.5-pro         │
                └─────────────────────────────┘
```

Each turn:

1. Frontend POSTs the conversation + agent settings to `POST /api/chat`.
2. Backend streams a `chat.completions` call, surfacing `token`, `tool_call`, and `tool_result` SSE events live.
3. When MiMo emits a tool call, the backend executes it inside the sandboxed workspace and feeds the result back into the next turn — up to `max_turns=12`.
4. Frontend re-fetches the file tree on every tool result, so the editor reflects the agent's edits in real time.

## Roadmap

- [ ] Multi-workspace support (per-user dirs)
- [ ] Multimodal turns (drop a screenshot, ask MiMo V2.5 to debug it)
- [ ] Inline diff viewer + accept/reject UI for `write_file`
- [ ] Voice mode via `mimo-v2.5-tts` for narrated reviews
- [ ] One-click MCP/Cursor export of the current project

## License

MIT — see [`LICENSE`](LICENSE).

## Acknowledgements

Built for the [Xiaomi MiMo Orbit 100 Trillion Token Creator Incentive](https://100t.xiaomimimo.com/). Huge thanks to the MiMo team for shipping a frontier-class coding model with an OpenAI-compatible API and a generous free tier.
