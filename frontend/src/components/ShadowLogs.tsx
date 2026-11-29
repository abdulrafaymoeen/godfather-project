"use client";

import { useState } from "react";
import {
  ChevronUp, ChevronDown, Search, Terminal, AlertTriangle,
  Info, X, Activity,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useLogStore } from "../stores/logStore";

/* ── Agent Display Names ── */
const AGENT_NAMES: Record<string, string> = {
  "godfather-01": "The Godfather",
  "capo-dev-01": "Capo-Dev",
  "capo-security-01": "Capo-Security",
  "capo-qa-01": "Capo-QA",
  "consigliere-01": "Consigliere",
  "soldier-backend-01": "Soldier-BE",
  "soldier-frontend-01": "Soldier-FE",
  "soldier-test-01": "Soldier-Test",
  "soldier-doc-01": "Soldier-Doc",
  user: "You",
};

const AGENT_COLORS: Record<string, string> = {
  "godfather-01": "text-[var(--accent-gold)]",
  "capo-dev-01": "text-[var(--accent-blue)]",
  "capo-security-01": "text-red-400",
  "capo-qa-01": "text-cyan-400",
  "consigliere-01": "text-[var(--accent-purple)]",
  "soldier-backend-01": "text-[var(--accent-emerald)]",
  "soldier-frontend-01": "text-teal-400",
  "soldier-test-01": "text-lime-400",
  "soldier-doc-01": "text-orange-400",
  user: "text-blue-400",
};

export default function ShadowLogs() {
  const [expanded, setExpanded] = useState(false);
  const [filter, setFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const entries = useLogStore((s) => s.entries);

  const filtered = entries.filter((e) => {
    const matchesText = !filter || e.message.toLowerCase().includes(filter.toLowerCase()) || (e.agent || "").toLowerCase().includes(filter.toLowerCase());
    const matchesType = typeFilter === "all" || e.type === typeFilter;
    return matchesText && matchesType;
  });

  const getTypeIcon = (type?: string) => {
    switch (type) {
      case "error": return <AlertTriangle className="w-3 h-3 text-red-400" />;
      case "system": return <Info className="w-3 h-3 text-[var(--accent-blue)]" />;
      default: return <Terminal className="w-3 h-3 text-[var(--text-muted)]" />;
    }
  };

  return (
    <div className={`border-t border-[var(--border)] bg-[var(--surface)]/50 backdrop-blur-md transition-all ${expanded ? "h-80" : "h-36"}`}>
      {/* Toolbar */}
      <div className="px-4 py-2 border-b border-[var(--border-subtle)] flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button
            onClick={() => setExpanded(!expanded)}
            className="flex items-center gap-1.5 text-[11px] font-bold text-[var(--text-muted)] uppercase tracking-wider hover:text-[var(--text-primary)] transition-colors"
          >
            {expanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
            <Activity className="w-3 h-3" />
            Shadow Logs
          </button>
          <span className="text-[10px] text-[var(--text-muted)] font-mono">{filtered.length} entries</span>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="w-3 h-3 absolute left-2 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              type="text"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder="Filter..."
              className="bg-[var(--surface-elevated)] border border-[var(--border)] rounded-lg pl-7 pr-2 py-1 text-[11px] text-[var(--text-secondary)] placeholder-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-gold)]/30 w-40"
            />
          </div>
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="bg-[var(--surface-elevated)] border border-[var(--border)] rounded-lg px-2 py-1 text-[11px] text-[var(--text-secondary)] focus:outline-none"
          >
            <option value="all">All</option>
            <option value="agent">Agent</option>
            <option value="user">User</option>
            <option value="system">System</option>
            <option value="error">Error</option>
          </select>
          <button
            onClick={() => useLogStore.getState().clear()}
            className="p-1 rounded-md hover:bg-red-500/10 text-[var(--text-muted)] hover:text-red-400 transition-all"
          >
            <X className="w-3 h-3" />
          </button>
        </div>
      </div>

      {/* Log Lines */}
      <div className={`overflow-y-auto p-2 space-y-0.5 font-mono text-[11px] ${expanded ? "h-[calc(100%-44px)]" : "h-[calc(100%-44px)]"}`}>
        <AnimatePresence>
          {filtered.slice(-(expanded ? 200 : 5)).map((entry) => {
            const agentName = AGENT_NAMES[entry.agent || ""] || entry.agent || "system";
            const agentColor = AGENT_COLORS[entry.agent || ""] || "text-[var(--text-muted)]";
            return (
              <motion.div
                key={entry.id}
                initial={{ opacity: 0, x: -6 }}
                animate={{ opacity: 1, x: 0 }}
                className="flex items-start gap-2 py-1 px-2 rounded-md hover:bg-[var(--surface-elevated)]/50 transition-colors"
              >
                <span className="text-[var(--text-muted)] shrink-0 w-[48px]">
                  {new Date(entry.timestamp).toLocaleTimeString("en-US", { hour12: false })}
                </span>
                {getTypeIcon(entry.type)}
                <span className={`font-semibold shrink-0 w-28 truncate ${agentColor}`}>
                  {agentName}
                </span>
                <span className="text-[var(--text-secondary)] truncate flex-1">{entry.message}</span>
                {entry.tokens && (
                  <span className="text-[var(--text-muted)] shrink-0">{entry.tokens.toLocaleString()}t</span>
                )}
                {entry.cost !== undefined && (
                  <span className="text-[var(--text-muted)] shrink-0">${entry.cost.toFixed(2)}</span>
                )}
              </motion.div>
            );
          })}
        </AnimatePresence>
        {filtered.length === 0 && (
          <div className="text-[var(--text-muted)] text-center py-4 text-xs">No logs match your filters</div>
        )}
      </div>
    </div>
  );
}
