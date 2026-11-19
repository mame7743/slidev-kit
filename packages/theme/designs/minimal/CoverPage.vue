<script setup lang="ts">
import type { LayoutPageData } from '../../interface/design'
defineProps<{ page: LayoutPageData }>()
</script>

<template>
  <div class="kit-region theme-page minimal-cover">
    <component :is="page.components.Header" v-if="page.chrome.showHeader && page.components.Header" v-bind="page.header" />
    <main class="kit-region cover-copy">
      <img v-if="page.frontmatter.coverImage" class="cover-image" :src="String(page.frontmatter.coverImage)" :alt="String(page.frontmatter.coverImageAlt || '')" :style="`object-fit: ${String(page.frontmatter.coverImageFit || 'cover')}; object-position: ${String(page.frontmatter.coverImagePosition || 'center')};`">
      <slot />
    </main>
    <component :is="page.components.Footer" v-if="page.chrome.showFooter && page.components.Footer" v-bind="page.footer" />
  </div>
</template>

<style scoped>
.minimal-cover { position: absolute; inset: 0; display: flex; flex-direction: column; padding: 62px 96px; background: var(--kit-background); }
.cover-copy { display: flex; min-height: 0; flex: 1; flex-direction: column; justify-content: center; max-width: 1060px; }
.cover-copy :deep(h1) { margin: 0 0 30px; color: var(--kit-text); font-size: 64px; font-weight: 600; letter-spacing: -.04em; line-height: 1.18; }
.cover-copy :deep(p) { color: var(--kit-muted); font-size: 25px; }
.cover-image { max-width: 36%; max-height: 190px; margin-bottom: 30px; align-self: flex-end; }
.minimal-cover :deep(footer) { border-top-color: transparent; }
</style>
