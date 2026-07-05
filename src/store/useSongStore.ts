import { create } from 'zustand';
import type { Song } from '../types';
import * as songsApi from '../lib/songs';

interface SongStore {
  songs: Song[];
  loading: boolean;
  error: string | null;
  fetchSongs: () => Promise<void>;
  addSong: (patch?: Partial<Song>) => Promise<Song>;
  editSong: (id: string, patch: Partial<Song>) => Promise<void>;
  removeSong: (id: string) => Promise<void>;
}

export const useSongStore = create<SongStore>((set, get) => ({
  songs: [],
  loading: false,
  error: null,

  async fetchSongs() {
    set({ loading: true, error: null });
    try {
      const songs = await songsApi.listSongs();
      set({ songs, loading: false });
    } catch (err) {
      set({ error: (err as Error).message, loading: false });
    }
  },

  async addSong(patch) {
    const song = await songsApi.createSong(patch);
    set({ songs: [...get().songs, song] });
    return song;
  },

  async editSong(id, patch) {
    const updated = await songsApi.updateSong(id, patch);
    set({ songs: get().songs.map((s) => (s.id === id ? updated : s)) });
  },

  async removeSong(id) {
    await songsApi.deleteSong(id);
    set({ songs: get().songs.filter((s) => s.id !== id) });
  },
}));
