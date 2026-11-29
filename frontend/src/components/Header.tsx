"use client";

import { useEffect, useState } from "react";
import { Crown, Zap, Wifi, WifiOff, DollarSign, Activity } from "lucide-react";
import { useWsStore } from "../stores/wsStore";
import { useCostStore } from "../stores/costStore";
import { useMissionStore } from "../stores/missionStore";

interface HeaderProps {
  activeTab: string;
  onTabChange: (tab: string) => void;
}

const tabs = [
  { id: "chat", label: "Command Center" },
  { id: "flow", label: "Agent Flow" },
  { id: "consigliere", label: "Consigliere" },
  { id: "studio", label: "Agent Studio" },
];

export default function Header({ activeTab, onTabChange }: HeaderProps) {
  const connected = useWsStore((s) => s.connected);
  const totalCost = useCostStore((s) => s.totalCost);
  const currentMission = useMissionStore((s) => s.currentMission);
  const [now, setNow] = useState(new Date());

  useEffect(() => {
    const i = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(i);
  }, []);

  return (
    <header className="border-b border-zinc-800 bg-black">
      <div className="px-6 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Crown className="w-7 h-7 text-amber-500" />
          <div>
            <h1 className="text-lg font-bold text-amber-500 tracking-wide"><small className="mr-2 text-xs text-zinc-400">Console</small> Godfather Project</h1>
            <div className="flex items-center gap-2 text-xs text-zinc-500">
              <span>Non-working legacy test build</span>
              <span className="text-zinc-700">|</span>
              <span className="font-mono">{now.toLocaleTimeString()}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-6">
          {currentMission && (
            <div className="flex items-center gap-2 px-3 py-1.5 bg-zinc-900 rounded border border-zinc-800">
              <Activity className="w-3.5 h-3.5 text-emerald-500" />
              <span className="text-xs text-zinc-300">{currentMission.mission_id}</span>
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
            </div>
          )}

          <div className="flex items-center gap-2 px-3 py-1.5 bg-zinc-900 rounded border border-zinc-800">
            <DollarSign className="w-3.5 h-3.5 text-amber-500" />
            <span className="text-sm font-mono font-bold text-amber-500">${totalCost.toFixed(2)}</span>
          </div>

          <div className="flex items-center gap-1.5 text-xs">
            {connected ? (
              <>
                <Wifi className="w-3.5 h-3.5 text-emerald-500" />
                <span className="text-emerald-500">Live</span>
              </>
            ) : (
              <>
                <WifiOff className="w-3.5 h-3.5 text-red-500" />
                <span className="text-red-500">Offline</span>
              </>
            )}
          </div>
        </div>
      </div>

      <div className="px-6 pb-3 flex gap-1">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => onTabChange(tab.id)}
            className={`px-4 py-2 rounded-t text-sm font-medium transition-all border-b-2 ${
              activeTab === tab.id
                ? "bg-zinc-900 text-amber-500 border-amber-500"
                : "text-zinc-500 border-transparent hover:text-zinc-300 hover:bg-zinc-900/50"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>
    </header>
  );
}
