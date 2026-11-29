"use client";

import { Suspense, useEffect, useState } from "react";
import { useQueryState } from 'nuqs';
import {
  MessageSquare, GitBranch, ShieldCheck, Settings, Crown,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { wsManager } from "../lib/websocket";
import { useAgentStore } from "../stores/agentStore";
import { useMissionStore } from "../stores/missionStore";
import { useCostStore } from "../stores/costStore";
import { dashboardPreview, getAgents, getMissions, getCostSummary } from "../lib/api";

import ChatPanel from "../components/ChatPanel";
import AgentFlow from "../components/AgentFlow";
import ShadowLogs from "../components/ShadowLogs";
import ConsigliereDashboard from "../components/ConsigliereDashboard";
import AgentStudio from "../components/AgentStudio";
import StatusBar from "../components/StatusBar";
import MissionSpec from "../components/MissionSpec";

type View = "chat" | "flow" | "consigliere" | "studio";

const navItems: { id: View; label: string; icon: React.ElementType }[] = [
  { id: "chat", label: "Command Center", icon: MessageSquare },
  { id: "flow", label: "Agent Flow", icon: GitBranch },
  { id: "consigliere", label: "Consigliere", icon: ShieldCheck },
  { id: "studio", label: "Agent Studio", icon: Settings },
];

function CommandCenterContent() {
  const [activeView, setActiveView] = useQueryState(
    "view",
    {
      defaultValue: "chat",
      history: "push",
    }
  );

  const [rightTab, setRightTab] = useState<"flow" | "spec">("spec");

  const setAgents = useAgentStore((s) => s.setAgents);
  const setMissions = useMissionStore((s) => s.setMissions);
  const setTotalCost = useCostStore((s) => s.setTotalCost);
  const setByAgent = useCostStore((s) => s.setByAgent);
  const setCurrentMission = useMissionStore((s) => s.setCurrentMission);

  useEffect(() => {
    if (dashboardPreview) return;
    wsManager.connect();
    loadData();
    return () => { wsManager.disconnect(); };
  }, []);

  const loadData = async () => {
    try {
      const [agentsData, missionsData, costData] = await Promise.all([
        getAgents(),
        getMissions(),
        getCostSummary(),
      ]);
      setAgents(agentsData);
      setMissions(missionsData);
      setTotalCost(costData.total_cost_usd || 0);
      setByAgent(costData.by_agent || []);
      if (missionsData.length > 0) setCurrentMission(missionsData[0]);
    } catch (err) {
      console.error("Failed to load data:", err);
    }
  };

  return (
    <div className="h-screen flex bg-[var(--background)] text-[var(--foreground)] overflow-hidden">
      {/* ── Sidebar ── */}
      <aside className="w-[72px] flex flex-col items-center py-5 gap-1 border-r border-[var(--border)] bg-[var(--surface)] z-20">
        <div className="mb-6">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[var(--accent-gold)] to-[var(--accent-gold-dim)] flex items-center justify-center shadow-lg shadow-amber-500/10">
            <Crown className="w-5 h-5 text-black" />
          </div>
        </div>

        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeView === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setActiveView(item.id)}
              title={item.label}
              className={`relative w-11 h-11 rounded-xl flex items-center justify-center transition-all duration-300 group ${
                isActive
                  ? "bg-[var(--accent-gold)]/10 text-[var(--accent-gold)]"
                  : "text-[var(--text-tertiary)] hover:text-[var(--text-secondary)] hover:bg-[var(--surface-elevated)]"
              }`}
            >
              <Icon className="w-[18px] h-[18px]" strokeWidth={isActive ? 2.5 : 1.5} />
              {isActive && (
                <motion.div
                  layoutId="activeNav"
                  className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-6 rounded-r-full bg-[var(--accent-gold)]"
                  transition={{ type: "spring", stiffness: 400, damping: 30 }}
                />
              )}
              {/* Tooltip */}
              <span className="absolute left-14 px-2.5 py-1 bg-[var(--surface-elevated)] border border-[var(--border)] rounded-md text-[11px] text-[var(--text-secondary)] whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-50 shadow-xl">
                {item.label}
              </span>
            </button>
          );
        })}
      </aside>

      {/* ── Main Content ── */}
      <div className="flex-1 flex flex-col min-w-0">
        <StatusBar />

        <main className="flex-1 overflow-hidden relative">
          <AnimatePresence mode="wait">
            {activeView === "chat" && (
              <motion.div
                key="chat"
                initial={{ opacity: 0, x: 10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -10 }}
                transition={{ duration: 0.25 }}
                className="h-full flex"
              >
                <div className="flex-1 flex flex-col min-w-0">
                  <div className="flex-1 p-5 pb-0 overflow-hidden">
                    <ChatPanel />
                  </div>
                  <ShadowLogs />
                </div>
                <div className="w-[420px] border-l border-[var(--border)] hidden xl:flex flex-col">
                  <div className="flex px-5 pt-5 pb-2 gap-4">
                    <button
                      onClick={() => setRightTab("flow")}
                      className={`text-xs font-bold uppercase tracking-wider pb-2 border-b-2 transition-all ${
                        rightTab === "flow" ? "border-[var(--accent-gold)] text-[var(--accent-gold)]" : "border-transparent text-[var(--text-muted)] hover:text-[var(--text-secondary)]"
                      }`}
                    >
                      Agent Flow
                    </button>
                    <button
                      onClick={() => setRightTab("spec")}
                      className={`text-xs font-bold uppercase tracking-wider pb-2 border-b-2 transition-all ${
                        rightTab === "spec" ? "border-[var(--accent-gold)] text-[var(--accent-gold)]" : "border-transparent text-[var(--text-muted)] hover:text-[var(--text-secondary)]"
                      }`}
                    >
                      Mission Spec
                    </button>
                  </div>
                  <div className="flex-1 overflow-hidden p-5 pt-3">
                    {rightTab === "flow" ? <AgentFlow /> : <MissionSpec />}
                  </div>
                </div>
              </motion.div>
            )}

            {activeView === "flow" && (
              <motion.div
                key="flow"
                initial={{ opacity: 0, x: 10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -10 }}
                transition={{ duration: 0.25 }}
                className="h-full p-5"
              >
                <AgentFlow />
              </motion.div>
            )}

            {activeView === "consigliere" && (
              <motion.div
                key="consigliere"
                initial={{ opacity: 0, x: 10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -10 }}
                transition={{ duration: 0.25 }}
                className="h-full overflow-y-auto p-5"
              >
                <ConsigliereDashboard />
              </motion.div>
            )}

            {activeView === "studio" && (
              <motion.div
                key="studio"
                initial={{ opacity: 0, x: 10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -10 }}
                transition={{ duration: 0.25 }}
                className="h-full overflow-hidden p-5"
              >
                <AgentStudio />
              </motion.div>
            )}
          </AnimatePresence>
        </main>
      </div>
    </div>
  );
}

export default function CommandCenter() {
  return (
    <Suspense fallback={<div className="h-screen bg-[var(--background)] flex items-center justify-center text-[var(--accent-gold)]">Loading...</div>}>
      <CommandCenterContent />
    </Suspense>
  );
}
