# 2026-11-03: 4テーマとClassic既定

- `themeConfig.variant`のテーマを`classic` / `minimal` / `tech` / `bold`へ再編し、`classic`を既定にした。既存`corporate` / `editorial`実装は廃止（ユーザー了承）。
- 4テーマはCSS tokensとテーマ専用Header/Footer/PageRootで差別化し、公開17レイアウトと共通KitSlideの本文構造は維持する。
- 標準ページで`themeConfig.page.mode`とスライドfrontmatterの`chrome: full|compact|none`を提供。互換用の`showHeader` / `showFooter`も維持。Header/Footerにはtitle、section、organization、affiliation、presenter、date、logo、classification、pageNumber、totalPagesを渡せる。
- 検証: `npm run verify`（21 test files / 131 tests、vue-tsc）、`npm run catalog:check`、`npm run phase2:check`、`npm run phase2:expansion:check`、`npm run inventory:check`成功。`npm run phase2:browser`と`npm run phase2:expansion:browser`で全4テーマの10/17枚PDF exportとpreview生成成功。PDF diagnosticsにslidev-clientのVue `onUnmounted`警告とWake Lock permission deniedが残るが、検証成果物では`upstreamDiagnostics`として扱われ、export失敗ではない。
