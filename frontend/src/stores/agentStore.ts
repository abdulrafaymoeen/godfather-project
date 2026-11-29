import { create } from "zustand";

export interface Agent {
  id: string;
  name: string;
  role: string;
  tier: number;
  status: string;
  current_operation_id: string | null;
  context_utilization: number;
  last_heartbeat: string | null;
  total_cost_usd?: number;
  total_tokens?: number;
  capo_id?: string;
  current_task?: string;
  system_prompt?: string;
  temperature?: number;
  max_tokens?: number;
  model?: string;
  capabilities?: string[];
  subordinates?: string[];
  superior?: string | null;
  tools?: string[];
}

interface AgentState {
  agents: Agent[];
  updateHeartbeat: (data: { agent_id: string; status: string; context_utilization: number; current_task?: string }) => void;
  updateStatus: (data: { agent_id: string; old_status: string; new_status: string }) => void;
  recordReset: (data: { agent_id: string; reason: string; reset_count: number }) => void;
  setAgents: (agents: Agent[]) => void;
}

export const useAgentStore = create<AgentState>((set) => ({
  agents: [],
  updateHeartbeat: (data) => set((state) => ({
    agents: state.agents.map((agent) =>
      agent.id === data.agent_id
        ? {
            ...agent,
            status: data.status,
            context_utilization: data.context_utilization,
            last_heartbeat: new Date().toISOString(),
          }
        : agent
    ),
  })),
  updateStatus: (data) => set((state) => ({
    agents: state.agents.map((agent) =>
      agent.id === data.agent_id ? { ...agent, status: data.new_status } : agent
    ),
  })),
  recordReset: (data) => set((state) => ({
    agents: state.agents.map((agent) =>
      agent.id === data.agent_id ? { ...agent, context_utilization: 0 } : agent
    ),
  })),
  setAgents: (agents) => set({ agents }),
}));
