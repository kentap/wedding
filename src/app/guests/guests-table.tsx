"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { bulkUpdateGuests } from "./actions";
import {
  ATTENDANCE,
  CONTACT_STATUS,
  PRIORITY,
  RELATIONSHIP,
  SIDE,
  type Guest,
  type Household,
} from "./constants";

const FILTERS: ["side" | "relationship_category" | "priority" | "contact_status" | "attendance", string, Record<string, string>][] = [
  ["side", "側", SIDE],
  ["relationship_category", "関係性", RELATIONSHIP],
  ["priority", "優先度", PRIORITY],
  ["contact_status", "声かけ", CONTACT_STATUS],
  ["attendance", "出席", ATTENDANCE],
];
type SortKey = "created" | "kana" | "household" | "group";

export function GuestsTable({ guests, households }: { guests: Guest[]; households: Household[] }) {
  const [filters, setFilters] = useState<Partial<Record<(typeof FILTERS)[number][0], string>>>({});
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<SortKey>("created");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [pending, startTransition] = useTransition();
  const householdName = new Map(households.map((h) => [h.id, h.name]));

  // 100名規模なので毎レンダー計算で十分
  const kw = q.trim();
  const sortKey: Record<SortKey, (g: Guest) => string> = {
    created: () => "",
    kana: (g) => `${g.last_name_kana ?? g.last_name}${g.first_name_kana ?? g.first_name}`,
    household: (g) => (g.household_id ? householdName.get(g.household_id) ?? "" : "\uffff"),
    group: (g) => g.group_tag ?? "\uffff",
  };
  const rows = guests
    .filter(
      (g) =>
        FILTERS.every(([k]) => !filters[k] || g[k] === filters[k]) &&
        (!kw ||
          [g.last_name, g.first_name, g.last_name_kana, g.first_name_kana, g.relationship_detail, g.group_tag, g.notes]
            .some((v) => v?.includes(kw))),
    )
    .toSorted((a, b) => sortKey[sort](a).localeCompare(sortKey[sort](b), "ja"));

  const update = (ids: string[], patch: Record<string, string>) =>
    startTransition(() => bulkUpdateGuests({ ids, patch }));

  const toggle = (id: string) =>
    setSelected((s) => {
      const next = new Set(s);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  const allSelected = rows.length > 0 && rows.every((g) => selected.has(g.id));
  const toggleAll = () => setSelected(allSelected ? new Set() : new Set(rows.map((g) => g.id)));

  const statusSelects = (g: Guest) => (
    <>
      <StatusSelect value={g.priority} options={PRIORITY} onChange={(v) => update([g.id], { priority: v })} />
      <StatusSelect value={g.contact_status} options={CONTACT_STATUS} onChange={(v) => update([g.id], { contact_status: v })} />
      <StatusSelect value={g.attendance} options={ATTENDANCE} onChange={(v) => update([g.id], { attendance: v })} />
    </>
  );
  const name = (g: Guest) => (
    <Link href={`/guests/${g.id}`} className="font-bold underline decoration-line decoration-2 underline-offset-4">
      {g.last_name} {g.first_name}
      {g.is_child && <span className="ml-1 rounded-full bg-balloon-yellow px-1.5 text-xs">子</span>}
    </Link>
  );
  const relation = (g: Guest) => (
    <>
      {RELATIONSHIP[g.relationship_category]}
      {g.relationship_detail && <span className="text-muted">（{g.relationship_detail}）</span>}
    </>
  );

  return (
    <div className={`flex flex-col gap-3 ${pending ? "opacity-60" : ""}`}>
      <div className="card grid grid-cols-2 gap-2 text-sm sm:flex sm:flex-wrap">
        <input
          placeholder="🔍 名前・関係・グループ・メモ"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          className="input col-span-2 sm:w-64"
        />
        {FILTERS.map(([k, label, options]) => (
          <select
            key={k}
            value={filters[k] ?? ""}
            onChange={(e) => setFilters({ ...filters, [k]: e.target.value })}
            className="input sm:w-auto"
          >
            <option value="">{label}: すべて</option>
            {Object.entries(options).map(([v, l]) => (
              <option key={v} value={v}>{l}</option>
            ))}
          </select>
        ))}
        <select value={sort} onChange={(e) => setSort(e.target.value as SortKey)} className="input sm:w-auto">
          <option value="created">登録順</option>
          <option value="kana">かな順</option>
          <option value="household">世帯順</option>
          <option value="group">グループ順</option>
        </select>
        <label className="flex items-center gap-2 self-center sm:hidden">
          <input
            type="checkbox"
            checked={allSelected}
            onChange={toggleAll}
          />
          全選択
        </label>
        <span className="self-center text-right text-muted sm:ml-auto">{rows.length} / {guests.length} 名</span>
      </div>

      {selected.size > 0 && (
        <div className="sticky top-2 z-10 flex flex-wrap items-center gap-2 rounded-2xl bg-balloon-yellow p-3 text-sm font-bold shadow">
          {selected.size} 名を選択中:
          <StatusSelect label="声かけを変更" options={CONTACT_STATUS} onChange={(v) => update([...selected], { contact_status: v })} />
          <StatusSelect label="出席を変更" options={ATTENDANCE} onChange={(v) => update([...selected], { attendance: v })} />
          <button onClick={() => setSelected(new Set())} className="underline">選択解除</button>
        </div>
      )}

      {/* スマホ: カード */}
      <ul className="flex flex-col gap-2 sm:hidden">
        {rows.map((g) => (
          <li key={g.id} className="card flex gap-3 p-3">
            <input type="checkbox" checked={selected.has(g.id)} onChange={() => toggle(g.id)} className="mt-1 h-5 w-5" />
            <div className="flex flex-1 flex-col gap-1.5">
              <div className="flex items-baseline justify-between gap-2">
                {name(g)}
                <span className="text-xs text-muted">{SIDE[g.side]}</span>
              </div>
              <div className="text-sm">
                {relation(g)}
                {g.group_tag && <span className="ml-2 text-muted">#{g.group_tag}</span>}
                {g.household_id && <span className="ml-2 text-muted">🏠{householdName.get(g.household_id)}</span>}
              </div>
              <div className="flex flex-wrap gap-1.5">{statusSelects(g)}</div>
            </div>
          </li>
        ))}
      </ul>

      {/* PC: テーブル */}
      <div className="card hidden overflow-x-auto p-0 sm:block">
        <table className="w-full text-sm">
          <thead className="border-b-2 border-line text-left text-muted">
            <tr>
              <th className="p-3">
                <input
                  type="checkbox"
                  checked={allSelected}
                  onChange={toggleAll}
                />
              </th>
              <th className="p-3">名前</th>
              <th className="p-3">側</th>
              <th className="p-3">関係性</th>
              <th className="p-3">グループ</th>
              <th className="p-3">世帯</th>
              <th className="p-3">優先度 / 声かけ / 出席</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((g) => (
              <tr key={g.id} className="border-b border-line last:border-0 hover:bg-sky/20">
                <td className="p-3">
                  <input type="checkbox" checked={selected.has(g.id)} onChange={() => toggle(g.id)} />
                </td>
                <td className="p-3 whitespace-nowrap">{name(g)}</td>
                <td className="p-3">{SIDE[g.side]}</td>
                <td className="p-3">{relation(g)}</td>
                <td className="p-3">{g.group_tag}</td>
                <td className="p-3">{g.household_id && householdName.get(g.household_id)}</td>
                <td className="p-3">
                  <div className="flex gap-1.5">{statusSelects(g)}</div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {rows.length === 0 && <p className="card text-center text-muted">まだ誰もいません。「＋ 追加」から登録しましょう。</p>}
    </div>
  );
}

// 値ごとに風船の色をつける
const STATUS_COLOR: Record<string, string> = {
  must: "bg-balloon-red/20", want: "bg-balloon-yellow/30", maybe: "bg-line/50",
  candidate: "bg-line/50", asked: "bg-balloon-yellow/30", agreed: "bg-balloon-pink/30",
  invited: "bg-balloon-blue/25", replied: "bg-balloon-green/30", skipped: "bg-line text-muted",
  unknown: "bg-line/50", yes: "bg-balloon-green/40", no: "bg-balloon-red/20",
};

function StatusSelect({
  value, label, options, onChange,
}: {
  value?: string;
  label?: string;
  options: Record<string, string>;
  onChange: (v: string) => void;
}) {
  return (
    <select
      value={value ?? ""}
      onChange={(e) => e.target.value && onChange(e.target.value)}
      className={`rounded-full border-0 px-2.5 py-1 text-sm font-bold ${(value && STATUS_COLOR[value]) || "bg-white"}`}
    >
      {label && <option value="">{label}</option>}
      {Object.entries(options).map(([v, l]) => (
        <option key={v} value={v}>{l}</option>
      ))}
    </select>
  );
}
