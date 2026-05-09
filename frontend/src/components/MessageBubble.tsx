import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeHighlight from "rehype-highlight";
import { Bot, User, Wrench, CheckCircle2, XCircle, ChevronDown } from "lucide-react";
import { useState } from "react";
import type { ChatMessage } from "@/lib/store";

function ToolCallView({ tc }: { tc: NonNullable<ChatMessage["toolCalls"]>[number] }) {
  const [open, setOpen] = useState(false);
  const ok = tc.result?.ok ?? null;
  const Icon = ok === null ? Wrench : ok ? CheckCircle2 : XCircle;
  const tone =
    ok === null
      ? "text-zinc-400"
      : ok
        ? "text-emerald-400"
        : "text-rose-400";

  const argsPreview =
    tc.name === "write_file" && typeof tc.arguments.path === "string"
      ? (tc.arguments.path as string)
      : tc.name === "read_file" && typeof tc.arguments.path === "string"
        ? (tc.arguments.path as string)
        : tc.name === "run_command" && typeof tc.arguments.command === "string"
          ? (tc.arguments.command as string)
          : tc.name === "search_text" && typeof tc.arguments.query === "string"
            ? `"${tc.arguments.query}"`
            : "";

  return (
    <div className="my-1 rounded-md border border-zinc-800 bg-zinc-950/60 text-xs">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center gap-2 px-2.5 py-1.5 text-left hover:bg-zinc-900/60"
      >
        <Icon size={14} className={tone} />
        <span className="font-mono font-medium text-zinc-200">{tc.name}</span>
        {argsPreview && (
          <span className="truncate font-mono text-[11px] text-zinc-500">{argsPreview}</span>
        )}
        <ChevronDown
          size={14}
          className={`ml-auto text-zinc-500 transition ${open ? "rotate-180" : ""}`}
        />
      </button>
      {open && (
        <div className="space-y-2 border-t border-zinc-800 p-2.5 font-mono text-[11px]">
          <div>
            <div className="mb-1 uppercase text-zinc-500">arguments</div>
            <pre className="overflow-x-auto rounded bg-zinc-950 p-2 text-zinc-300">
              {JSON.stringify(tc.arguments, null, 2)}
            </pre>
          </div>
          {tc.result && (
            <div>
              <div className="mb-1 uppercase text-zinc-500">result</div>
              <pre className="max-h-64 overflow-auto rounded bg-zinc-950 p-2 text-zinc-300">
                {JSON.stringify(tc.result, null, 2)}
              </pre>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function MessageBubble({ message }: { message: ChatMessage }) {
  const isUser = message.role === "user";
  return (
    <div className={`flex gap-3 ${isUser ? "justify-end" : "justify-start"}`}>
      {!isUser && (
        <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-orange-500/15 text-orange-400">
          <Bot size={16} />
        </div>
      )}
      <div className={`max-w-[88%] ${isUser ? "order-first" : ""}`}>
        <div
          className={`rounded-lg border px-3 py-2 text-sm ${
            isUser
              ? "border-zinc-800 bg-zinc-900 text-zinc-100"
              : "border-zinc-800/80 bg-zinc-950/40 text-zinc-100"
          }`}
        >
          {message.content && (
            <div className="markdown-body">
              <ReactMarkdown
                remarkPlugins={[remarkGfm]}
                rehypePlugins={[rehypeHighlight]}
              >
                {message.content}
              </ReactMarkdown>
            </div>
          )}
          {message.toolCalls && message.toolCalls.length > 0 && (
            <div className="mt-1 space-y-1">
              {message.toolCalls.map((tc) => (
                <ToolCallView key={tc.id} tc={tc} />
              ))}
            </div>
          )}
          {message.pending && !message.content && (!message.toolCalls || message.toolCalls.length === 0) && (
            <div className="flex items-center gap-1 text-xs text-zinc-500">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-orange-400" />
              thinking…
            </div>
          )}
        </div>
      </div>
      {isUser && (
        <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-zinc-800 text-zinc-300">
          <User size={16} />
        </div>
      )}
    </div>
  );
}
