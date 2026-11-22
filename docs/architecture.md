# 設計ドキュメント

結婚式準備アプリ「ふたりの冒険準備」の構成と設計判断をまとめる。運用手順（セットアップ、メンバー追加、バックアップ）は [README](../README.md) を参照。見た目のルールは [デザインガイド](design.md) を参照。

## 目的と前提

- 新郎新婦2人が、PC とスマホから招待者・見積・BGM を共同管理する。モジュールは招待者管理、見積管理、BGM。
- 将来はスケジュール、ムービー、席次などのモジュールを追加する。
- **月額0円**で運用する（Vercel Hobby / Supabase Free、有料 API なし、カード登録なし）。
- 氏名・住所・アレルギーを扱うため、**メンバー2人以外は一切読み書きできない**ことを最優先にする。
- 規模はゲスト50〜100名。この規模を前提に、作り込みは最小限にする。

## システム構成

```mermaid
flowchart LR
  subgraph User["利用者（新郎新婦）"]
    PC["PC ブラウザ"]
    SP["スマホ ブラウザ"]
  end

  subgraph Vercel["Vercel Hobby"]
    Proxy["proxy.ts<br/>セッション更新・未ログインは /login へ"]
    App["Next.js App Router<br/>Server Components / Server Actions"]
    CSV["/guests/export<br/>CSV Route Handler"]
  end

  subgraph Supabase["Supabase Free（Tokyo）"]
    Auth["Auth<br/>Google プロバイダのみ"]
    REST["Data API（PostgREST）<br/>公開スキーマ: public"]
    DB[("Postgres<br/>RLS: is_member()")]
  end

  Google["Google OAuth<br/>同意画面はテストモード"]

  PC & SP -->|HTTPS| Proxy --> App
  Proxy --> CSV
  App -->|anon key + ユーザー JWT| REST --> DB
  CSV --> REST
  App -->|signInWithOAuth| Auth
  Auth <-->|OAuth| Google
  REST -.->|JWT 検証| Auth

  subgraph GitHub["GitHub（private）"]
    Repo["kentap/wedding"]
    CI["Actions: lint / 型 / test / npm audit"]
    Bot["Dependabot"]
  end

  Repo -->|main に push で本番デプロイ| Vercel
  Repo --> CI
  Bot --> Repo
```

- ブラウザは Supabase に直接アクセスしない。すべての読み書きは Vercel 上のサーバー（Server Components / Server Actions / Route Handler）から行う。
- サーバーは **anon key ＋ ログインユーザーの JWT** で Supabase を呼ぶ。`service_role` キーはアプリで使わない。認可は DB の RLS に一本化している。
- Realtime・Storage・Edge Functions は使わない。データは画面を開いたときと保存したときに取得する。

## ログインと認可の流れ

```mermaid
sequenceDiagram
  autonumber
  actor U as 利用者
  participant N as Next.js（Vercel）
  participant A as Supabase Auth
  participant G as Google
  participant D as Postgres（RLS）

  U->>N: /guests を開く
  N-->>U: 未ログインなので /login へリダイレクト（proxy.ts）
  U->>N: 「Google でログイン」
  N->>A: signInWithOAuth（戻り先 /auth/callback、毎回アカウント選択）
  A-->>U: Google へリダイレクト
  U->>G: アカウント選択・同意
  Note over G: テストユーザー以外はここで拒否
  G-->>A: 認可コード
  A-->>U: /auth/callback?code=... へリダイレクト
  U->>N: /auth/callback
  N->>A: exchangeCodeForSession
  A-->>N: セッション（Cookie に保存）
  N->>D: rpc is_member()（JWT のメールで members を照合）
  alt メンバー
    N->>D: guests / households を取得
    D-->>N: データ
    N-->>U: 画面表示
  else メンバー以外
    D-->>N: false（テーブルも RLS で空）
    N-->>U: 「アクセス権がありません」
  end
```

守りは3段構えになっている。

1. **Google OAuth 同意画面（テストモード）:** テストユーザーに登録した Google アカウントしかログインできない。
2. **Supabase Auth:** Google 以外のログイン方法（メール等）は無効。2人の登録後は新規サインアップも OFF にする。
3. **RLS:** 全テーブルが `is_member()`（JWT の email が `members` にあるか）を満たす場合のみ読み書きできる。`anon` ロールからはテーブル権限そのものを剥奪している。

## データモデル

