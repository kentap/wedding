import { expect, test } from "vitest";
import { itemSchema, parseItemRows } from "./schema";

test("amount is null when blank (auto) and keeps an explicit 0", () => {
  const base = { category: "food", name: "x", unit_price: "100", quantity: "2", per_guest: false, notes: "" };
  expect(itemSchema.parse({ ...base, amount: "" }).amount).toBeNull();
  expect(itemSchema.parse({ ...base, amount: "0" }).amount).toBe(0);
  expect(itemSchema.parse({ ...base, amount: " 500 " }).amount).toBe(500);
  expect(itemSchema.safeParse({ ...base, amount: "abc" }).success).toBe(false);
});

const rows = (...rs: [string, string, string, string, string, string, boolean][]) => {
  const f = new FormData();
  rs.forEach(([category, name, unit_price, quantity, amount, notes, perGuest], n) => {
    Object.entries({ category, name, unit_price, quantity, amount, notes }).forEach(([k, v]) => f.append(k, v));
    if (perGuest) f.append("per_guest", String(n));
  });
  return parseItemRows(f);
};

test("parseItemRows reads each row, skips blank rows and maps checkboxes by row", () => {
  const { items, errors } = rows(
    ["food", "フレンチ A", "15000", "60", "", "", true],
    ["other", "", "", "1", "", "", false],
    ["drink", "ウェルカムドリンク", "1000", "60", "0", "サービス", false],
  );
  expect(errors).toEqual([]);
  expect(items).toEqual([
    { category: "food", name: "フレンチ A", unit_price: 15000, quantity: 60, amount: null, notes: null, per_guest: true },
    { category: "drink", name: "ウェルカムドリンク", unit_price: 1000, quantity: 60, amount: 0, notes: "サービス", per_guest: false },
  ]);
});

test("parseItemRows reports problems with row numbers", () => {
  expect(rows(["food", "料理", "", "1", "", "", false], ["food", "", "5000", "1", "", "", false], ["food", "x", "1", "-1", "", "", false]).errors).toEqual([
    "1行目: 単価を入力してください",
    "2行目: 詳細は必須です",
    "3行目: 「数量」の値が不正です",
  ]);
});

test("parseItemRows accepts a single filled row among blank ones", () => {
  const { items, errors } = rows(["food", "", "", "1", "", "", false], ["venue", "会場費", "300000", "1", "", "", false], ["other", "", "", "1", "", "", false]);
  expect(errors).toEqual([]);
  expect(items.map((i) => i.name)).toEqual(["会場費"]);
});
