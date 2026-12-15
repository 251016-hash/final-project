# TODOカレンダー

日付を選んで予定やメモを登録できるカレンダーアプリです。

## 主な機能

- 月ごとのカレンダー表示と日付の選択
- 日付ごとのメモの追加・編集・削除
- 予定を「期限を過ぎた予定」「1週間以内」「それ以外」に分けて集計
- メモをブラウザーのローカルストレージに保存
- 日本の祝日をWeb APIから取得して表示
- 環境変数で設定したデモアカウントによるログイン

「1週間以内」には今日から7日後までの予定が含まれます。メモはブラウザー内に保存されるため、別のブラウザーや端末とは共有されません。

## 使用技術・サービス

- Next.js（App Router）、React、TypeScript
- Jest、React Testing Library、jsdom
- GitHub Actions（lint・test・build）
- Vercel
- [holidays-jp](https://holidays-jp.github.io/) の祝日JSON API（APIキー不要）

## 設計の工夫

- 祝日APIの取得と年ごとの絞り込みは、自作のAPI Route Handlerを通して行います。
- 祝日APIの応答をキャッシュし、外部APIの一時的な障害時もメモ機能を使えるようにしています。
- ログイン情報はサーバー環境変数で管理し、ログイン後は署名付きHttpOnly Cookieでセッションを確認します。
- メモはブラウザーのローカルストレージに保存します。サーバー側のデータベース保存や端末間同期はありません。
- GitHub ActionsでPull Requestと`main`へのPush時に品質チェックを実行します。

## ログイン設定

新規登録機能はありません。管理者が設定した共有デモアカウントでログインします。

### ローカル開発

1. `.env.example`を参考に、プロジェクトのルートに`.env.local`を作成します。
2. `DEMO_LOGIN_ID`、`DEMO_LOGIN_PASSWORD`、`DEMO_AUTH_SECRET`を設定します。シークレットは32文字以上のランダムな値にしてください。
3. `.env.local`はGit管理対象外です。認証情報をソースコードや公開リポジトリに書かないでください。
4. `npm run dev`を実行し、設定したIDとパスワードでログインします。

### Vercelへの設定

1. Vercelの対象プロジェクトで **Settings → Environment Variables** を開きます。
2. `DEMO_LOGIN_ID`、`DEMO_LOGIN_PASSWORD`、`DEMO_AUTH_SECRET`を追加します。公開用には **Production** を選びます。Previewでも使う場合はPreviewも選択します。
3. 保存後、最新のProductionデプロイを再デプロイします。環境変数は新しいデプロイから反映されます。

このアカウントは共有アカウントです。公開サイトでは認証情報を知っている人がログインできます。テスト用途に限定し、個人情報や重要な内容を保存しないでください。

## 開発

```bash
npm install
npm run dev
```

`http://localhost:3000`を開くとアプリを確認できます。

## 検証

```bash
npm run lint
npm test
npm run build
```
