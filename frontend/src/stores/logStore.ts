import { create } from "zustand";
import { persist } from "zustand/middleware";

interface LogEntry {
  id: string;
  timestamp: string;
  agent?: string;
  message: string;
  type?: string;
  tokens?: number;
  cost?: number;
}

function safeMessage(msg: unknown): string {
  if (typeof msg === "string") return msg;
  if (Array.isArray(msg)) {
    return msg
      .filter((p: any) => p?.type !== "thinking")
      .map((p: any) => p?.text ?? String(p))
      .join("\n");
  }
  if (msg && typeof msg === "object") return JSON.stringify(msg);
  return String(msg ?? "");
}

interface LogState {
  entries: LogEntry[];
  addEntry: (entry: Omit<LogEntry, "id">) => void;
  clear: () => void;
}

export const useLogStore = create<LogState>()(
  persist(
    (set) => ({
      entries: [],
      addEntry: (entry) => set((state) => ({
        entries: [
          ...state.entries,
          {
            ...entry,
            message: safeMessage(entry.message),
            id: `${Date.now()}-${Math.random()}`,
            timestamp: entry.timestamp || new Date().toISOString(),
          },
        ].slice(-500),
      })),
      clear: () => set({ entries: [] }),
    }),
    {
      name: "godfather-chat-logs",
    }
  )
);
