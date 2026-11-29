"use client";

import { useRef, useEffect, useState, useMemo } from "react";
import { Send, User, Bot, AlertCircle, Terminal, Crown, Shield, Wrench, BookOpen, MessageSquare } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useLogStore } from "../stores/logStore";
import { useWsStore } from "../stores/wsStore";
import { useAgentStore } from "../stores/agentStore";
import { wsManager } from "../lib/websocket";

/* ── Agent Identity Map ── */
const AGENT_META: Record<string, { name: string; icon: React.ElementType; color: string; bg: string; border: string }> = {
  "godfather-01": { name: "The Godfather", icon: Crown, color: "text-[var(--accent-gold)]", bg: "bg-[var(--accent-gold)]/10", border: "border-[var(--accent-gold)]/20" },
  "capo-dev-01": { name: "Capo-Dev", icon: Wrench, color: "text-[var(--accent-blue)]", bg: "bg-[var(--accent-blue)]/10", border: "border-[var(--accent-blue)]/20" },
  "capo-security-01": { name: "Capo-Security", icon: Shield, color: "text-red-400", bg: "bg-red-400/10", border: "border-red-400/20" },
  "capo-qa-01": { name: "Capo-QA", icon: Bot, color: "text-cyan-400", bg: "bg-cyan-400/10", border: "border-cyan-400/20" },
  "consigliere-01": { name: "The Consigliere", icon: BookOpen, color: "text-[var(--accent-purple)]", bg: "bg-[var(--accent-purple)]/10", border: "border-[var(--accent-purple)]/20" },
  "soldier-backend-01": { name: "Soldier-Backend", icon: Terminal, color: "text-[var(--accent-emerald)]", bg: "bg-[var(--accent-emerald)]/10", border: "border-[var(--accent-emerald)]/20" },
  "soldier-frontend-01": { name: "Soldier-Frontend", icon: Terminal, color: "text-teal-400", bg: "bg-teal-400/10", border: "border-teal-400/20" },
  "soldier-test-01": { name: "Soldier-Test", icon: Terminal, color: "text-lime-400", bg: "bg-lime-400/10", border: "border-lime-400/20" },
  "soldier-doc-01": { name: "Soldier-Doc", icon: Terminal, color: "text-orange-400", bg: "bg-orange-400/10", border: "border-orange-400/20" },
};

function getAgentMeta(agentId?: string) {
  if (!agentId) return null;
  if (agentId === "user") return { name: "You", icon: User, color: "text-blue-400", bg: "bg-blue-500/10", border: "border-blue-500/20" };
  return AGENT_META[agentId] || null;
}

