<script setup lang="ts">
import type { LayoutPageData } from '../../interface/design'
defineProps<{ page: LayoutPageData }>()
</script>

<template>
  <div class="kit-region theme-page bold-section">
    <span class="section-number">{{ page.frontmatter.sectionNumber || '01' }}</span>
    <div class="section-content">
      <component :is="page.components.Header" v-if="page.chrome.showHeader && page.components.Header" v-bind="page.header" />
      <main class="kit-region"><slot /></main>
      <component :is="page.components.Footer" v-if="page.chrome.showFooter && page.components.Footer" v-bind="page.footer" />
    </div>
  </div>
</template>

<style scoped>
.bold-section { position: absolute; inset: 0; display: grid; grid-template-columns: 28% minmax(0,1fr); background: var(--kit-background); }
.section-number { display: flex; align-items: center; justify-content: center; background: var(--kit-primary); color: white; font-size: 96px; font-weight: 900; line-height: 1; }
.section-content { display: flex; min-width: 0; min-height: 0; flex-direction: column; padding: 48px 58px 42px 42px; }
.section-content main { display: flex; min-height: 0; flex: 1; flex-direction: column; justify-content: center; border-left: 7px solid var(--kit-accent); padding-left: 28px; }
.section-content :deep(h1) { margin: 0 0 20px; color: var(--kit-text); font-size: 52px; font-weight: 850; line-height: 1.2; }
.section-content :deep(p) { color: var(--kit-muted); font-size: 23px; }
</style>
