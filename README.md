# TODOカレンダー

日付を選んで予定やメモを登録できる、シンプルなカレンダーアプリです。

## 主な機能

- 月ごとのカレンダー表示と日付の選択
- 日付ごとのメモの追加・編集・削除
- 登録した予定を「期限を過ぎた予定」「1週間以内」「それ以外」に分けて集計
- メモをブラウザーのローカルストレージに自動保存
- 日本の祝日をWeb APIから取得してカレンダーに表示
- 既存アカウントでのログイン（新規登録機能なし）
- Supabase未設定時に環境変数で有効化できるデモログイン

「1週間以内」には今日から7日後までの予定が含まれます。メモはログインユーザーごとにブラウザー内へ保存されるため、別のブラウザーや端末とはまだ共有されません。

## 使用技術・サービス

- Next.js（App Router）、React、TypeScript
- Jest、React Testing Library、jsdom
- GitHub Actions（lint・test・build）
- Vercel
- Supabase Auth、`@supabase/ssr`
- [holidays-jp](https://holidays-jp.github.io/) の祝日JSON API（APIキー不要）

## 設計の工夫

- ブラウザー側から自分のAPI Route Handlerを呼び出し、祝日APIの取得と年ごとの絞り込みをサーバー側で行います。
- 祝日APIの応答を1日キャッシュし、外部APIの一時的な障害時はエラーを表示しつつメモ機能を使えるようにしています。
- Supabase AuthのCookieセッション、または署名付きデモセッションをサーバーで検証してからカレンダーを表示します。Next.js 16の`proxy.ts`でSupabaseセッションを更新します。
- ブラウザー側のメモ保存領域を認証ユーザーIDごとに分けています。クラウドDBへの保存はまだ実装していません。
- GitHub ActionsでPull Requestと`main`へのPush時に品質チェックを実行します。

## ログイン設定

### Supabaseを使う場合

1. Supabaseプロジェクトを作成し、Project URLとPublishable keyを取得します。
2. `.env.example`を参考に、プロジェクトのルートに`.env.local`を作成して`NEXT_PUBLIC_SUPABASE_URL`と`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`を設定します。
3. Supabase Authでメール・パスワード認証を有効にし、管理画面で作成したテスト用アカウントでログインします。アプリからの新規登録はできません。
4. VercelのProject Settings → Environment Variablesにも同じ2つの環境変数を設定して再デプロイします。

Publishable keyはブラウザーに公開されるキーです。`service_role`などの秘密キーは設定・公開しないでください。ログイン確認にはテスト用アカウントを使い、個人情報や他サービスで使うパスワードを入力しないでください。

### Supabaseを使わずに試す場合

1. `.env.example`の項目を`.env.local`に設定します。`DEMO_LOGIN_ID`と`DEMO_LOGIN_PASSWORD`は自分で決めたテスト用の認証情報、`DEMO_AUTH_SECRET`は32文字以上のランダムな文字列にしてください。
2. `.env.local`はGit管理対象外です。これらの値をソースコードや公開リポジトリに書かないでください。
3. `npm run dev`を再起動して、設定したデモIDとパスワードでログインします。Vercelで使う場合は、3つの`DEMO_...`値をProject Settings → Environment Variablesに設定して再デプロイしてください。

デモログインは1つの共有アカウントを使う動作確認用です。ユーザーごとの認証・データ保護や端末間同期が必要な本番運用にはSupabaseを使用してください。Supabaseとデモ認証の両方を設定した場合はSupabaseが優先されます。

## 開発

```bash
npm install
npm run dev
```

`http://localhost:3000` を開くとアプリを確認できます。

## 検証

```bash
npm run lint
npm test
npm run build
```
