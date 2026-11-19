<script setup lang="ts">
import type { LayoutPageData } from '../../interface/design'
defineProps<{ page: LayoutPageData }>()
</script>

<template>
  <div class="kit-region theme-page tech-cover">
    <component :is="page.components.Header" v-if="page.chrome.showHeader && page.components.Header" v-bind="page.header" />
    <main class="kit-region cover-copy">
      <span class="eyebrow">SYSTEM / OVERVIEW</span>
      <img v-if="page.frontmatter.coverImage" class="cover-image" :src="String(page.frontmatter.coverImage)" :alt="String(page.frontmatter.coverImageAlt || '')" :style="`object-fit: ${String(page.frontmatter.coverImageFit || 'cover')}; object-position: ${String(page.frontmatter.coverImagePosition || 'center')};`">
      <slot />
    </main>
    <component :is="page.components.Footer" v-if="page.chrome.showFooter && page.components.Footer" v-bind="page.footer" />
  </div>
</template>

<style scoped>
.tech-cover { position: absolute; inset: 0; display: flex; flex-direction: column; padding: 50px 72px; background-color: var(--kit-background); background-image: radial-gradient(var(--kit-line) .8px, transparent .8px); background-size: 24px 24px; }
.cover-copy { display: flex; min-height: 0; flex: 1; flex-direction: column; justify-content: center; padding-left: 40px; border-left: 2px solid var(--kit-accent); }
.eyebrow { margin-bottom: 22px; color: var(--kit-accent); font-family: 'JetBrains Mono', monospace; font-size: 18px; letter-spacing: .12em; }
.cover-copy :deep(h1) { max-width: 1000px; margin: 0 0 26px; color: var(--kit-text); font-size: 58px; line-height: 1.2; }
.cover-copy :deep(p) { color: var(--kit-muted); font-size: 24px; }
.cover-image { max-width: 36%; max-height: 190px; margin-bottom: 24px; align-self: flex-end; border: 1px solid var(--kit-line); }
</style>
