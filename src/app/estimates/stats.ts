import type { Category, Estimate, EstimateItem } from "./schema";

// 金額が手入力されていればそれを、なければ 単価×数量
export const listPrice = (i: EstimateItem) => i.unit_price * i.quantity;
// 入力どおりの金額（割引でもプラス）
export const value = (i: EstimateItem) => i.amount ?? listPrice(i);
// 割引のアイテムは合計から引く
const sign = (i: EstimateItem) => (i.category?.is_discount ? -1 : 1);
// 合計への寄与（割引ならマイナス）
export const amount = (i: EstimateItem) => sign(i) * value(i);
export const sum = (items: EstimateItem[]) => items.reduce((s, i) => s + amount(i), 0);

// 人数連動の項目だけ 単価×予定人数 に置き換えた合計（金額を手入力した項目はそのまま）
export const simulate = (items: EstimateItem[], expected: number) =>
  items.reduce((s, i) => s + (i.per_guest && i.amount === null ? sign(i) * i.unit_price * expected : amount(i)), 0);

const chronological = (a: Estimate, b: Estimate) =>
  a.issued_on.localeCompare(b.issued_on) || a.created_at.localeCompare(b.created_at);

// 版を古い順に並べ、合計と初期比、アイテム×版の小計を出す（categories は表示順）
export function trend(estimates: Estimate[], items: EstimateItem[], categories: Category[]) {
  const byEstimate = Object.groupBy(items, (i) => i.estimate_id);
  const versions = estimates.toSorted(chronological).map((e) => {
    const items = byEstimate[e.id] ?? [];
    return { ...e, items, total: sum(items) };
  });
  const initial = versions[0]?.total ?? 0;
  const latest = versions.at(-1)?.total ?? 0;
  // どの版でも 0 のアイテムは省く
  const rows = categories
    .map((c) => {
      const totals = versions.map((v) => sum(v.items.filter((i) => i.category_id === c.id)));
      return { id: c.id, name: c.name, totals, change: totals.at(-1)! - totals[0] };
    })
    .filter((c) => c.totals.some((t) => t !== 0));
  return { versions, categories: rows, initial, latest, change: latest - initial };
}

export const latestOf = (all: Estimate[]) => all.toSorted(chronological).at(-1);

// 1つ前の版
export const previousOf = (target: Estimate, all: Estimate[]) =>
  all.filter((e) => chronological(e, target) < 0).toSorted(chronological).at(-1);

// 項目名で突合し、金額が変わった明細だけ返す（なし = null）
export function diff(before: EstimateItem[], after: EstimateItem[]) {
  const total = (items: EstimateItem[]) => {
    const m = new Map<string, number>();
    for (const i of items) m.set(i.name, (m.get(i.name) ?? 0) + amount(i));
    return m;
  };
  const b = total(before);
  const a = total(after);
  return [...new Set([...b.keys(), ...a.keys()])]
    .map((name) => ({ name, before: b.get(name) ?? null, after: a.get(name) ?? null }))
    .filter((d) => d.before !== d.after);
}

export const yen = (n: number) => `${n.toLocaleString("ja-JP")}円`;
export const signedYen = (n: number) => `${n > 0 ? "+" : ""}${yen(n)}`;
