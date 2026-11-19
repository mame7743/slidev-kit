# ビジネススライド制作Skill

## 確定した設計

- `.agents/skills/business-slides/SKILL.md`にAgent非依存の制作・レビュー手順を配置。PiのプロジェクトSkill探索位置を使う。Release assetへの同梱や他Agent向け自動登録は行わない。
- 共通原則は`knowledge/logical-design/pyramid-and-slides.md`を正本とし、Skillには手順を置く。文献の逐語引用・ページ照合済み要約とは区別したプロジェクト方針として記録。
- 導入は既知・合意可能な情報から読み手を本文の問いへ案内し、ピラミッドの外側。本文は1スライド1主メッセージ＋サポート。結びも外側・任意で、結論先出しの場合に重複する結びは不要。
- 構成表は手動Markdown。Storyスキーマに導入・結びの新フィールドを追加せず、未実装のOutline CLIや変換機能を実行可能として案内しない。
- 人間も同じKnowledge Base、作業テンプレート、CLIを使える。確定判断・根拠状態の無断変更や未確認値の補作を禁止。

## 検証

- Node.jsのassertとyamlパーサーでSkill frontmatter（名称と親ディレクトリの一致、文字種、長さ、description）を検証：成功。
- Skill・参照資料・関連索引など6文書の相対リンク35件の存在検証：成功。
- `node packages/cli/bin/cli.mjs story validate examples/story-mvp/story.md --json`：valid=true、意図的なmissing根拠の警告1件。
- `git diff --check`：成功。
- Piの再読込後のコマンド登録や他Agentでの自動探索は未検証。今回はドキュメントのみで、実装・デザイン・生成物は変更していない。
