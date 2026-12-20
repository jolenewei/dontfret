import { create } from 'zustand';
import type { Collection } from '../types';
import * as api from '../lib/collections';

interface CollectionStore {
  collections: Collection[];
  fetchCollections: () => Promise<void>;
  addCollection: (name: string) => Promise<Collection>;
  renameCollection: (id: string, name: string) => Promise<void>;
  reorderCollection: (folder: Collection, order: string[]) => Promise<void>;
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

  async renameCollection(id, name) {
    const updated = await api.updateCollection(id, { name });
    set({ collections: get().collections.map(c => c.id === id ? updated : c) });
  },

  async reorderCollection(folder, order) {
    const updated = await api.reorderCollection(folder, order);
    set({ collections: get().collections.map(c => c.id === folder.id ? updated : c) });
  },

  async removeCollection(id) {
    await api.deleteCollection(id);
    set({ collections: get().collections.filter((c) => c.id !== id) });
  },
}));
