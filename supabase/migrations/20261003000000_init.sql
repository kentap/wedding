-- GraphQL は使わないので攻撃面を減らす
drop extension if exists pg_graphql;

create table members (
  email text primary key,
  created_at timestamptz not null default now()
);

create table households (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  side text not null check (side in ('groom', 'bride', 'both')),
  postal_code text,
  address text,
  invitation_method text check (invitation_method in ('hand', 'mail', 'web')),
  notes text,
  updated_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table guests (
  id uuid primary key default gen_random_uuid(),
  household_id uuid references households (id) on delete set null,
  last_name text not null,
  first_name text not null default '',
  last_name_kana text,
  first_name_kana text,
  honorific text not null default '様' check (honorific in ('様', 'くん', 'ちゃん')),
  side text not null check (side in ('groom', 'bride', 'both')),
  relationship_category text not null check (relationship_category in ('family', 'friend', 'boss', 'colleague', 'teacher', 'other')),
  relationship_detail text,
  group_tag text,
  priority text not null default 'must' check (priority in ('must', 'want', 'maybe')),
  contact_status text not null default 'candidate' check (contact_status in ('candidate', 'asked', 'agreed', 'invited', 'replied', 'skipped')),
  attendance text not null default 'unknown' check (attendance in ('unknown', 'yes', 'no')),
  is_child boolean not null default false,
  allergies text,
  notes text,
  updated_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index guests_household_id_idx on guests (household_id);

-- updated_at / updated_by はサーバー側で必ず埋める
create function touch() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  new.updated_by := auth.jwt() ->> 'email';
  return new;
end;
$$;

create trigger households_touch before insert or update on households
  for each row execute function touch();
create trigger guests_touch before insert or update on guests
  for each row execute function touch();

-- security definer: RLS 下の members を参照するため
create function is_member() returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.members where email = auth.jwt() ->> 'email'
  );
$$;

revoke execute on function is_member() from public, anon;

alter table members enable row level security;
alter table households enable row level security;
alter table guests enable row level security;

-- members はアプリから変更しない（seed / SQL Editor で管理）
create policy "members can read members" on members
  for select to authenticated using ((select is_member()));

create policy "members manage households" on households
  for all to authenticated using ((select is_member())) with check ((select is_member()));

create policy "members manage guests" on guests
  for all to authenticated using ((select is_member())) with check ((select is_member()));

revoke all on members, households, guests from anon;
