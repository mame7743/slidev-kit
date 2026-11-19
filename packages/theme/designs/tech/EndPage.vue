<script setup lang="ts">
import type { LayoutPageData } from '../../interface/design'
defineProps<{ page: LayoutPageData }>()
</script>

<template>
  <div class="kit-region theme-page tech-end">
    <span class="end-status">SESSION COMPLETE <b>■</b></span>
    <main class="kit-region end-copy"><slot /></main>
    <component :is="page.components.Footer" v-if="page.chrome.showFooter && page.components.Footer" v-bind="page.footer" />
  </div>
</template>

<style scoped>
.tech-end { position: absolute; inset: 0; display: flex; flex-direction: column; justify-content: center; padding: 50px 72px; background-color: var(--kit-background); background-image: radial-gradient(var(--kit-line) .8px, transparent .8px); background-size: 24px 24px; }
.end-status { color: var(--kit-accent); font-family: 'JetBrains Mono', monospace; font-size: 17px; letter-spacing: .13em; }
.end-status b { margin-left: 10px; }
.end-copy { max-width: 1000px; align-self: center; text-align: center; }
.end-copy :deep(h1) { margin: 0 0 20px; color: var(--kit-text); font-size: 56px; line-height: 1.2; }
.end-copy :deep(p) { color: var(--kit-muted); font-size: 24px; }
</style>
