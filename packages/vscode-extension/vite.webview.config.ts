import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

/** Presentation-only webview bundle: Vue plus the UI, no Core runtime and no Node builtins. */
export default defineConfig({
  plugins: [vue()],
  // The webview has no Node runtime; bundle Vue for the browser without process.env lookups.
  define: {
    'process.env.NODE_ENV': JSON.stringify('production'),
    __VUE_OPTIONS_API__: JSON.stringify(true),
    __VUE_PROD_DEVTOOLS__: JSON.stringify(false),
    __VUE_PROD_HYDRATION_MISMATCH_DETAILS__: JSON.stringify(false),
  },
  build: {
    outDir: 'dist/webview',
    emptyOutDir: true,
    target: 'es2022',
    minify: false,
    sourcemap: false,
    cssCodeSplit: false,
    lib: {
      entry: 'webview/src/main.ts',
      formats: ['es'],
      fileName: () => 'main.js',
    },
    rollupOptions: {
      output: {
        entryFileNames: 'main.js',
        assetFileNames: 'style.css',
      },
    },
  },
})
