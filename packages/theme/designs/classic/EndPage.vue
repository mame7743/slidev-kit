<script setup lang="ts">
import type { LayoutPageData } from '../../interface/design'
defineProps<{ page: LayoutPageData }>()
</script>

<template>
  <div class="kit-region theme-page classic-end">
    <div class="end-rule" />
    <main class="kit-region end-copy"><slot /></main>
    <component :is="page.components.Footer" v-if="page.chrome.showFooter && page.components.Footer" v-bind="page.footer" />
  </div>
</template>

<style scoped>
.classic-end { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 54px 72px; background: var(--kit-background); }
.end-rule { width: 100%; height: 4px; margin-bottom: 38px; background: var(--kit-primary); }
.end-copy { width: 100%; text-align: center; }
.end-copy :deep(h1) { margin: 0 0 18px; color: var(--kit-primary); font-size: 54px; }
.end-copy :deep(p) { color: var(--kit-muted); font-size: 24px; }
.classic-end :deep(footer) { width: 100%; }
</style>
