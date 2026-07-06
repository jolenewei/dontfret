import { create } from 'zustand';
import type { Collection } from '../types';
import * as api from '../lib/collections';

interface CollectionStore {
  collections: Collection[];
  fetchCollections: () => Promise<void>;
  addCollection: (name: string) => Promise<Collection>;
  removeCollection: (id: string) => Promise<void>;
}

export const useCollectionStore = create<CollectionStore>((set, get) => ({
  collections: [],

  async fetchCollections() {
    const collections = await api.listCollections();
    set({ collections });
  },

  async addCollection(name) {
    const created = await api.createCollection(name);
    set({ collections: [...get().collections, created] });
    return created;
  },

  async removeCollection(id) {
    await api.deleteCollection(id);
    set({ collections: get().collections.filter((c) => c.id !== id) });
  },
}));
