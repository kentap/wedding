# デザインガイド

テーマは「風船で空を旅する家」と「ふたりの冒険ノート」。空、カラフルな風船、パステルの家、古い紙のノートを組み合わせる。イラストはすべてオリジナルで、映画作品のキャラクター・ロゴ・画像は使わない。

定義は `src/app/globals.css`、イラストは `src/app/balloons.tsx` にある。新しいモジュールは、ここにあるクラスと色だけで画面を組む。

## 色

Tailwind のユーティリティとして使える（例: `bg-balloon-red`、`text-muted`、`border-line`）。

| 名前 | 用途 |
|---|---|
| `ink` | 本文の文字（既定） |
| `muted` | 補足、ラベル、件数など控えめな文字 |
| `line` | 枠線、区切り線 |
| `paper` / `paper-deep` | カードの紙の色 / 一段濃い紙 |
| `sky` | 空色。棒グラフの地や行のホバーに薄めて使う（`bg-sky/20`） |
| `balloon-red` | 主な操作（追加、保存、ログイン） |
| `balloon-blue` | 副次的な操作（世帯の保存など）、グラフの値 |
| `balloon-yellow` / `pink` / `green` / `purple` | ステータスやカテゴリの色分け。薄めて背景に使う（`bg-balloon-green/40`） |

ステータスの色は意味で揃える。完了・出席は `green`、注意・途中は `yellow`、否定・欠席は `red` を薄めて使い、未定は `line` にする。

## 文字

- 本文: Shippori Mincho（シャープな明朝体）。`font-sans` が既定でこれになる。
- 見出し・大きな数字: `font-display` を付ける。英字と数字は Cormorant Garamond（細身のセリフ体）、和文は Shippori Mincho B1 の太字で表示される。
- ページ見出しは `<main>` 直下の `<h1 className="font-display text-2xl">`。蛍光ペン風の下線が自動で付く。
- 英字の飾り（例: `OUR WEDDING JOURNEY`）は `font-display text-[11px] tracking-[0.3em] text-muted` で小さく字間を空ける。

## 部品クラス

| クラス | 使いどころ | 例 |
|---|---|---|
| `card` | 内容のまとまりはすべてカードに入れる。紙の色、ステッチ風の点線、影が付く | `<section className="card">` |
| `card p-0` | 表など、端まで広げたい中身。ステッチは付かない | `<div className="card overflow-x-auto p-0">` |
| `btn` ＋ `bg-balloon-*` | ボタン。色は必ず `bg-balloon-*` で指定する | `<button className="btn bg-balloon-red">保存</button>` |
| `input` | テキスト入力、セレクト、テキストエリア | `<input className="input" />` |
| `label` | 入力欄を包むラベル（縦並び） | `<label className="label">金額<input className="input" /></label>` |

削除などの危険な操作はボタンにせず、`text-sm text-balloon-red underline` の文字リンクにし、確認ダイアログを出す（`DeleteButton`）。

## レイアウト

- 各ページは `<main className="flex flex-col gap-4 p-4">` で始める。最大幅は `layout.tsx` 側で `max-w-5xl` に制限済み。
- スマホ（`sm` 未満）を先に考える。表は `sm:` 以上でだけ表示し、スマホではカードの縦並びにする（`src/app/guests/guests-table.tsx` が例）。
- タップしやすさのため、ボタンや入力は高さ 40px 程度を確保する（`btn` と `input` は満たしている）。

## 動き

- 風船の揺れ（`animate-[float_6s_ease-in-out_infinite]`）と雲の流れだけにとどめる。
- アニメーションには必ず `motion-safe:` を付け、OS で「視差効果を減らす」を選んだ人には動かさない。
