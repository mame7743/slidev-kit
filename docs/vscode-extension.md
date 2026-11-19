# VS Code拡張：Pyramid Designer（Story設計編集MVP）

Story Markdownの論理ツリー（結論・主張・問い・根拠）を、VS CodeのWebviewで表示・編集する拡張の設計と現在の実装範囲です。Slidevのスライドレイアウトや表示密度は対象外です。スライド制作の原則は[ピラミッドとスライドの構成原則](../knowledge/logical-design/pyramid-and-slides.md)、Storyのファイル仕様は[Storyガイド](story.md)を参照してください。

## 位置付け

- 人間とAgentは同じStory MarkdownとCore（`slidev-core/story`、`slidev-core/story-edit`）を使います。GUI専用のStory形式や独自検証は持ちません。
- 導入と結びはピラミッドの外側です。Storyのノードとして編集・追加しません。本文の結論・主張・問い・根拠だけを扱います。
- スライドの表示順・レイアウト・densityは今回の対象外です。1スライド1メッセージ＋複数サポートの原則は、将来のOutline・プレビュー段階で扱います。

## 境界

```text
Story Markdown（正本）
  ├─ Core: packages/core/story.mjs, story-edit.mjs
  │    ├─ 解析・構造検証・YAML AST編集・直列化（純粋関数）
  │    └─ CLI / Agent / VS Code拡張が共用
  ├─ 拡張ホスト: packages/vscode-extension/src
  │    ├─ TextDocumentの読み書き、WorkspaceEdit、診断、version競合
  │    └─ Webviewメッセージの検証と状態の組み立て
  └─ Webview: packages/vscode-extension/webview
       └─ ツリー・詳細の表示、ユーザー操作の送信（Storyデータを所有しない）
```

- CoreはNode API（`node:fs`）に依存する`readStory`を持ちますが、`story-edit.mjs`はファイルI/Oをしません。文字列を受け取り、文字列を返します。
- 拡張ホストだけが`vscode`モジュールとファイルに触れます。Webviewは`acquireVsCodeApi`以外のホストAPIを使いません。
- ビルドは拡張ホスト・Webviewとも依存を同梱します（実行時に`slidev-core`や`yaml`を`node_modules`から解決しません）。リポジトリ相対パスやワークスペースのシンボリックリンクにも依存しません。

## 操作（MVP）

| 操作 | 挙動 |
|---|---|
| ツリー表示 | 親子関係と兄弟内`order`で並べ、折りたたみ・選択ができる。各ノードの種別・根拠の状態・診断を表示 |
| テキスト編集 | 選択ノードの`text`を明示操作で更新 |
| 種別変更 | `conclusion` / `assertion` / `question` / `evidence` / `hypothesis`。`evidence`へ変更するときは状態の明示選択が必須 |
| 根拠の状態 | `confirmed` / `hypothesis` / `missing` / `rejected`を明示操作でのみ変更。自動で`confirmed`にしない |
| 出典参照 | Storyの`sources`から選択。未定義IDや重複はCoreが拒否 |
| 子ノード追加 | 選択ノードの子として追加。安定ID（例 `a-1f3c9d20`）を自動採番し、削除済みIDを再利用しない |
| 並べ替え | 同じ親の中で上下に入れ替える。境界では何もしない（ボタンは無効） |
| 親変更 | 自身と子孫は候補に出さない。移動先の末尾に並ぶ |
| 削除 | 確認後にノードと子孫をまとめて削除。子孫件数とIDを確認画面に表示。結論（ルート）は削除不可 |
| 本文表示 | Markdown本文は読み取り専用で表示し、変更しない |

種別変更・状態・出典・構造変更は、すべて1操作1メッセージとして送信し、ホスト側でCoreの検証を通してから適用します。UI側でStoryの妥当性を再実装しません。

## 保存・競合・検証

- TextDocumentが正本です。Webviewは表示用の複製を持ち、`revision`（TextDocumentの`version`）付きで操作を送ります。
- ホストは操作受信時に現在のversionと`revision`を比較し、不一致なら適用せず再読込します。version確認後、`WorkspaceEdit`適用直前に再度versionを確認します。
- 適用範囲は前後の共通部分を除いた最小の1箇所だけです。文書全体の置換をせず、1回のUndoで戻せます。保存（`save`）は自動実行しません。
- 外部変更・テキスト編集・保存などでTextDocumentが変わると、ホストが再解析してWebviewへ状態を再送します。
- すべての編集はCoreで再検証し、エラーになる編集は`applied: false`として適用しません。診断（警告を含む）はWebviewとVS CodeのProblemsに表示します。
- YAML解析エラーや構造エラーがあるファイルは読み取り専用モードで開きます。診断を表示し、Markdownを直接編集する導線を残します。無効な文書を正規化・上書きしません。

