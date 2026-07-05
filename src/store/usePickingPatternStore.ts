import { create } from 'zustand';
import type { PickingPattern, PickingStep } from '../types';
import * as api from '../lib/pickingPatterns';

interface PickingPatternStore {
  patterns: PickingPattern[];
  loaded: boolean;
  fetchPatterns: () => Promise<void>;
  addPattern: (name: string, steps: PickingStep[]) => Promise<PickingPattern>;
  removePattern: (id: string) => Promise<void>;
}

export const usePickingPatternStore = create<PickingPatternStore>((set, get) => ({
  patterns: [],
  loaded: false,

  async fetchPatterns() {
    const patterns = await api.listPickingPatterns();
    set({ patterns, loaded: true });
  },

  async addPattern(name, steps) {
    const created = await api.createPickingPattern(name, steps);
    set({ patterns: [...get().patterns, created] });
    return created;
  },

  async removePattern(id) {
    await api.deletePickingPattern(id);
    set({ patterns: get().patterns.filter((p) => p.id !== id) });
  },
}));
