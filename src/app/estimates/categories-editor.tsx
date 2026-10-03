"use client";

import { useActionState } from "react";
import { DeleteButton } from "../guests/guest-form";
import { deleteCategory, saveCategory } from "./actions";
import type { Category } from "./schema";

// アイテム（カテゴリ）の追加・名前変更・並び順・削除。使われているアイテムは削除できない
export function CategoriesEditor({ categories, usage }: { categories: Category[]; usage: Record<string, number> }) {
  const next = Math.max(0, ...categories.map((c) => c.sort_order)) + 10;
  return (
    <details id="categories" className="card">
      <summary className="cursor-pointer font-bold">アイテムの追加・編集</summary>
      <div className="mt-3 flex flex-col gap-2">
        <p className="text-sm text-muted">
          名前を変えると過去の版の集計にも反映されます。並び順の小さい順に表示します。明細で使われているアイテムは削除できません。
        </p>
        {categories.map((c) => <CategoryRow key={c.id} category={c} count={usage[c.id] ?? 0} next={next} />)}
        <CategoryRow category={null} count={0} next={next} />
      </div>
    </details>
  );
}

function CategoryRow({ category: c, count, next }: { category: Category | null; count: number; next: number }) {
  const [state, action, pending] = useActionState(saveCategory.bind(null, c?.id ?? null), {});
  return (
    <div className={`rounded-xl border-2 border-line bg-paper p-2 ${c ? "" : "border-dashed"}`}>
      <div className="flex flex-wrap items-center gap-2">
        <form action={action} className="grid flex-1 grid-cols-[1fr_6rem_auto] items-end gap-2">
          <label className="label">
            {c ? "アイテム名" : "＋ 新しいアイテム"}
            <input name="name" defaultValue={c?.name} required maxLength={50} className="input" />
          </label>
          <label className="label">
            並び順
            <input name="sort_order" type="number" min={0} defaultValue={c?.sort_order ?? next} required className="input" />
          </label>
          <button disabled={pending} className="btn bg-balloon-blue">{c ? "保存" : "追加"}</button>
        </form>
        {c && (count > 0
          ? <span className="w-20 text-right text-xs text-muted">明細 {count} 件</span>
          : <span className="w-20 text-right"><DeleteButton action={deleteCategory.bind(null, c.id)} message={`アイテム「${c.name}」を削除しますか？`} /></span>)}
      </div>
      {state.error && <p className="mt-1 text-sm text-balloon-red">{state.error}</p>}
    </div>
  );
}
