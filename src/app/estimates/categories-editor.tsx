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
      <summary className="cursor-pointer font-bold">アイテムの追加・編集（{categories.length}件）</summary>
      <div className="mt-3 flex flex-col gap-2">
        <p className="text-sm text-muted">
          名前を変えると過去の版の集計にも反映されます。並び順の小さい順に表示します。「割引」にしたアイテムの明細は、金額をプラスで入力すると合計から引きます。明細で使われているアイテムは削除できません。
        </p>
        <CategoryRow category={null} count={0} next={next} />
        <div className={`${GRID} px-1 text-xs font-bold text-muted`}>
          <span>アイテム名</span><span>並び順</span><span className="text-center">割引</span><span /><span className="text-right">明細</span>
        </div>
        {/* 件数が増えてもページが伸びないよう、一覧は枠の中でスクロールする */}
        <div className="max-h-96 overflow-y-auto">
          {categories.map((c) => <CategoryRow key={c.id} category={c} count={usage[c.id] ?? 0} next={next} />)}
        </div>
      </div>
    </details>
  );
}

// アイテム名・並び順・割引・保存・明細件数（または削除）
const GRID = "grid grid-cols-[1fr_4.5rem_3rem_3.5rem_3.5rem] items-center gap-2";

function CategoryRow({ category: c, count, next }: { category: Category | null; count: number; next: number }) {
  const [state, action, pending] = useActionState(saveCategory.bind(null, c?.id ?? null), {});
  return (
    <div className={c ? "border-b border-line px-1 py-1" : "rounded-xl border-2 border-dashed border-line p-2"}>
      <div className={GRID}>
        <form action={action} className="contents">
          <input name="name" aria-label="アイテム名" placeholder={c ? undefined : "＋ 新しいアイテム名"} defaultValue={c?.name}
            required maxLength={50} className="input py-1" />
          <input name="sort_order" aria-label="並び順" type="number" min={0} defaultValue={c?.sort_order ?? next} required
            className="input py-1" />
          <input type="checkbox" name="is_discount" aria-label="割引（合計から引く）" defaultChecked={c?.is_discount}
            className="h-5 w-5 justify-self-center" />
          <button disabled={pending} className="btn bg-balloon-blue px-2 py-1 text-sm">{c ? "保存" : "追加"}</button>
        </form>
        <span className="text-right text-xs text-muted">
          {c && (count > 0 ? `${count}件` : <DeleteButton action={deleteCategory.bind(null, c.id)} message={`アイテム「${c.name}」を削除しますか？`} />)}
        </span>
      </div>
      {state.error && <p className="mt-1 text-sm text-balloon-red">{state.error}</p>}
    </div>
  );
}
