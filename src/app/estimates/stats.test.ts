import { expect, test } from "vitest";
import type { Estimate, EstimateItem } from "./schema";
import { diff, latestOf, previousOf, simulate, sum, trend } from "./stats";

const e = (id: string, issued_on: string, created_at = "2026-01-01T00:00:00Z") =>
  ({ id, title: id, issued_on, created_at }) as Estimate;
const i = (estimate_id: string, name: string, unit_price: number, quantity = 1, per_guest = false, category_id = "other", amount: number | null = null) =>
  ({ estimate_id, name, unit_price, quantity, per_guest, category_id, amount }) as EstimateItem;
const CATEGORIES = [
  { id: "food", name: "料理", sort_order: 1 }, { id: "attire", name: "衣装・美容", sort_order: 2 },
  { id: "flower", name: "装花", sort_order: 3 }, { id: "other", name: "その他", sort_order: 4 },
  { id: "discount", name: "割引", sort_order: 5 },
].map((c) => ({ ...c, is_discount: c.id === "discount" }));
// 割引のアイテムの明細（取得時に埋め込まれる category を付ける）
const off = (item: EstimateItem) => ({ ...item, category_id: "discount", category: { is_discount: true } });

test("trend orders versions and shows change from the first", () => {
  const items = [i("v1", "料理", 10000, 50), i("v2", "料理", 12000, 60), i("v2", "値引き", -50000)];
  const t = trend([e("v2", "2026-05-01"), e("v1", "2026-03-01")], items, CATEGORIES);
  expect(t.versions.map((v) => v.id)).toEqual(["v1", "v2"]);
  expect([t.initial, t.latest, t.change]).toEqual([500000, 670000, 170000]);
  expect(trend([], [], CATEGORIES).latest).toBe(0);
});

test("trend shows each category across versions, skipping empty ones", () => {
  const items = [
    i("v1", "料理", 10000, 50, true, "food"), i("v1", "ドレス", 300000, 1, false, "attire"),
    i("v2", "料理", 12000, 50, true, "food"), i("v2", "ドレス", 250000, 1, false, "attire"), i("v2", "装花", 80000, 1, false, "flower"),
  ];
  expect(trend([e("v1", "2026-03-01"), e("v2", "2026-05-01")], items, CATEGORIES).categories).toEqual([
    { id: "food", name: "料理", totals: [500000, 600000], change: 100000 },
    { id: "attire", name: "衣装・美容", totals: [300000, 250000], change: -50000 },
    { id: "flower", name: "装花", totals: [0, 80000], change: 80000 },
  ]);
});

test("versions issued the same day are ordered by creation", () => {
  const a = e("a", "2026-03-01", "2026-03-01T01:00:00Z");
  const b = e("b", "2026-03-01", "2026-03-01T02:00:00Z");
  expect(previousOf(b, [b, a])?.id).toBe("a");
  expect(previousOf(a, [a, b])).toBeUndefined();
  expect(latestOf([b, a])?.id).toBe("b");
});

test("a manually entered amount (e.g. 0 for a discount) overrides unit price x quantity", () => {
  const items = [i("x", "料理", 15000, 60, true), i("x", "ウェルカムドリンク", 1000, 60, true, "drink", 0)];
  expect(sum(items)).toBe(900000);
  expect(simulate(items, 72)).toBe(1080000);
});

test("discount items are entered as positive and subtracted from totals", () => {
  const items = [
    i("v1", "料理", 15000, 60, true),
    off(i("v1", "早割", 100000)),
    off(i("v1", "料理の人数割引", 1000, 60, true)),
    off(i("v1", "特典", 50000, 1, false, "discount", 30000)), // 金額の手入力も引く
  ];
  expect(sum(items)).toBe(900000 - 100000 - 60000 - 30000);
  expect(simulate(items, 72)).toBe(1080000 - 100000 - 72000 - 30000);
  const t = trend([e("v1", "2026-03-01")], items, CATEGORIES);
  expect(t.categories.find((c) => c.id === "discount")?.totals).toEqual([-190000]);
  expect(t.latest).toBe(710000);
});

test("simulate replaces per-guest quantities with the expected headcount", () => {
  const items = [i("x", "料理", 15000, 60, true), i("x", "会場費", 200000)];
  expect(sum(items)).toBe(1100000);
  expect(simulate(items, 72)).toBe(1280000);
});

test("diff reports changed, added and removed items only", () => {
  const d = diff([i("a", "料理", 10000, 50), i("a", "装花", 80000), i("a", "司会", 60000)], [i("b", "料理", 12000, 50), i("b", "司会", 60000), i("b", "映像", 50000)]);
  expect(d).toEqual([
    { name: "料理", before: 500000, after: 600000 },
    { name: "装花", before: 80000, after: null },
    { name: "映像", before: null, after: 50000 },
  ]);
});
