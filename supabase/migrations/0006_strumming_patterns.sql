-- strumming_patterns: freeform per-song strum sequences (e.g. "D D U U D U"),
-- shown in the editor's left sidebar alongside the auto-derived chord chart.
alter table public.songs
  add column if not exists strumming_patterns jsonb not null default '[]';
