import { parseSseStream, type SseEvent } from "./sse";

const DEFAULT_API_BASE =
  (import.meta.env.VITE_API_BASE as string | undefined) || "http://localhost:8000";

export const API_BASE: string = DEFAULT_API_BASE.replace(/\/$/, "");

export interface FileNode {
  path: string;
  name: string;
  is_dir: boolean;
  size: number | null;
}

export interface ModelInfo {
  id: string;
  label: string;
  description: string;
}

export interface ChatTurn {
  role: "user" | "assistant" | "system";
  content: string;
}

export interface AgentSettings {
  apiKey: string;
  baseUrl: string;
  model: string;
}

export async function fetchTree(): Promise<FileNode[]> {
  const r = await fetch(`${API_BASE}/api/files/tree`);
  if (!r.ok) throw new Error(`tree failed: ${r.status}`);
  const data = (await r.json()) as { files: FileNode[] };
  return data.files;
}

export async function fetchWorkspaceInfo(): Promise<{
  root: string;
  models: ModelInfo[];
}> {
  const r = await fetch(`${API_BASE}/api/workspace`);
  if (!r.ok) throw new Error(`workspace info failed: ${r.status}`);
  return (await r.json()) as { root: string; models: ModelInfo[] };
}

export async function fetchFile(path: string): Promise<string> {
  const r = await fetch(
    `${API_BASE}/api/files/content?path=${encodeURIComponent(path)}`,
  );
  if (!r.ok) {
    const detail = await r.text();
    throw new Error(`read failed: ${detail}`);
  }
  const data = (await r.json()) as { content: string };
  return data.content;
}

export async function saveFile(path: string, content: string): Promise<void> {
  const r = await fetch(`${API_BASE}/api/files/content`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ path, content }),
  });
  if (!r.ok) {
    const detail = await r.text();
    throw new Error(`save failed: ${detail}`);
  }
}

export async function deleteFile(path: string): Promise<void> {
  const r = await fetch(
    `${API_BASE}/api/files/content?path=${encodeURIComponent(path)}`,
    { method: "DELETE" },
  );
  if (!r.ok) {
    const detail = await r.text();
    throw new Error(`delete failed: ${detail}`);
  }
}

export async function* streamChat(
  history: ChatTurn[],
  settings: AgentSettings,
  signal: AbortSignal,
): AsyncGenerator<SseEvent> {
  const r = await fetch(`${API_BASE}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "text/event-stream" },
    body: JSON.stringify({
      messages: history,
      api_key: settings.apiKey || null,
      base_url: settings.baseUrl || null,
      model: settings.model || null,
    }),
    signal,
  });
  if (!r.ok) {
    const detail = await r.text();
    throw new Error(`chat failed (${r.status}): ${detail}`);
  }
  yield* parseSseStream(r);
}
