import { useEffect, useRef, useState } from "react";
import { Send, Square, Trash2, Sparkles } from "lucide-react";
import { streamChat, type ChatTurn } from "@/lib/api";
import { useSettings, type ChatMessage } from "@/lib/store";
import { MessageBubble } from "./MessageBubble";

interface ChatPanelProps {
  onWorkspaceChanged: () => void;
  onOpenSettings: () => void;
}

const QUICK_PROMPTS = [
  "Buatkan REST API sederhana di Express dengan endpoint /tasks",
  "Tulis script Python yang scrape judul artikel dari URL pakai requests + BeautifulSoup",
  "Buat komponen React Counter dengan Tailwind, lengkap dengan tes Vitest",
];

export function ChatPanel({ onWorkspaceChanged, onOpenSettings }: ChatPanelProps) {
  const settings = useSettings();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
  }, [messages, streaming]);

  function appendDelta(text: string) {
    setMessages((prev) => {
      const next = [...prev];
      const last = next[next.length - 1];
      if (last && last.role === "assistant" && last.pending) {
        next[next.length - 1] = { ...last, content: (last.content || "") + text };
      } else {
        next.push({
          id: crypto.randomUUID(),
          role: "assistant",
          content: text,
          pending: true,
          toolCalls: [],
        });
      }
      return next;
    });
  }

  function pushToolCall(tc: { id: string; name: string; arguments: Record<string, unknown> }) {
    setMessages((prev) => {
      const next = [...prev];
      const last = next[next.length - 1];
      if (!last || last.role !== "assistant" || !last.pending) {
        next.push({
          id: crypto.randomUUID(),
          role: "assistant",
          content: "",
          pending: true,
          toolCalls: [{ ...tc }],
        });
      } else {
        const existing = last.toolCalls || [];
        next[next.length - 1] = {
          ...last,
          toolCalls: [...existing, { ...tc }],
        };
      }
      return next;
    });
  }

  function attachToolResult(id: string, result: { ok: boolean; [key: string]: unknown }) {
    setMessages((prev) => {
      const next = [...prev];
      for (let i = next.length - 1; i >= 0; i--) {
        const msg = next[i];
        if (!msg.toolCalls) continue;
        const idx = msg.toolCalls.findIndex((tc) => tc.id === id);
        if (idx !== -1) {
          const updated = [...msg.toolCalls];
          updated[idx] = { ...updated[idx], result };
          next[i] = { ...msg, toolCalls: updated };
          break;
        }
      }
      return next;
    });
  }

  function finalize() {
    setMessages((prev) => {
      const next = [...prev];
      const last = next[next.length - 1];
      if (last && last.pending) {
        next[next.length - 1] = { ...last, pending: false };
      }
      return next;
    });
    setStreaming(false);
    abortRef.current = null;
    onWorkspaceChanged();
  }

  async function send() {
    const text = input.trim();
    if (!text || streaming) return;
    if (!settings.apiKey) {
      onOpenSettings();
      return;
    }

    const userMsg: ChatMessage = {
      id: crypto.randomUUID(),
      role: "user",
      content: text,
    };
    const history: ChatTurn[] = [...messages, userMsg].map((m) => ({
      role: m.role,
      content: m.content,
    }));
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setStreaming(true);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      for await (const evt of streamChat(history, settings, controller.signal)) {
        if (evt.event === "token") {
          const data = evt.data as { text: string };
          appendDelta(data.text);
        } else if (evt.event === "tool_call") {
          const data = evt.data as {
            id: string;
            name: string;
            arguments: Record<string, unknown>;
          };
          pushToolCall(data);
        } else if (evt.event === "tool_result") {
          const data = evt.data as {
            id: string;
            result: { ok: boolean; [key: string]: unknown };
          };
          attachToolResult(data.id, data.result);
          if (
            messages.length === 0 ||
            data.result.ok === true ||
            "bytes_written" in data.result
          ) {
            onWorkspaceChanged();
          }
        } else if (evt.event === "error") {
          const data = evt.data as { message: string };
          setMessages((prev) => [
            ...prev,
            {
              id: crypto.randomUUID(),
              role: "assistant",
              content: `**Error:** ${data.message}`,
            },
          ]);
        } else if (evt.event === "done") {
          break;
        }
      }
    } catch (err) {
      if ((err as Error).name !== "AbortError") {
        setMessages((prev) => [
          ...prev,
          {
            id: crypto.randomUUID(),
            role: "assistant",
            content: `**Error:** ${(err as Error).message}`,
          },
        ]);
      }
    } finally {
      finalize();
    }
  }

  function stop() {
    abortRef.current?.abort();
  }

  function reset() {
    abortRef.current?.abort();
    setMessages([]);
  }

  return (
    <div className="flex h-full flex-col bg-zinc-950">
      <div className="flex items-center justify-between border-b border-zinc-900 px-3 py-2">
        <div className="flex items-center gap-2 text-sm font-medium text-zinc-200">
          <Sparkles size={14} className="text-orange-400" />
          MimoCoder Agent
        </div>
        <div className="flex items-center gap-2 text-xs">
          <span className="rounded border border-zinc-800 bg-zinc-900 px-1.5 py-0.5 font-mono text-[10px] text-zinc-400">
            {settings.model}
          </span>
          <button onClick={reset} className="btn btn-ghost px-2 py-1 text-xs">
            <Trash2 size={12} /> Reset
          </button>
        </div>
      </div>

      <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto p-4">
        {messages.length === 0 && (
          <div className="mt-10 space-y-4 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-orange-500/10 text-orange-400">
              <Sparkles size={22} />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-zinc-100">Mulai ngoding bareng MiMo</h2>
              <p className="mt-1 text-sm text-zinc-500">
                Minta agen untuk membaca, menulis, atau menjalankan kode di workspace-mu.
              </p>
            </div>
            <div className="mx-auto grid max-w-md gap-2">
              {QUICK_PROMPTS.map((p) => (
                <button
                  key={p}
                  onClick={() => setInput(p)}
                  className="rounded-md border border-zinc-800 bg-zinc-900/40 px-3 py-2 text-left text-xs text-zinc-300 hover:border-orange-500/40 hover:text-zinc-100"
                >
                  {p}
                </button>
              ))}
            </div>
          </div>
        )}
        {messages.map((m) => (
          <MessageBubble key={m.id} message={m} />
        ))}
      </div>

      <div className="border-t border-zinc-900 p-3">
        <div className="flex items-end gap-2">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void send();
              }
            }}
            placeholder="Tulis perintah untuk agent... (Shift+Enter untuk baris baru)"
            rows={2}
            className="input min-h-[44px] resize-none"
          />
          {streaming ? (
            <button onClick={stop} className="btn btn-ghost h-[44px] px-3" title="Stop">
              <Square size={14} />
            </button>
          ) : (
            <button
              onClick={() => void send()}
              disabled={!input.trim()}
              className="btn btn-primary h-[44px] px-3"
              title="Send"
            >
              <Send size={14} />
            </button>
          )}
        </div>
        {!settings.apiKey && (
          <button
            onClick={onOpenSettings}
            className="mt-2 text-xs text-orange-400 hover:underline"
          >
            Set MiMo API key di Settings →
          </button>
        )}
      </div>
    </div>
  );
}
