import { z } from "zod";
import { formToObject, keys, optional } from "../guests/schema";

// DB の check 制約と対応させる（supabase/migrations/*_estimate_item_category.sql）。表示もこの順
export const CATEGORY = {
  venue: "会場・挙式",
  food: "料理",
  drink: "飲物",
  attire: "衣装・美容",
  photo: "写真・映像",
  flower: "装花",
  gift: "引出物・ギフト",
  production: "演出・アイテム",
  fee: "サービス料・税",
  other: "その他",
} as const;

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
  category: keyof typeof CATEGORY;
  name: string;
  unit_price: number;
  quantity: number;
  amount: number | null;
  per_guest: boolean;
  notes: string | null;
};

export const estimateSchema = z.object({
  title: z.string().trim().min(1, "版の名前は必須です").max(100),
  issued_on: z.iso.date(),
  notes: optional,
});

// int4 の範囲内に収め、桁の打ち間違いも弾く
const yen = z.coerce.number().int().min(-100_000_000).max(100_000_000);

export const itemSchema = z.object({
  category: z.enum(keys(CATEGORY)),
  name: z.string().trim().min(1, "詳細は必須です").max(200),
  unit_price: yen,
  quantity: z.coerce.number().int().min(0).max(10_000),
  // 空欄なら自動計算（単価×数量）
  amount: z.preprocess((v) => String(v ?? "").trim() || null, yen.nullable()),
  per_guest: z.boolean(),
  notes: optional,
});

export const parseEstimateForm = (form: FormData) =>
  estimateSchema.parse(formToObject(estimateSchema.shape, form));

export const parseItemForm = (form: FormData) =>
  itemSchema.parse({ ...formToObject(itemSchema.shape, form), per_guest: form.get("per_guest") === "on" });
