-- songs: the core entity. blocks/annotations/customVoicings/voiceMemos stored as
-- JSONB for v1 simplicity (see spec §5 / build plan P1).
create table if not exists public.songs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade default auth.uid(),

  title text not null default '',
  artist text,

  tuning jsonb not null default '{"openNotes":["E","A","D","G","B","E"],"name":"Standard"}',
  capo int not null default 0,
  key text,
  bpm int,
  duration_seconds int,

  status text not null default 'wishlist'
    check (status in ('wishlist','learning','rusty','solid')),
  last_practiced_at timestamptz,
  notes text not null default '',

  blocks jsonb not null default '[]',
  annotations jsonb not null default '[]',
  custom_voicings jsonb not null default '[]',
  voice_memos jsonb not null default '[]',

  collection_ids uuid[] not null default '{}',
  sort_index int not null default 0,

  visibility text not null default 'private'
    check (visibility in ('private','unlisted')),
  share_token text unique,
  share_includes_annotations boolean not null default false,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.songs enable row level security;

create policy "songs: select own" on public.songs
  for select using (auth.uid() = owner_id);
create policy "songs: insert own" on public.songs
  for insert with check (auth.uid() = owner_id);
create policy "songs: update own" on public.songs
  for update using (auth.uid() = owner_id);
create policy "songs: delete own" on public.songs
  for delete using (auth.uid() = owner_id);

create or replace function public.set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists songs_set_updated_at on public.songs;
create trigger songs_set_updated_at
  before update on public.songs
  for each row execute procedure public.set_updated_at();

-- collections: tag/folder, many-to-many with songs via songs.collection_ids
create table if not exists public.collections (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  name text not null,
  created_at timestamptz not null default now()
);

alter table public.collections enable row level security;

create policy "collections: select own" on public.collections
  for select using (auth.uid() = owner_id);
create policy "collections: insert own" on public.collections
  for insert with check (auth.uid() = owner_id);
create policy "collections: update own" on public.collections
  for update using (auth.uid() = owner_id);
create policy "collections: delete own" on public.collections
  for delete using (auth.uid() = owner_id);

-- picking_patterns: reusable fingerpicking patterns, referenced by PickingPatternBlock
create table if not exists public.picking_patterns (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  name text not null,
  steps jsonb not null default '[]',
  created_at timestamptz not null default now()
);

alter table public.picking_patterns enable row level security;

create policy "picking_patterns: select own" on public.picking_patterns
  for select using (auth.uid() = owner_id);
create policy "picking_patterns: insert own" on public.picking_patterns
  for insert with check (auth.uid() = owner_id);
create policy "picking_patterns: update own" on public.picking_patterns
  for update using (auth.uid() = owner_id);
create policy "picking_patterns: delete own" on public.picking_patterns
  for delete using (auth.uid() = owner_id);
