<script setup lang="ts">
import type { LayoutPageData } from '../../interface/design'
defineProps<{ page: LayoutPageData }>()
</script>

<template>
  <div class="kit-region theme-page classic-section">
    <component :is="page.components.Header" v-if="page.chrome.showHeader && page.components.Header" v-bind="page.header" />
    <main class="kit-region section-main">
      <span class="section-label">{{ page.frontmatter.sectionNumber || 'SECTION' }}</span>
      <div class="section-copy"><slot /></div>
    </main>
    <component :is="page.components.Footer" v-if="page.chrome.showFooter && page.components.Footer" v-bind="page.footer" />
  </div>
</template>

<style scoped>
.classic-section { position: absolute; inset: 0; display: flex; flex-direction: column; padding: 54px 72px; background: var(--kit-background); }
.section-main { display: grid; flex: 1; min-height: 0; grid-template-columns: 190px minmax(0, 1fr); align-items: center; gap: 32px; }
.section-label { padding-top: 14px; align-self: stretch; border-top: 4px solid var(--kit-primary); color: var(--kit-muted); font-size: 20px; font-weight: 700; letter-spacing: .12em; }
.section-copy { border-left: 6px solid var(--kit-primary); padding: 12px 0 12px 38px; }
.section-copy :deep(h1) { margin: 0 0 20px; color: var(--kit-primary); font-size: 52px; line-height: 1.25; }
.section-copy :deep(p) { color: var(--kit-muted); font-size: 25px; }
</style>
