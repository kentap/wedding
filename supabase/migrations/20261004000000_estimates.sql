-- 見積の版（式場の初期見積 → 再見積 → 最終）
create table estimates (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  issued_on date not null,
  notes text,
  updated_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table estimate_items (
  id uuid primary key default gen_random_uuid(),
  estimate_id uuid not null references estimates (id) on delete cascade,
  name text not null,
  unit_price integer not null, -- 円。値引きは負数
  quantity integer not null default 1 check (quantity >= 0),
  per_guest boolean not null default false, -- 招待者の予定人数で試算する項目
  updated_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index estimate_items_estimate_id_idx on estimate_items (estimate_id);

create trigger estimates_touch before insert or update on estimates
  for each row execute function touch();
create trigger estimate_items_touch before insert or update on estimate_items
  for each row execute function touch();

alter table estimates enable row level security;
alter table estimate_items enable row level security;

create policy "members manage estimates" on estimates
  for all to authenticated using ((select is_member())) with check ((select is_member()));

create policy "members manage estimate_items" on estimate_items
  for all to authenticated using ((select is_member())) with check ((select is_member()));

revoke all on estimates, estimate_items from anon;
