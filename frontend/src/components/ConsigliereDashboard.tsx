"use client";

import { useEffect, useState } from "react";
import { useQueryState } from "nuqs";
import { VList } from "virtua";
import {
  FileText, AlertCircle, CheckCircle, Search, RefreshCw,
  ShieldCheck, BookOpen, Database,
} from "lucide-react";
import { motion } from "framer-motion";
import { getRegistry, getReports, getIntegrityNotes, generateReport } from "../lib/api";

interface RegistryEntry {
  type: string;
  name: string;
  first_defined?: string;
  used_in?: string[];
  status: string;
}

interface IntegrityNote {
  id: string;
  note_id?: string;
  severity: string;
  description: string;
  status: string;
  created_at: string;
}

export default function ConsigliereDashboard() {
  const [registry, setRegistry] = useState<Record<string, any>>({});
  const [reports, setReports] = useState<any[]>([]);
  const [notes, setNotes] = useState<IntegrityNote[]>([]);
  const [search, setSearch] = useState("");
  const [activeView, setActiveView] = useQueryState(
    "view",
    {
      defaultValue: "registry",
      history: "push",
    }
  );
  const [generating, setGenerating] = useState(false);

  const load = async () => {
    const [r, rep, n] = await Promise.all([
      getRegistry().catch(() => ({})),
      getReports().catch(() => []),
      getIntegrityNotes().catch(() => []),
    ]);
    setRegistry(r.registry || r);
    setReports(rep);
    setNotes(n);
  };

  useEffect(() => { load(); }, []);

  const handleGenerate = async () => {
    setGenerating(true);
    await generateReport();
    await load();
    setGenerating(false);
  };

  const registryEntries = Object.entries(registry).flatMap(([category, items]) =>
    Object.entries(items as Record<string, any>).map(([name, data]) => ({
      category,
      name,
      ...(typeof data === "object" ? data : {}),
    }))
  );

  const filtered = search
    ? registryEntries.filter((e) => e.name.toLowerCase().includes(search.toLowerCase()) || e.category.toLowerCase().includes(search.toLowerCase()))
    : registryEntries;

  const severityColor = (s?: string) => {
    switch (s?.toLowerCase()) {
      case "high": case "critical": return "border-red-500/30 bg-red-500/5 text-red-400";
      case "medium": return "border-[var(--accent-gold)]/30 bg-[var(--accent-gold)]/5 text-[var(--accent-gold)]";
      default: return "border-[var(--accent-emerald)]/30 bg-[var(--accent-emerald)]/5 text-[var(--accent-emerald)]";
    }
  };

  const tabs = [
    { id: "registry" as const, label: "Registry", icon: Database, count: registryEntries.length },
    { id: "notes" as const, label: "Integrity Notes", icon: AlertCircle, count: notes.length },
    { id: "reports" as const, label: "Reports", icon: FileText, count: reports.length },
  ];

  return (
    <div className="max-w-5xl mx-auto space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[var(--accent-purple)]/10 border border-[var(--accent-purple)]/20 flex items-center justify-center">
            <ShieldCheck className="w-5 h-5 text-[var(--accent-purple)]" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-[var(--text-primary)]">Consigliere</h2>
            <p className="text-[11px] text-[var(--text-muted)]">Code Integrity Monitor & Master Naming Registry</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={load}
            className="flex items-center gap-1.5 px-3 py-2 glass rounded-lg text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-all"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </button>
          <button
            onClick={handleGenerate}
            disabled={generating}
            className="flex items-center gap-1.5 px-3 py-2 bg-[var(--accent-purple)]/10 border border-[var(--accent-purple)]/20 rounded-lg text-[11px] text-[var(--accent-purple)] hover:bg-[var(--accent-purple)]/20 transition-all disabled:opacity-50 font-medium"
          >
            <CheckCircle className="w-3.5 h-3.5" /> {generating ? "Generating..." : "Generate Report"}
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeView === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveView(tab.id)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-[11px] font-bold uppercase tracking-wider transition-all border ${
                isActive
                  ? "bg-[var(--accent-purple)]/10 text-[var(--accent-purple)] border-[var(--accent-purple)]/20"
                  : "bg-[var(--surface-elevated)] text-[var(--text-muted)] border-[var(--border-subtle)] hover:text-[var(--text-secondary)] hover:border-[var(--border)]"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {tab.label}
              <span className="ml-1 px-1.5 py-0.5 rounded-md bg-[var(--surface)] text-[var(--text-muted)] font-mono text-[10px]">{tab.count}</span>
            </button>
          );
        })}
      </div>

      {/* Registry */}
      {activeView === "registry" && (
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-3">
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search identifiers..."
              className="w-full glass rounded-xl pl-9 pr-4 py-2.5 text-sm text-[var(--text-secondary)] placeholder-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-purple)]/30"
            />
          </div>
          <div className="glass rounded-xl overflow-hidden h-[400px]">
            <table className="w-full text-xs block h-full">
              <thead className="bg-[var(--surface)] border-b border-[var(--border-subtle)] table w-full table-fixed">
                <tr>
                  <th className="text-left px-4 py-2.5 text-[var(--text-muted)] font-bold uppercase tracking-wider text-[10px]">Name</th>
                  <th className="text-left px-4 py-2.5 text-[var(--text-muted)] font-bold uppercase tracking-wider text-[10px]">Type</th>
                  <th className="text-left px-4 py-2.5 text-[var(--text-muted)] font-bold uppercase tracking-wider text-[10px]">Defined</th>
                  <th className="text-left px-4 py-2.5 text-[var(--text-muted)] font-bold uppercase tracking-wider text-[10px]">Status</th>
                </tr>
              </thead>
              <tbody className="block h-[calc(100%-36px)] w-full overflow-y-auto">
                <VList data={filtered} className="w-full">
                  {(entry) => (
                    <tr className="border-b border-[var(--border-subtle)]/50 hover:bg-[var(--surface-elevated)]/50 transition-colors table w-full table-fixed">
                      <td className="px-4 py-2.5 font-mono text-[var(--text-primary)]">{entry.name}</td>
                      <td className="px-4 py-2.5">
                        <span className="px-2 py-0.5 rounded-md bg-[var(--surface)] text-[var(--text-muted)] text-[10px] font-bold uppercase border border-[var(--border-subtle)]">
                          {entry.category}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-[var(--text-muted)] font-mono truncate max-w-[200px]">
                        {entry.first_defined || "—"}
                      </td>
                      <td className="px-4 py-2.5">
                        <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase border ${
                          entry.status === "active"
                            ? "bg-[var(--accent-emerald)]/10 text-[var(--accent-emerald)] border-[var(--accent-emerald)]/20"
                            : "bg-[var(--surface)] text-[var(--text-muted)] border-[var(--border-subtle)]"
                        }`}>
                          {entry.status}
                        </span>
                      </td>
                    </tr>
                  )}
                </VList>
                {filtered.length === 0 && (
                  <tr className="table w-full table-fixed"><td colSpan={4} className="text-center py-8 text-[var(--text-muted)]">No identifiers found</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </motion.div>
      )}

      {/* Notes */}
      {activeView === "notes" && (
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-3">
          {notes.map((note) => (
            <div key={note.id || note.note_id} className={`glass rounded-xl p-4 border ${severityColor(note.severity)}`}>
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <AlertCircle className="w-4 h-4" />
                  <span className="text-[11px] font-bold uppercase tracking-wider">{note.severity || "low"}</span>
                </div>
                <span className="text-[10px] text-[var(--text-muted)]">{note.status}</span>
              </div>
              <p className="text-sm text-[var(--text-secondary)]">{note.description}</p>
              {note.created_at && (
                <p className="text-[10px] text-[var(--text-muted)] mt-2 font-mono">{new Date(note.created_at).toLocaleString()}</p>
              )}
            </div>
          ))}
          {notes.length === 0 && (
            <div className="text-center py-12 text-[var(--text-muted)]">No integrity notes. Code is clean.</div>
          )}
        </motion.div>
      )}

      {/* Reports */}
      {activeView === "reports" && (
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-3">
          {reports.map((report, i) => (
            <div key={i} className="glass rounded-xl p-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-bold text-[var(--text-primary)]">Consistency Report</span>
                <span className="text-[10px] text-[var(--text-muted)] font-mono">{report.generated_at ? new Date(report.generated_at).toLocaleString() : "—"}</span>
              </div>
              <p className="text-xs text-[var(--text-secondary)]">{report.summary || JSON.stringify(report).slice(0, 200)}</p>
            </div>
          ))}
          {reports.length === 0 && (
            <div className="text-center py-12 text-[var(--text-muted)]">No reports generated yet.</div>
          )}
        </motion.div>
      )}
    </div>
  );
}
