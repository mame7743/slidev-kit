<script setup lang="ts">
import type { LayoutPageData } from '../../interface/design'
defineProps<{ page: LayoutPageData }>()
</script>

<template>
  <div class="kit-region theme-page classic-cover" :data-layout-variant="page.variant">
    <div class="cover-rule" />
    <div class="cover-content">
      <component :is="page.components.Header" v-if="page.chrome.showHeader && page.components.Header" v-bind="page.header" />
      <main class="kit-region">
        <img v-if="page.frontmatter.coverImage" class="cover-image" :src="String(page.frontmatter.coverImage)" :alt="String(page.frontmatter.coverImageAlt || '')" :style="`object-fit: ${String(page.frontmatter.coverImageFit || 'cover')}; object-position: ${String(page.frontmatter.coverImagePosition || 'center')};`">
        <slot />
      </main>
      <component :is="page.components.Footer" v-if="page.chrome.showFooter && page.components.Footer" v-bind="page.footer" />
    </div>
  </div>
</template>

<style scoped>
.classic-cover { position: absolute; inset: 0; display: grid; grid-template-columns: 12px minmax(0, 1fr); gap: 42px; padding: 54px 72px; background: var(--kit-background); }
.cover-rule { background: var(--kit-primary); }
.cover-content { display: flex; min-width: 0; min-height: 0; flex-direction: column; }
.cover-content main { display: flex; min-height: 0; flex: 1; flex-direction: column; justify-content: center; }
.cover-content :deep(h1) { max-width: 1000px; margin: 0 0 26px; color: var(--kit-primary); font-size: 58px; line-height: 1.2; }
.cover-content :deep(p) { color: var(--kit-muted); font-size: 25px; }
.cover-image { max-width: 44%; max-height: 250px; margin-bottom: 28px; align-self: flex-end; }
</style>
