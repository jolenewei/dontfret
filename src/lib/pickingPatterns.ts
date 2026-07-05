import { supabase } from './supabase';
import type { PickingPattern, PickingStep } from '../types';

interface PickingPatternRow {
  id: string;
  owner_id: string;
  name: string;
  steps: PickingStep[];
}

function rowToPattern(row: PickingPatternRow): PickingPattern {
  return { id: row.id, ownerId: row.owner_id, name: row.name, steps: row.steps ?? [] };
}

export async function listPickingPatterns(): Promise<PickingPattern[]> {
  const { data, error } = await supabase.from('picking_patterns').select('*');
  if (error) throw error;
  return (data as PickingPatternRow[]).map(rowToPattern);
}

export async function createPickingPattern(name: string, steps: PickingStep[]): Promise<PickingPattern> {
  const { data, error } = await supabase.from('picking_patterns').insert({ name, steps }).select().single();
  if (error) throw error;
  return rowToPattern(data as PickingPatternRow);
}

export async function deletePickingPattern(id: string): Promise<void> {
  const { error } = await supabase.from('picking_patterns').delete().eq('id', id);
  if (error) throw error;
}
