"use client";

import { useEffect, useState } from "react";
import {
  Settings, Save, RotateCcw, Crown, Shield, Wrench, BookOpen,
  Terminal, Bot, FileEdit, FolderOpen, Database, Zap,
} from "lucide-react";
import { motion } from "framer-motion";
import { getAgents, getAgent, updateAgent } from "../lib/api";
import { Agent } from "../stores/agentStore";

/* ── Agent Identity Cards ── */
const AGENT_IDENTITY: Record<string, {
  name: string; icon: React.ElementType; color: string; bg: string; border: string; glow: string;
}> = {
  "godfather-01": {
    name: "The Godfather", icon: Crown, color: "text-[var(--accent-gold)]",
    bg: "bg-[var(--accent-gold)]/10", border: "border-[var(--accent-gold)]/20", glow: "shadow-amber-500/10",
  },
  "capo-dev-01": {
    name: "Capo-Dev", icon: Wrench, color: "text-[var(--accent-blue)]",
    bg: "bg-[var(--accent-blue)]/10", border: "border-[var(--accent-blue)]/20", glow: "shadow-blue-500/10",
  },
  "capo-security-01": {
    name: "Capo-Security", icon: Shield, color: "text-red-400",
    bg: "bg-red-400/10", border: "border-red-400/20", glow: "shadow-red-500/10",
  },
  "capo-qa-01": {
    name: "Capo-QA", icon: Bot, color: "text-cyan-400",
    bg: "bg-cyan-400/10", border: "border-cyan-400/20", glow: "shadow-cyan-500/10",
  },
  "consigliere-01": {
    name: "The Consigliere", icon: BookOpen, color: "text-[var(--accent-purple)]",
    bg: "bg-[var(--accent-purple)]/10", border: "border-[var(--accent-purple)]/20", glow: "shadow-purple-500/10",
  },
  "soldier-backend-01": {
    name: "Soldier-Backend", icon: Terminal, color: "text-[var(--accent-emerald)]",
    bg: "bg-[var(--accent-emerald)]/10", border: "border-[var(--accent-emerald)]/20", glow: "shadow-emerald-500/10",
  },
  "soldier-frontend-01": {
    name: "Soldier-Frontend", icon: Terminal, color: "text-teal-400",
    bg: "bg-teal-400/10", border: "border-teal-400/20", glow: "shadow-teal-500/10",
  },
  "soldier-test-01": {
    name: "Soldier-Test", icon: Terminal, color: "text-lime-400",
    bg: "bg-lime-400/10", border: "border-lime-400/20", glow: "shadow-lime-500/10",
  },
  "soldier-doc-01": {
    name: "Soldier-Doc", icon: Terminal, color: "text-orange-400",
    bg: "bg-orange-400/10", border: "border-orange-400/20", glow: "shadow-orange-500/10",
  },
};

function getIdentity(agentId: string) {
  return AGENT_IDENTITY[agentId] || {
    name: agentId, icon: Zap, color: "text-zinc-400",
    bg: "bg-zinc-400/10", border: "border-zinc-400/20", glow: "",
  };
}

const TIER_LABELS: Record<number, { label: string; color: string }> = {
  0: { label: "Tier 0 · The Don", color: "text-[var(--accent-gold)]" },
  1: { label: "Tier 1 · Capos & Consigliere", color: "text-[var(--accent-blue)]" },
  2: { label: "Tier 2 · Soldiers", color: "text-[var(--accent-emerald)]" },
};

const toolIcons: Record<string, React.ReactNode> = {
  read_file: <FileEdit className="w-3.5 h-3.5" />,
  read_dir: <FolderOpen className="w-3.5 h-3.5" />,
  write_file: <FileEdit className="w-3.5 h-3.5" />,
  execute: <Terminal className="w-3.5 h-3.5" />,
  list_directory: <FolderOpen className="w-3.5 h-3.5" />,
  modify_registry: <Database className="w-3.5 h-3.5" />,
};

