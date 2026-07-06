-- Public unlisted-share read path. We deliberately do NOT add a blanket
-- "visibility = 'unlisted'" RLS policy on songs — that would let anyone
-- enumerate every unlisted song via a plain select, since RLS can't see
-- "the client happened to filter by token." Instead, a SECURITY DEFINER
-- function does the exact-token check itself and is the only way an
-- anonymous caller can read someone else's row.
create or replace function public.get_shared_song(p_token text)
returns setof public.songs
language sql
security definer
set search_path = public
as $$
  select * from public.songs
  where share_token = p_token and visibility = 'unlisted';
$$;

grant execute on function public.get_shared_song(text) to anon, authenticated;
