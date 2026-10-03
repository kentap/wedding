import { z } from "zod";
import { formToObject, optional } from "../guests/schema";

// 見積のアイテム（カテゴリ）。画面から追加・編集・削除する。表示は sort_order 順
export type Category = { id: string; name: string; sort_order: number; is_discount: boolean };

// 明細の列: アイテム・詳細・単価・数量・金額・備考・人数連動・操作（ページとクライアント部品で共有）
export const ROW = "grid grid-cols-2 items-center gap-2 sm:grid-cols-[8.5rem_1fr_7rem_4.5rem_7rem_1fr_4.5rem_auto]";

export type Estimate = {
  id: string;
  title: string;
  issued_on: string;
  notes: string | null;
  created_at: string;
  updated_by: string | null;
  updated_at: string;
};

export type EstimateItem = {
  id: string;
  estimate_id: string;
  category_id: string;
  name: string;
  unit_price: number;
  quantity: number;
  amount: number | null;
  per_guest: boolean;
  notes: string | null;
  // 割引のアイテムなら合計から引く（明細の取得時に estimate_categories から埋め込む）
  category?: { is_discount: boolean } | null;
};

// 合計の計算に要る列。amount（手入力の金額）が抜けると単価×数量で数えてしまうので、合計を出す画面はこれで取得する
export const ITEM_TOTAL_COLUMNS = "estimate_id, category_id, unit_price, quantity, amount, category:estimate_categories(is_discount)";
// 明細の画面用（全列＋割引かどうか）
export const ITEM_COLUMNS = "*, category:estimate_categories(is_discount)";
export const CATEGORY_COLUMNS = "id, name, sort_order, is_discount";

export const estimateSchema = z.object({
  title: z.string().trim().min(1, "版の名前は必須です").max(100),
  issued_on: z.iso.date(),
  notes: optional,
});

// 整数で範囲内か。メッセージは複数行の追加でそのまま行ごとのエラーに使う
const int = (label: string, min: number, max: number) => {
  const error = `「${label}」の値が不正です`;
  return z.coerce.number({ error }).int({ error }).min(min, { error }).max(max, { error });
};
// 金額は int4 の範囲内に収め、桁の打ち間違いも弾く
const YEN = 100_000_000;

export const categorySchema = z.object({
  name: z.string().trim().min(1, "アイテム名は必須です").max(50),
  sort_order: int("並び順", 0, 10_000),
  is_discount: z.boolean(),
});

export const itemSchema = z.object({
  category_id: z.uuid({ error: "「アイテム」を選んでください" }),
  name: z.string().trim().min(1, "詳細は必須です").max(200),
  unit_price: int("単価", -YEN, YEN),
  quantity: int("数量", 0, 10_000),
  // 空欄なら自動計算（単価×数量）
  amount: z.preprocess((v) => String(v ?? "").trim() || null, int("金額", -YEN, YEN).nullable()),
  per_guest: z.boolean(),
  notes: optional,
});

export const parseEstimateForm = (form: FormData) =>
  estimateSchema.parse(formToObject(estimateSchema.shape, form));

export const parseItemForm = (form: FormData) =>
  itemSchema.parse({ ...formToObject(itemSchema.shape, form), per_guest: form.get("per_guest") === "on" });

// 複数行の明細フォーム（同名の入力欄が行数分並ぶ）を読む。詳細と単価が空の行は無視
// 人数連動のチェックボックスはチェックされた行の番号だけが送られる
export function parseItemRows(form: FormData) {
  const fields = Object.keys(itemSchema.shape);
  const cols = Object.fromEntries(fields.map((f) => [f, form.getAll(f).map(String)]));
  const checked = new Set(form.getAll("per_guest").map(String));
  const items: z.infer<typeof itemSchema>[] = [];
  const errors: string[] = [];
  cols.name.forEach((name, n) => {
    const unit = cols.unit_price[n]?.trim() ?? "";
    if (!name.trim() && !unit) return;
    if (!unit) return void errors.push(`${n + 1}行目: 単価を入力してください`);
    const parsed = itemSchema.safeParse({
      ...Object.fromEntries(fields.map((f) => [f, cols[f][n] ?? ""])),
      per_guest: checked.has(String(n)),
    });
    if (parsed.success) items.push(parsed.data);
    else errors.push(`${n + 1}行目: ${parsed.error.issues[0].message}`);
  });
  return { items, errors };
}

export const parseCategoryForm = (form: FormData) =>
  categorySchema.safeParse({ ...formToObject(categorySchema.shape, form), is_discount: form.get("is_discount") === "on" });
