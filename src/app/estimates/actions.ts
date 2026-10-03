"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { parseEstimateForm, parseItemForm } from "./schema";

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
    supabase.from("estimate_items").select("category, name, unit_price, quantity, amount, per_guest, notes").eq("estimate_id", id),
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
