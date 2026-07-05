-- owner's global custom chord library (middle tier of resolveVoicing's
-- resolution order: per-song override -> owner's custom library -> built-in).
create table if not exists public.custom_voicings (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  name text not null,
  frets jsonb not null,
  fingers jsonb,
  base_fret int not null default 1,
  created_at timestamptz not null default now()
);

alter table public.custom_voicings enable row level security;

create policy "custom_voicings: select own" on public.custom_voicings
  for select using (auth.uid() = owner_id);
create policy "custom_voicings: insert own" on public.custom_voicings
  for insert with check (auth.uid() = owner_id);
create policy "custom_voicings: update own" on public.custom_voicings
  for update using (auth.uid() = owner_id);
create policy "custom_voicings: delete own" on public.custom_voicings
  for delete using (auth.uid() = owner_id);
