"use client";

import { useState, useTransition } from "react";
import type { FormState } from "../guests/actions";
import { addItems } from "./actions";
import { ROW, type Category } from "./schema";

const INITIAL = [0];

// 明細を1行ずつ、または行を増やしてまとめて追加する。詳細と単価が空の行は無視
export function NewItemsForm({ estimateId, categories }: { estimateId: string; categories: Category[] }) {
  const [rows, setRows] = useState(INITIAL);
  const [state, setState] = useState<FormState>({});
  const [pending, start] = useTransition();

  // useActionState だと失敗時もフォームが空に戻るので、自前で呼んで成功時だけ空にする
  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    start(async () => {
      const result = await addItems(estimateId, new FormData(form));
      setState(result);
      if (!result.error) {
        form.reset();
        setRows(INITIAL);
      }
    });
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-2">
      {rows.map((id, n) => (
        <div key={id} className="flex items-center gap-2 rounded-xl border-2 border-dashed border-line bg-paper p-2">
          <div className={`${ROW} flex-1`}>
            <CategorySelect categories={categories} />
            <input name="name" aria-label="詳細" placeholder="詳細" className="input py-1" />
            <input name="unit_price" aria-label="単価（円）" placeholder="単価" type="number" className="input py-1" />
            <input name="quantity" aria-label="数量" type="number" min={0} defaultValue={1} className="input py-1" />
            <input name="amount" aria-label="金額（空欄なら単価×数量）" placeholder="自動" type="number" className="input py-1 text-right" />
            <textarea name="notes" aria-label="備考" placeholder="備考" rows={1} maxLength={500} className="input field-sizing-content resize-y py-1" />
            <label className="flex items-center gap-1 text-sm font-bold text-muted">
              <input type="checkbox" name="per_guest" value={n} className="h-5 w-5" />
              <span className="sm:hidden">人数連動</span>
            </label>
            {rows.length > 1 ? (
              <button type="button" onClick={() => setRows(rows.filter((r) => r !== id))}
                className="text-sm text-muted underline">行を消す</button>
            ) : <span />}
          </div>
        </div>
      ))}
      {state.error && <p className="whitespace-pre-line text-balloon-red">{state.error}</p>}
      {state.message && <p className="font-bold">{state.message}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => setRows([...rows, Math.max(...rows) + 1])} className="btn bg-balloon-blue">
          ＋ 行を増やす
        </button>
        <button disabled={pending} className="btn bg-balloon-red">{pending ? "追加中…" : rows.length > 1 ? `${rows.length}行まとめて追加` : "追加"}</button>
      </div>
    </form>
  );
}

export function CategorySelect({ categories, defaultValue }: { categories: Category[]; defaultValue?: string }) {
  return (
    <select name="category_id" aria-label="アイテム" defaultValue={defaultValue} className="input py-1">
      {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
    </select>
  );
}
