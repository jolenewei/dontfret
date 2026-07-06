-- private bucket for voice memo recordings; access is scoped to the
-- owning user via a {user_id}/{song_id}/{memo_id}.<ext> path convention
insert into storage.buckets (id, name, public)
values ('voice-memos', 'voice-memos', false)
on conflict (id) do nothing;

create policy "voice-memos: select own" on storage.objects
  for select using (bucket_id = 'voice-memos' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "voice-memos: insert own" on storage.objects
  for insert with check (bucket_id = 'voice-memos' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "voice-memos: delete own" on storage.objects
  for delete using (bucket_id = 'voice-memos' and (storage.foldername(name))[1] = auth.uid()::text);
