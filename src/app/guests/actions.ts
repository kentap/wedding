"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { decodeCsv, parseCsv } from "./csv";
import { planImport, rowsToGuests } from "./import";
import { bulkUpdateSchema, parseGuestForm } from "./schema";

export type FormState = { error?: string; message?: string };

export async function saveGuest(id: string | null, _: FormState, form: FormData): Promise<FormState> {
  // 「新しい世帯を作る」はゲストの検証が通ってから作成する
  const newHousehold = form.get("household_id") === "new";
  if (newHousehold) form.set("household_id", "");
  const parsed = parseGuestForm(form);
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const supabase = await createClient();
  if (newHousehold) {
    const name = String(form.get("new_household") ?? "").trim().slice(0, 100) || `${parsed.data.last_name}家`;
    const { data, error } = await supabase
      .from("households")
      .insert({ name, side: parsed.data.side })
      .select("id")
      .single();
    if (error) return { error: error.message };
    parsed.data.household_id = data.id;
  }
  const { error } = id
    ? await supabase.from("guests").update(parsed.data).eq("id", id)
    : await supabase.from("guests").insert(parsed.data);
  if (error) {
    if (newHousehold) await supabase.from("households").delete().eq("id", parsed.data.household_id!);
    return { error: error.message };
  }

  revalidatePath("/", "layout");
  redirect("/guests");
}

export async function deleteGuest(id: string) {
  const supabase = await createClient();
  const { error } = await supabase.from("guests").delete().eq("id", id);
  if (error) throw error;
  revalidatePath("/", "layout");
  redirect("/guests");
}

export async function bulkUpdateGuests(input: unknown) {
  const { ids, patch } = bulkUpdateSchema.parse(input);
  const supabase = await createClient();
  const { error } = await supabase.from("guests").update(patch).in("id", ids);
  if (error) throw error;
  revalidatePath("/", "layout");
}

// 全行を検証してから登録する。1行でも不正なら何も登録しない
// 「全件CSV」を編集して戻す使い方を想定し、登録済みの招待者はスキップする
export async function importGuests(_: FormState, form: FormData): Promise<FormState> {
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) return { error: "CSVファイルを選んでください" };
  if (file.size > 500_000) return { error: "ファイルが大きすぎます（500KBまで）" };
  const { rows, errors } = rowsToGuests(parseCsv(decodeCsv(await file.arrayBuffer())));
  if (rows.length > 1000) return { error: "一度に取り込めるのは1000行までです" };
  if (errors.length) return { error: errors.slice(0, 20).join("\n") + (errors.length > 20 ? `\nほか ${errors.length - 20} 件` : "") };

  const supabase = await createClient();
  const [guests, households] = await Promise.all([
    supabase.from("guests").select("last_name, first_name"),
    supabase.from("households").select("id, name, address"),
  ]);
  if (guests.error) return { error: guests.error.message };
  if (households.error) return { error: households.error.message };
  const plan = planImport(rows, { guests: guests.data, households: households.data });

  const ids = new Map<string, string>();
  if (plan.newHouseholds.size) {
    const entries = [...plan.newHouseholds];
    const { data, error } = await supabase.from("households").insert(entries.map(([, h]) => h)).select("id");
    if (error) return { error: error.message };
    entries.forEach(([key], i) => ids.set(key, data[i].id));
  }
  if (plan.guests.length) {
    const { error } = await supabase.from("guests").insert(
      plan.guests.map((g) => ({ ...g.guest, household_id: g.newHousehold ? ids.get(g.newHousehold)! : g.householdId })),
    );
    if (error) {
      if (ids.size) await supabase.from("households").delete().in("id", [...ids.values()]);
      return { error: error.message };
    }
  }

  revalidatePath("/", "layout");
  return {
    message: [
      `${plan.guests.length}人を登録しました（新しい世帯 ${ids.size}件）。`,
      plan.skipped.length ? `登録済みのためスキップ ${plan.skipped.length}人: ${plan.skipped.join("、")}` : "",
      ...plan.warnings,
    ].filter(Boolean).join("\n"),
  };
}
