import { supabase } from './supabase';
import type { Collection } from '../types';

interface CollectionRow {
  id: string;
  owner_id: string;
  name: string;
}

function rowToCollection(row: CollectionRow): Collection {
  return { id: row.id, ownerId: row.owner_id, name: row.name };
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
