-- Membership stays on songs. Each folder has its own optional display order.
alter table public.collections add column if not exists song_order uuid[] not null default '{}';
