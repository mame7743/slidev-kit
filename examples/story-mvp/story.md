---
version: 1
id: onboarding-review
title: オンボーディング改善の検討
nodes:
  - id: c1
    type: conclusion
    text: オンボーディング改善の小規模検証を提案する
    parent: null
    order: 0
  - id: q1
    type: question
    text: 導入初期のどこに課題があるか
    parent: c1
    order: 0
  - id: a1
    type: assertion
    text: 初期設定の負担が利用開始を妨げている可能性がある
    parent: q1
    order: 0
  - id: e1
    type: evidence
    text: 利用開始までの所要時間を計測する必要がある
    parent: a1
    order: 0
    status: missing
  - id: h1
    type: hypothesis
    text: 設定項目を減らすと利用開始までの時間が短くなる
    parent: c1
    order: 1
sources: []
---
# 目的

改善案を検証すべきか判断する。これは架空の検討用サンプルであり、実測値や確認済みの調査結果は含まない。

# 次の作業

- 利用開始までの時間と離脱箇所を計測する。
- 根拠を得たら出典を登録し、人間が内容を確認して状態を更新する。
- Storyの論理的な階層とは別に、Outlineで説明順序を設計する。
