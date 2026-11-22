-- BGM: 披露宴のシーンごとに候補曲を登録し、試聴して1曲に決める
create table bgm_scenes (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  sort_order integer not null default 0,
  updated_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table bgm_songs (
  id uuid primary key default gen_random_uuid(),
  -- 候補曲があるシーンは削除できない（候補を消さないため）
  scene_id uuid not null references bgm_scenes (id) on delete restrict,
  title text not null,
  artist text,
  -- 試聴は YouTube（ページ内）、Amazon Music はリンクで開く。ホストはアプリで検証する
  youtube_url text check (youtube_url like 'https://%'),
  amazon_url text check (amazon_url like 'https://%'),
  start_seconds integer not null default 0 check (start_seconds >= 0), -- YouTube の試聴の開始位置
  -- 式場で流せるか（著作権の手続き）。src/app/bgm/schema.ts の ISUM と対応させる
  isum text not null default 'unknown' check (isum in ('unknown', 'registered', 'not_registered')),
  is_decided boolean not null default false,
  notes text,
  updated_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index bgm_songs_scene_id_idx on bgm_songs (scene_id);
-- 決定はシーンに1曲だけ
create unique index bgm_songs_one_decided_idx on bgm_songs (scene_id) where is_decided;

create trigger bgm_scenes_touch before insert or update on bgm_scenes
  for each row execute function touch();
create trigger bgm_songs_touch before insert or update on bgm_songs
  for each row execute function touch();

alter table bgm_scenes enable row level security;
alter table bgm_songs enable row level security;

create policy "members manage bgm_scenes" on bgm_scenes
  for all to authenticated using ((select is_member())) with check ((select is_member()));
create policy "members manage bgm_songs" on bgm_songs
  for all to authenticated using ((select is_member())) with check ((select is_member()));

revoke all on bgm_scenes, bgm_songs from anon;

-- 決定の切り替え（同じシーンの他の曲の決定を外して、この曲を決定にする）を1トランザクションで行う。
-- 2回の更新に分けると、途中で失敗したとき前の決定だけが外れるため。
-- 同時に別の曲を決定にした場合は、片方が部分ユニークインデックスで失敗するだけで決定は1曲のまま
-- security invoker: 呼び出したユーザーの権限で動くので RLS（is_member）がそのまま効く
create function decide_bgm_song(song_id uuid, decided boolean) returns void
language sql
security invoker
set search_path = ''
as $$
  update public.bgm_songs set is_decided = false
  where decided and is_decided and id <> song_id
    and scene_id = (select scene_id from public.bgm_songs where id = song_id);
  update public.bgm_songs set is_decided = decided where id = song_id;
$$;

revoke execute on function decide_bgm_song(uuid, boolean) from public, anon;
grant execute on function decide_bgm_song(uuid, boolean) to authenticated;

-- よくある披露宴の流れ（ムービーを含む）を初期値にする（画面から追加・変更・削除できる）
insert into bgm_scenes (name, sort_order) values
  ('迎賓', 10), ('オープニングムービー', 15), ('新郎新婦入場', 20), ('乾杯', 30), ('歓談', 40), ('ケーキ入刀', 50),
  ('中座（お色直し）', 60), ('プロフィールムービー', 65), ('再入場', 70), ('花束贈呈・手紙', 80), ('退場', 90),
  ('エンディングムービー', 95), ('送賓', 100);
