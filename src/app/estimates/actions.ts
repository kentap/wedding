"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import type { FormState } from "../guests/actions";
import { formToObject } from "../guests/schema";
import { categorySchema, parseEstimateForm, parseItemForm, parseItemRows } from "./schema";

const uuid = z.uuid();

export async function saveEstimate(id: string | null, form: FormData) {
  const data = parseEstimateForm(form);
  const supabase = await createClient();
  if (id) {
    const { error } = await supabase.from("estimates").update(data).eq("id", uuid.parse(id));
    if (error) throw error;
    revalidatePath("/estimates", "layout");
    return;
  }
  const { data: created, error } = await supabase.from("estimates").insert(data).select("id").single();
  if (error) throw error;
  revalidatePath("/estimates", "layout");
  redirect(`/estimates/${created.id}`);
}

export async function deleteEstimate(id: string) {
  const supabase = await createClient();
  const { error } = await supabase.from("estimates").delete().eq("id", uuid.parse(id));
  if (error) throw error;
  revalidatePath("/estimates", "layout");
  redirect("/estimates");
}

// 再見積の入力用に、明細ごと複製した新しい版を作る
export async function duplicateEstimate(id: string) {
  const supabase = await createClient();
  const [src, items, count] = await Promise.all([
    supabase.from("estimates").select("notes").eq("id", uuid.parse(id)).single(),
    supabase.from("estimate_items").select("category_id, name, unit_price, quantity, amount, per_guest, notes").eq("estimate_id", id),
    supabase.from("estimates").select("id", { count: "exact", head: true }),
  ]);
  if (src.error) throw src.error;
  if (items.error) throw items.error;

  const issued_on = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Tokyo" });
  const { data: created, error } = await supabase
    .from("estimates")
    .insert({ ...src.data, title: `第${(count.count ?? 0) + 1}版`, issued_on })
    .select("id")
    .single();
  if (error) throw error;
  if (items.data.length) {
    const { error } = await supabase
      .from("estimate_items")
      .insert(items.data.map((i) => ({ ...i, estimate_id: created.id })));
    if (error) {
      await supabase.from("estimates").delete().eq("id", created.id);
      throw error;
    }
  }
  revalidatePath("/estimates", "layout");
  redirect(`/estimates/${created.id}`);
}

export async function saveItem(estimateId: string, id: string | null, form: FormData) {
  const data = parseItemForm(form);
  const supabase = await createClient();
  const { error } = id
    ? await supabase.from("estimate_items").update(data).eq("id", uuid.parse(id))
    : await supabase.from("estimate_items").insert({ ...data, estimate_id: uuid.parse(estimateId) });
  if (error) throw error;
  revalidatePath("/estimates", "layout");
}

export async function deleteItem(id: string) {
  const supabase = await createClient();
  const { error } = await supabase.from("estimate_items").delete().eq("id", uuid.parse(id));
  if (error) throw error;
  revalidatePath("/estimates", "layout");
}

// 複数行の明細をまとめて追加する。1行でも不正なら何も登録しない
export async function addItems(estimateId: string, form: FormData): Promise<FormState> {
  if (form.getAll("name").length > 100) return { error: "一度に追加できるのは100行までです" };
  const { items, errors } = parseItemRows(form);
  if (errors.length) return { error: errors.join("\n") };
  if (!items.length) return { error: "追加する明細を入力してください" };

  const supabase = await createClient();
  const id = uuid.parse(estimateId);
  const { error } = await supabase.from("estimate_items").insert(items.map((i) => ({ ...i, estimate_id: id })));
  if (error) return { error: error.message };
  revalidatePath("/estimates", "layout");
  return { message: `${items.length}件の明細を追加しました。` };
}

export async function saveCategory(id: string | null, _: FormState, form: FormData): Promise<FormState> {
  const parsed = categorySchema.safeParse(formToObject(categorySchema.shape, form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const supabase = await createClient();
  const { error } = id
    ? await supabase.from("estimate_categories").update(parsed.data).eq("id", uuid.parse(id))
    : await supabase.from("estimate_categories").insert(parsed.data);
  if (error?.code === "23505") return { error: `「${parsed.data.name}」は既にあります` };
  if (error) return { error: error.message };
  revalidatePath("/estimates", "layout");
  return {};
}

// 明細が使っているアイテムは DB の外部キー（on delete restrict）で削除できない
export async function deleteCategory(id: string) {
  const supabase = await createClient();
  const { error } = await supabase.from("estimate_categories").delete().eq("id", uuid.parse(id));
  if (error) throw new Error(error.code === "23503" ? "明細で使われているアイテムは削除できません" : error.message);
  revalidatePath("/estimates", "layout");
}
