-- 歓談などは複数曲を流すので、シーンごとに「複数曲を決定できる」を選べるようにする
alter table bgm_scenes add column allow_multiple boolean not null default false;
update bgm_scenes set allow_multiple = true where name in ('迎賓', '歓談', '送賓');

-- 「決定はシーンに1曲」は全シーン共通ではなくなるので、インデックスをやめて decide_bgm_song で守る
drop index bgm_songs_one_decided_idx;

-- 1曲のシーンでは、同じシーンの他の曲の決定を外してから決定にする（1トランザクション）。
-- シーンの行をロックして、2人が同時に決定しても1曲のシーンで決定が重ならないようにする
create or replace function decide_bgm_song(song_id uuid, decided boolean) returns void
language sql
security invoker
set search_path = ''
as $$
  select 1 from public.bgm_scenes
  where id = (select scene_id from public.bgm_songs where id = song_id)
  for update;
  update public.bgm_songs s set is_decided = false
  where decided and s.is_decided and s.id <> song_id
    and s.scene_id = (select scene_id from public.bgm_songs where id = song_id)
    and not (select allow_multiple from public.bgm_scenes where id = s.scene_id);
  update public.bgm_songs set is_decided = decided where id = song_id;
$$;
