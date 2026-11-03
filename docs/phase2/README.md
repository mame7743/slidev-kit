# テーマと共通レイアウト

Slidev Kitでは、`themeConfig.variant`で`classic`、`minimal`、`tech`、`bold`を選べます。既定は`classic`です。テーマは配色・文字・背景・装飾を変えますが、17種類の公開レイアウトと本文構造は共通です。

| テーマ | 見た目 | 主な用途 |
|---|---|---|
| Classic | 白地、ネイビー、控えめな罫線 | 企業資料、技術報告 |
| Minimal | オフホワイト、装飾を抑えた余白 | 企画提案、設計レビュー |
| Tech | ダークネイビー、シアン | AI、ソフトウェア、CAE |
| Bold | クリーム色、オレンジの強いアクセント | LT、成果発表、イベント |

## 設定

デッキ全体のfrontmatterに指定します。

```yaml
themeConfig:
  variant: tech
```

スライド直下の`variant: balanced`などはレイアウト内の配置指定であり、テーマ切り替えとは別です。同じ本文でテーマを試すには、[`examples/theme-comparison/`](../../examples/theme-comparison/README.md)の`themeConfig.variant`を変えてください。

## 実装

- 共通のレイアウト構造・寸法は`packages/theme/designs/shared/`にあります。
- テーマごとの色・フォント・装飾は`packages/theme/designs/{classic,minimal,tech,bold}/`にあります。
- Mermaid、グラフ、表も各テーマのsemantic tokensを参照します。
- 標準ページのHeader/Footerは各テーマのDesignから提供され、共通データ契約に沿って表示します。

独自デザインの作成・共有は[デザインガイド](../designs.md)を参照してください。
