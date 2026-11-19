# 主メッセージとサポートの視覚的階層

## 決定・実装

- 共通KitSlideの本文レイアウトはH1を唯一の主メッセージとし、H2以下・図表・本文をサポートにする。意味的に別の主張ならスライド分割を検討する。
- `packages/theme/designs/shared/tokens.css`：H1は38px、通常H2は24px。density間で外周44pxを固定し、サポートの文字サイズ・行間・間隔を調整する。
- `packages/theme/designs/shared/structure.css`：サポート領域を24px右へずらし、その分だけ最大幅を制限する。H2/H3の太さを650に下げ、KPI値のH2は32px（H1より小さい強調）にする。ヘッダー／フッターの行間はdensityから独立させる。
- 表紙・章扉・締めにはサポートの一律インデントを適用しない。旧デザイン経路と独自Designのlayout overrideは、この共通配置契約の対象外。
- はみ出し警告は、compactへの縮小誘導ではなくサポート整理・スライド分割を先に案内する。
- `examples/message-support/`：同じ架空データで3密度を比較する3枚＋名前付きslotによる左右比較1枚。Markdown・PNG・PDFを同梱する。

## 検証・再生成

- `node scripts/verify-message-support-browser.mjs`：4テーマ×4枚の実Chromium検証。H1/H2のサイズ・太さ、サポートのインデント、密度間のH1位置・寸法不変、内容保持、はみ出し、PDF4ページを確認済み。
- `npm run phase1:browser`：基本10レイアウトの全variant/densityとPDF検証が成功。カタログPNGを更新。
- `node scripts/phase2/verify-phase2-browser.mjs --expansion --preset=<classic|minimal|tech|bold>`：4テーマすべて成功。17レイアウトと追加境界ケースを検証。Classicは拡張7レイアウトのカタログPNGを更新。
- BoldのPDF出力は別テーマとの並行実行時に一度body表示待ちタイムアウト。単独再実行で全検査成功。複数のSlidev PDF出力は逐次実行する。
- `npm run examples:pdf`：既存4デッキ＋新規デッキを再生成。5/10/10/17/4ページ、16:9、非空のPDF内容ストリームを別途検査済み。
- `npm run verify`：23ファイル・179テスト、型チェック成功。`catalog:check`、`phase1:check`、`phase2:check`、`git diff --check`も成功。
- 見本の正常系と既存レイアウトの見た目は確認済み。意味的な主張の重複は自動判定せず、人間・Agentのレビュー対象とする。
