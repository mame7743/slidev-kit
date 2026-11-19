# デザイン variant と interface 契約

各 Slidev プロジェクトの `designs/<variant>/index.ts` に Design を定義すると、同梱デザインを上書きできます。Vite 設定がプロジェクト直下の variant を検出し、組み込み variant より優先して読み込みます。

```text
my-deck/
  designs/acme/
    index.ts
    PageRoot.vue
    DefaultPage.vue   # 一般ページの部品を配置
    Header.vue        # 任意の差し替え
    CoverPage.vue     # 任意のKit layout
    SectionPage.vue   # 任意のKit layout
    EndPage.vue       # 任意のKit layout
```

## 公開17IDの組み込みテーマ

`themeConfig.variant`では`classic`、`minimal`、`tech`、`bold`を選べます。既定は`classic`です。スライド直下の`variant`はレイアウト内の配置指定で、テーマ名とは別です。

17種類のlayout IDとMarkdownのslot契約は共通ですが、描画はテーマごとに実装できます。組み込み4テーマは`cover`、`section`、`end`を専用コンポーネントで描き、他のIDは共通KitSlideを使います。テーマは必要なIDだけ上書きでき、未実装のIDは共通実装にフォールバックします。

`default` / `mono` / `dark` は旧テーマ経路で `--theme-*` と `designs/palettes.json` を使います。プロジェクト独自DesignでKitの公開layout契約を使う場合は、`themeConfig.layoutSystem: kit`を明示します。`themeConfig.variant`の名前でプロジェクト直下の`designs/<variant>/index.ts`が解決され、Designのtokensとlayout overridesが適用されます。指定しなければ従来のレイアウト経路を維持します。

公開レイアウトのwrapperは `packages/theme/layouts/*.vue`、共通描画は `packages/theme/components/kit/KitSlide.vue` と `ContentLayout.vue` にあります。registry・catalog対象外の旧wrapperは `packages/theme/layouts/extras/` に分離しています。extrasはSlidevのlayouts再帰走査によるbasename登録で手書き利用でき、既存テストでも使用しますが、catalogサンプルとpreviewは生成しません。公開状態と実装種別の判定は [自動生成のレイアウト判定表](layout-inventory.md) を唯一の正とします。

詳細は [Phase2利用ガイド](phase2/README.md) を参照してください。

## 主メッセージとサポートの階層

共通KitSlideの本文レイアウトでは、H1を唯一の主メッセージ、H2以下と図表・本文をサポートとして扱います。
サポートの見出しは主メッセージより小さく・軽くし、サポート領域全体を24px右にずらします。
見出しを二つの同格なメッセージとして見せないための配置です。意味的に独立した別の主張ならスライド分割を検討してください。

densityは任意の表示設定です。本文のサイズ・行間・間隔だけを変更し、主メッセージの38pxの文字サイズとスライド外周の44pxの余白は変更しません。
表紙・章扉・締めは専用構成を維持します。旧デザイン経路や独自layout overrideは対象外です。

[密度別の入力・プレビュー・PDF見本](../examples/message-support/README.md)で比較できます。
`node scripts/verify-message-support-browser.mjs`で4テーマの主従関係と出力を検証します。
既存のPhase1/Phase2ブラウザ検証にも本文レイアウトの階層・密度間のメッセージ位置不変の検査を追加しています。

## DesignTokens（色・書体・装飾）

`Design.tokens` は任意項目ですが、省略時はclassicと同じ `defaultTokens` が使われます。各組み込みDesignの単一ソースは `packages/theme/designs/<name>/tokens.ts` です。KitSlideは次の14個のCSS変数をルート要素へランタイム注入し、CSS生成物は作りません。

