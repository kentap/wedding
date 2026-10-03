"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { INVITATION_METHOD, SIDE } from "../guests/constants";
import { formToObject, keys, optional } from "../guests/schema";

const householdSchema = z.object({
  name: z.string().trim().min(1).max(100),
  side: z.enum(keys(SIDE)),
  postal_code: optional,
  address: optional,
  invitation_method: z.string().transform((v) => v || null).pipe(z.enum(keys(INVITATION_METHOD)).nullable()),
  notes: optional,
});

export async function saveHousehold(id: string | null, form: FormData) {
  const data = householdSchema.parse(formToObject(householdSchema.shape, form));
  const supabase = await createClient();
  const { error } = id
    ? await supabase.from("households").update(data).eq("id", id)
    : await supabase.from("households").insert(data);
  if (error) throw error;
  revalidatePath("/", "layout");
}

export async function deleteHousehold(id: string) {
  const supabase = await createClient();
  const { error } = await supabase.from("households").delete().eq("id", id);
  if (error) throw error;
  revalidatePath("/", "layout");
}
