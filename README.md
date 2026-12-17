# TODOカレンダー

日付を選んで予定やメモを登録できるカレンダーアプリです。

## 主な機能

- 月ごとのカレンダー表示と日付の選択
- 日付ごとのメモの追加・編集・削除
- 予定を「期限を過ぎた予定」「1週間以内」「それ以外」に分けて集計
- メモをブラウザーのローカルストレージに保存
- 日本の祝日をWeb APIから取得して表示
- 環境変数で設定した複数のユーザーアカウントによるログイン

「1週間以内」には今日から7日後までの予定が含まれます。メモはブラウザー内に保存されるため、別のブラウザーや端末とは共有されません。

## 使用技術・サービス

- Next.js（App Router）、React、JavaScript
- Jest、React Testing Library、jsdom
- GitHub Actions（lint・test・build）
- Vercel
- [holidays-jp](https://holidays-jp.github.io/) の祝日JSON API（APIキー不要）

## 設計の工夫

- 祝日APIの取得と年ごとの絞り込みは、自作のAPI Route Handlerを通して行います。
- 祝日APIの応答をキャッシュし、外部APIの一時的な障害時もメモ機能を使えるようにしています。
- ログイン情報はサーバー環境変数で管理し、ログイン後は署名付きHttpOnly Cookieでセッションを確認します。
- ユーザーIDごとにブラウザーのローカルストレージを分けます。サーバー側のデータベース保存や端末間同期はありません。
- GitHub ActionsでPull Requestと`main`へのPush時に品質チェックを実行します。

## ログイン設定

新規登録機能はありません。管理者が環境変数で設定したアカウントだけがログインできます。

### ローカル開発

1. `.env.example`を参考に、プロジェクトのルートに`.env.local`を作成します。
2. 1つ目のアカウントは`DEMO_LOGIN_ID`と`DEMO_LOGIN_PASSWORD`に設定します。シークレットは`DEMO_AUTH_SECRET`に32文字以上のランダムな値を設定してください。
3. 追加アカウントは、`DEMO_LOGIN_ACCOUNTS`にJSON配列で設定します。各要素は`{"loginId":"user2","password":"8文字以上のパスワード"}`の形式です。`DEMO_LOGIN_ID`と`DEMO_LOGIN_PASSWORD`のアカウントも引き続き利用できます。
4. `.env.local`はGit管理対象外です。認証情報をソースコードや公開リポジトリに書かないでください。
5. `npm run dev`を実行し、設定したIDとパスワードでログインします。

### Vercelへの設定

1. Vercelの対象プロジェクトで **Settings → Environment Variables** を開きます。
2. `DEMO_LOGIN_ID`、`DEMO_LOGIN_PASSWORD`、`DEMO_AUTH_SECRET`を追加します。公開用には **Production** を選びます。複数ユーザーにする場合は`DEMO_LOGIN_ACCOUNTS`にもJSON配列を設定します。Previewでも使う場合はPreviewも選択します。
3. 保存後、最新のProductionデプロイを再デプロイします。環境変数は新しいデプロイから反映されます。

メモはユーザーIDごとに分かれますが、ブラウザー内に保存されるため別端末には同期されません。公開サイトでは設定したアカウントを利用できる人がログインできます。認証情報を安全に管理し、個人情報や重要な内容は保存しないでください。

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