export default function ChatPanel() {
  const [input, setInput] = useState("");
  const entries = useLogStore((s) => s.entries);
  const loading = useWsStore((s) => s.loading);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [entries, loading]);

  const send = () => {
    if (!input.trim() || loading) return;
    useLogStore.getState().addEntry({
      agent: "user",
      message: input,
      type: "user",
      timestamp: new Date().toISOString(),
    });
    wsManager.send({ message: input });
    setInput("");
  };

  return (
    <div className="flex flex-col h-full glass rounded-xl overflow-hidden">
      {/* Header */}
      <div className="px-5 py-3 border-b border-[var(--border-subtle)] flex items-center justify-between">
        <div className="flex items-center gap-2">
          <MessageSquare className="w-4 h-4 text-[var(--accent-gold)]" />
          <span className="text-xs font-bold text-[var(--text-secondary)] uppercase tracking-widest">Unified Chat</span>
        </div>
        <span className="text-[11px] text-[var(--text-muted)] font-mono">{entries.length} messages</span>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        <AnimatePresence>
          {entries.map((entry) => {
            const isUser = entry.agent === "user";
            const isSystem = entry.type === "error" || entry.type === "system";
            const meta = getAgentMeta(entry.agent);
            const Icon = meta?.icon || Bot;

            return (
              <motion.div
                key={entry.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, ease: "easeOut" }}
                className={`flex ${isUser ? "justify-end" : isSystem ? "justify-center" : "justify-start"}`}
              >
                {isSystem ? (
                  <div className="glass-strong rounded-lg px-4 py-2 max-w-[90%]">
                    <div className="flex items-center gap-2 text-[var(--accent-gold)]/80">
                      <AlertCircle className="w-3.5 h-3.5" />
                      <span className="text-[10px] font-bold uppercase tracking-wider">{entry.agent || "System"}</span>
                    </div>
                    <p className="text-xs text-[var(--text-tertiary)] mt-1">{entry.message}</p>
                  </div>
                ) : (
                  <div className={`max-w-[82%] ${isUser ? "items-end" : "items-start"} flex flex-col gap-1.5`}>
                    {/* Badge */}
                    <div className={`flex items-center gap-2 ${isUser ? "flex-row-reverse" : ""}`}>
                      <div className={`w-6 h-6 rounded-full flex items-center justify-center ${meta?.bg || "bg-zinc-700/30"} ${meta?.border || "border-zinc-700/30"} border`}>
                        <Icon className={`w-3 h-3 ${meta?.color || "text-zinc-400"}`} />
                      </div>
                      <span className={`text-[10px] font-bold uppercase tracking-wider ${isUser ? "text-blue-400" : meta?.color || "text-[var(--text-tertiary)]"}`}>
                        {meta?.name || entry.agent}
                      </span>
                      <span className="text-[10px] text-[var(--text-muted)] font-mono">
                        {new Date(entry.timestamp).toLocaleTimeString("en-US", { hour12: false, hour: "2-digit", minute: "2-digit" })}
                      </span>
                    </div>

                    {/* Bubble */}
                    <div className={`p-3.5 rounded-xl text-sm leading-relaxed ${
                      isUser
                        ? "bg-blue-500/10 border border-blue-500/20 text-blue-100"
                        : meta?.bg || "bg-[var(--surface-elevated)]"
                    } ${!isUser ? (meta?.border || "border-[var(--border-subtle)]") + " border" : ""}`}>
                      {typeof entry.message === "string" ? entry.message : JSON.stringify(entry.message)}
                    </div>

                    {/* Meta */}
                    {(entry.tokens || entry.cost !== undefined) && (
                      <span className="text-[10px] text-[var(--text-muted)] font-mono">
                        {entry.tokens ? `${entry.tokens.toLocaleString()}t` : ""}
                        {entry.tokens && entry.cost !== undefined ? " · " : ""}
                        {entry.cost !== undefined ? `$${entry.cost.toFixed(4)}` : ""}
                      </span>
                    )}
                  </div>
                )}
              </motion.div>
            );
          })}
        </AnimatePresence>

        {loading && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="flex justify-start"
          >
            <div className="glass-gold rounded-xl p-3 flex items-center gap-3">
              <div className="flex gap-1">
                <div className="w-2 h-2 bg-[var(--accent-gold)] rounded-full animate-bounce" style={{ animationDelay: "0ms" }} />
                <div className="w-2 h-2 bg-[var(--accent-gold)] rounded-full animate-bounce" style={{ animationDelay: "150ms" }} />
                <div className="w-2 h-2 bg-[var(--accent-gold)] rounded-full animate-bounce" style={{ animationDelay: "300ms" }} />
              </div>
              <span className="text-xs text-[var(--accent-gold)] font-medium">The Godfather is thinking...</span>
            </div>
          </motion.div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div className="p-4 border-t border-[var(--border-subtle)]">
        <div className="flex gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && send()}
            placeholder="State your mission, capisce?"
            disabled={loading}
            className="flex-1 bg-[var(--surface-elevated)] border border-[var(--border)] rounded-xl px-4 py-3 text-sm text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-gold)]/40 focus:ring-1 focus:ring-[var(--accent-gold)]/10 transition-all"
          />
          <button
            onClick={send}
            disabled={loading || !input.trim()}
            className="bg-[var(--accent-gold)] hover:bg-[var(--accent-gold)]/90 text-black px-4 py-3 rounded-xl transition-all disabled:opacity-40 disabled:hover:bg-[var(--accent-gold)] font-semibold text-sm"
          >
            <Send className="w-4 h-4" />
          </button>
          <button
            onClick={() => {
              if (loading) return;
              useLogStore.getState().addEntry({
                agent: "user", message: "[BEGIN DEVELOPMENT]", type: "system", timestamp: new Date().toISOString()
              });
              wsManager.send({ message: "BEGIN DEVELOPMENT", action: "begin" });
            }}
            disabled={loading}
            className="bg-red-500 hover:bg-red-400 text-white px-5 py-3 rounded-xl transition-all disabled:opacity-40 font-bold tracking-wider text-xs whitespace-nowrap"
          >
            BEGIN
          </button>
        </div>
      </div>
    </div>
  );
}
