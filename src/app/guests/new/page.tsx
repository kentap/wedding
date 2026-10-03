import { createClient } from "@/lib/supabase/server";
import type { Household } from "../constants";
import { GuestForm } from "../guest-form";

export default async function NewGuestPage() {
  const supabase = await createClient();
  const { data } = await supabase.from("households").select("*").order("name");
  return (
    <main className="flex flex-col gap-4 p-4">
      <h1 className="font-display text-2xl">招待者を追加</h1>
      <GuestForm households={(data ?? []) as Household[]} />
    </main>
  );
}
