import { defineConfig } from 'vite'

/**
 * Extension host bundle: CommonJS, all dependencies inlined (no workspace symlinks at runtime).
 * Only the `vscode` module is provided by the extension host.
 */
export default defineConfig({
  build: {
    ssr: 'src/extension.ts',
    outDir: 'dist',
    emptyOutDir: true,
    target: 'node20',
    minify: false,
    sourcemap: true,
    rollupOptions: {
      external: ['vscode'],
      output: {
        format: 'cjs',
        entryFileNames: 'extension.cjs',
        codeSplitting: false,
      },
    },
  },
  ssr: {
    noExternal: true,
    external: ['vscode'],
  },
})