```mermaid
erDiagram
  members {
    text email PK
    timestamptz created_at
  }
  households ||--o{ guests : "招待状の宛先"
  households {
    uuid id PK
    text name "例: 山田家"
    text side "groom / bride / both"
    text postal_code
    text address
    text invitation_method "hand / mail / web"
    text notes
    text updated_by "トリガーで自動"
    timestamptz updated_at "トリガーで自動"
  }
  guests {
    uuid id PK
    uuid household_id FK "nullable"
    text last_name
    text first_name
    text last_name_kana
    text first_name_kana
    text honorific "様 / くん / ちゃん"
    text side "groom / bride / both"
    text relationship_category "family / friend / boss / colleague / teacher / other"
    text relationship_detail "例: 叔父"
    text group_tag "例: 大学サークル（席次のまとまり）"
    text priority "must / want / maybe"
    text contact_status "candidate / asked / agreed / invited / replied / skipped"
    text attendance "unknown / yes / no"
    boolean is_child
    text allergies
    text notes
    text updated_by "トリガーで自動"
    timestamptz updated_at "トリガーで自動"
  }
```

- `members` は他テーブルと外部キーでつながっていない。ログインの許可リストとしてだけ使う（メールアドレスで照合するので、初回ログイン前に登録できる）。
- 選択肢の値は DB の check 制約と `src/app/guests/constants.ts`の定数で二重に定義している。値を追加するときは両方を変える。
- `updated_by` / `updated_at` はトリガー `touch()` が JWT のメールから自動で埋める。アプリからは送らない。
- 席次の割り当ては `guests` に持たせず、将来の席次モジュールで `seat_assignments(guest_id, table_id)` として別テーブルにする。

## ディレクトリ構成

```
src/
  proxy.ts                 セッション更新と未ログイン時のリダイレクト
  lib/supabase/server.ts   サーバー用 Supabase クライアント
  app/
    layout.tsx             ヘッダー・ナビ（NAV 配列）・メンバー判定
    page.tsx               ホーム（各モジュールへの入口）
    login/, auth/callback/ ログイン
    balloons.tsx           風船と家のイラスト（SVG）
    guests/                招待者モジュール
      constants.ts         選択肢ラベルと型
      schema.ts            zod による入力検証
      actions.ts           Server Actions（保存・削除・一括更新）
      guests-table.tsx     一覧（PC は表、スマホはカード）
      guest-form.tsx       追加・編集フォーム
      stats.ts, summary.tsx 集計（一覧の上に表示）
      csv.ts, export/      CSV 出力
      import.ts, import/   CSV 一括登録（登録済みの姓名はスキップ）
    households/            世帯モジュール
    estimates/             見積モジュール（版・明細・アイテム別の推移・人数連動試算）
    bgm/                   BGM モジュール（シーンごとの候補曲・試聴・決定・ISUM 確認）
  components/list-editor.tsx  名前と並び順の一覧の編集（見積のアイテム、BGM のシーン）
supabase/
  migrations/              スキーマ・RLS（本番には db push で反映）
  seed.sql                 ローカル用メンバー
  rls.test.ts              RLS テスト（ローカル Supabase で実行）
```

### モジュールの追加手順

1. `supabase/migrations/` にテーブルを追加する。RLS は既存と同じく `using ((select is_member()))` を付ける。
2. `src/app/<module>/` を作り、`page.tsx` と `actions.ts` から始める。
3. `src/app/layout.tsx` の `NAV` 配列に1行足す。
4. ゲストに紐づくデータ（例: ムービーの依頼、お車代）は `guests.id` を外部キーで参照する。
5. 一覧テーブルなどの共通部品は、2つ目のモジュールで同じものが必要になった時点で `src/components/` に切り出す。

## 環境

| | ローカル | 本番 |
|---|---|---|
| アプリ | `npm run dev`（http://localhost:3000） | Vercel（main ブランチから自動デプロイ） |
| Supabase | `npx supabase start`（Docker） | Supabase Free プロジェクト（Tokyo） |
| 関数の地域 | - | Tokyo（`hnd1`）。DB と同じ地域にしないと、問い合わせのたびに太平洋を往復する（`vercel.json`） |
| スキーマ反映 | `npx supabase db reset` | `npx supabase db push` |
| メンバー | `supabase/seed.sql` | `members` に SQL で登録 |
| 環境変数 | `.env.local`（Git 管理外） | Vercel の Environment Variables（Production のみ） |
| Google OAuth | 戻り先 `http://127.0.0.1:54321/auth/v1/callback` | 戻り先 `https://<ref>.supabase.co/auth/v1/callback` |

Vercel の環境変数を Production のみにしているのは、プレビューデプロイが本番 DB につながらないようにするため。

## セキュリティ対策の一覧

