import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Guest } from "../../guests/constants";
import { DeleteButton } from "../../guests/guest-form";
import { summarize } from "../../guests/stats";
import { deleteEstimate, deleteItem, duplicateEstimate, saveEstimate, saveItem } from "../actions";
import { CategorySelect, NewItemsForm } from "../new-items-form";
import { CATEGORY_COLUMNS, ITEM_COLUMNS, ROW, type Category, type Estimate, type EstimateItem } from "../schema";
import { diff, latestOf, listPrice, previousOf, signedYen, simulate, sum, value, yen } from "../stats";

export default async function EstimatePage({ params }: PageProps<"/estimates/[id]">) {
  const { id } = await params;
  const supabase = await createClient();
  const { data } = await supabase.from("estimates").select("*").eq("id", id).maybeSingle();
  if (!data) notFound();
  const est = data as Estimate;

  const [versions, guests, cats] = await Promise.all([
    supabase.from("estimates").select("*"),
    supabase.from("guests").select("contact_status, attendance"),
    supabase.from("estimate_categories").select(CATEGORY_COLUMNS).order("sort_order").order("name"),
  ]);
  const categories = (cats.data ?? []) as Category[];
  const prev = previousOf(est, (versions.data ?? []) as Estimate[]);
  const latest = latestOf((versions.data ?? []) as Estimate[])!;
  const items = await supabase
    .from("estimate_items")
    .select(ITEM_COLUMNS)
    .in("estimate_id", prev ? [est.id, prev.id] : [est.id])
    .order("created_at");
  const all = (items.data ?? []) as EstimateItem[];
  const mine = all.filter((i) => i.estimate_id === est.id);
  const changes = prev ? diff(all.filter((i) => i.estimate_id === prev.id), mine) : [];
  const expected = summarize((guests.data ?? []) as Guest[]).expected;
  const total = sum(mine);

  return (
    <main className="flex flex-col gap-4 p-4">
      <Link href="/estimates" className="text-sm text-muted hover:underline">← 見積一覧</Link>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="font-display text-2xl">{est.title} <span className="text-base text-muted">{est.issued_on}</span></h1>
        {latest.id === est.id ? (
          <span className="rounded-full bg-balloon-yellow px-3 py-0.5 text-sm font-bold">最新</span>
        ) : (
          <Link href={`/estimates/${latest.id}`} className="text-sm text-balloon-blue underline">最新の版「{latest.title}」へ</Link>
        )}
        <form action={duplicateEstimate.bind(null, est.id)} className="sm:ml-auto">
          <button className="btn bg-balloon-green">この版をもとに再見積を作る</button>
        </form>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <div className="card">
          <div className="font-display text-3xl">{yen(total)}</div>
          <div className="text-sm font-bold">見積合計</div>
        </div>
        {mine.some((i) => i.per_guest) && (
          <div className="card">
            <div className="font-display text-3xl">{yen(simulate(mine, expected))}</div>
            <div className="text-sm font-bold">人数反映後の試算</div>
            <div className="text-xs text-muted">予定 {expected} 人（見送り・欠席を除く）</div>
          </div>
        )}
      </div>

      <section className="flex flex-col gap-2">
        <h2 className="font-bold">明細 <span className="text-xs font-normal text-muted">アイテム名を押すと開閉します</span></h2>
        {/* 明細が増えてもページが伸びないよう、アイテムごとに折りたたむ（閉じていても件数と小計は見える） */}
        {categories.map((c) => {
          const rows = mine.filter((i) => i.category_id === c.id);
          return rows.length > 0 && (
            <details key={c.id} className="group card px-3 py-2">
              <summary className="flex cursor-pointer items-center gap-2 font-bold">
                <span className="text-muted transition group-open:rotate-90">▸</span>{c.name}
                {c.is_discount && <span className="rounded-full bg-balloon-green/40 px-2 text-xs">割引</span>}
                <span className="text-xs font-normal text-muted">{rows.length}件</span>
                <span className="ml-auto">{yen(sum(rows))}</span>
              </summary>
              <div className="mt-2">
                <ItemHeader />
                {rows.map((i) => <ItemRow key={i.id} estimateId={est.id} item={i} expected={expected} categories={categories} />)}
              </div>
            </details>
          );
        })}
        <h3 className="font-bold text-muted">＋ 明細を追加 <span className="text-xs font-normal">「行を増やす」で複数行まとめて追加できます（詳細と単価が空の行は無視）</span></h3>
        <NewItemsForm estimateId={est.id} categories={categories} />
        <Link href="/estimates#categories" className="self-start text-sm text-muted underline">アイテムの追加・編集は見積一覧から</Link>
      </section>

      {prev && (
        <section className="card">
          <h2 className="mb-2 font-bold">
            前の版「{prev.title}」から {signedYen(total - sum(all.filter((i) => i.estimate_id === prev.id)))}
          </h2>
          {changes.length === 0 ? (
            <p className="text-sm text-muted">変更なし</p>
          ) : (
            <ul className="flex flex-col gap-1 text-sm">
              {changes.map((c) => {
                const delta = (c.after ?? 0) - (c.before ?? 0);
                return (
                  <li key={c.name} className="grid grid-cols-[1fr_auto_6rem] gap-2">
                    <span>{c.name}{c.before === null && "（追加）"}{c.after === null && "（削除）"}</span>
                    <span className="text-muted">{c.before === null ? "-" : yen(c.before)} → {c.after === null ? "-" : yen(c.after)}</span>
                    <b className={`text-right ${delta > 0 ? "text-balloon-red" : "text-house"}`}>{signedYen(delta)}</b>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}

      <details className="card">
        <summary className="cursor-pointer font-bold">版の名前・見積日・メモを変更</summary>
        <form action={saveEstimate.bind(null, est.id)} className="mt-3 grid grid-cols-2 items-end gap-2 sm:grid-cols-4">
          <label className="label">版の名前<input name="title" defaultValue={est.title} required className="input" /></label>
          <label className="label">見積日<input name="issued_on" type="date" defaultValue={est.issued_on} required className="input" /></label>
          <label className="label">メモ<input name="notes" defaultValue={est.notes ?? ""} className="input" /></label>
          <button className="btn bg-balloon-blue">保存</button>
        </form>
      </details>

      <p className="text-xs text-muted">
        最終更新: {new Date(est.updated_at).toLocaleString("ja-JP")}（{est.updated_by ?? "-"}）
      </p>
      <div className="card flex flex-wrap items-center justify-between gap-2 border-balloon-red/40">
        <span className="text-sm text-muted">この版と明細 {mine.length} 件をまとめて削除します（元に戻せません）</span>
        <DeleteButton action={deleteEstimate.bind(null, est.id)} label="この版を削除"
          message={`「${est.title}」と明細 ${mine.length} 件を削除しますか？元に戻せません。`} />
      </div>
    </main>
  );
}

function ItemHeader() {
  return (
    <div className={`${ROW} hidden pr-12 text-xs font-bold text-muted sm:grid`}>
      <span>アイテム</span><span>詳細</span><span>単価（円）</span><span>数量</span><span>金額（空欄で自動）</span><span>備考</span><span>人数連動</span><span />
    </div>
  );
}

function ItemRow({ estimateId, item: i, expected, categories }: {
  estimateId: string; item: EstimateItem; expected: number; categories: Category[];
}) {
  return (
    <div className="flex items-center gap-2 border-b border-line py-1 last:border-b-0">
      <form action={saveItem.bind(null, estimateId, i.id)} className={`${ROW} flex-1`}>
        <CategorySelect categories={categories} defaultValue={i.category_id} />
        <input name="name" aria-label="詳細" placeholder="詳細" defaultValue={i.name} required className="input py-1" />
        <input name="unit_price" aria-label="単価（円）" placeholder="単価" type="number" defaultValue={i.unit_price} required className="input py-1" />
        <input name="quantity" aria-label="数量" type="number" min={0} defaultValue={i.quantity} required className="input py-1" />
        <span>
          <input name="amount" aria-label="金額（空欄なら単価×数量）" type="number" defaultValue={i.amount ?? ""}
            placeholder={value(i).toLocaleString("ja-JP")} className="input py-1 text-right" />
          {i.amount !== null && i.amount !== listPrice(i) && (
            <span className="block text-right text-xs text-muted">通常 {yen(listPrice(i))}</span>
          )}
          {i.per_guest && i.amount === null && (
            <span className="block text-right text-xs text-muted">{expected}人: {yen(i.unit_price * expected)}</span>
          )}
        </span>
        <textarea name="notes" aria-label="備考" placeholder="備考" rows={1} maxLength={500} defaultValue={i.notes ?? ""}
          className="input field-sizing-content resize-y py-1" />
        <label className="flex items-center gap-1 text-sm font-bold text-muted">
          <input type="checkbox" name="per_guest" defaultChecked={i.per_guest} className="h-5 w-5" />
          <span className="sm:hidden">人数連動</span>
        </label>
        <button className="btn bg-balloon-blue px-3 py-1 text-sm">保存</button>
      </form>
      <DeleteButton action={deleteItem.bind(null, i.id)} />
    </div>
  );
}
