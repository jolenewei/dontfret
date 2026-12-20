import { supabase } from './supabase';
import type { Collection } from '../types';

interface CollectionRow {
  id: string;
  owner_id: string;
  song_order?: string[];
  name: string;
}

function rowToCollection(row: CollectionRow): Collection {
  return { id: row.id, ownerId: row.owner_id, name: row.name, songOrder: row.song_order };
}

export async function listCollections(): Promise<Collection[]> {
  const { data, error } = await supabase.from('collections').select('*').order('name');
  if (error) throw error;
  return (data as CollectionRow[]).map(rowToCollection);
}

export async function createCollection(name: string): Promise<Collection> {
  const { data, error } = await supabase.from('collections').insert({ name }).select().single();
  if (error) throw error;
  return rowToCollection(data as CollectionRow);
}

export async function deleteCollection(id: string): Promise<void> {
  const { error } = await supabase.from('collections').delete().eq('id', id);
  if (error) throw error;
}

export async function updateCollection(id: string, patch: { name: string } | { song_order: string[] }): Promise<Collection> {
  const { data, error } = await supabase.from('collections').update(patch).eq('id', id).select().single();
  if (error) throw error;
  return rowToCollection(data as CollectionRow);
}

export const FAVORITES = 'favorites';

export function libraryFolders(collections: Collection[]): Collection[] {
  const favorites = collections.find(c => c.name.trim().toLowerCase() === FAVORITES);
  return [
    favorites ?? { id: FAVORITES, name: FAVORITES, ownerId: '' },
    ...collections.filter(c => c !== favorites).sort((a, b) => a.name.localeCompare(b.name)),
  ];
}

// Older databases have no song_order column. Keep their order on this device.
const orderKey = (folder: Collection) => `dontfret:order:${folder.ownerId}:${folder.id}`;

export function folderOrder(folder: Collection): string[] {
  if (folder.songOrder?.length) return folder.songOrder;
  try {
    const order = JSON.parse(localStorage.getItem(orderKey(folder)) ?? '[]');
    return Array.isArray(order) ? order : [];
  } catch {
    return [];
  }
}

export async function reorderCollection(folder: Collection, order: string[]) {
  if (folder.songOrder) return updateCollection(folder.id, { song_order: order });
  localStorage.setItem(orderKey(folder), JSON.stringify(order));
  return { ...folder };
}
