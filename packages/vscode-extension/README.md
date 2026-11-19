# Slidev Kit Story Designer（VS Code拡張）

Story Markdownの論理ツリーをVS CodeのWebviewで編集する開発用拡張です。仕様・境界・ロールアウトは[docs/vscode-extension.md](../../docs/vscode-extension.md)を参照してください。

## 構成

```text
packages/vscode-extension
├─ package.json              # 拡張マニフェスト（コマンド、engines.vscode、main）
├─ shared/protocol.ts        # ホスト ↔ Webviewのメッセージ型と受信検証
├─ src/
│  ├─ extension.ts           # activate、コマンド、TextDocument同期、WorkspaceEdit適用
│  ├─ html.ts                # CSP・nonce・localResourceRoots向けのWebview HTML
│  └─ text-edit.ts           # 最小置換範囲、診断の行対応
├─ webview/src/              # Vue 3の表示専用UI（Storyデータを所有しない）
├─ tests/host-contract.test.ts
├─ vite.extension.config.ts  # dist/extension.cjs（依存を同梱、vscodeのみexternal）
└─ vite.webview.config.ts    # dist/webview/main.js, style.css
```

ビルド成果物（`dist/`）はリポジトリの`.gitignore`対象です。実行時に`slidev-core`や`yaml`を`node_modules`から解決しないよう、すべてバンドルします。

## 開発コマンド

リポジトリルートで実行します。

```sh
npm install
npm run vscode:typecheck   # vue-tsc --noEmit
npm run vscode:build       # vite build（拡張ホスト → Webviewの順）
npm run vscode:check       # typecheck + build
npm run vscode:bundle      # スタブvscodeでバンドルのactivateを確認
npm run vscode:browser     # 実Chromiumでビルド済みWebviewを確認（要 vscode:build）
npm test                   # Coreと拡張ホスト契約の単体テスト
```

`vscode:bundle`は`vscode`モジュールをスタブに置き換えてバンドルを読み込みます。**Extension Hostでの動作確認ではありません。** `vscode:browser`もWebview単体のUI確認であり、Extension HostのTextDocument同期・Undo・Problems表示は検証しません。

## Extension Development Hostでの起動

1. リポジトリをVS Codeで開く。
2. `npm run vscode:build`を実行（F5では`.vscode/tasks.json`が自動実行）。
3. F5（`Run Slidev Kit Story Designer`）でExtension Development Hostを起動。
4. `examples/story-mvp/story.md`を開き、コマンドパレットで`Slidev Kit: Open Pyramid Designer`を実行。

対象は保存済みの`file://` Markdownで、先頭にStoryのYAML frontmatterが必要です。未保存の新規ファイルやfrontmatterのないMarkdownではエラーを表示します。

### F5設定ファイル

リポジトリの`.vscode/launch.json`と`.vscode/tasks.json`を使用します。環境によってはグローバルなgitignoreが`.vscode/`を除外するため、リポジトリに含まれない場合は以下を作成してください。

`.vscode/launch.json`:

```json
{
  "version": "0.2.0",
  "configurations": [
    {
      "name": "Run Slidev Kit Story Designer",
      "type": "extensionHost",
      "request": "launch",
      "args": ["--extensionDevelopmentPath=${workspaceFolder}/packages/vscode-extension"],
      "outFiles": ["${workspaceFolder}/packages/vscode-extension/dist/**/*.cjs"],
      "preLaunchTask": "vscode: build extension"
    }
  ]
}
```

`.vscode/tasks.json`:

```json
{
  "version": "2.0.0",
  "tasks": [
    {
      "label": "vscode: build extension",
      "type": "shell",
      "command": "npm run vscode:build",
      "options": { "cwd": "${workspaceFolder}" },
      "problemMatcher": [],
      "group": "build"
    }
  ]
}
```

## 手動確認チェックリスト（Extension Host・未検証）

- [ ] Story Markdownを開いてコマンドを実行すると、右側にツリーが表示される。
- [ ] ノードを選択し、テキストを変更して「テキストを適用」すると、左のMarkdownの該当行だけが変わる（本文・コメントが残る）。
- [ ] 変更直後にUndo（`Cmd/Ctrl+Z`）で1回で元に戻り、Redoで再適用できる。自動保存されない。
- [ ] テキストエディタ側で本文やYAMLを編集すると、Webviewの表示とrevisionが追従する。
- [ ] Webviewを開いたままテキストを編集してから古い画面で操作すると、stale警告が出て適用されない。
- [ ] 子ノード追加で安定IDが自動採番され、ツリーに追加される。
- [ ] 上へ／下へで兄弟内の順序が入れ替わり、境界ではボタンが無効。
- [ ] 親変更の候補に自身と子孫が出ず、循環する移動を送っても適用されない。
- [ ] 削除の確認画面に子孫件数とIDが出て、「削除する」まで削除されない。結論は削除できない。
- [ ] `evidence`へ種別変更するとき状態の選択が必須で、`confirmed`へ自動変更されない。
- [ ] 不正なYAMLのファイルでは読み取り専用の診断が出て、Markdownを開く導線が使える。無効な内容が書き換わらない。
- [ ] ProblemsにStoryのエラー・警告が表示される。
- [ ] Webviewを隠して再表示すると、TextDocumentから状態が再構築される。
- [ ] `evidence`や`missing`の警告がノードと一覧に表示される。

## 既知の制約

- 1ファイル1Story。VSIX化・公開は未対応。
- Slidevのレイアウト・プレビュー・density、Outline、AI、共同編集は対象外（[ロールアウト](../../docs/vscode-extension.md#ロールアウト)）。
- 出典の実在・URL到達性は検証しない。
