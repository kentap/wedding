"use client";

import { useActionState, useState } from "react";
import { saveGuest } from "./actions";
import {
  ATTENDANCE,
  CONTACT_STATUS,
  HONORIFIC,
  PRIORITY,
  RELATIONSHIP,
  SIDE,
  type Guest,
  type Household,
} from "./constants";

export function GuestForm({ guest, households }: { guest?: Guest; households: Household[] }) {
  const [state, action, pending] = useActionState(saveGuest.bind(null, guest?.id ?? null), {});
  const [householdId, setHouseholdId] = useState(guest?.household_id ?? "");
  const text = (name: keyof Guest, label: string, required = false) => (
    <label className="label">
      {label}
      <input
        name={name}
        defaultValue={(guest?.[name] as string | null) ?? ""}
        required={required}
        className="input"
      />
    </label>
  );
  const select = (name: keyof Guest, label: string, options: Record<string, string>) => (
    <label className="label">
      {label}
      <select name={name} defaultValue={(guest?.[name] as string) ?? undefined} className="input">
        {Object.entries(options).map(([v, l]) => (
          <option key={v} value={v}>{l}</option>
        ))}
      </select>
    </label>
  );

  return (
    <form action={action} className="card grid max-w-2xl grid-cols-1 gap-3 sm:grid-cols-2">
      {text("last_name", "姓", true)}
      {text("first_name", "名")}
      {text("last_name_kana", "せい")}
      {text("first_name_kana", "めい")}
      {select("honorific", "敬称", Object.fromEntries(HONORIFIC.map((h) => [h, h])))}
      {select("side", "側", SIDE)}
      {select("relationship_category", "関係性", RELATIONSHIP)}
      {text("relationship_detail", "関係の詳細（例: 叔父、大学ゼミ同期）")}
      {text("group_tag", "グループ（例: 大学サークル）")}
      <label className="label">
        世帯
        <select name="household_id" value={householdId} onChange={(e) => setHouseholdId(e.target.value)} className="input">
          <option value="">なし</option>
          {households.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}
          <option value="new">＋ 新しい世帯を作る</option>
        </select>
      </label>
      {householdId === "new" && (
        <label className="label">
          新しい世帯名（空欄なら「姓＋家」）
          <input name="new_household" maxLength={100} placeholder="山田家" className="input" />
        </label>
      )}
      {select("priority", "優先度", PRIORITY)}
      {select("contact_status", "声かけ", CONTACT_STATUS)}
      {select("attendance", "出席", ATTENDANCE)}
      {text("allergies", "アレルギー")}
      <label className="flex items-center gap-2 font-bold text-muted">
        <input type="checkbox" name="is_child" className="h-5 w-5" defaultChecked={guest?.is_child} />
        子ども
      </label>
      <label className="label sm:col-span-2">
        メモ
        <textarea name="notes" defaultValue={guest?.notes ?? ""} rows={3} className="input" />
      </label>
      {state.error && <p className="text-red-600 sm:col-span-2">{state.error}</p>}
      <button disabled={pending} className="btn bg-balloon-red sm:col-span-2">
        保存
      </button>
    </form>
  );
}

export function DeleteButton({ action, label = "削除", message = "削除しますか？" }: {
  action: () => Promise<void>; label?: string; message?: string;
}) {
  return (
    <form action={action} onSubmit={(e) => !confirm(message) && e.preventDefault()}>
      <button className="text-sm text-balloon-red underline">{label}</button>
    </form>
  );
}
