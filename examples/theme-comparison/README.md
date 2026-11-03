# テーマを切り替える

同じMarkdownとレイアウトのまま、`themeConfig.variant`を変えて4つのデザインを比較できます。既定値は`classic`です。

| テーマ | 特徴 | 用途の例 |
|---|---|---|
| `classic` | 白地とネイビー。情報を整理しやすい | 企業資料、技術報告 |
| `minimal` | オフホワイトと控えめな装飾 | 企画提案、設計レビュー |
| `tech` | ダークネイビーとシアン | AI、ソフトウェア、CAE |
| `bold` | クリーム色とオレンジの色面 | LT、成果発表、イベント |

この例は`minimal`を指定しています。`classic`、`tech`、`bold`に変えてもレイアウトや本文は共通です。

```yaml
themeConfig:
  variant: minimal
```

スライド直下の`variant: balanced`などはレイアウト内の配置指定で、テーマ名とは別です。

## 試す

リポジトリのルートでプレビューします。

```sh
npx slidev examples/theme-comparison/slides.md
```

[PDF（10枚）](./exports/theme-comparison.pdf)はMinimalで出力した例です。基本の書き方は[クイックスタート](../quickstart/README.md)、レイアウトを1枚単位で選ぶ場合は[レイアウトカタログ](../../catalog/README.md)を参照してください。

このファイルは生成fixtureです。本文を変えずに再生成・PDF出力するには、リポジトリルートで実行します。

```sh
node scripts/phase2/check-phase2.mjs --write
npm run examples:pdf
```
