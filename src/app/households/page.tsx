import { createClient } from "@/lib/supabase/server";
import { INVITATION_METHOD, SIDE, type Household } from "../guests/constants";
import { DeleteButton } from "../guests/guest-form";
import { deleteHousehold, saveHousehold } from "./actions";

export default async function HouseholdsPage() {
  const supabase = await createClient();
  const [households, guests] = await Promise.all([
    supabase.from("households").select("*").order("name"),
    supabase.from("guests").select("household_id, last_name, first_name"),
  ]);
  const members = Object.groupBy(guests.data ?? [], (g) => g.household_id ?? "");

  return (
    <main className="flex flex-col gap-4 p-4">
      <h1 className="font-display text-2xl">世帯 <span className="text-base text-muted">招待状の宛先単位</span></h1>
      <p className="text-sm text-muted">招待状 {households.data?.length ?? 0} 通。ゲストの紐付けは招待者の編集画面で行います。</p>
      {[...((households.data ?? []) as Household[]), null].map((h) => (
        <div key={h?.id ?? "new"} className={`card flex flex-col gap-3 ${h ? "" : "border-dashed"}`}>
          {!h && <h2 className="font-bold">＋ 新しい世帯</h2>}
          <form action={saveHousehold.bind(null, h?.id ?? null)} className="grid grid-cols-2 items-end gap-2 sm:grid-cols-4">
            <Field name="name" label="世帯名" value={h?.name} required />
            <label className="label">
              側
              <select name="side" defaultValue={h?.side} className="input">
                {Object.entries(SIDE).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </label>
            <Field name="postal_code" label="郵便番号" value={h?.postal_code} />
            <Field name="address" label="住所" value={h?.address} wide />
            <label className="label">
              送付方法
              <select name="invitation_method" defaultValue={h?.invitation_method ?? ""} className="input">
                <option value="">未定</option>
                {Object.entries(INVITATION_METHOD).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </label>
            <Field name="notes" label="メモ" value={h?.notes} />
            <button className="btn bg-balloon-blue">{h ? "保存" : "追加"}</button>
          </form>
          {h && (
            <div className="flex items-center justify-between gap-3 text-sm text-muted">
              <span>
                🏠 {members[h.id]?.map((g) => `${g.last_name} ${g.first_name}`).join("、") || "メンバーなし"}
              </span>
              <DeleteButton action={deleteHousehold.bind(null, h.id)} />
            </div>
          )}
        </div>
      ))}
    </main>
  );
}

function Field({ name, label, value, required, wide }: {
  name: string; label: string; value?: string | null; required?: boolean; wide?: boolean;
}) {
  return (
    <label className={`label ${wide ? "col-span-2" : ""}`}>
      {label}
      <input name={name} defaultValue={value ?? ""} required={required} className="input" />
    </label>
  );
}
