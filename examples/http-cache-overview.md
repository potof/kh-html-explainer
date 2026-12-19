# HTTP キャッシュの再利用と再検証

再検証で `304` が返ると、保存済みの本文を使えます。

## 再検証の通信はどう進むか

```mermaid
sequenceDiagram
  accTitle: 条件付きGETの応答
  autonumber
  participant C as キャッシュ
  participant O as オリジン
  C->>O: GET と If-None-Match
  alt 選ばれた表現に変更なし
    O-->>C: 304（本文なし）
  else 変更あり
    O-->>C: 200 と新しい本文・ETag
  end
```

キャッシュは `304` のヘッダーで、保存済みの応答の情報を更新します。

## 公開APIのキャッシュ方針をどう決めるか

| 要件 | Cache-Control の例 |
| --- | --- |
| 最大60秒の古さを許容できる | `public, max-age=60` |
| 再利用前に毎回確認したい | `public, no-cache` |
