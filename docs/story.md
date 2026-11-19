# Story MVP：論理構造の検証と可視化

Storyは説明順序ではなく、本文の結論・主張・問い・根拠の階層を表します。AIやAPIキーは不要です。Markdownを手で編集して、CLIで同じ構造検証を実行できます。

導入は、読み手にとって既知・合意可能な情報から本文の問いへ案内するもので、ピラミッドの外側として扱います。結びも外側・任意であり、結論先出しの場合に同じ結論を繰り返すだけの結びは不要です。導入・結びをStoryノードとして必須化しません。詳しくは[共通設計原則](../knowledge/logical-design/pyramid-and-slides.md)と[制作Skill](../.agents/skills/business-slides/SKILL.md)を参照してください。

## 現在の範囲

- YAML frontmatterの読込、構造検証、Mermaid flowchart出力
- CLIとGUIが共用するCore API（`slidev-core/story`、`slidev-core/story-edit`）
- CLIは読取専用。元ファイルの書換えは、VS Code拡張での明示的な1操作だけが行う
- VS Code拡張（Pyramid Designer）によるStory設計編集MVP

Outline、Slidev Markdown生成、スライドレイアウト・density設定は未実装です。GUIの境界・操作・競合処理・ロールアウトは[VS Code拡張](vscode-extension.md)を参照してください。

## 試す

開発リポジトリでは、ルートから次のコマンドを実行します。

```sh
node packages/cli/bin/cli.mjs story validate examples/story-mvp/story.md
node packages/cli/bin/cli.mjs story validate examples/story-mvp/story.md --json
node packages/cli/bin/cli.mjs story pyramid examples/story-mvp/story.md
```

今後この変更を含む配布版では、`slidev-kit story validate [story.md] [--json]`、`slidev-kit story pyramid [story.md]`を利用できます。省略時はカレントディレクトリの`story.md`を読みます。指定パスはカレントディレクトリ相対または絶対パスで、ワークスペース外も読み取れます。出典ファイルやURLを開いたり、ネットワーク取得・コード実行をしたりしません。

`pyramid`はフェンスなしのMermaidソースを標準出力します。MarkdownやSlidevに貼る場合は`mermaid`コードフェンスで囲んでください。

```sh
{
  printf '\u0060\u0060\u0060mermaid\n'
  node packages/cli/bin/cli.mjs story pyramid examples/story-mvp/story.md
  printf '\u0060\u0060\u0060\n'
} > /tmp/story-preview.md
```

サンプルには意図的に不足根拠があります。警告は出ますが、構造は有効です。架空の検討例であり、調査結果や実績値を示すものではありません。

既存のデッキ自動探索はルートの`*.md`も対象とします。ルートに`story.md`を置く場合、デッキのビルド対象を`slidev-kit build slides.md`のように明示してください。自動探索からStoryを除外する変更は今回含めていません。

## ファイル仕様 version 1

[編集可能なサンプル](../examples/story-mvp/story.md)を参照してください。

ファイル先頭の`---`から次の`---`までをYAML frontmatterとして読みます。後続のMarkdownは目的、議論、検証メモなどの自由記述です。Coreは本文をそのまま返し、論理ノードとして解釈しません。重複YAMLキーとエイリアス展開は受け付けません。

### Story

| フィールド | 規則 |
|---|---|
| `version` | `1`固定 |
| `id` | 安定ID |
| `title` | 空でない文字列 |
| `nodes` | 1件以上のノード |
| `sources` | 任意。出典の配列 |

IDは`[A-Za-z][A-Za-z0-9_-]*`です。文章や配列位置が変わってもIDを変えません。ノードと出典のIDはそれぞれの名前空間で一意です。仕様にないフィールドは、誤記や無視された編集を防ぐためエラーになります。

### Node

| フィールド | 規則 |
|---|---|
| `id` | 安定ID |
| `type` | `conclusion` / `assertion` / `question` / `evidence` / `hypothesis` |
| `text` | 空でない文字列。見出しではなく主張・問い・根拠の内容 |
| `parent` | 親ノードID。唯一の結論だけ`null` |
| `order` | 同じ親の中で一意な0以上の整数。連番でなくてもよい |
| `status` | `evidence`のみ必須。他の種別では使用しない |
| `sources` | 任意。出典IDの配列。参照重複はエラー |