| 対策 | 実装場所 |
|---|---|
| ログインは Google のみ、メール認証は無効 | Supabase Auth 設定、`supabase/config.toml` |
| メンバー以外の読み書きを拒否 | `is_member()` と RLS（migration） |
| `anon` のテーブル権限を剥奪 | migration の `revoke all ... from anon` |
| `members` はアプリから変更不可 | `members` に select ポリシーのみ |
| GraphQL を無効化 | migration の `drop extension pg_graphql` |
| 入力値の検証 | `schema.ts`（zod）＋ DB の check 制約 |
| CSV の数式インジェクション対策 | `csv.ts`（`= + - @` 始まりをエスケープ） |
| クリックジャッキング対策など | `next.config.ts` のセキュリティヘッダー |
| 検索エンジンに載せない | `X-Robots-Tag` と meta robots |
| 秘密情報をコミットしない | `.gitignore`（`.env*`）、OAuth シークレットは `env()` 参照 |
| 依存パッケージの脆弱性検知 | Dependabot、CI の `npm audit --omit=dev` |

## 設計判断の記録

| 判断 | 理由 |
|---|---|
| 結婚式単位のマルチテナント（`weddings` テーブル）にしない | 結婚式は1件だけ。将来、親やプランナーが加わるときも `members` に行を足せば済む |
| 変更履歴テーブルを作らない | 「誰が最後に変えたか」は `updated_by` / `updated_at` で足りる |
| shadcn/ui などの UI ライブラリを使わない | 100名規模なら標準の HTML 部品と Tailwind で十分で、依存を増やさずに済む |
| DB の型を自動生成せず手書きにする | テーブルが少なく、生成の仕組みを維持するコストのほうが大きい |
| Realtime を使わない | 2人の同時編集はまれ。画面の再読み込みで十分で、無料枠も消費しない |
| 一覧は全件取得してブラウザ側で絞り込む | 100件程度なら1回の取得で足り、検索のたびに DB へ問い合わせずに済む |
| E2E テストは作らない | 2人で使うアプリには過剰。RLS テストとユニットテストを自動化し、画面は手動で確認する |
| CSV インポートは「全件CSV」と同じ見出しにする | 書き出したファイルを編集して戻せる。ID を持たないので、姓名が登録済みの行はスキップし、既存の更新はしない |
| 見積のアイテムは `estimate_categories` テーブルで持ち、画面から追加・編集・削除する | 式場の見積書に合わせて増減できるようにする。明細は id で参照するので名前を変えても過去の版の集計が続き、使用中のアイテムは外部キー（on delete restrict）で削除できない |
| BGM の試聴は YouTube の埋め込みと Amazon Music へのリンクにする | API キーも費用も不要。1曲に YouTube と Amazon Music の URL を両方持てる。YouTube は `www.youtube.com/embed` でブラウザのログイン状態のまま開始位置から再生し、埋め込み禁止の動画に備えて「YouTube で開く」も出す。Amazon Music は外部に埋め込める公式プレーヤーがなく、Web API はクローズドベータのためリンクで開く。曲は両サービスの検索ページで探して URL を貼る。YouTube の URL を貼ると oEmbed（API キー不要）で動画の名前を取得し、曲名・アーティストの入力欄に入れる（保存時に自動で上書きはせず、MV のタイトルなどを確認して直せるようにする。Amazon Music はページが JS 描画で名前を取れない）。URL はホストを限定して検証する（`mediaOf`） |
| BGM の決定の切り替えは DB 関数 `decide_bgm_song`（security invoker）で行う | 歓談など「複数」にしたシーン（`allow_multiple`）は何曲でも決定でき、それ以外は1曲。1曲のシーンでは「他の曲の決定を外す」と「この曲を決定にする」を1トランザクションにし、シーンの行をロックして同時に決定しても重ならないようにする。シーン次第で変わるため一意インデックスでは守れない。別のシーンへ移した曲は候補に戻す。RLS は呼び出したユーザーの権限でそのまま効く |
| 割引はアイテムの印（`is_discount`）で表す | 明細は金額をプラスで入力し、合計から引く。符号を毎回意識しなくて済む。計算は `stats.ts` の `amount()` に集約し、明細の取得時にアイテムの `is_discount` を埋め込む |
| 見積は式場1つの版の推移として持つ（見積先テーブルを作らない） | 見積先は式場のみ。費用の内訳は明細のアイテム（カテゴリ）で見る |
| Vercel Firewall は追加設定しない | 標準の DDoS 防御があり、データは RLS で守っている。無料プランは上限超過でも課金されない。異常時は Attack Challenge Mode を使う |

## 将来のモジュール

| モジュール | テーブル案 | 既存との接点 |
|---|---|---|
| スケジュール / マイルストーン | `milestones(due_date, status)` | 挙式日はこの時点で設定テーブルに追加する |
| ムービー作成 | `movie_requests(guest_id, 状況)`、Storage | `guests` を参照。Storage の無料枠（1GB）に注意 |
| 席次 | `tables`, `seat_assignments(guest_id, table_id)` | `guests` の side / group_tag / relationship を使う |
| ご祝儀・お車代・引出物 | `gifts(guest_id, ...)` | `guests` / `households` を参照 |
