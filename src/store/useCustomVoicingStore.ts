import { create } from 'zustand';
import type { ChordVoicing } from '../types';
import * as api from '../lib/customVoicings';

interface CustomVoicingStore {
  voicings: ChordVoicing[];
  loaded: boolean;
  fetchVoicings: () => Promise<void>;
  addVoicing: (voicing: Omit<ChordVoicing, 'id' | 'source'>) => Promise<ChordVoicing>;
  removeVoicing: (id: string) => Promise<void>;
}

// The owner's global custom chord library — the middle tier of
// resolveVoicing's resolution order, shared across all of a user's songs.
export const useCustomVoicingStore = create<CustomVoicingStore>((set, get) => ({
  voicings: [],
  loaded: false,

  async fetchVoicings() {
    const voicings = await api.listOwnerVoicings();
    set({ voicings, loaded: true });
  },

  async addVoicing(voicing) {
    const created = await api.createOwnerVoicing(voicing);
    set({ voicings: [...get().voicings, created] });
    return created;
  },

  async removeVoicing(id) {
    await api.deleteOwnerVoicing(id);
    set({ voicings: get().voicings.filter((v) => v.id !== id) });
  },
}));
