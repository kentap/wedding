import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { DeleteButton } from "../guests/guest-form";
import { deleteCategory, deleteEstimate, duplicateEstimate, saveCategory, saveEstimate } from "./actions";
import { ListEditor } from "@/components/list-editor";
import { CATEGORY_COLUMNS, ITEM_TOTAL_COLUMNS, type Category, type Estimate, type EstimateItem } from "./schema";
import { signedYen, trend, yen } from "./stats";

export default async function EstimatesPage() {
  const supabase = await createClient();
  const [estimates, items, categories] = await Promise.all([
    supabase.from("estimates").select("*"),
    supabase.from("estimate_items").select(ITEM_TOTAL_COLUMNS),
    supabase.from("estimate_categories").select(CATEGORY_COLUMNS).order("sort_order").order("name"),
  ]);
  // category は多対一の埋め込みなので実際はオブジェクト（型を生成していないため推論は配列になる）
  const allItems = (items.data ?? []) as unknown as EstimateItem[];
  const t = trend((estimates.data ?? []) as Estimate[], allItems, (categories.data ?? []) as Category[]);
  const usage = Object.fromEntries(Object.entries(Object.groupBy(allItems, (i) => i.category_id)).map(([k, v]) => [k, v!.length]));
  const max = Math.max(1, ...t.versions.map((x) => x.total));
  const multi = t.versions.length > 1;
  const latest = t.versions.at(-1);
  const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Tokyo" });
  const newForm = (
    <form action={saveEstimate.bind(null, null)} className="grid grid-cols-2 items-end gap-2 sm:grid-cols-3">
      <label className="label">
        版の名前
        <input name="title" required placeholder="初期見積" className="input" />
      </label>
      <label className="label">
        見積日
        <input name="issued_on" type="date" required defaultValue={today} className="input" />
      </label>
      <button className="btn bg-balloon-blue">作成して明細を入力</button>
    </form>
  );

  return (
    <main className="flex flex-col gap-4 p-4">
      <h1 className="font-display text-2xl">見積</h1>
      {!latest ? (
        <section className="card flex flex-col gap-3">
          <h2 className="font-bold">最初の見積を登録しましょう</h2>
          <p className="text-sm text-muted">式場からもらった見積書を1つの「版」として作り、明細を入力します。再見積をもらったら、その版をもとに次の版を作ると推移がわかります。</p>
          {newForm}
        </section>
      ) : (
        <div className="card flex flex-wrap items-center gap-4">
          <div>
            <div className="font-display text-4xl">{yen(t.latest)}</div>
            <div className="text-sm font-bold">最新の見積（{latest.title}）</div>
            {multi && (
              <div className="text-xs text-muted">
                初期比 {signedYen(t.change)}
                {t.initial > 0 && `（${t.change >= 0 ? "+" : ""}${Math.round((t.change / t.initial) * 100)}%）`}
              </div>
            )}
          </div>
          <div className="flex flex-wrap gap-2 sm:ml-auto">
            <Link href={`/estimates/${latest.id}`} className="btn bg-balloon-blue">明細を見る・編集</Link>
            <form action={duplicateEstimate.bind(null, latest.id)}>
              <button className="btn bg-balloon-green">再見積を登録（最新版を複製）</button>
            </form>
          </div>
        </div>
      )}

      {t.versions.length > 0 && (
        <section className="card">
          <h2 className="mb-2 font-bold">版の推移 <span className="text-xs font-normal text-muted">クリックで明細を開く</span></h2>
          <ul className="flex flex-col gap-1.5 text-sm">
            {t.versions.map((x) => (
              <li key={x.id} className="flex items-center gap-2">
                <Link href={`/estimates/${x.id}`} className="grid flex-1 grid-cols-[8rem_1fr_7rem_1rem] items-center gap-2 rounded-lg p-1 hover:bg-sky/30">
                  <span className="truncate">
                    {x.title}
                    {x.id === latest?.id && <span className="ml-1 rounded-full bg-balloon-yellow px-1.5 text-xs font-bold">最新</span>}
                    <span className="block text-xs text-muted">{x.issued_on}</span>
                  </span>
                  <span className="h-3 rounded-full bg-sky/50">
                    <span className="block h-3 rounded-full bg-balloon-pink" style={{ width: `${(Math.max(0, x.total) / max) * 100}%` }} />
                  </span>
                  <b className="text-right">{yen(x.total)}</b>
                  <span className="text-muted">›</span>
                </Link>
                <DeleteButton action={deleteEstimate.bind(null, x.id)}
                  message={`「${x.title}」と明細をまとめて削除しますか？元に戻せません。`} />
              </li>
            ))}
          </ul>
        </section>
      )}

      {t.categories.length > 0 && (
        <section className="card">
          <h2 className="mb-2 font-bold">アイテム別の推移</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm whitespace-nowrap">
              <thead>
                <tr className="border-b-2 border-line text-left text-muted">
                  <th className="py-1 pr-3">アイテム</th>
                  {t.versions.map((x) => (
                    <th key={x.id} className="px-2 text-right">
                      <Link href={`/estimates/${x.id}`} className="underline decoration-line hover:decoration-current">{x.title}</Link>
                    </th>
                  ))}
                  {multi && <th className="pl-2 text-right">初期比</th>}
                </tr>
              </thead>
              <tbody>
                {t.categories.map((c) => (
                  <tr key={c.id} className="border-b border-line">
                    <td className="py-1 pr-3">{c.name}</td>
                    {c.totals.map((v, n) => <td key={n} className="px-2 text-right">{yen(v)}</td>)}
                    {multi && <Change value={c.change} />}
                  </tr>
                ))}
                <tr className="font-bold">
                  <td className="py-1 pr-3">合計</td>
                  {t.versions.map((x) => <td key={x.id} className="px-2 text-right">{yen(x.total)}</td>)}
                  {multi && <Change value={t.change} />}
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      )}

      {latest && (
        <details className="card">
          <summary className="cursor-pointer text-sm font-bold text-muted">複製せずに空の版を作る</summary>
          <div className="mt-3">{newForm}</div>
        </details>
      )}
      <ListEditor id="categories" noun="アイテム" usageLabel="明細" items={(categories.data ?? []) as Category[]} usage={usage}
        hint="名前を変えると過去の版の集計にも反映されます。「割引」にしたアイテムの明細は、金額をプラスで入力すると合計から引きます。"
        flag={{ key: "is_discount", label: "割引（合計から引く）", short: "割引" }} save={saveCategory} remove={deleteCategory} />
    </main>
  );
}

function Change({ value }: { value: number }) {
  return (
    <td className={`pl-2 text-right font-bold ${value > 0 ? "text-balloon-red" : value < 0 ? "text-house" : "text-muted"}`}>
      {value === 0 ? "±0" : signedYen(value)}
    </td>
  );
}
