# 概要図用の Diagram Design

[Diagram Design の `bba73a8`](https://github.com/cathrynlavery/diagram-design/tree/bba73a8115d619bf7b48256b1bf81d5351f26463/skills/diagram-design) をもとに、図種の選定ガイド、静的テンプレート、構成図とフロー図の詳細リファレンス、標準ライブラリで動く配置検査を収録しています。テンプレートはローカルフォントを使うように調整しています。[MITライセンス](LICENSE)

## 概要図を描く

1. 冒頭で読者が理解すべき問いを一つ決める。[図の選定ガイド](references/type-selection.md) で、伝える関係や変化に合う図種を選ぶ。選んだ図種の行に詳細リファレンスがあれば参照する。
2. [静的テンプレート](assets/template.html) の SVG 部分を使い、選んだ図種の配置に沿って直接描く。図ごとに `viewBox`、`title`、`desc` を設定する。図形の色や文字サイズは SVG の表示属性で指定し、必要に応じて図種に合った線や図形を使う。
3. 完成した `<svg>` 要素を UTF-8 の `.svg` ファイルにする。下のコマンドで重なりや接続線を確認してから、`render.mjs --offline --overview-svg FILE.svg` に渡す。変換時に別途、許可された要素・属性・同一SVG内の参照だけを検証する。

```sh
python3 scripts/verify_geometry.py /absolute/path/to/overview.svg
```

上流リファレンスに出る未収録の補助機能は任意の参考です。この手順は同梱ファイルとローカルフォントで完結します。
