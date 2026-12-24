# kh-html-explainer

技術解説・調査・比較のための個人用 Codex Skill。Markdown から、テーマと図を内包した単一の HTML を生成します。[サンプル原稿「HTTP キャッシュ再検証の設計ガイド」](examples/http-cache-validation.md)では、RFC を根拠に、処理フロー、方針の比較、HTTP の例、導入後の検証を説明しています。

## Mac・Windows で生成する

Node.js 22 以上を用意し、このリポジトリを Codex で開きます。サンプルの描画には Mac では Chrome または Chromium、Windows では Chrome、Edge または Chromium を使います。どちらも同じ固定版の Mermaid で描画します。

> $kh-html-explainer キャッシュ更新方式の比較を、日本語のHTML資料にしてください。処理フロー図と比較表を入れてください。

同梱の変換器を直接呼び出す場合は、リポジトリのルートで以下を実行します。初回の `npm ci` は依存パッケージを取得するため通常は通信が発生します。

### Mac

```sh
npm ci --ignore-scripts
mkdir -p out
node .agents/skills/kh-html-explainer/dist/render.mjs --offline --check examples/http-cache-validation.md out/http-cache-validation.html
open out/http-cache-validation.html
```

### Windows（PowerShell）

```powershell
npm.cmd ci --ignore-scripts
New-Item -ItemType Directory -Force -Path out | Out-Null
node .agents/skills/kh-html-explainer/dist/render.mjs --offline --check examples/http-cache-validation.md out/http-cache-validation.html
if ($LASTEXITCODE -eq 0) { Invoke-Item out/http-cache-validation.html }
```

Windows では Program Files（x86 含む）とユーザーの Local AppData を、Chrome、Edge、Chromium の順で探します。標準の場所にない場合や Edge を優先する場合は、変換前に `$env:KH_HTML_EXPLAINER_CHROMIUM` にローカルの実行ファイルの絶対パスを設定します。例として、Edge が次の場所にある場合は以下を使えます。

```powershell
$env:KH_HTML_EXPLAINER_CHROMIUM = "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe"
```

**Windows の通信制御** — 一時プロファイルで起動したブラウザをローカルのパイプで操作します。描画ページの全 URL をブロックし、オフライン状態を確認してから原稿を渡します。通信制御の設定に失敗した場合や、描画ページでリソース要求を検出した場合は生成を中止します。管理者権限や Windows ファイアウォールの設定変更は不要です。

ブラウザ自体のバックグラウンド通信は抑制しますが、Windows ではプロセス全体の通信遮断を保証できません。`--offline` は変換器による AWS 公式アイコン ZIP の取得を禁止する指定です。社内ポリシーでブラウザのリモートデバッグが禁止されている場合は、図の描画や `--check` が使えないことがあります。

### 出力とインストール