### YAML書換えの方針

- `yaml`のDocument ASTを対象に、変更するフィールドだけを更新します。コメント、ノード順、兄弟内`order`、出典定義、Markdown本文は維持します。
- 本文はバイト単位で保持し、BOM・改行コード（CRLF/LF）・frontmatterの区切りを維持します。
- 直列化後に再解析し、データと本文が一致することを確認してから返します。一致しなければ編集を適用しません。
- 正規化が起こり得るのは、変更したスカラーの引用スタイルなどYAMLシリアライザの再出力と、出典を空にしたときの`key`削除だけです。無関係な内容の削除・並べ替えは行いません。

## セキュリティ

- WebviewはCSP（`default-src 'none'`、nonce付き`script-src`）と`localResourceRoots`（`dist/webview`のみ）で読み込みます。`style-src`はVueのstyle属性を許可するため`'unsafe-inline'`を含みますが、インラインscriptはnonce付きだけです。
- 開発用のF5設定は`.vscode/`にありますが、環境のグローバルgitignoreが`.vscode/`を除外する場合はリポジトリに含まれません。その場合は拡張READMEの設定をコピーしてください。
- ノードテキストはVueのテキスト補間で表示し、`v-html`を使いません。HTML・スクリプトとして解釈されません。
- 受信メッセージは既知の種別・操作・ID形式だけを許可し、未知キーは捨てます。任意のファイルパス・URL・コマンド実行・ネットワークアクセスは扱いません。
- 出典の実在・URL到達性・内容の一致は検証しません（[Storyガイド](story.md)と同じ制約）。

## 開発と起動

前提はNode.js 22.12以上、VS Code 1.90以上です。

```sh
npm install
npm run vscode:build      # 拡張ホスト + Webviewをビルド（packages/vscode-extension/dist）
npm run vscode:typecheck  # 拡張・Webviewの型検査
npm run vscode:bundle     # スタブvscodeでバンドルのactivateを検証（Extension Hostではない）
npm run vscode:browser    # 実ChromiumでWebview UIを検証
```

Extension Development Hostで起動するには、リポジトリをVS Codeで開いてF5（`.vscode/launch.json`）を実行します。`examples/story-mvp/story.md`などのStory Markdownを開き、コマンドパレットから`Slidev Kit: Open Pyramid Designer`を実行します。

## 検証状況

- `npm test`：Core編集（コメント・本文・出典保持、循環拒否、ルート保護、並べ替え、安定ID、状態の明示変更）と、ホスト契約（メッセージ検証、stale revision、最小置換範囲、診断行対応）の単体テスト。
- `npm run vscode:typecheck`、`npm run vscode:build`：型検査とビルド。
- `npm run vscode:bundle`：ビルド済み`dist/extension.cjs`をスタブ`vscode`で読み込み、activate・コマンド登録・エディタ未選択時のガードを確認。
- `npm run vscode:browser`：ビルド済みWebviewを実Chromiumで描画し、ツリー、編集送信、revision更新、削除確認、折りたたみ、HTMLエスケープ、無効YAML表示を確認。
- **未検証**：実際のVS Code Extension Host上での起動・編集・Undo・外部変更・Webview再読込。`vscode`はスタブのみで、Extension Hostでの動作を保証しません。手動確認項目は[拡張README](../packages/vscode-extension/README.md)にあります。

## ロールアウト

1. **Phase A（今回）**：既存Story Markdown 1ファイルの設計編集。明示操作・競合検出・無効文書の読み取り専用表示まで。
2. **Phase B**：Outline（Slide ID・表示順・複数Story参照）のスキーマと編集。Storyとスライドの対応はOutline側を正本にし、Storyへ逆参照を保存しない。
3. **Phase C**：Slidevの埋め込みプレビューと、Outlineからの初期稿生成。手動編集したスライドを無断で再生成しない。
4. **保留**：AI支援、ドラッグ&ドロップや自由配置、ELK自動レイアウト、共同編集、レイアウト・density設定。必要になった時点で別途設計する。

## 既知の制約

- 1ファイル1Story。複数Storyやワークスペース全体の一括編集は扱いません。
- パネルはファイルごとに1つ。Webviewを隠すと状態は破棄され、再表示時にTextDocumentから再構築します（選択と折りたたみのみ保持）。
- Storyの意味的な正しさ（MECE、根拠の十分性、数値の真偽）は検証しません。構造検証の成功は内容の正しさを意味しません。
- 配布用のVSIXパッケージ化・マーケットプレイス公開は未対応です。`private`の開発用ワークスペースパッケージです。
