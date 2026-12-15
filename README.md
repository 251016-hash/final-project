# よりみちカレンダー

日付を選んで予定やメモを登録できる、シンプルなカレンダーアプリです。

## 主な機能

- 月ごとのカレンダー表示と日付の選択
- 日付ごとのメモの追加・編集・削除
- 登録した予定を「期限を過ぎた予定」「1週間以内」「それ以外」に分けて集計
- メモをブラウザーのローカルストレージに自動保存
- 日本の祝日をWeb APIから取得してカレンダーに表示

「1週間以内」には今日から7日後までの予定が含まれます。メモは保存したブラウザー内に保存されるため、別のブラウザーや端末とは共有されません。

## 使用技術・サービス

- Next.js（App Router）、React、TypeScript
- Jest、React Testing Library、jsdom
- GitHub Actions（lint・test・build）
- Vercel
- [holidays-jp](https://holidays-jp.github.io/) の祝日JSON API（APIキー不要）

## 設計の工夫

- ブラウザー側から自分のAPI Route Handlerを呼び出し、祝日APIの取得と年ごとの絞り込みをサーバー側で行います。
- 祝日APIの応答を1日キャッシュし、外部APIの一時的な障害時はエラーを表示しつつメモ機能を使えるようにしています。
- メモは現時点ではブラウザーのローカルストレージに保存します。クラウドDBには保存しません。
- GitHub ActionsでPull Requestと`main`へのPush時に品質チェックを実行します。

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
