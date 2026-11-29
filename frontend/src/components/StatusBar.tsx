"use client";

import { useEffect, useState } from "react";
import { Wifi, WifiOff, DollarSign, Activity, Clock, Zap, Settings as SettingsIcon, X, Save } from "lucide-react";
import { useWsStore } from "../stores/wsStore";
import { useCostStore } from "../stores/costStore";
import { useMissionStore } from "../stores/missionStore";
import { useAgentStore } from "../stores/agentStore";
import { dashboardPreview } from "../lib/api";

export default function StatusBar() {
  const connected = useWsStore((s) => s.connected);
  const totalCost = useCostStore((s) => s.totalCost);
  const currentMission = useMissionStore((s) => s.currentMission);
  const agents = useAgentStore((s) => s.agents);
  const [now, setNow] = useState<Date | null>(null);
  const [workspaceRoot, setWorkspaceRoot] = useState<string>("");
  
  const [showSettings, setShowSettings] = useState(false);
  const [settingsForm, setSettingsForm] = useState({ project_id: "", location: "", model: "" });
  const [savingSettings, setSavingSettings] = useState(false);

  useEffect(() => {
    setNow(new Date());
    const i = setInterval(() => setNow(new Date()), 1000);
    if (!dashboardPreview) loadConfig();
    return () => clearInterval(i);
  }, []);

  const loadConfig = async () => {
    try {
      const res = await fetch("/api/config");
      const data = await res.json();
      if (data.workspace_root) {
        setWorkspaceRoot(data.workspace_root);
      }
      if (data.vertex_ai) {
        setSettingsForm({
          project_id: data.vertex_ai.project_id || "",
          location: data.vertex_ai.location || "europe-west1",
          model: data.vertex_ai.model || "gemini-2.5-pro",
        });
      }
    } catch (e) { console.error(e); }
  };

  const handleSaveSettings = async () => {
    setSavingSettings(true);
    try {
      await fetch("/api/config", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settingsForm),
      });
      setShowSettings(false);
    } catch (e) {
      console.error(e);
    } finally {
      setSavingSettings(false);
    }
  };

  const activeAgents = agents.filter((a) => a.status === "active").length;

  return (
    <>
    <header className="h-14 px-5 flex items-center justify-between border-b border-[var(--border)] bg-[var(--surface)]/80 backdrop-blur-md z-10">
      {/* Left: Title & Mission */}
      <div className="flex items-center gap-4">
        <div>
          <h1 className="text-sm font-bold tracking-wider text-[var(--text-primary)]">
            <small className="mr-2 text-[10px] text-[var(--text-muted)]">Console</small> Godfather Project
          </h1>
          <p className="text-[10px] text-[var(--text-muted)] tracking-wide">Non-working legacy test build</p>
        </div>
        {currentMission && (
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[var(--surface-elevated)] border border-[var(--border-subtle)]">
            <Activity className="w-3 h-3 text-[var(--accent-emerald)]" />
            <span className="text-[11px] text-[var(--text-secondary)] font-mono">{currentMission.mission_id}</span>
            <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent-emerald)] animate-pulse" />
          </div>
        )}
        {/* Workspace Path */}
        {workspaceRoot && (
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-blue-500/5 border border-blue-500/20 text-blue-400" title={workspaceRoot}>
            <span className="text-[11px] font-mono font-medium max-w-[300px] truncate">
              {workspaceRoot}
            </span>
          </div>
        )}
      </div>

      {/* Right: Stats */}
      <div className="flex items-center gap-3">
        {/* Active Agents */}
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[var(--surface-elevated)] border border-[var(--border-subtle)]">
          <Zap className="w-3 h-3 text-[var(--accent-blue)]" />
          <span className="text-[11px] text-[var(--text-secondary)]">
            {activeAgents} <span className="text-[var(--text-muted)]">/ {agents.length} active</span>
          </span>
        </div>

        {/* Cost */}
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[var(--surface-elevated)] border border-[var(--border-subtle)]">
          <DollarSign className="w-3 h-3 text-[var(--accent-gold)]" />
          <span className="text-[11px] font-mono font-bold text-[var(--accent-gold)]">${totalCost.toFixed(2)}</span>
        </div>

        {/* Time */}
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[var(--surface-elevated)] border border-[var(--border-subtle)]">
          <Clock className="w-3 h-3 text-[var(--text-tertiary)]" />
          <span className="text-[11px] font-mono text-[var(--text-tertiary)]">
            {now ? now.toLocaleTimeString("en-US", { hour12: false }) : "--:--:--"}
          </span>
        </div>

        {/* Connection */}
        <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border ${
          connected
            ? "bg-emerald-500/5 border-emerald-500/20 text-emerald-400"
            : "bg-red-500/5 border-red-500/20 text-red-400"
        }`}>
          {connected ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
          <span className="text-[11px] font-medium">{dashboardPreview ? "Preview" : connected ? "Live" : "Offline"}</span>
        </div>

        {/* Settings */}
        <button 
          onClick={() => { loadConfig(); setShowSettings(true); }}
          disabled={dashboardPreview}
          className="flex items-center justify-center w-8 h-8 rounded-lg bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--accent-gold)] hover:border-[var(--accent-gold)]/50 transition-colors"
        >
          <SettingsIcon className="w-4 h-4" />
        </button>
      </div>
    </header>
    
    {showSettings && (
      <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center">
        <div className="bg-[var(--surface-elevated)] border border-[var(--border)] rounded-2xl w-[400px] shadow-2xl overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border-subtle)]">
            <h3 className="text-sm font-bold text-[var(--text-primary)] flex items-center gap-2">
              <SettingsIcon className="w-4 h-4 text-[var(--accent-gold)]" /> System Configuration
            </h3>
            <button onClick={() => setShowSettings(false)} className="text-[var(--text-muted)] hover:text-[var(--text-primary)]">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="p-5 space-y-4">
            <div>
              <label className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-wider block mb-1.5">Project ID</label>
              <input
                type="text"
                value={settingsForm.project_id}
                onChange={(e) => setSettingsForm({ ...settingsForm, project_id: e.target.value })}
                className="w-full bg-[var(--surface)] border border-[var(--border)] rounded-lg px-3 py-2 text-sm text-[var(--text-secondary)] focus:outline-none focus:border-[var(--accent-gold)]/50 transition-colors"
                placeholder="e.g. my-gcp-project"
              />
            </div>
            <div>
              <label className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-wider block mb-1.5">Location</label>
              <input
                type="text"
                value={settingsForm.location}
                onChange={(e) => setSettingsForm({ ...settingsForm, location: e.target.value })}
                className="w-full bg-[var(--surface)] border border-[var(--border)] rounded-lg px-3 py-2 text-sm text-[var(--text-secondary)] focus:outline-none focus:border-[var(--accent-gold)]/50 transition-colors"
                placeholder="e.g. europe-west1"
              />
            </div>
            <div>
              <label className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-wider block mb-1.5">Default Model</label>
              <input
                type="text"
                value={settingsForm.model}
                onChange={(e) => setSettingsForm({ ...settingsForm, model: e.target.value })}
                className="w-full bg-[var(--surface)] border border-[var(--border)] rounded-lg px-3 py-2 text-sm text-[var(--text-secondary)] font-mono focus:outline-none focus:border-[var(--accent-gold)]/50 transition-colors"
                placeholder="gemini-2.5-pro"
              />
            </div>
          </div>
          <div className="px-5 py-4 border-t border-[var(--border-subtle)] bg-[var(--surface)]/50 flex justify-end">
            <button
              onClick={handleSaveSettings}
              disabled={savingSettings}
              className="flex items-center gap-1.5 px-4 py-2 bg-[var(--accent-gold)]/10 border border-[var(--accent-gold)]/20 rounded-lg text-xs font-bold text-[var(--accent-gold)] hover:bg-[var(--accent-gold)]/20 transition-all disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" />
              {savingSettings ? "Saving..." : "Save Configuration"}
            </button>
          </div>
        </div>
      </div>
    )}
    </>
  );
}
