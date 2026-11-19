# VS Code Pyramid Designer MVP

## 設計判断

- `packages/vscode-extension` にVue Webviewの設計UIを追加。コマンド `Slidev Kit: Open Pyramid Designer` から既存Story Markdownを開く。全Markdownのエディタは置き換えない。
- ピラミッドは本文の結論・主張・問い・根拠・仮説を扱う。導入・結び、ページ割り・密度設定は対象外。
- `packages/core/story-edit.mjs` が編集とYAMLシリアライズを担当。既存 `validateStory` を編集前後で利用し、GUI側には意味・構造検証を重複しない。
- TextDocumentを正本とし、Webviewから操作とrevisionを送信。古いrevisionは拒否し、WorkspaceEditで反映。自動保存しない。実Extension Hostでの競合・Undo動作は未検証。
- YAML ASTで更新し、Markdown本文と出典定義を保持。変更項目のコメントも保持する。YAMLの引用符・インデント等はシリアライザで正規化される場合がある。
- ノードIDによる辞書にはプロトタイプなしオブジェクトを使用し、`constructor`等と衝突させない。

## 検証

- `npm run vscode:check`：拡張とVue UIの型チェック・バンドル生成成功。
- `npm run vscode:bundle`：スタブVS Code APIで起動・コマンド登録等を検証。実Extension Hostの検証ではない。
- `npm run vscode:browser`：ChromiumでVue UIの30項目成功。VS Code APIはスタブ。
- `npm run verify`：25ファイル237テスト成功、ルート型チェック成功。
- `git diff --check`：成功。

## 次の確認

- `packages/vscode-extension/README.md` の手順でExtension Development Hostを起動し、編集・Undo/Redo・Problems・外部変更・再表示・CSPを手動確認する。
- `.vscode/` は環境のグローバルignoreに含まれるため、再現用F5設定はREADMEにも掲載。
- VSIX配布・Marketplace公開は未対応。Outline設計・Slidevプレビュー埋め込みは後続段階。
