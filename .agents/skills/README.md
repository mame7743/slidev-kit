# 共通Agent Skills

- [business-slides](business-slides/SKILL.md)：ストーリー設計、Slidev制作、内容・視覚レビュー。

Skillは作業手順、[Knowledge Base](../../knowledge/logical-design/pyramid-and-slides.md)は設計原則の正本です。人間も同じ原則・作業テンプレート・CLIを利用できます。

## 利用方法

このリポジトリをプロジェクトとして開き、.agents/skillsを探索するAgentから利用します。Piはこの配置を探索します。追加・変更後は必要に応じて/reloadし、/skill:business-slidesで明示的に呼び出せます。起動時の探索・コマンド登録は実際のAgent環境でも確認してください。

他のAgentでは、そのAgentが対応するSkill探索パス・設定を確認して、このディレクトリを参照させるか、SKILL.mdを明示的に読み込ませてください。全Agentの自動探索に対応しているとは想定しません。SKILL.mdだけを別の場所へコピーすると、Knowledge Baseなどの相対リンクが切れるため、リポジトリ全体の参照関係を維持してください。

CLIへの自動登録やRelease assetへの同梱は今回の範囲外です。APIキー・MCP・Agent専用Coreは不要です。
