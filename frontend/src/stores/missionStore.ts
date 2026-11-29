import { create } from "zustand";

interface Mission {
  mission_id: string;
  description: string;
  status: string;
  created_at: string;
  completed_at?: string;
  godfather_summary?: string;
}

interface MissionState {
  missions: Mission[];
  currentMission: Mission | null;
  updateProgress: (data: { mission_id: string; phase: string; operations_completed: number; operations_total: number }) => void;
  updateReport: (data: any) => void;
  setCurrentMission: (mission: Mission | null) => void;
  setMissions: (missions: Mission[]) => void;
}

export const useMissionStore = create<MissionState>((set) => ({
  missions: [],
  currentMission: null,
  updateProgress: (data) => set((state) => {
    if (state.currentMission?.mission_id === data.mission_id) {
      return {
        currentMission: {
          ...state.currentMission,
          status: data.phase,
        },
      };
    }
    return state;
  }),
  updateReport: (data: any) => set({}),
  setCurrentMission: (mission) => set({ currentMission: mission }),
  setMissions: (missions) => set({ missions }),
}));
