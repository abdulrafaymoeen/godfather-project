import { create } from "zustand";

interface CostState {
  totalCost: number;
  byAgent: { agent_id: string; cost: number; calls: number }[];
  updateCost: (data: { agent_id: string; tokens_in: number; tokens_out: number; cost_usd: number; total_mission_cost: number }) => void;
  setTotalCost: (cost: number) => void;
  setByAgent: (byAgent: { agent_id: string; cost: number; calls: number }[]) => void;
}

export const useCostStore = create<CostState>((set) => ({
  totalCost: 0,
  byAgent: [],
  updateCost: (data) => set((state) => {
    const newByAgent = [...state.byAgent];
    const existingAgent = newByAgent.find((a) => a.agent_id === data.agent_id);
    
    if (existingAgent) {
      existingAgent.cost += data.cost_usd;
      existingAgent.calls += 1;
    } else {
      newByAgent.push({
        agent_id: data.agent_id,
        cost: data.cost_usd,
        calls: 1,
      });
    }
    
    return {
      totalCost: data.total_mission_cost,
      byAgent: newByAgent,
    };
  }),
  setTotalCost: (cost) => set({ totalCost: cost }),
  setByAgent: (byAgent) => set({ byAgent }),
}));