export default function AgentStudio() {
  const [agents, setAgents] = useState<Agent[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<Agent | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    getAgents().then((data: Agent[]) => {
      setAgents(data);
      if (data.length > 0) setSelected(data[0].id);
    }).catch(console.error);
  }, []);

  useEffect(() => {
    if (selected) {
      getAgent(selected).then((data: Agent) => setEditForm(data)).catch(console.error);
    }
  }, [selected]);

  const handleSave = async () => {
    if (!editForm) return;
    setSaving(true);
    try {
      await updateAgent(editForm.id, editForm);
    } catch (error) {
      console.error("Failed to save agent", error);
      // Here you might want to show an error to the user
    } finally {
      setSaving(false);
    }
  };

  const current = agents.find((a) => a.id === selected);
  const currentIdentity = current ? getIdentity(current.id) : null;

  /* Group agents by tier */
  const tierGroups = agents.reduce((acc, agent) => {
    if (!acc[agent.tier]) acc[agent.tier] = [];
    acc[agent.tier].push(agent);
    return acc;
  }, {} as Record<number, Agent[]>);

  const sortedTiers = Object.keys(tierGroups).map(Number).sort((a, b) => a - b);

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="flex items-center gap-3 mb-5">
        <Settings className="w-5 h-5 text-[var(--accent-gold)]" />
        <div>
          <h2 className="text-base font-bold text-[var(--text-primary)]">Agent Development Studio</h2>
          <p className="text-[11px] text-[var(--text-muted)]">Configure identities, parameters, and constraints</p>
        </div>
      </div>

      <div className="flex-1 grid grid-cols-[280px_1fr] gap-5 min-h-0">
        {/* ── Agent List (grouped by tier) ── */}
        <div className="flex flex-col gap-3 overflow-y-auto pr-1">
          {sortedTiers.map((tier) => (
            <div key={tier}>
              <div className={`text-[10px] font-bold uppercase tracking-wider mb-2 ${TIER_LABELS[tier]?.color || "text-zinc-500"}`}>
                {TIER_LABELS[tier]?.label || `Tier ${tier}`}
              </div>
              <div className="space-y-1.5">
                {tierGroups[tier].map((agent) => {
                  const identity = getIdentity(agent.id);
                  const Icon = identity.icon;
                  const isSelected = selected === agent.id;

                  return (
                    <button
                      key={agent.id}
                      onClick={() => setSelected(agent.id)}
                      className={`w-full text-left p-2.5 rounded-xl transition-all duration-200 border ${
                        isSelected
                          ? `${identity.bg} ${identity.border} shadow-lg ${identity.glow}`
                          : "bg-[var(--surface-elevated)] border-[var(--border-subtle)] hover:border-[var(--border)]"
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <div className={`w-7 h-7 rounded-lg flex items-center justify-center ${identity.bg} ${identity.border} border`}>
                          <Icon className={`w-3.5 h-3.5 ${identity.color}`} />
                        </div>
                        <div className="min-w-0">
                          <div className={`text-[13px] font-semibold truncate ${isSelected ? identity.color : "text-[var(--text-primary)]"}`}>
                            {identity.name}
                          </div>
                          <div className="text-[10px] text-[var(--text-muted)] truncate">{agent.role}</div>
                        </div>
                      </div>
                      <div className="mt-1.5 flex items-center gap-1.5">
                        <span className="text-[9px] font-mono text-[var(--text-muted)] px-1.5 py-0.5 rounded bg-[var(--surface)]">{agent.id}</span>
                        <span className={`w-1.5 h-1.5 rounded-full ${agent.status === "active" ? "bg-emerald-400 animate-pulse" : "bg-[var(--text-muted)]"}`} />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        {/* ── Editor Panel ── */}
        <div className="glass rounded-xl p-6 overflow-y-auto">
          {editForm && current && currentIdentity ? (
            <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
              {/* Identity Header */}
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-4">
                  <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${currentIdentity.bg} ${currentIdentity.border} border shadow-lg ${currentIdentity.glow}`}>
                    <currentIdentity.icon className={`w-6 h-6 ${currentIdentity.color}`} />
                  </div>
                  <div>
                    <h3 className={`text-xl font-bold ${currentIdentity.color}`}>{currentIdentity.name}</h3>
                    <p className="text-xs text-[var(--text-muted)] mt-0.5">{current.role} · {current.id}</p>
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={handleSave}
                    disabled={saving}
                    className="flex items-center gap-1.5 px-4 py-2 bg-[var(--accent-gold)]/10 border border-[var(--accent-gold)]/20 rounded-lg text-xs text-[var(--accent-gold)] hover:bg-[var(--accent-gold)]/20 transition-all disabled:opacity-50 font-medium"
                  >
                    <Save className="w-3.5 h-3.5" /> {saving ? "Saving..." : "Save"}
                  </button>
                  <button
                    onClick={() => editForm && setEditForm({ ...editForm })}
                    className="flex items-center gap-1.5 px-4 py-2 bg-[var(--surface-elevated)] border border-[var(--border)] rounded-lg text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-all"
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> Reset
                  </button>
                </div>
              </div>

              {/* Parameters Grid */}
              <div className="grid grid-cols-4 gap-4">
                {[
                  { label: "Temperature", value: editForm.temperature, min: 0, max: 2, step: 0.1, key: "temperature" },
                  { label: "Max Tokens", value: editForm.max_tokens, min: 1, max: 32000, step: 1, key: "max_tokens" },
                  { label: "Model", value: editForm.model || "gemini-2.5-pro", key: "model" },
                  { label: "Max Context %", value: 45, min: 1, max: 100, step: 1, key: "context_max" },
                ].map((field) => (
                  <div key={field.key}>
                    <label className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-wider block mb-1.5">
                      {field.label}
                    </label>
                    {field.key === "model" ? (
                      <div className="w-full bg-[var(--surface)] border border-[var(--border)] rounded-lg px-3 py-2 text-sm text-[var(--text-secondary)] font-mono">
                        {field.value}
                      </div>
                    ) : (
                      <input
                        type="number"
                        min={field.min}
                        max={field.max}
                        step={field.step}
                        value={field.value}
                        onChange={(e) => setEditForm({ ...editForm, [field.key]: Number(e.target.value) })}
                        className="w-full bg-[var(--surface)] border border-[var(--border)] rounded-lg px-3 py-2 text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-gold)]/30 transition-all"
                      />
                    )}
                  </div>
                ))}
              </div>

              {/* Capabilities */}
              {editForm.capabilities && editForm.capabilities.length > 0 && (
                <div>
                  <label className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-wider block mb-2">
                    Capabilities
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {editForm.capabilities.map((cap) => (
                      <span key={cap} className="px-3 py-1.5 rounded-lg bg-[var(--surface)] border border-[var(--border)] text-[11px] text-[var(--text-secondary)] capitalize">
                        {cap.replace(/_/g, " ")}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Tools */}
              {editForm.tools && editForm.tools.length > 0 && (
                <div>
                  <label className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-wider block mb-2">
                    Tool Access
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {editForm.tools.map((tool) => (
                      <label key={tool} className="flex items-center gap-2 px-3 py-2 bg-[var(--surface)] border border-[var(--border)] rounded-lg cursor-pointer hover:border-[var(--border)] transition-all">
                        <input type="checkbox" checked className="accent-[var(--accent-gold)]" readOnly />
                        {toolIcons[tool] || <Zap className="w-3.5 h-3.5 text-[var(--text-muted)]" />}
                        <span className="text-[11px] text-[var(--text-secondary)] capitalize">{tool.replace(/_/g, " ")}</span>
                      </label>
                    ))}
                  </div>
                </div>
              )}

              {/* Chain of Command */}
              <div className="grid grid-cols-2 gap-4">
                {editForm.superior && (
                  <div>
                    <label className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-wider block mb-1.5">Reports To</label>
                    <div className="p-3 rounded-lg bg-[var(--surface)] border border-[var(--border)] text-sm text-[var(--text-secondary)]">
                      {getIdentity(editForm.superior).name} <span className="text-[var(--text-muted)] font-mono text-xs">({editForm.superior})</span>
                    </div>
                  </div>
                )}
                {editForm.subordinates && editForm.subordinates.length > 0 && (
                  <div>
                    <label className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-wider block mb-1.5">Subordinates</label>
                    <div className="flex flex-wrap gap-1.5">
                      {editForm.subordinates.map((sub) => (
                        <span key={sub} className="px-2.5 py-1 rounded-md bg-[var(--surface)] border border-[var(--border)] text-[11px] text-[var(--text-secondary)]">
                          {getIdentity(sub).name}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* System Prompt */}
              <div>
                <label className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-wider block mb-2">
                  System Prompt
                </label>
                <textarea
                  value={editForm.system_prompt}
                  onChange={(e) => setEditForm({ ...editForm, system_prompt: e.target.value })}
                  rows={10}
                  className="w-full bg-[var(--surface)] border border-[var(--border)] rounded-xl px-4 py-3 text-sm text-[var(--text-secondary)] font-mono leading-relaxed focus:outline-none focus:border-[var(--accent-gold)]/30 resize-none"
                />
              </div>
            </motion.div>
          ) : (
            <div className="flex items-center justify-center h-full text-[var(--text-muted)]">
              <div className="text-center">
                <Settings className="w-10 h-10 mx-auto mb-3 opacity-30" />
                <p className="text-sm">Select an agent to configure</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
