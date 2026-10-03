-- 明細を見積書の列（アイテム・詳細・単価・数量・金額・備考）に合わせる
-- category（アイテム）は src/app/estimates/schema.ts の CATEGORY と対応させる。name は「詳細」として表示
alter table estimate_items add column category text not null default 'other'
  check (category in ('venue', 'food', 'drink', 'attire', 'photo', 'flower', 'gift', 'production', 'fee', 'other'));
alter table estimate_items add column notes text;
-- 金額の手入力（サービス・割引で 0 円など）。null なら 単価×数量
alter table estimate_items add column amount integer;