出力先の親ディレクトリを先に作ってください。既存ファイルへの上書きはエラーになります。別のリポジトリでも使う場合は `.agents/skills/kh-html-explainer` 一式を `~/.agents/skills/` に配置できます。[Codex の Skill 検出ルール](https://learn.chatgpt.com/docs/build-skills)

## Codex Cloud と iPhone で使う

1. このリポジトリを Codex Cloud の環境に接続します。Node.js 22 以上を選びます。同梱の変換器を使います。Mermaid図が含まれる場合は、下記の描画環境も用意します。AWS公式アイコンの初回取得が必要な場合は、下記のAWS構成図の手順を使います。
2. iPhone の ChatGPT アプリの Codex で、その環境から生成できる場合はタスクを開始します。Skill が選択肢に出なければ「`.agents/skills/kh-html-explainer/SKILL.md` を使ってHTMLを生成して」と指定します。使える Cloud 環境や起動方法はアカウントに表示される機能に従ってください。[Codex Cloud の環境設定](https://learn.chatgpt.com/docs/environments/cloud-environment)
3. タスクで HTML の添付を依頼し、添付を開くか「ファイル」に保存してプレビューします。使っているクライアントが HTML を添付できない場合は、生成した資料は別の非公開リポジトリで共有するか、Mac に保存した HTML を AirDrop で iPhone に渡します。Cloud の作業ディレクトリへのリンクは、iPhone からのダウンロード URL としては使えません。
4. iPhone から Mac 上の Codex を使う場合は、ChatGPT のリモート接続を設定して Mac のワークスペースで同じ Skill を起動できます。[リモート接続の設定](https://learn.chatgpt.com/docs/remote-connections)

## PC で読む

保存済みの HTML はオフラインで開けます。初期表示は OS の設定にかかわらずライト・1列です。

- **表示** — 上部の「表示」からライト／ダーク、1列／タイル、文字と図のサイズ（90〜130%）を切り替えます。タイルは広い画面で内容に応じてカード幅を配分します。
- **図の拡大** — 詳細図は最初から表示されます。「拡大」で図を大きく開き、もう一段拡大できます。Esc または「×」で元の場所に戻ります。
- **読み進める** — 概要図の下に、続く本文カードへのリンクを最大2件表示します。下へ進んだら上部の「↑ 概要図」で戻れます。狭い画面では1列になり、収まらない表・図・コードは枠内でスクロールできます。

## 確認事項と AI Agent へのコメント

確認事項は、対応する段落・表・図の直後に `> **確認事項**` で始まる引用を書きます。単一選択・複数選択・自由記述を使えます。参考リンクは末尾の `## 参考リンク` にまとめ、本文から `#references` で参照できます。

確認事項に回答するか、カード見出しの吹き出しアイコンから指示を書きます。段落単位の修正は上部の「注記」で対象を選びます。指示文には段落の引用と原稿の開始行が含まれます。

入力があると上部に「指示文」と件数が表示されます。ボタンを押すと、回答・コメント・注記をカードIDと見出し付きで一覧できます。同じボタンをもう一度押すか、Esc で閉じます。「指示文をコピー」で Codex などに貼り付けられます。クリップボードを使えないプレビューでは選択された指示文を手動でコピーしてください。入力は閲覧中だけ保持され、元の HTML への保存や外部送信は行いません。

## カードAに概要図と詳細図を並べる

[サンプル原稿](examples/http-cache-flow.md) は、上段で「誰が何を受け取るか」、下段で「どの条件で経路が変わるか」を示します。どちらも最初から表示され、JavaScript が動かないプレビューでも読めます。

```sh
mkdir -p out
node .agents/skills/kh-html-explainer/dist/render.mjs --offline --check \
  --detail-svg examples/http-cache-overview.svg \
  examples/http-cache-flow.md out/http-cache-flow.html
```

1. **概要図** — 最初の `##` 直後に Mermaid の `flowchart LR` と `accTitle: 概要図` を書きます。四角い箱を実線矢印でつないだ2〜5工程を、役割のアイコン付きで自動配置します。箱の中は `担当者<br/>申請を確認` のように2行にできます。1つの工程から補助的な参照先へ、ラベルなしの破線矢印を最大3本追加できます。分岐・循環など、この配置に合わない経路は通常の Mermaid 図を使います。
2. **詳細図** — 同じカードに2つ目の Mermaid 図を書くか、上の例のように `--detail-svg` を付けます。これだけを単独の本文に付けることはできません。概要と詳細の SVG で同じ矢印 ID を使っても、図ごとに区別されます。
3. **自由配置の概要図** — [同梱の Diagram Design](.agents/skills/kh-html-explainer/diagram-design/README.md) で図種を選び、静的 SVG を `--overview-svg` に渡します。この場合は導入直後にカードAが追加され、原稿の最初の `##` がBになります。`--detail-svg` も併用できます。

```sh
mkdir -p out
node .agents/skills/kh-html-explainer/dist/render.mjs --offline \
  --overview-svg examples/http-cache-overview.svg \
  examples/http-cache-overview.md out/http-cache-overview.html
```

アイコン付きの主経路は、ラベルから同梱の線画を選びます。外部画像・フォント・アイコン API は使いません。概要図で明示された `aws:ID` は検証済みキャッシュだけを使います。本文の AWS 公式アイコンもキャッシュだけで処理する場合は `--offline` を指定してください。

## AWS構成図

[Mermaidのサンプル原稿](examples/aws-mermaid.md)には、マルチアカウントとECSの構成例があります。シンプルなAWS構成図では、サービス名とアイコンを白い枠に収め、外枠と入れ子を薄いグレーの濃淡で区別します。[環境別CodePipelineの例](examples/aws-codecommit-cicd.md)は、ブランチと対応するパイプラインを同じ高さに表示します。[従来の原稿サンプル](examples/aws-architecture-samples.md)にある `aws` や `sequence` も引き続き使えます。

ガント以外の Mermaid 図には、リポジトリで初回に `npm ci --ignore-scripts` を実行します。これらの図の描画、静的 SVG の検証、`--check` には Chrome、Chromium または Windows 版 Edge が必要です。macOS ではネットワーク遮断に OS 標準の `sandbox-exec` を使います。Linux（x64/arm64）では Python 3 と `libseccomp.so.2` が必要です。ブラウザの実行ファイルを指定する場合は `KH_HTML_EXPLAINER_CHROMIUM` を、Skill をホームにコピーした場合は `KH_HTML_EXPLAINER_MERMAID_DIR` にリポジトリの `node_modules/mermaid` の絶対パスを設定できます。

Chromium のサンドボックスを起動できない隔離済みの Mac・Linux 環境では、`KH_HTML_EXPLAINER_CHROMIUM_NO_SANDBOX=1` を指定できます。OS のネットワーク遮断はこの設定でも有効です。Windows ではこの設定を無視し、ブラウザのサンドボックスを維持します。

```sh
npm ci --ignore-scripts
mkdir -p out
node .agents/skills/kh-html-explainer/dist/render.mjs examples/aws-mermaid.md out/aws-mermaid.html
```

原稿に `icon: "aws:ecs"` などのアイコンIDを書くと、対応するAWS公式アイコンを使います。シンプルなAWS構成図では、ノードの対応サービス名からもアイコンを補います。アイコンが必要でキャッシュが空なら、`--offline` を付けずに変換すると `curl` が固定版の公式ZIP全体を取得します。SHA-256で検証したZIPをキャッシュし、次回以降はそのZIPを再利用します。出力HTMLに埋め込むのは使用したアイコンだけです。[AWS公式アイコン](https://aws.amazon.com/architecture/icons/)

キャッシュ先は Mac では `~/Library/Caches/html-explainer`、Linux・Windows では `${XDG_CACHE_HOME:-~/.cache}/html-explainer`（Windows の既定は `%USERPROFILE%\.cache\html-explainer`）です。別の端末や Codex Cloud でダウンロードを禁止する場合は、検証済みの `aws-architecture-icons-2026-07-31.zip` をその環境のキャッシュ先に置くか、保存先を `HTML_EXPLAINER_CACHE_DIR` で指定して `--offline` を付けます。必要な ZIP がキャッシュにないときはエラーを表示します。完成 HTML には静的 SVG が入り、ZIP のない環境でもオフラインで閲覧できます。

## 原稿とセキュリティ

- フロー図・シーケンス図・状態遷移図・ER図・棒／折れ線グラフは標準のMermaidで書きます。ガントも日付、工程、依存関係、進捗をMermaidで書けます。[ガントのサンプル原稿](examples/release-schedule.md)
- 会社別の体制図は、`flowchart LR` の `accTitle` に「体制図」または「組織図」と書き、会社ごとに `subgraph` を使います。シンプルな指揮系統は、同じ大きさの枠に、階層ごとに左から横並びで表示します。[体制図のサンプル原稿](examples/project-team.md)
- タイムラインにはMarkdownの表、ディレクトリツリーには入れ子のリストを使います。専用の見出しを添えた箇所だけをHTMLで装飾します。警告は引用、変更はunified diffで書きます。[各書式のサンプル原稿](examples/portable-components.md)
- Markdown の生 HTML、外部画像、外部 CSS、外部フォント、入力由来の JavaScript の実行を防ぎます。外部 URL はテキストとして保持します。 `#top`／`#section-1` 形式のリンクは文書内で動作します。
- 変換時に CSS と SVG をインライン化し、CSP は固定の CSS と操作用スクリプトのハッシュだけを許可します。完成した HTML の閲覧に通信は不要です。変換時の Windows の通信制御については上記の PowerShell の手順を参照してください。
- UTF-8 と入力サイズ、図の構造と参照を検証します。HTML は変換成功後に書き出し、既存の出力先は保護します。
- 概要・詳細の静的 SVG は各64 KiB、512要素までです。`title`、`desc`、`viewBox` を必須とし、許可した図形・属性だけを新しい SVG にコピーします。外部参照、画像、スクリプト、スタイル、イベント属性、DOCTYPE は拒否します。
- 同じ原稿・同じ変換器・同じ Node/ICU 環境で、同じ内容の HTML が得られます。ガント以外のMermaid図は、生成時のChromiumのバージョンとシステムフォントも揃えてください。ファイル名、時刻、乱数は HTML に含めません。

## 原稿の警告

変換時に本文の長い文・段落をチェックし、段落または手順の開始行を標準エラーに出します。日本語の目安は説明45文字、番号付き手順35文字、段落6文です。英語などの語数で数える文章は、説明25語、番号付き手順20語が目安です。見出し、表、コード、図と確認欄の入力、URL、参考リンクの一覧は長さの対象から外します。

`--check` を付けると、生成した HTML をブラウザのオフライン設定を有効にしたページで開き、PC幅1280pxと狭い幅390pxでページと概要図の横はみ出しを確認します。PC幅では図の文字サイズ、文字の枠外へのはみ出し、図や本文と一致する長い文、「必要に応じて」など判断条件が曖昧になりやすい表現も調べます。意味上の重複や判断の妥当性は、読者の立場で具体例を一つ当てはめて確認します。

警告だけなら文面を変えずにHTMLを生成し、標準出力には出力先のパスを表示します。1回の変換では最初の20件と残りの件数を表示します。

## 保守

```sh
npm ci --ignore-scripts
npm run build
npm test
```

`scripts/` の読みやすいソースを編集し、`dist/` の変換器とライセンス表記を再生成して Git に含めます。npm への接続は依存を取得するときにだけ必要です。変換器は markdown-it と Dagre をバンドルしています。

Mermaidは `package-lock.json` で固定し、ガント以外のMermaid図の変換時にだけ読み込みます。バージョンを更新する場合は、`mermaid.mjs` のELKの間隔調整とサンプルの表示を確認します。Chromiumを用意した環境では `KH_HTML_EXPLAINER_TEST_MERMAID=1 npm test` でMermaid図の変換もテストします。

Windows で実際のブラウザを使ってテストする場合は、PowerShell で次のように実行します。

```powershell
$env:KH_HTML_EXPLAINER_TEST_MERMAID = '1'
npm.cmd test
```

Markdown に執筆を集中させる方針は [answer-me-with-html v0.6.2](https://github.com/QingYunA/answer-me-with-html/tree/v0.6.2) を参考にしました。変換処理、テーマ、図の入力形式はこのリポジトリで保守します。
