"use client";

import { useActionState } from "react";
import type { FormState } from "@/app/guests/actions";
import { DeleteButton } from "@/app/guests/guest-form";

type Entry = { id: string; name: string; sort_order: number };

// 名前と並び順を持つ一覧（見積のアイテム、BGM のシーンなど）の追加・名前変更・並び順・削除。
// 使われているもの（usage > 0）は削除できない。flag を渡すとチェックボックスの列が増える
export function ListEditor<T extends Entry>({ id, noun, usageLabel, hint, items, usage, flag, save, remove }: {
  id: string;
  noun: string;
  usageLabel: string;
  hint: string;
  items: T[];
  usage: Record<string, number>;
  flag?: { key: keyof T & string; label: string; short: string };
  save: (id: string | null, state: FormState, form: FormData) => Promise<FormState>;
  remove: (id: string) => Promise<void>;
}) {
  const next = Math.max(0, ...items.map((c) => c.sort_order)) + 10;
  const grid = `grid ${flag ? "grid-cols-[1fr_4.5rem_3rem_3.5rem_3.5rem]" : "grid-cols-[1fr_4.5rem_3.5rem_3.5rem]"} items-center gap-2`;
  const row = (item: T | null) => (
    <Row key={item?.id ?? "new"} item={item} count={item ? usage[item.id] ?? 0 : 0} next={next}
      grid={grid} noun={noun} flag={flag} save={save} remove={remove} />
  );
  return (
    <details id={id} className="card">
      <summary className="cursor-pointer font-bold">{noun}の追加・編集（{items.length}件）</summary>
      <div className="mt-3 flex flex-col gap-2">
        <p className="text-sm text-muted">{hint} 並び順の小さい順に表示します。{usageLabel}で使われている{noun}は削除できません。</p>
        {row(null)}
        <div className={`${grid} px-1 text-xs font-bold text-muted`}>
          <span>{noun}名</span><span>並び順</span>{flag && <span className="text-center">{flag.short}</span>}<span />
          <span className="text-right">{usageLabel}</span>
        </div>
        {/* 件数が増えてもページが伸びないよう、一覧は枠の中でスクロールする */}
        <div className="max-h-96 overflow-y-auto">{items.map(row)}</div>
      </div>
    </details>
  );
}

function Row<T extends Entry>({ item: c, count, next, grid, noun, flag, save, remove }: {
  item: T | null; count: number; next: number; grid: string; noun: string;
  flag?: { key: keyof T & string; label: string };
  save: (id: string | null, state: FormState, form: FormData) => Promise<FormState>;
  remove: (id: string) => Promise<void>;
}) {
  const [state, action, pending] = useActionState(save.bind(null, c?.id ?? null), {});
  return (
    <div className={c ? "border-b border-line px-1 py-1" : "rounded-xl border-2 border-dashed border-line p-2"}>
      <div className={grid}>
        <form action={action} className="contents">
          <input name="name" aria-label={`${noun}名`} placeholder={c ? undefined : `＋ 新しい${noun}名`} defaultValue={c?.name}
            required maxLength={50} className="input py-1" />
          <input name="sort_order" aria-label="並び順" type="number" min={0} defaultValue={c?.sort_order ?? next} required
            className="input py-1" />
          {flag && (
            <input type="checkbox" name={flag.key} aria-label={flag.label} defaultChecked={Boolean(c?.[flag.key])}
              className="h-5 w-5 justify-self-center" />
          )}
          <button disabled={pending} className="btn bg-balloon-blue px-2 py-1 text-sm">{c ? "保存" : "追加"}</button>
        </form>
        <span className="text-right text-xs text-muted">
          {c && (count > 0 ? `${count}件` : <DeleteButton action={remove.bind(null, c.id)} message={`${noun}「${c.name}」を削除しますか？`} />)}
        </span>
      </div>
      {state.error && <p className="mt-1 text-sm text-balloon-red">{state.error}</p>}
    </div>
  );
}
