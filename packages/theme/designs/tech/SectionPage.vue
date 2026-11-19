<script setup lang="ts">
import type { LayoutPageData } from '../../interface/design'
defineProps<{ page: LayoutPageData }>()
</script>

<template>
  <div class="kit-region theme-page tech-section">
    <component :is="page.components.Header" v-if="page.chrome.showHeader && page.components.Header" v-bind="page.header" />
    <main class="kit-region section-copy">
      <span class="section-index">{{ page.frontmatter.sectionNumber || '01' }} <i>//</i> SECTION</span>
      <slot />
    </main>
    <component :is="page.components.Footer" v-if="page.chrome.showFooter && page.components.Footer" v-bind="page.footer" />
  </div>
</template>

<style scoped>
.tech-section { position: absolute; inset: 0; display: flex; flex-direction: column; padding: 50px 72px; background-color: var(--kit-background); background-image: linear-gradient(90deg, transparent 49.9%, var(--kit-line) 50%, transparent 50.1%); background-size: 80px 100%; }
.section-copy { display: flex; min-height: 0; flex: 1; flex-direction: column; justify-content: center; padding-left: 42px; border-left: 2px solid var(--kit-accent); }
.section-index { margin-bottom: 24px; color: var(--kit-accent); font-family: 'JetBrains Mono', monospace; font-size: 18px; letter-spacing: .12em; }
.section-index i { margin: 0 10px; font-style: normal; }
.section-copy :deep(h1) { max-width: 980px; margin: 0 0 20px; color: var(--kit-text); font-size: 54px; line-height: 1.24; }
.section-copy :deep(p) { max-width: 880px; color: var(--kit-muted); font-size: 24px; }
</style>
