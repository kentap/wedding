# wedding

結婚式準備アプリ。第1モジュールは招待者管理（声かけ・関係性・出席可否・世帯）。

- Next.js (App Router) + Supabase (Auth / Postgres) + Vercel
- 月額0円運用（Vercel Hobby / Supabase Free）。**有料プランへのアップグレード・カード登録はしない**
- ログインは Google のみ。`members` テーブルに登録したメールアドレスだけがデータを読み書きできる（RLS）

## ローカル開発

前提: Node.js 22+, Docker

```sh
npm install
cp .env.local.example .env.local   # Google OAuth のクライアントID/シークレットを記入
set -a && . ./.env.local && set +a
npx supabase start                  # 初回はイメージ取得に時間がかかる
npx supabase status -o env          # API_URL / ANON_KEY を .env.local の NEXT_PUBLIC_* に記入
npm run dev                         # http://localhost:3000
```

- ローカルのメンバーは `supabase/seed.sql` で登録（自分の Gmail に書き換えるとログインして使える）
- DB を作り直す: `npx supabase db reset`
- Studio（DBのGUI）: http://127.0.0.1:54323

### テスト

```sh
npm test          # ユニットテスト（集計・CSV・入力検証）
npm run test:rls  # RLS テスト（ローカル Supabase 起動中に実行）
```

## ディレクトリ

構成と設計判断は [docs/architecture.md](docs/architecture.md) を参照。

```
src/app/guests/      招待者（一覧・フォーム・集計・CSV）
src/app/households/  世帯
src/app/layout.tsx   ナビ（モジュールを追加したら NAV に1行足す）
supabase/migrations/ スキーマと RLS
```

## 本番運用

### メンバーの追加・削除

Supabase ダッシュボード > SQL Editor で実行:

```sql
insert into members (email) values ('someone@gmail.com');
delete from members where email = 'someone@gmail.com';
```

Google Cloud Console の OAuth 同意画面（テストモード）のテストユーザーにも追加が必要。

### マイグレーション適用

```sh
npx supabase link --project-ref <ref>
npx supabase db push
```

### 招待者の初期投入

Supabase ダッシュボード > Table Editor > `guests` > Insert > Import data from CSV。
列名はテーブルのカラム名（`last_name`, `side` など）、値は英語キー（`groom`, `friend` など。`src/app/guests/constants.ts` 参照）。

### バックアップ

Free プランには自動のポイントインタイムリカバリがないため、定期的に取得する:

- アプリの「全件CSV」をダウンロード、または
- `npx supabase db dump --linked --data-only -f backup.sql`（`backup.sql` はコミットしない）

### Supabase の一時停止からの再開

Free プランは7日間アクセスがないとプロジェクトが一時停止する（データは保持）。
ダッシュボードでプロジェクトを開き「Restore project」を押すと数分で復帰する。
