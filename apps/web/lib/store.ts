import { create } from "zustand";

// Local UI state only. Server state lives in React Query.
interface UIState {
  selectedCategory: string | null;
  setSelectedCategory: (c: string | null) => void;
}

export const useUIStore = create<UIState>((set) => ({
  selectedCategory: null,
  setSelectedCategory: (selectedCategory) => set({ selectedCategory }),
}));
