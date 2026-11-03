# 2026-11-03 Design token interface

## 決定

- KitSlideの色・書体・装飾はCSSファイル生成ではなく、`DesignTokens`からルート要素へランタイム注入する。
- 契約は14個のCSS変数（primary / accent / background / surface / text / muted / line / chart-1 / chart-2 / font / radius / border / top-style / top-width）。density別の文字サイズ・余白は`designs/shared/tokens.css`に残す。
- 組み込み7 Design（default / classic / minimal / tech / bold / mono / dark）はすべて`tokens.ts`を持ち、検証対象にする。
- classic / minimal / tech / boldは旧`tokens.css`の値を変更せず移行し、4ファイルは削除する。
- defaultはclassicと同値。mono / darkの色は`designs/palettes.json`と一致させる。legacy経路で未使用のfont・radius・border・top指定はclassic値を使う。
- `topStyle`は既存minimalの`none`を保持するため、`solid | dashed | dotted | none`とする。

## 適用境界

KitSlideとMermaidは`normalizeKitPreset()`後のDesignからtokensを取得する。したがって`default` / `mono` / `dark`および任意名のvariantはkit経路ではclassicへ正規化され、従来の見た目を維持する。プロジェクトDesignのtokensがkitへ反映されるのは、classic / minimal / tech / boldの同名Designを上書きした場合だけである。

旧テーマ経路は引き続き`--theme-*`と`designs/palettes.json`を使う。default / mono / darkのtokensは契約・palette整合検証用であり、kit描画には使わない。

## 検証

- `packages/theme/lib/tokens.mjs`がCSS変数変換、必須キー、`#rrggbb`、chart重複、text/backgroundとprimary/backgroundのコントラストを検証する。
- `npm run tokens:check`がレジストリ内7 Design、tokensを持つexamplesのプロジェクトDesign、palettes.jsonとの対応を検証する。
- Vitestで14変数の完全一致、不正値、全組み込みDesign、KitSlide SSR注入、legacy variantのclassic正規化を固定する。
- ブラウザ検証前後のPNG SHA256を比較し、ランタイム注入への移行で見た目が変わらないことを確認する。
