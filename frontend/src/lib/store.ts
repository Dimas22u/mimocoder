import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { AgentSettings } from "./api";

export interface ToolCall {
  id: string;
  name: string;
  arguments: Record<string, unknown>;
  result?: { ok: boolean; [key: string]: unknown };
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  toolCalls?: ToolCall[];
  pending?: boolean;
}

interface SettingsState extends AgentSettings {
  setSettings: (next: Partial<AgentSettings>) => void;
  reset: () => void;
}

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      apiKey: "",
      baseUrl: "https://api.xiaomimimo.com/v1",
      model: "mimo-v2.5-pro",
      setSettings: (next) => set((state) => ({ ...state, ...next })),
      reset: () =>
        set({
          apiKey: "",
          baseUrl: "https://api.xiaomimimo.com/v1",
          model: "mimo-v2.5-pro",
        }),
    }),
    { name: "mimocoder.settings" },
  ),
);