| DesignTokensキー | CSS変数 | 用途 |
| --- | --- | --- |
| `colors.primary` | `--kit-primary` | 主ブランド色、主要な罫線・見出し |
| `colors.accent` | `--kit-accent` | 強調色、接続線 |
| `colors.background` | `--kit-background` | スライド背景 |
| `colors.surface` | `--kit-surface` | パネル・カード背景 |
| `colors.text` | `--kit-text` | 本文の主文字色 |
| `colors.muted` | `--kit-muted` | 補助文字色 |
| `colors.line` | `--kit-line` | 区切り線・境界線 |
| `colors.chart[0]` | `--kit-chart-1` | グラフ第1系列 |
| `colors.chart[1]` | `--kit-chart-2` | グラフ第2系列 |
| `font` | `--kit-font` | 本文フォントスタック |
| `radius` | `--kit-radius` | パネル角丸 |
| `border` | `--kit-border` | パネル境界線（`var(--kit-line)`を利用可能） |
| `topStyle` | `--kit-top-style` | 上端ルールの線種 |
| `topWidth` | `--kit-top-width` | 上端ルールの太さ |

`colors.*` は `#rrggbb` 形式です。chartの2色は異なる値にし、text/backgroundは4.5以上、primary/backgroundは3以上のコントラスト比を確保します。`topStyle` は `solid` / `dashed` / `dotted` / `none` です。`shared/tokens.css` に残る文字サイズ・余白はdensity別の寸法契約で、この14変数とは別です。

### Designへtokensを追加する

1. `designs/<name>/tokens.ts` に `DesignTokens` を定義する。
2. `designs/<name>/index.ts` のDesignオブジェクトへ `tokens` を含める。
3. `npm run tokens:check` で必須キー、色形式、コントラスト、palette整合を検証する。

```ts
import type { Design } from 'slidev-kit/interface/design.ts'
import PageRoot from './PageRoot.vue'
import tokens from './tokens'

const design: Design = { Root: PageRoot, tokens }
export default design
```

## 共通 interface

kit は `slides.md` のfrontmatter・本文を正規化し、ページデータと名前付きslotをテーマのlayout componentへ渡します。共通契約は`slidev-kit/interface/design`から利用できます。

- `GeneralPageData`: header / footer情報、takeaway、chrome表示設定
- `CoverPageData` / `EndPageData`: 旧テーマ経路の表紙・締め用データ
- `LayoutPageData`: Kit layoutのID、frontmatter、variant / density、ページ番号、chrome、Header / Footerコンポーネント
- `Design.layouts`: `cover`、`section`、`end`など公開17 IDごとの任意のVueコンポーネント

共通化するのはlayout IDと本文slotの意味・入力契約です。各テーマのlayout componentはDOM、配置、背景、装飾を自由に実装できます。layoutが`Design.layouts`にない場合は共通KitSlideへフォールバックします。slot名と必須条件は`packages/theme/registry/layouts.json`が定義します。

```ts
import type { Design } from 'slidev-kit/interface/design.ts'
import PageRoot from './PageRoot.vue'
import DefaultPage from './DefaultPage.vue'
import Header from './Header.vue'

const design: Design = { Root: PageRoot, DefaultPage, Header }
export default design
```

`DefaultPage.vue` は `page: GeneralPageData` を受け取り、本文を default slot で受け取ります。共通部品を使って好きな順序・構成にできます。

```vue
<script setup lang="ts">
import type { GeneralPageData } from 'slidev-kit/interface/design.ts'
import PageBody from 'slidev-kit/designs/standard/PageBody.vue'
import Header from './Header.vue'
import Footer from './Footer.vue'

defineProps<{ page: GeneralPageData }>()
</script>

<template>
  <Header v-if="page.chrome.showHeader" v-bind="page.header" />
  <main class="my-page-body"><PageBody :takeaway="page.takeaway"><slot /></PageBody></main>
  <Footer v-if="page.chrome.showFooter" v-bind="page.footer" />
</template>
```

Header の契約 props は `title`・`section`・`organization`・`affiliation`・`presenter`・`date`・`logo`・`classification`・`options`、Body は `takeaway` と default slot、Footer は `department`・`documentId`・`revision`・`pageNumber`・`totalPages`・`logo`・`options` です。未指定値は省略表示し、`options` の項目が `false` ならその情報を表示しません。`options.compact` は補助情報を抑えます。

## optional 設定の置き場所

