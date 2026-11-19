<script setup lang="ts">
import type { LayoutPageData } from '../../interface/design'
defineProps<{ page: LayoutPageData }>()
</script>

<template>
  <div class="kit-region theme-page bold-end">
    <div class="end-accent" />
    <main class="kit-region end-content"><span class="end-mark">END.</span><slot /></main>
    <component :is="page.components.Footer" v-if="page.chrome.showFooter && page.components.Footer" v-bind="page.footer" />
  </div>
</template>

<style scoped>
.bold-end { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 50px 72px; background: var(--kit-background); }
.end-accent { position: absolute; top: 0; right: 0; width: 22%; height: 100%; background: var(--kit-surface); }
.end-content { position: relative; width: 100%; text-align: center; }
.end-mark { display: block; margin-bottom: 12px; color: var(--kit-accent); font-size: 22px; font-weight: 850; letter-spacing: .14em; }
.end-content :deep(h1) { margin: 0 0 18px; color: var(--kit-text); font-size: 58px; font-weight: 850; line-height: 1.2; }
.end-content :deep(p) { color: var(--kit-muted); font-size: 24px; }
.bold-end :deep(footer) { position: relative; width: 100%; border-top: 3px solid var(--kit-primary); color: var(--kit-primary); font-weight: 700; }
</style>
