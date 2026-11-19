# 主メッセージとサポートのデザイン見本

**1スライド1メッセージ。サポートの見出しを、もう一つの主メッセージに見せない。**

- [入力Markdown](slides.md)
- [完成PDF（4枚）](exports/message-support.pdf)
- [normalの描画](previews/normal.png) / [compactの描画](previews/compact.png) / [relaxedの描画](previews/relaxed.png)
- [左右比較の描画](previews/comparison.png)

先頭3枚は同じ内容でdensityだけを変えています。数値はすべて説明用の架空データです。
4枚目は架空の運用案による左右比較です。

## 見るポイント

1. H1が唯一の主メッセージ。文字サイズと左端・上端はdensityを変えても維持します。
2. H2はデータや図の説明。小さくし、サポート領域全体をH1より24px右へずらします。
3. 出典・注記はサポートに従属させます。
4. densityはサポートの文字サイズ・間隔を調整する任意設定です。主メッセージを縮める設定ではありません。
5. 内容が収まらない場合は、縮小だけで解決せず、整理・スライド分割を検討します。

## 表示・検証

リポジトリのルートから実行します。

```sh
npx slidev examples/message-support/slides.md
node scripts/verify-message-support-browser.mjs
```

検証コマンドは組み込み4テーマ×4枚を実ブラウザで確認し、ClassicのプレビューとPDFを更新します。
PDFはページ数・比率・非空の内容ストリームも検査します。

この契約の対象は共通KitSlideの本文レイアウトです。表紙・章扉・締めの専用構成、旧デザイン経路、独自Designのlayout overrideには一律適用しません。

![normalの見本](previews/normal.png)
