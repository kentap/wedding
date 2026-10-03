-- 割引のアイテム。ここに入れた明細は、金額をプラスで入力しても合計から引く
alter table estimate_categories add column is_discount boolean not null default false;

insert into estimate_categories (name, sort_order, is_discount) values ('割引', 110, true)
on conflict (name) do update set is_discount = true;
