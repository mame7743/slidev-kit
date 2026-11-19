<script setup lang="ts">
import type { LayoutPageData } from '../../interface/design'
defineProps<{ page: LayoutPageData }>()
</script>

<template>
  <div class="kit-region theme-page bold-cover">
    <div class="color-field" />
    <div class="cover-content">
      <component :is="page.components.Header" v-if="page.chrome.showHeader && page.components.Header" v-bind="page.header" />
      <main class="kit-region">
        <span class="cover-number">{{ page.frontmatter.sectionNumber || '01' }}</span>
        <img v-if="page.frontmatter.coverImage" class="cover-image" :src="String(page.frontmatter.coverImage)" :alt="String(page.frontmatter.coverImageAlt || '')" :style="`object-fit: ${String(page.frontmatter.coverImageFit || 'cover')}; object-position: ${String(page.frontmatter.coverImagePosition || 'center')};`">
        <slot />
      </main>
      <component :is="page.components.Footer" v-if="page.chrome.showFooter && page.components.Footer" v-bind="page.footer" />
    </div>
  </div>
</template>

<style scoped>
.bold-cover { position: absolute; inset: 0; display: grid; grid-template-columns: 30% minmax(0,1fr); background: var(--kit-background); }
.color-field { background: var(--kit-primary); }
.cover-content { display: flex; min-width: 0; min-height: 0; flex-direction: column; padding: 44px 52px 44px 38px; }
.cover-content main { display: flex; min-height: 0; flex: 1; flex-direction: column; justify-content: center; }
.cover-number { margin-bottom: 14px; color: var(--kit-accent); font-size: 24px; font-weight: 850; }
.cover-content :deep(h1) { margin: 0 0 24px; color: var(--kit-text); font-size: 57px; font-weight: 850; line-height: 1.15; }
.cover-content :deep(p) { color: var(--kit-muted); font-size: 23px; }
.cover-image { max-width: 42%; max-height: 170px; margin-bottom: 22px; align-self: flex-end; }
</style>
