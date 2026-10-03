import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { deleteGuest } from "../actions";
import type { Guest, Household } from "../constants";
import { DeleteButton, GuestForm } from "../guest-form";

export default async function EditGuestPage({ params }: PageProps<"/guests/[id]">) {
  const { id } = await params;
  const supabase = await createClient();
  const [guest, households] = await Promise.all([
    supabase.from("guests").select("*").eq("id", id).maybeSingle(),
    supabase.from("households").select("*").order("name"),
  ]);
  if (!guest.data) notFound();
  const g = guest.data as Guest;

  return (
    <main className="flex flex-col gap-4 p-4">
      <h1 className="font-display text-2xl">
        {g.last_name} {g.first_name}
      </h1>
      <p className="text-xs text-muted">
        最終更新: {new Date(g.updated_at).toLocaleString("ja-JP")}（{g.updated_by ?? "-"}）
      </p>
      <GuestForm guest={g} households={(households.data ?? []) as Household[]} />
      <DeleteButton action={deleteGuest.bind(null, g.id)} />
    </main>
  );
}
