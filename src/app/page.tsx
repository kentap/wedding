import { createClient } from "@/lib/supabase/server";
import type { Guest } from "./guests/constants";
import { summarize } from "./guests/stats";

export default async function Home() {
  const supabase = await createClient();
  const [guests, households] = await Promise.all([
    supabase.from("guests").select("*"),
    supabase.from("households").select("id", { count: "exact", head: true }),
  ]);
  const s = summarize((guests.data ?? []) as Guest[]);

  return (
    <main className="flex flex-col gap-4 p-4">
      <h1 className="font-display text-2xl">招待者サマリー</h1>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="声かけ対象" note="見送り除く" value={s.total} color="bg-balloon-red" />
        <Stat label="招待状" note="世帯数" value={households.count ?? 0} color="bg-balloon-blue" />
        <Stat label="出席の子ども" value={s.attendingChildren} color="bg-balloon-yellow" />
        <Stat label="アレルギーあり" note="出席者" value={s.attendingWithAllergies} color="bg-balloon-green" />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Breakdown title="声かけ" items={s.contact} />
        <Breakdown title="出席" items={s.attendance} />
        <Breakdown title="側" items={s.side} />
        <Breakdown title="関係性" items={s.relationship} />
      </div>
    </main>
  );
}

function Stat({ label, note, value, color }: { label: string; note?: string; value: number; color: string }) {
  return (
    <div className="card relative overflow-hidden">
      <span className={`absolute -top-3 -right-3 h-10 w-9 rounded-full opacity-80 ${color}`} />
      <div className="font-display text-4xl">{value}</div>
      <div className="text-sm font-bold">{label}</div>
      {note && <div className="text-xs text-muted">{note}</div>}
    </div>
  );
}

function Breakdown({ title, items }: { title: string; items: { label: string; count: number }[] }) {
  const max = Math.max(1, ...items.map((i) => i.count));
  return (
    <section className="card">
      <h2 className="mb-2 font-bold">{title}</h2>
      <ul className="flex flex-col gap-1.5 text-sm">
        {items.map((i) => (
          <li key={i.label} className="grid grid-cols-[7rem_1fr_2rem] items-center gap-2">
            <span>{i.label}</span>
            <span className="h-3 rounded-full bg-sky/50">
              <span className="block h-3 rounded-full bg-balloon-blue" style={{ width: `${(i.count / max) * 100}%` }} />
            </span>
            <b className="text-right">{i.count}</b>
          </li>
        ))}
      </ul>
    </section>
  );
}
