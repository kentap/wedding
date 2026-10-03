"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { bulkUpdateSchema, parseGuestForm } from "./schema";

export type FormState = { error?: string };

export async function saveGuest(id: string | null, _: FormState, form: FormData): Promise<FormState> {
  const parsed = parseGuestForm(form);
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const supabase = await createClient();
  const { error } = id
    ? await supabase.from("guests").update(parsed.data).eq("id", id)
    : await supabase.from("guests").insert(parsed.data);
  if (error) return { error: error.message };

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
