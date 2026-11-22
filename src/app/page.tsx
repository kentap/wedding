import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { ITEM_TOTAL_COLUMNS, type Estimate, type EstimateItem } from "./estimates/schema";
import { trend, yen } from "./estimates/stats";
import type { Guest } from "./guests/constants";
import { summarize } from "./guests/stats";

export default async function Home() {
  const supabase = await createClient();
  const [guests, estimates, items, scenes, decided] = await Promise.all([
    supabase.from("guests").select("*"),
    supabase.from("estimates").select("*"),
    supabase.from("estimate_items").select(ITEM_TOTAL_COLUMNS),
    supabase.from("bgm_scenes").select("id", { count: "exact", head: true }),
    supabase.from("bgm_songs").select("scene_id").eq("is_decided", true),
  ]);
  const s = summarize((guests.data ?? []) as Guest[]);
  const t = trend((estimates.data ?? []) as Estimate[], (items.data ?? []) as unknown as EstimateItem[], []);

  return (
    <main className="flex flex-col gap-4 p-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <Entry href="/guests" title="招待者管理" value={`${s.total}人`} note="声かけ対象（見送り除く）" color="bg-balloon-red" />
        <Entry href="/estimates" title="見積管理" value={yen(t.latest)} note="最新の見積" color="bg-balloon-pink" />
        <Entry href="/bgm" title="BGM" value={`${new Set(decided.data?.map((s) => s.scene_id)).size} / ${scenes.count ?? 0}`} note="決定したシーン" color="bg-balloon-purple" />
      </div>
    </main>
  );
}

function Entry({ href, title, value, note, color }: { href: string; title: string; value: string; note: string; color: string }) {
  return (
    <Link href={href} className="card relative flex items-center justify-between gap-3 overflow-hidden hover:bg-white">
      <span className={`absolute -top-3 -left-3 h-10 w-9 rounded-full opacity-80 ${color}`} />
      <span>
        <span className="block font-display text-xl">{title}</span>
        <span className="block text-sm text-muted">{note} <b className="text-ink">{value}</b></span>
      </span>
      <span className="font-display text-2xl text-muted">→</span>
    </Link>
  );
}