親IDと兄弟内の順序だけを保存します。`children`を重ねて保存しません。結論は1つ、ルートもその結論1つです。親参照切れと循環はエラーです。これにより、全ノードが結論に接続するツリーになります。

`order`は論理ツリー内の並びであり、スライドの表示順序ではありません。質問と回答の意味的関係や、下位ノードが上位を本当に支えるかは検証しません。出典はノードではなく別表にして、複数の根拠から共用します。

### 根拠の状態

- `confirmed`：利用者が確認済みとして記録した状態。Coreによる事実確認を意味しない
- `hypothesis`：未検証の根拠
- `missing`：必要だが不足している根拠
- `rejected`：不採用の根拠。可視化では残して表示

`hypothesis`型のノードは「仮説という論理要素」、根拠の`status: hypothesis`は「根拠の検証状態」です。根拠の強さや確信度は別概念であり、この版には評価フィールドを設けません。

### Source

| フィールド | 規則 |
|---|---|
| `id` | 安定ID |
| `title` | 空でない文字列 |
| `path` / `url` | 少なくとも一方が必須。URLはHTTP(S) |
| `locator` | 任意。ページ、行、節などの場所 |

参照IDの存在は検証しますが、出典ファイルの実在、URLの到達性、記載内容と主張の一致は検証しません。`path`はStoryファイルの位置を基準に記録する規約とし、現在の実装は解決・アクセスしません。

## 診断と終了コード

- エラー：形式不正、ID重複、参照切れ、循環、状態値や順序の不正など
- 警告：`missing` / `hypothesis`の根拠、出典参照のない`confirmed`の根拠
- 構造エラーがあれば終了コード`1`。警告だけなら`0`
- `validate --json`は標準出力に`{ file, valid, diagnostics }`。診断は`severity / code / path / message`を持つ
- 読込・YAML解析エラーもJSON診断にする。CLI引数の誤りは標準エラーに使用方法を表示
- `pyramid`は構造エラー時に図を出さない。警告状態はノードラベルと色に表示

検証は意味的な正しさ、MECE、数値の真偽、資料目的との整合を保証しません。確定した判断を自動変更する処理はありません。

## Core API

`packages/core/story.mjs`（`slidev-core/story`）に実装し、型宣言は`packages/core/story.d.mts`です。

- `parseStory(source)` → `{ data, body }`。解析失敗は例外
- `readStory(file = 'story.md')` → `{ data, body }`。I/O・解析失敗は例外
- `validateStory(data)` → `{ valid, diagnostics }`。不正な構造も診断として返す
- `renderPyramid(data)` → Mermaid文字列。構造エラー時は例外

CLI固有の引数処理や出力は`packages/core/story-cli.mjs`に分離します。SlidevやVueの描画処理をCoreに持ち込みません。

編集用APIは`packages/core/story-edit.mjs`（`slidev-core/story-edit`）、型宣言は`packages/core/story-edit.d.mts`です。VS Code拡張とAgentが同じ操作を使います。

- `inspectStory(source)` → `{ data, body, diagnostics, valid }`。解析失敗も例外にせず診断として返す
- `applyStoryEdit(source, operation)` → `{ applied, source, data, body, diagnostics }`。1回につき1操作だけを適用する
- `describeDeletion(data, id)` / `createNodeId(data, type)` / `buildStoryTree(data)` / `diagnosticsByNode(data, diagnostics)` / `buildDesignerModel(data, diagnostics)`

操作は`update-text`、`update-type`、`set-evidence-status`、`set-sources`、`add-node`、`reorder-node`、`reparent-node`、`delete-node`です。frontmatterのYAML ASTを更新し、コメント・Markdown本文・出典定義を維持します。検証エラーになる操作や、直列化後に再解析して一致しない操作は`applied: false`として元のsourceを変更しません。ファイルI/Oと保存は行いません。

## 次の段階

1. この仕様を実際の短い資料で試し、記述負荷と論理レビューの導線を確認する。
2. 別ファイルのOutlineにSlide ID、表示順、問い、メッセージ、複数のStoryノード参照を持たせる。
3. OutlineからSlidev Markdownの初期稿を生成する。手動編集したスライドを無断で再生成・上書きしない。
4. GUI（VS Code拡張）はStory設計編集のMVPまで実装済み。スライド構成（Outline）とSlidevプレビューは未着手。

スライドとの対応は将来のOutline側を正本にし、Storyに逆参照を二重保存しない方針です。
