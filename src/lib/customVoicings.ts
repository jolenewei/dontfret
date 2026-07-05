import { supabase } from './supabase';
import type { ChordVoicing } from '../types';

interface CustomVoicingRow {
  id: string;
  name: string;
  frets: number[];
  fingers: (number | null)[] | null;
  base_fret: number;
}

function rowToVoicing(row: CustomVoicingRow): ChordVoicing {
  return {
    id: row.id,
    name: row.name,
    frets: row.frets,
    fingers: row.fingers ?? undefined,
    baseFret: row.base_fret,
    source: 'custom',
  };
}

export async function listOwnerVoicings(): Promise<ChordVoicing[]> {
  const { data, error } = await supabase.from('custom_voicings').select('*');
  if (error) throw error;
  return (data as CustomVoicingRow[]).map(rowToVoicing);
}

export async function createOwnerVoicing(voicing: Omit<ChordVoicing, 'id' | 'source'>): Promise<ChordVoicing> {
  const { data, error } = await supabase
    .from('custom_voicings')
    .insert({ name: voicing.name, frets: voicing.frets, fingers: voicing.fingers ?? null, base_fret: voicing.baseFret })
    .select()
    .single();
  if (error) throw error;
  return rowToVoicing(data as CustomVoicingRow);
}

export async function deleteOwnerVoicing(id: string): Promise<void> {
  const { error } = await supabase.from('custom_voicings').delete().eq('id', id);
  if (error) throw error;
}
