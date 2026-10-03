import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import type { Guest, Household } from "./constants";
import { GuestsTable } from "./guests-table";
import { GuestSummary } from "./summary";

export default async function GuestsPage() {
  const supabase = await createClient();
  const [guests, households] = await Promise.all([
    supabase.from("guests").select("*").order("created_at"),
    supabase.from("households").select("*").order("name"),
  ]);

  return (
    <main className="flex flex-col gap-4 p-4">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="font-display text-2xl">招待者</h1>
        <Link href="/guests/new" className="btn bg-balloon-red">
          ＋ 追加
        </Link>
        <Link href="/guests/import" className="text-sm text-muted underline">CSVインポート</Link>
        {/* CSV ダウンロードはルートハンドラなので Link ではなく a */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a href="/guests/export" className="text-sm text-muted underline">全件CSV</a>
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a href="/guests/export?attending=1" className="text-sm text-muted underline">出席者CSV</a>
      </div>
      <GuestSummary guests={(guests.data ?? []) as Guest[]} householdCount={households.data?.length ?? 0} />
      <GuestsTable
        guests={(guests.data ?? []) as Guest[]}
        households={(households.data ?? []) as Household[]}
      />
    </main>
  );
}
