import { ATTENDANCE, CONTACT_STATUS, PRIORITY, RELATIONSHIP, SIDE } from "../constants";
import { ImportForm } from "./import-form";

export default function ImportPage() {
  const values = (o: Record<string, string>) => Object.values(o).join(" / ");
  return (
    <main className="flex flex-col gap-4 p-4">
      <h1 className="font-display text-2xl">招待者の一括登録</h1>
      <ImportForm />
      <section className="card flex flex-col gap-2 text-sm">
        <h2 className="font-bold">CSVの形式</h2>
        <p>1行目に見出し、2行目以降に1人1行。見出しは「全件CSV」と同じです（Excel で保存した Shift_JIS も可）。</p>
        <ul className="list-disc pl-5">
          <li><b>必須</b>: 姓、側（{values(SIDE)}）、関係性（{values(RELATIONSHIP)}）</li>
          <li><b>任意</b>: 名、せい、めい、敬称（様 / くん / ちゃん）、関係の詳細、グループ、アレルギー、メモ</li>
          <li>優先度（{values(PRIORITY)}）、声かけ（{values(CONTACT_STATUS)}）、出席（{values(ATTENDANCE)}）。空欄なら「必ず・候補・未回答」</li>
          <li>子ども: 何か入っていれば子ども</li>
          <li>世帯・郵便番号・住所: 世帯名と住所が同じ行は同じ世帯にまとめます</li>
        </ul>
        <p className="text-muted">
          1行でも不正があると何も登録しません。姓名が登録済みの招待者と同じ行はスキップするので、「全件CSV」に行を足して取り込み直しても二重登録になりません（既存の招待者の内容は更新しません）。
          世帯は名前と住所で既存の世帯を探し、なければ新しく作ります。
        </p>
      </section>
    </main>
  );
}
