import { create } from "zustand";

interface WsState {
  connected: boolean;
  loading: boolean;
  setConnected: (connected: boolean) => void;
  setLoading: (loading: boolean) => void;
}

export const useWsStore = create<WsState>((set) => ({
  connected: false,
  loading: false,
  setConnected: (connected) => set({ connected }),
  setLoading: (loading) => set({ loading }),
}));
