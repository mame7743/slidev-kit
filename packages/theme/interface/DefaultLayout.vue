<script setup>
import { computed } from 'vue'
import { configs, useSlideContext } from '@slidev/client'
import { useDesign } from './useDesign'
import StandardPage from '../designs/standard/DefaultPage.vue'

const props = defineProps({ title: String, takeaway: [String, Boolean], section: String })
const { design } = useDesign()
const pageConfig = computed(() => configs.themeConfig.page ?? {})
const themeConfig = computed(() => configs.themeConfig ?? {})
const { $page, $nav, $frontmatter } = useSlideContext()
const chromeMode = computed(() => {
  const requested = $frontmatter.chrome ?? pageConfig.value.mode ?? 'full'
  return ['full', 'compact', 'none'].includes(requested) ? requested : 'full'
})
const page = computed(() => ({
  header: {
    title: props.title,
    section: props.section,
    organization: themeConfig.value.organization,
    affiliation: themeConfig.value.affiliation,
    presenter: themeConfig.value.presenter,
    date: themeConfig.value.date,
    logo: themeConfig.value.logo,
    classification: themeConfig.value.classification,
    options: { ...pageConfig.value.header, compact: chromeMode.value === 'compact' },
  },
  footer: {
    department: themeConfig.value.department,
    documentId: themeConfig.value.documentId,
    revision: themeConfig.value.revision,
    pageNumber: $page.value,
    totalPages: themeConfig.value.totalPages ?? $nav.value.total.value,
    logo: themeConfig.value.logo,
    options: { ...pageConfig.value.footer, compact: chromeMode.value === 'compact' },
  },
  takeaway: props.takeaway,
  chrome: {
    mode: chromeMode.value,
    showHeader: chromeMode.value !== 'none' && pageConfig.value.header?.enabled !== false && $frontmatter.showHeader !== false,
    showFooter: chromeMode.value !== 'none' && pageConfig.value.footer?.enabled !== false && $frontmatter.showFooter !== false,
  },
}))
</script>

<template>
  <component :is="design.Root">
    <component :is="design.DefaultPage || StandardPage" :page="page"><slot /></component>
  </component>
</template>
