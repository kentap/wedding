-- 見積のアイテム（カテゴリ）を画面から追加・編集・削除できるよう、固定の check 制約からテーブルに移す
create table estimate_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  sort_order integer not null default 0,
  updated_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger estimate_categories_touch before insert or update on estimate_categories
  for each row execute function touch();

alter table estimate_categories enable row level security;

create policy "members manage estimate_categories" on estimate_categories
  for all to authenticated using ((select is_member())) with check ((select is_member()));

revoke all on estimate_categories from anon;

-- これまでの固定の選択肢をそのまま初期値にする
insert into estimate_categories (name, sort_order) values
  ('会場・挙式', 10), ('料理', 20), ('飲物', 30), ('衣装・美容', 40), ('写真・映像', 50),
  ('装花', 60), ('引出物・ギフト', 70), ('演出・アイテム', 80), ('サービス料・税', 90), ('その他', 100);

-- 明細は id で参照する。使われているアイテムは削除できない（明細を消さないため）
alter table estimate_items add column category_id uuid references estimate_categories (id) on delete restrict;

-- 移行で明細の updated_by / updated_at を書き換えないよう、touch トリガーを止めて埋める
alter table estimate_items disable trigger estimate_items_touch;
update estimate_items i set category_id = c.id
from (values
  ('venue', '会場・挙式'), ('food', '料理'), ('drink', '飲物'), ('attire', '衣装・美容'), ('photo', '写真・映像'),
  ('flower', '装花'), ('gift', '引出物・ギフト'), ('production', '演出・アイテム'), ('fee', 'サービス料・税'), ('other', 'その他')
) as m (key, label)
join estimate_categories c on c.name = m.label
where i.category = m.key;
alter table estimate_items enable trigger estimate_items_touch;

alter table estimate_items alter column category_id set not null;
alter table estimate_items drop column category;
create index estimate_items_category_id_idx on estimate_items (category_id);
