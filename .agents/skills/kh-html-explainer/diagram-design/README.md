# 概要図用の Diagram Design

[Diagram Design の `bba73a8`](https://github.com/cathrynlavery/diagram-design/tree/bba73a8115d619bf7b48256b1bf81d5351f26463/skills/diagram-design) をもとに、図種の選定ガイド、静的テンプレート、構成図とフロー図の詳細リファレンス、標準ライブラリで動く配置検査を収録しています。テンプレートはローカルフォントを使うように調整しています。[MITライセンス](LICENSE)

## 入口から結果までを見せる

1. 冒頭で読者が理解すべき問いを一つ決める。[図の選定ガイド](references/type-selection.md) で、伝える関係や変化に合う図種を選ぶ。選んだ図種の行に詳細リファレンスがあれば参照する。
2. 単純な主経路なら [Skill の概要図の例](../SKILL.md#冒頭の概要図) に従い、Mermaid で書く。内蔵アイコンを自動配置できる。分岐や境界の自由配置が重要なときは [静的テンプレート](assets/template.html) の SVG 部分を使う。
3. 詳細図には、権限の境界や戻り経路など、概要を見ただけでは判断できないことを示す。冒頭で概要と詳細を続けて見せる。PC幅では横長の配置を優先し、経路に沿って読める位置にラベルを置く。主な文字は16〜18px、補助ラベルは14pxが目安。役割に合わせて線画と文字を併記する。
4. 各 SVG に `viewBox`、`title`、`desc` を設定し、色や文字サイズは表示属性で指定する。UTF-8 の `.svg` ファイルに保存し、下のコマンドで配置を検査する。変換器に `--offline --check` と `--overview-svg FILE.svg` または `--detail-svg FILE.svg` を渡す。同じページに両方を指定できる。

```sh
python3 scripts/verify_geometry.py /absolute/path/to/overview.svg
```

## ライト・ダーク両方で読める配色

基本の文字に `#25394b` を使い、図全体を次の色だけで描くと、HTML のダーク表示に合わせて切り替わる。独自色を含む図は全体を原色のまま保つ。SVG ファイル自体には通常の色コードを書く。

- **背景と境界** — 白 `#ffffff`、薄いグレー `#f5f7f9`、外枠 `#d9e2e9`、箱の枠 `#adc0d0`
- **説明と線** — 本文 `#25394b`、補足 `#466078`、矢印 `#526e84`、アイコン `#385c76`
- **強調** — 背景 `#e8f6f1`、枠 `#63af9b`、文字 `#086654`、矢印 `#087462`

## アイコンの安全な描き方

アイコンは図内の `path`、`circle` などで描く。たとえば権限の境界には次の鍵を添え、隣に何が制限されているかを書く。装飾用の線画は読み上げから外す。

```svg
<g transform="translate(32 24)" aria-hidden="true" fill="none" stroke="#385c76"
   stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
  <path d="M4 10h16v11H4zM7 10V7a5 5 0 0 1 10 0v3m-5 5v2"/>
</g>
<text x="66" y="42" font-size="16" fill="#25394b">管理者のみ変更可能</text>
```

アイコンを外部から取得しない。`image`、`use`、Webフォント、スクリプト、イベント属性、CSS、外部URLは使わない。矢印やクリップは同じ SVG の `defs` から参照する。変換時に許可された要素・属性・同じ図の参照だけを取り込む。

上流リファレンスに出る未収録の補助機能は任意の参考です。この手順は同梱ファイルとローカルフォントで完結します。