`package.json` の `slidev.themeConfig` でデッキ全体の表示方針を指定します。テーマ実装は既定値を持てます。

```json
{
  "slidev": {
    "themeConfig": {
      "variant": "acme",
      "layoutSystem": "kit",
      "organization": "Example Inc.",
      "affiliation": "企画部",
      "presenter": "山田太郎",
      "date": "2026-11-03",
      "logo": "/logo.svg",
      "department": "企画部",
      "totalPages": 20,
      "classification": "社外秘",
      "documentId": "PLAN-001",
      "revision": "Rev.2",
      "page": {
        "mode": "full",
        "header": { "enabled": true, "title": true, "section": true, "organization": true, "classification": true },
        "footer": { "enabled": true, "department": true, "documentId": true, "pageNumber": true }
      }
    }
  }
}
```

優先順位は **テーマの標準値 → デッキ全体の `themeConfig.page` → スライド個別の指定**です。スライド単位で表示を切り替える場合は frontmatter に `chrome: full` / `chrome: compact` / `chrome: none` を指定します。既存の `showHeader: false` / `showFooter: false` も使えます。表示を抑制しても interface のデータ契約は変わりません。

## テーマごとのlayout実装

`Design.layouts`で公開IDのlayoutを必要なだけ差し替えます。各componentは`page: LayoutPageData`を受け取り、layout固有のdefault / named slotを受け取ります。たとえば`cover`はdefault slot、`comparison`は`left` / `right` slotを受け取ります。Header / Footerは`page.components.Header` / `Footer`として渡され、テーマ側で表示・配置を決められます。

```ts
import type { Design } from 'slidev-kit/interface/design.ts'
import PageRoot from './PageRoot.vue'
import CoverPage from './CoverPage.vue'
import SectionPage from './SectionPage.vue'
import tokens from './tokens'
import './theme.css'

const design: Design = {
  Root: PageRoot,
  tokens,
  layouts: { cover: CoverPage, section: SectionPage },
}
export default design
```

`designs/acme/CoverPage.vue`では次のようにpage contextとslotを使います。

```vue
<script setup lang="ts">
import type { LayoutPageData } from 'slidev-kit/interface/design.ts'
defineProps<{ page: LayoutPageData }>()
</script>
<template>
  <main class="acme-cover"><slot /></main>
</template>
```

Kit経路では表紙・章扉・締めも`Design.layouts`で差し替えます。旧テーマ経路の`CoverPage.vue`と`EndPage.vue`は従来どおり`CoverPageData` / `EndPageData`を受け取ります。`PageRoot.vue`はテーマ全体の外枠、`tokens.ts`は意味色・書体を定義し、各layout componentがページの構成を担当します。

## デザインを共有ライブラリとして管理する

デザイン本体は GitHub 上の Node package にし、各デッキからタグ固定で依存させます。variant 自動検出のため、デッキには薄いエントリだけ置きます。

```ts
// designs/acme/index.ts（各デッキ）
export { default } from '@company/slidev-designs/acme'
```

共有 package は `exports` で variant を公開し、`slidev-kit` と `vue` は peer dependency にします。package には `PageRoot.vue`、`DefaultPage.vue` などを置きます。package の `package.json` と更新例は [`examples/design-library/`](../examples/design-library/) を参照してください。

デッキの package では GitHub tag を指定します。

```json
{
  "devDependencies": {
    "@company/slidev-designs": "github:company/slidev-designs#v1.2.0"
  }
}
```

更新時は tag を明示的に上げて `npm install` します。自動で最新版に追従させず、社内フォーマット変更をレビュー・検証してから各デッキに反映できます。`slides.md` はデータ契約を守る限り変更不要です。

## テンプレートと共有ライブラリの使い分け

`slidev-kit init` のテンプレートは作成時にファイルをコピーするスターターです。一方、共有デザイン package は依存バージョンを更新すると既存デッキにも反映できます。複数のスターターを同じ GitHub repo に置く場合は、`--template=github:owner/repo/path/to/template#tag` の形式でサブディレクトリを選びます。実例は [`examples/template-library/`](../examples/template-library/) にあります。
