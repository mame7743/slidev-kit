# Slidev Kit

**Markdownで内容を書き、レイアウトとテーマを選ぶ。**

Slidev Kitは、Markdownで書いた内容をスライドにするSlidevテーマです。文章・表・図の構成をMarkdownで指定し、見た目はテーマに任せられます。

設計から制作・レビューまでの手順は、[共通Skill](.agents/skills/business-slides/SKILL.md)と[制作原則](knowledge/logical-design/pyramid-and-slides.md)を参照してください。Agentなしでも[作業テンプレート](.agents/skills/business-slides/references/working-template.md)を使えます。

## なぜ作った？

スライドごとに色や余白を調整せず、伝える内容に集中できるように作りました。Markdownを編集すると、ブラウザのプレビューにすぐ反映されます。AIの設定やAPIキーは不要です。

## 何ができる？

- 見出しや箇条書き、表、MermaidをMarkdownで書く
- 17種類のレイアウトから、スライドごとに構成を選ぶ
- 文字サイズや余白などを共通の設定で調整する
- `classic`、`minimal`、`tech`、`bold`の4テーマを、本文を変えずに切り替える
- Slidevでプレビューし、必要に応じてPDFに出力する

## まず試す

Node.js **22.12以上**とnpmが必要です。Slidev **53.0.0**で検証しています。

```sh
git clone https://github.com/mame7743/slidev-kit.git
cd slidev-kit
npm ci
npm run dev
```

ブラウザに表示されたデッキを見ながら、[`examples/quickstart/slides.md`](examples/quickstart/slides.md) を編集してください。変更はプレビューにすぐ反映されます。このサンプルはリポジトリ内で動かすためのものです。

## テーマを切り替える

先頭のfrontmatterでデッキ全体のデザインを選びます。

```yaml
---
theme: ../../packages/theme
themeConfig:
  variant: classic
---
```

`classic`（既定）、`minimal`、`tech`、`bold`から選べます。テーマを変えても、レイアウトと本文は共通です。スライドごとの配置を指定する `variant` とは別の設定です。[テーマ切り替え例](examples/theme-comparison/README.md)で、4テーマの特徴と設定方法を確認できます。

同じ本文スライドで、4テーマの見た目を比べられます。

<table>
  <tr>
    <th>Classic（既定）</th>
    <th>Minimal</th>
  </tr>
  <tr>
    <td><img src="docs/images/theme-classic.png" width="480" alt="白地にネイビーを使ったClassicテーマ" /></td>
    <td><img src="docs/images/theme-minimal.png" width="480" alt="オフホワイトに青を使ったMinimalテーマ" /></td>
  </tr>
  <tr>
    <th>Tech</th>
    <th>Bold</th>
  </tr>
  <tr>
    <td><img src="docs/images/theme-tech.png" width="480" alt="ダークネイビーにシアンを使ったTechテーマ" /></td>
    <td><img src="docs/images/theme-bold.png" width="480" alt="クリーム色にオレンジを使ったBoldテーマ" /></td>
  </tr>
</table>

### 色をカスタマイズする

プロジェクト直下の `designs/classic/tokens.ts` で、`classic` の色・フォント・装飾を上書きできます。`minimal` / `tech` / `bold`も同じ構成です。

```ts
import type { DesignTokens } from 'slidev-kit/interface/tokens.ts'

const tokens: DesignTokens = {
  colors: {
    primary: '#24466b', accent: '#24466b', background: '#ffffff', surface: '#f1f5f9',
    text: '#273449', muted: '#65758a', line: '#d5dfe9', chart: ['#24466b', '#4d7ca8'],
  },
  font: "'Noto Sans JP', Arial, sans-serif",
  radius: '4px', border: '1px solid var(--kit-line)', topStyle: 'solid', topWidth: '3px',
}
export default tokens
```

同じディレクトリの `index.ts` でDesignオブジェクトに `tokens` を含め、`npm run tokens:check` で検証します。詳しい契約と追加手順は [デザインガイド](docs/designs.md) を参照してください。

## レイアウトを選ぶ

[レイアウトカタログ](catalog/README.md)で、17種類の用途・プレビュー・コピー用サンプルを確認できます。各スライドのfrontmatterで `layout` を指定し、本文をMarkdownで記述します。

```md
---
layout: comparison
variant: balanced
---

# 新旧方式の比較

::left::

## 従来
- 手動設定

::right::

## 改善後
- 自動化
```

`variant: balanced` は、このスライド内の配置指定です。テーマ全体のデザインは、上記の `themeConfig.variant` で切り替えます。

### 17種類のレイアウト

各画像をクリックすると、用途や設定例を確認できます。

