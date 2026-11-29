"use client";

import { useMemo } from "react";
import {
  ReactFlow, Background, Controls, Node, Edge, Handle, Position,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { Crown, Wrench, Shield, Bot, BookOpen, Terminal } from "lucide-react";
import { useAgentStore } from "../stores/agentStore";

/* ── Agent Identity ── */
const AGENT_META: Record<string, {
  name: string; icon: React.ElementType; color: string; glow: string; borderActive: string;
}> = {
  "godfather-01": { name: "The Godfather", icon: Crown, color: "text-[var(--accent-gold)]", glow: "shadow-[var(--accent-gold)]/20", borderActive: "border-[var(--accent-gold)]" },
  "capo-dev-01": { name: "Capo-Dev", icon: Wrench, color: "text-[var(--accent-blue)]", glow: "shadow-[var(--accent-blue)]/20", borderActive: "border-[var(--accent-blue)]" },
  "capo-security-01": { name: "Capo-Security", icon: Shield, color: "text-red-400", glow: "shadow-red-500/20", borderActive: "border-red-400" },
  "capo-qa-01": { name: "Capo-QA", icon: Bot, color: "text-cyan-400", glow: "shadow-cyan-500/20", borderActive: "border-cyan-400" },
  "consigliere-01": { name: "The Consigliere", icon: BookOpen, color: "text-[var(--accent-purple)]", glow: "shadow-[var(--accent-purple)]/20", borderActive: "border-[var(--accent-purple)]" },
  "soldier-backend-01": { name: "Soldier-BE", icon: Terminal, color: "text-[var(--accent-emerald)]", glow: "shadow-[var(--accent-emerald)]/20", borderActive: "border-[var(--accent-emerald)]" },
  "soldier-frontend-01": { name: "Soldier-FE", icon: Terminal, color: "text-teal-400", glow: "shadow-teal-500/20", borderActive: "border-teal-400" },
  "soldier-test-01": { name: "Soldier-Test", icon: Terminal, color: "text-lime-400", glow: "shadow-lime-500/20", borderActive: "border-lime-400" },
  "soldier-doc-01": { name: "Soldier-Doc", icon: Terminal, color: "text-orange-400", glow: "shadow-orange-500/20", borderActive: "border-orange-400" },
};

function getMeta(id: string) {
  return AGENT_META[id] || { name: id, icon: Terminal, color: "text-zinc-400", glow: "", borderActive: "border-zinc-500" };
}

interface AgentNodeData {
  id: string;
  name: string;
  role: string;
  tier: number;
  status: string;
  context_utilization: number;
  total_cost_usd?: number;
  current_task?: string;
  capo_id?: string;
}

function AgentNode({ data }: { data: AgentNodeData }) {
  const status = data.status || "idle";
  const utilization = data.context_utilization || 0;
  const meta = getMeta(data.id);
  const Icon = meta.icon;
  const isActive = status === "active";

  return (
    <div className={`glass-strong rounded-xl p-3.5 min-w-[190px] border transition-all duration-500 ${
      isActive ? `${meta.borderActive} shadow-lg ${meta.glow}` : "border-[var(--border)]"
    }`}>
      <Handle type="target" position={Position.Top} className="!bg-[var(--border)] !w-2 !h-2" />

      <div className="flex items-center gap-2.5 mb-2.5">
        <div className={`w-7 h-7 rounded-lg flex items-center justify-center ${meta.color.replace("text-", "bg-")}/10 border border-current/20`}>
          <Icon className={`w-3.5 h-3.5 ${meta.color}`} />
        </div>
        <div className="min-w-0">
          <div className={`text-[13px] font-bold truncate ${meta.color}`}>{meta.name}</div>
          <div className="text-[9px] text-[var(--text-muted)] font-mono">{data.id}</div>
        </div>
        <div className={`w-1.5 h-1.5 rounded-full ml-auto shrink-0 ${
          isActive ? "bg-emerald-400 animate-pulse shadow-[0_0_8px_rgba(52,211,153,0.6)]" :
          status === "error" ? "bg-red-400" :
          "bg-[var(--text-muted)]"
        }`} />
      </div>

      <div className="text-[10px] text-[var(--text-secondary)] mb-2.5 truncate">{data.role}</div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-[10px]">
          <span className="text-[var(--text-muted)]">Context</span>
          <span className="text-[var(--text-secondary)] font-mono">{utilization}%</span>
        </div>
        <div className="w-full bg-[var(--surface)] rounded-full h-1">
          <div
            className={`h-1 rounded-full transition-all ${
              utilization > 80 ? "bg-red-400" : utilization > 50 ? "bg-[var(--accent-gold)]" : "bg-[var(--accent-emerald)]"
            }`}
            style={{ width: `${Math.min(utilization, 100)}%` }}
          />
        </div>
        {data.total_cost_usd !== undefined && (
          <div className="flex items-center justify-between text-[10px]">
            <span className="text-[var(--text-muted)]">Cost</span>
            <span className="text-[var(--accent-gold)] font-mono">${data.total_cost_usd.toFixed(2)}</span>
          </div>
        )}
        {data.current_task && (
          <div className="text-[10px] text-[var(--text-tertiary)] italic truncate">{data.current_task}</div>
        )}
      </div>
      <Handle type="source" position={Position.Bottom} className="!bg-[var(--border)] !w-2 !h-2" />
    </div>
  );
}

const nodeTypes = { agentNode: AgentNode };

export default function AgentFlow() {
  const agents = useAgentStore((s) => s.agents);

  const { nodes, edges } = useMemo(() => {
    const n: Node[] = [];
    const e: Edge[] = [];

    const godfather = agents.find((a) => a.tier === 0);
    const capos = agents.filter((a) => a.tier === 1);
    const soldiers = agents.filter((a) => a.tier === 2);

    const centerX = 400;
    const levelGap = 200;

    if (godfather) {
      n.push({
        id: godfather.id,
        type: "agentNode",
        position: { x: centerX - 95, y: 20 },
        data: godfather as unknown as Record<string, unknown>,
      });
    }

    capos.forEach((capo, i) => {
      const x = centerX - ((capos.length - 1) * 220) / 2 + i * 220 - 95;
      n.push({
        id: capo.id,
        type: "agentNode",
        position: { x, y: 20 + levelGap },
        data: capo as unknown as Record<string, unknown>,
      });
      if (godfather) {
        e.push({
          id: `${godfather.id}-${capo.id}`,
          source: godfather.id,
          target: capo.id,
          animated: capo.status === "active",
          style: { stroke: capo.status === "active" ? "var(--accent-gold)" : "#3f3f46", strokeWidth: capo.status === "active" ? 2.5 : 1.5 },
        });
      }
    });

    const soldierGroups: Record<string, typeof soldiers> = {};
    soldiers.forEach((s) => {
      const capoId = s.capo_id || capos[0]?.id;
      if (!soldierGroups[capoId]) soldierGroups[capoId] = [];
      soldierGroups[capoId].push(s);
    });

    Object.entries(soldierGroups).forEach(([capoId, group]) => {
      const capoNode = n.find((node) => node.id === capoId);
      if (!capoNode) return;
      group.forEach((soldier, i) => {
        const offset = (group.length - 1) * 110;
        const x = capoNode.position.x + 95 - offset + i * 220 - 95;
        n.push({
          id: soldier.id,
          type: "agentNode",
          position: { x, y: capoNode.position.y + levelGap },
          data: soldier as unknown as Record<string, unknown>,
        });
        e.push({
          id: `${capoId}-${soldier.id}`,
          source: capoId,
          target: soldier.id,
          animated: soldier.status === "active",
          style: { stroke: soldier.status === "active" ? "var(--accent-emerald)" : "#3f3f46", strokeWidth: soldier.status === "active" ? 2 : 1.5 },
        });
      });
    });

    return { nodes: n, edges: e };
  }, [agents]);

  return (
    <div className="h-full glass rounded-xl overflow-hidden flex flex-col">
      <div className="px-5 py-3 border-b border-[var(--border-subtle)] flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-bold text-[var(--text-muted)] uppercase tracking-widest">Agent Hierarchy</span>
        </div>
        <span className="text-[11px] text-[var(--text-muted)] font-mono">{agents.length} agents active</span>
      </div>
      <div className="flex-1 min-h-0">
        <ReactFlow
          nodes={nodes}
          edges={edges}
          nodeTypes={nodeTypes}
          fitView
          attributionPosition="bottom-left"
          proOptions={{ hideAttribution: true }}
        >
          <Background color="#27272a" gap={24} size={1} />
          <Controls className="!glass !border-[var(--border)]" />
        </ReactFlow>
      </div>
    </div>
  );
}
