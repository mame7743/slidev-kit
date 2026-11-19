<script setup lang="ts">
import type { LayoutPageData } from '../../interface/design'
defineProps<{ page: LayoutPageData }>()
</script>

<template>
  <div class="kit-region theme-page minimal-end">
    <main class="kit-region end-copy"><slot /></main>
    <component :is="page.components.Footer" v-if="page.chrome.showFooter && page.components.Footer" v-bind="page.footer" />
  </div>
</template>

<style scoped>
.minimal-end { position: absolute; inset: 0; display: flex; flex-direction: column; justify-content: center; padding: 62px 96px; background: var(--kit-background); }
.end-copy { max-width: 1000px; align-self: center; text-align: center; }
.end-copy :deep(h1) { margin: 0 0 22px; color: var(--kit-text); font-size: 60px; font-weight: 600; letter-spacing: -.04em; line-height: 1.2; }
.end-copy :deep(p) { color: var(--kit-muted); font-size: 24px; }
.minimal-end :deep(footer) { border-top-color: transparent; }
</style>
