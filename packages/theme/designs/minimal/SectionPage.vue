<script setup lang="ts">
import type { LayoutPageData } from '../../interface/design'
defineProps<{ page: LayoutPageData }>()
</script>

<template>
  <div class="kit-region theme-page minimal-section">
    <component :is="page.components.Header" v-if="page.chrome.showHeader && page.components.Header" v-bind="page.header" />
    <main class="kit-region section-copy">
      <span class="section-number">{{ page.frontmatter.sectionNumber || '01' }}</span>
      <slot />
    </main>
    <component :is="page.components.Footer" v-if="page.chrome.showFooter && page.components.Footer" v-bind="page.footer" />
  </div>
</template>

<style scoped>
.minimal-section { position: absolute; inset: 0; display: flex; flex-direction: column; padding: 62px 96px; background: var(--kit-background); }
.section-copy { display: flex; min-height: 0; flex: 1; flex-direction: column; justify-content: center; }
.section-number { margin-bottom: 22px; color: var(--kit-primary); font-size: 20px; letter-spacing: .16em; }
.section-copy :deep(h1) { max-width: 980px; margin: 0 0 24px; color: var(--kit-text); font-size: 58px; font-weight: 600; letter-spacing: -.04em; line-height: 1.2; }
.section-copy :deep(p) { max-width: 900px; color: var(--kit-muted); font-size: 24px; }
.minimal-section :deep(footer) { border-top-color: transparent; }
</style>
