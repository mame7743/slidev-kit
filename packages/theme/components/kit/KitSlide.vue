<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useKitContext } from '../../composables/useKitContext.mjs'
import { getKitChrome } from '../../designs/kit-chrome.mjs'
import { resolveDesign } from '../../interface/registry'
import { defaultTokens } from '../../interface/tokens'
import { isKitPreset, normalizeKitPreset } from '../../lib/kit-presets.mjs'
import { kitVars } from '../../lib/tokens.mjs'
import '../../designs/shared/tokens.css'
import '../../designs/shared/structure.css'
import '../../designs/classic/classic.css'
import '../../designs/minimal/minimal.css'
import '../../designs/tech/tech.css'
import '../../designs/bold/bold.css'

const props = defineProps<{ kind: string; frontmatter?: Record<string, unknown> }>()
const { frontmatter, page, nav, themeConfig } = useKitContext()
const fm = computed(() => props.frontmatter ?? frontmatter)
const design = computed(() => normalizeKitPreset(themeConfig.variant))
const tokenStyle = computed(() => kitVars(resolveDesign(design.value).tokens ?? defaultTokens))
const density = computed(() => String(fm.value.density ?? themeConfig.density ?? 'normal'))
const pageConfig = computed(() => (themeConfig.page ?? {}) as {
  mode?: string
  header?: Record<string, unknown> & { enabled?: boolean }
  footer?: Record<string, unknown> & { enabled?: boolean }
})
const chromeMode = computed(() => {
  const mode = String(fm.value.chrome ?? pageConfig.value.mode ?? 'full')
  return ['full', 'compact', 'none'].includes(mode) ? mode : 'full'
})
const chrome = computed(() => getKitChrome(design.value))
const headerData = computed(() => ({
  section: fm.value.section,
  organization: themeConfig.organization,
  affiliation: themeConfig.affiliation,
  presenter: themeConfig.presenter,
  date: themeConfig.date,
  logo: themeConfig.logo,
  classification: themeConfig.classification,
  options: { ...pageConfig.value.header, compact: chromeMode.value === 'compact' },
}))
const footerData = computed(() => ({
  department: themeConfig.department || themeConfig.organization || 'Slidev Kit',
  documentId: themeConfig.documentId,
  revision: themeConfig.revision,
  pageNumber: page.value,
  totalPages: themeConfig.totalPages ?? nav.value.total.value,
  logo: themeConfig.logo,
  options: { ...pageConfig.value.footer, compact: chromeMode.value === 'compact' },
}))
const showHeader = computed(() => chromeMode.value !== 'none' && pageConfig.value.header?.enabled !== false && fm.value.showHeader !== false
  && Object.values(headerData.value).some(value => typeof value === 'string' && value.length > 0))
const showFooter = computed(() => chromeMode.value !== 'none' && pageConfig.value.footer?.enabled !== false && fm.value.showFooter !== false)
const variant = computed(() => String(fm.value.variant ?? (props.kind === 'roadmap' ? 'phases' : 'balanced')))
const root = ref<HTMLElement>()
let observer: ResizeObserver | undefined
let mutations: MutationObserver | undefined
let timer: ReturnType<typeof setTimeout> | undefined
let warned = false
// kit preset は本文Markdownだけを描画するため、旧frontmatter方式の指定は黙って消える。
const legacyKeys = ['title', 'subtitle', 'note', 'takeaway'].filter(key => (props.frontmatter ?? frontmatter)[key] !== undefined)
if (isKitPreset(themeConfig.variant) && legacyKeys.length) {
  console.warn(`[slidev-kit] slide ${page.value}: frontmatter ${legacyKeys.join('/')} is ignored in the kit preset; write it as an H1 or body text in the slide.`)
}
function checkOverflow() {
  const el = root.value
  if (!el) return
  const bounds = el.getBoundingClientRect()
  const elements = [...el.querySelectorAll<HTMLElement>('.kit-region, .kit-region *')]
  for (let i = 0; i < elements.length; i++) {
    const shadow = elements[i].shadowRoot
    if (shadow) elements.push(...shadow.querySelectorAll<HTMLElement>('*'))
  }
  const overflow = elements.some((child) => {
    const rect = child.getBoundingClientRect()
    if (!rect.width && !rect.height) return false
    return rect.right > bounds.right + 2 || rect.bottom > bounds.bottom + 2
      || rect.left < bounds.left - 2 || rect.top < bounds.top - 2
      || (child instanceof HTMLElement && child.scrollWidth > child.clientWidth + 2)
  })
  el.dataset.overflow = String(overflow)
  if (overflow && !warned) console.warn(`[slidev-kit] slide ${page.value}: content overflows; reduce content or use density: compact.`)
  warned = overflow
}
onMounted(async () => {
  const schedule = () => {
    clearTimeout(timer)
    timer = setTimeout(checkOverflow, 150)
  }
  observer = new ResizeObserver(schedule)
  mutations = new MutationObserver(schedule)
  if (root.value) {
    observer.observe(root.value)
    mutations.observe(root.value, { childList: true, characterData: true, subtree: true })
    root.value.querySelectorAll('.kit-region, .mermaid').forEach(region => observer?.observe(region))
  }
  await document.fonts.ready
  if (root.value) {
    observer?.observe(root.value.querySelector('.kit-body')!)
    root.value.querySelectorAll('img').forEach(img => img.addEventListener('load', checkOverflow, { once: true }))
  }
  checkOverflow()
})
onBeforeUnmount(() => { observer?.disconnect(); mutations?.disconnect(); clearTimeout(timer) })
</script>

<template>
  <article ref="root" class="slidev-layout kit-slide" :style="tokenStyle" :data-layout="kind" :data-variant="variant" :data-density="density" :data-design="design" :data-chrome="chromeMode">
    <component :is="chrome.Header" v-if="showHeader" v-bind="headerData" />
    <main class="kit-body">
      <div class="kit-region kit-intro"><slot /></div>
      <div v-if="kind === 'split' || kind === 'comparison'" class="kit-columns">
        <section class="kit-region kit-panel"><slot name="left" /></section>
        <section class="kit-region kit-panel"><slot name="right" /></section>
      </div>
      <div v-if="['cards', 'metrics', 'process'].includes(kind)" :class="`kit-${kind}`">
        <section class="kit-region kit-panel"><slot name="first" /></section>
        <section class="kit-region kit-panel"><slot name="second" /></section>
        <section class="kit-region kit-panel"><slot name="third" /></section>
      </div>
      <div v-if="kind === 'summary'" class="kit-summary">
        <section class="kit-region kit-panel"><slot name="evidence" /></section>
        <section class="kit-region kit-panel"><slot name="request" /></section>
      </div>
      <div v-if="kind === 'quote'" class="kit-quote">
        <section class="kit-region kit-panel"><slot name="quote" /></section>
        <section class="kit-region kit-panel"><slot name="attribution" /></section>
      </div>
      <div v-if="kind === 'code'" class="kit-code">
        <section class="kit-region kit-panel"><slot name="code" /></section>
        <section class="kit-region kit-panel"><slot name="explanation" /></section>
      </div>
    </main>
    <component :is="chrome.Footer" v-if="showFooter" v-bind="footerData" />
  </article>
</template>
