"use client";

import { useActionState } from "react";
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
      {select("household_id", "世帯", {
        "": "なし",
        ...Object.fromEntries(households.map((h) => [h.id, h.name])),
      })}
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

export function DeleteButton({ action }: { action: () => Promise<void> }) {
  return (
    <form action={action} onSubmit={(e) => !confirm("削除しますか？") && e.preventDefault()}>
      <button className="text-sm text-balloon-red underline">削除</button>
    </form>
  );
}