<table>
  <tr>
    <td><a href="catalog/layouts/cover.md"><img src="catalog/previews/cover.png" width="240" alt="表紙レイアウト"></a><br><a href="catalog/layouts/cover.md">表紙</a></td>
    <td><a href="catalog/layouts/section.md"><img src="catalog/previews/section.png" width="240" alt="章扉レイアウト"></a><br><a href="catalog/layouts/section.md">章扉</a></td>
    <td><a href="catalog/layouts/content.md"><img src="catalog/previews/content.png" width="240" alt="標準本文レイアウト"></a><br><a href="catalog/layouts/content.md">標準本文</a></td>
  </tr>
  <tr>
    <td><a href="catalog/layouts/agenda.md"><img src="catalog/previews/agenda.png" width="240" alt="アジェンダレイアウト"></a><br><a href="catalog/layouts/agenda.md">アジェンダ</a></td>
    <td><a href="catalog/layouts/end.md"><img src="catalog/previews/end.png" width="240" alt="締めレイアウト"></a><br><a href="catalog/layouts/end.md">締め</a></td>
    <td><a href="catalog/layouts/split.md"><img src="catalog/previews/split.png" width="240" alt="2カラムレイアウト"></a><br><a href="catalog/layouts/split.md">2カラム</a></td>
  </tr>
  <tr>
    <td><a href="catalog/layouts/comparison.md"><img src="catalog/previews/comparison.png" width="240" alt="対比レイアウト"></a><br><a href="catalog/layouts/comparison.md">対比</a></td>
    <td><a href="catalog/layouts/summary.md"><img src="catalog/previews/summary.png" width="240" alt="まとめレイアウト"></a><br><a href="catalog/layouts/summary.md">まとめ</a></td>
    <td><a href="catalog/layouts/cards.md"><img src="catalog/previews/cards.png" width="240" alt="カード一覧レイアウト"></a><br><a href="catalog/layouts/cards.md">カード一覧</a></td>
  </tr>
  <tr>
    <td><a href="catalog/layouts/table.md"><img src="catalog/previews/table.png" width="240" alt="データ表レイアウト"></a><br><a href="catalog/layouts/table.md">データ表</a></td>
    <td><a href="catalog/layouts/quote.md"><img src="catalog/previews/quote.png" width="240" alt="引用レイアウト"></a><br><a href="catalog/layouts/quote.md">引用</a></td>
    <td><a href="catalog/layouts/visual.md"><img src="catalog/previews/visual.png" width="240" alt="図・画像中心レイアウト"></a><br><a href="catalog/layouts/visual.md">図・画像中心</a></td>
  </tr>
  <tr>
    <td><a href="catalog/layouts/chart.md"><img src="catalog/previews/chart.png" width="240" alt="グラフ中心レイアウト"></a><br><a href="catalog/layouts/chart.md">グラフ中心</a></td>
    <td><a href="catalog/layouts/metrics.md"><img src="catalog/previews/metrics.png" width="240" alt="主要指標レイアウト"></a><br><a href="catalog/layouts/metrics.md">主要指標</a></td>
    <td><a href="catalog/layouts/roadmap.md"><img src="catalog/previews/roadmap.png" width="240" alt="ロードマップレイアウト"></a><br><a href="catalog/layouts/roadmap.md">ロードマップ</a></td>
  </tr>
  <tr>
    <td><a href="catalog/layouts/process.md"><img src="catalog/previews/process.png" width="240" alt="工程レイアウト"></a><br><a href="catalog/layouts/process.md">工程</a></td>
    <td><a href="catalog/layouts/code.md"><img src="catalog/previews/code.png" width="240" alt="コード解説レイアウト"></a><br><a href="catalog/layouts/code.md">コード解説</a></td>
    <td></td>
  </tr>
</table>

[レイアウトカタログ](catalog/README.md)では、各レイアウトの用途やコピー用サンプルも確認できます。

## 余白や文字サイズを調整する

17種類のレイアウトでは、共通の `density` 設定で本文の文字サイズや余白を調整できます。スライドごとに指定する場合は、frontmatterに追加します。

```yaml
---
layout: comparison
density: compact
---
```

`density` は `normal`（標準）、`relaxed`（文字を大きくし、余白を広く）、`compact`（文字を小さくし、余白を詰める）から選べます。デッキ全体に適用する場合は、frontmatterの `themeConfig` に `density` を設定します。

## 自分のデッキを作る

リポジトリ内でサンプルを複製して始められます。

```sh
cp -R examples/quickstart examples/my-report
npx slidev examples/my-report/slides.md
```

この方法はリポジトリの依存関係とテーマを使います。リリース版から独立したプロジェクトを作る場合は、[CLIガイド](packages/cli/README.md)の`slidev-kit init`を使ってください。

PDFが必要な場合は、初回のみChromiumをインストールしてから出力します。

```sh
npx playwright install chromium
npm run export
```

## 設計から制作する

資料の目的や読者を整理し、メッセージとサポートの階層を設計してからスライドに展開できます。[共通Skill](.agents/skills/business-slides/SKILL.md)には設計・制作・レビューの手順があり、[作業テンプレート](.agents/skills/business-slides/references/working-template.md)はAgentを使わずにも利用できます。考え方は[制作原則](knowledge/logical-design/pyramid-and-slides.md)を参照してください。

Storyの論理構造をMarkdownで記述・検証するMVPも用意しています。開発ツリーではCLIで検証やMermaid出力を試せます。VS Code拡張ではPyramid DesignerからStoryを編集できます。詳しくは[Storyガイド](docs/story.md)と[VS Code拡張ガイド](docs/vscode-extension.md)を参照してください。Story機能はまだ開発中で、配布CLIへの収録状況は[CLIガイド](packages/cli/README.md)を確認してください。

## 次に読む

- [はじめてのデッキ](examples/quickstart/README.md) — Markdownからプレビュー・PDFまで
- [テーマを切り替える](examples/theme-comparison/README.md) — Classic / Minimal / Tech / Boldの比較
- [レイアウトを選ぶ](catalog/README.md) — 1枚単位の用途・プレビュー・コピー用サンプル
- [全17レイアウトを見る](examples/all-layouts/README.md) — 一覧用のデッキ

## もっと知りたいとき

- [CLI・テンプレート・エージェント・MCP](packages/cli/README.md)
- [独自デザインと共有方法](docs/designs.md)
- [執筆・検査ガイド](docs/phase1/phase1-usage.md)
- [ドキュメント索引](docs/README.md)

MIT License
