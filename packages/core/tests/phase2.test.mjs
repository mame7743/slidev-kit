import { describe, it, expect } from 'vitest'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, resolve, join } from 'node:path'
import { createRequire } from 'node:module'
import { parse, compileScript } from '@vue/compiler-sfc'
import ts from 'typescript'
import { createSSRApp, h, ref, reactive, nextTick } from 'vue'
import { renderToString } from '@vue/server-renderer'
import { kitPresets, isKitPreset, normalizeKitPreset } from '../../theme/lib/kit-presets.mjs'
import { defaultTokens } from '../../theme/interface/tokens.ts'
import classicTokens from '../../theme/designs/classic/tokens.ts'
import minimalTokens from '../../theme/designs/minimal/tokens.ts'
import techTokens from '../../theme/designs/tech/tokens.ts'
import boldTokens from '../../theme/designs/bold/tokens.ts'
import { kitVars } from '../../theme/lib/tokens.mjs'
import { registry, root, sampleDeck, checkDeck } from '../../../scripts/phase1/phase1-lib.mjs'

const require = createRequire(import.meta.url)
const themeConfig = reactive({ variant: 'classic' })
const context = { useKitContext: () => ({ frontmatter: {}, page: ref(1), nav: ref({ total: ref(17) }), themeConfig }) }
const designTokens = { classic: classicTokens, minimal: minimalTokens, tech: techTokens, bold: boldTokens }
const designExtensions = {}
// Compile and execute the actual SFC render functions, not a duplicated template.
function loadComponent(file) {
  const source = readFileSync(file, 'utf8')
  const { descriptor } = parse(source)
  const script = compileScript(descriptor, { id: file, inlineTemplate: true })
  const code = ts.transpileModule(script.content, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText
  const module = { exports: {} }
  const localRequire = id => {
    if (id.endsWith('.css')) return {}
    if (id.endsWith('useKitContext.mjs')) return context
    if (id.endsWith('kit-presets.mjs')) return { isKitPreset, normalizeKitPreset }
    if (id.endsWith('kit-chrome.mjs')) return { getKitChrome: () => ({ Header: { render: () => h('header') }, Footer: { render: () => h('footer') } }) }
    if (id.endsWith('interface/registry')) return { resolveDesign: variant => ({ tokens: designTokens[variant], ...designExtensions[variant] }) }
    if (id.endsWith('interface/tokens')) return { defaultTokens }
    if (id.endsWith('lib/tokens.mjs')) return { kitVars }
    if (id.endsWith('KitSlide.vue')) return loadComponent(resolve(dirname(file), id))
    if (id.endsWith('.vue')) return { setup: (_props, { attrs, slots }) => () => h('div', { ...attrs, 'data-legacy': id }, Object.values(slots).flatMap(slot => slot())) }
    return require(id)
  }
  new Function('require', 'module', 'exports', code)(localRequire, module, module.exports)
  return module.exports.default
}
const KitSlide = loadComponent(join(root, 'packages/theme/components/kit/KitSlide.vue'))
const render = (component, props, slots) => renderToString(createSSRApp({ render: () => h(component, props, slots) }))

describe('Phase2 preset contract', () => {
  it('recognizes only explicit presets and normalizes unknown values to Classic', () => {
    expect(kitPresets).toEqual(['classic', 'minimal', 'tech', 'bold'])
    for (const value of [undefined, null, '', 'default', 'mono', 'dark', 'custom', 'Editorial', {}]) {
      expect(isKitPreset(value)).toBe(false)
      expect(normalizeKitPreset(value)).toBe('classic')
    }
    for (const value of kitPresets) expect(normalizeKitPreset(value)).toBe(value)
    expect(isKitPreset('acme', 'kit')).toBe(true)
    expect(normalizeKitPreset('acme', 'kit')).toBe('acme')
    expect(isKitPreset('acme', 'legacy')).toBe(false)
  })
  it('renders the same public layouts and slots for both reactive theme presets', async () => {
    for (const preset of kitPresets) {
      themeConfig.variant = preset
      await nextTick()
      for (const layout of registry) {
        const slots = { default: () => h('h1', 'Same title') }
        for (const slot of layout.slots) slots[slot.name] = () => `same-${slot.name}`
        const html = await render(KitSlide, { kind: layout.id, frontmatter: { variant: layout.variants[0], density: 'normal' } }, slots)
        expect(html).toContain(`data-design="${preset}"`)
        expect(html).toContain(`data-layout="${layout.id}"`)
        expect(html).toContain(`data-variant="${layout.variants[0]}"`)
        expect(html).toContain('Same title')
        for (const slot of layout.slots) expect(html).toContain(`same-${slot.name}`)
      }
    }
  })
  it('dispatches to a theme layout override with normalized page data and named slots', async () => {
    const customLayout = {
      props: ['page'],
      setup(props, { slots }) {
        return () => h('section', {
          'data-theme-layout': props.page.kind,
          'data-page-number': props.page.pageNumber,
          'data-chrome-mode': props.page.chrome.mode,
          'data-cover-image': props.page.frontmatter.coverImage,
        }, [
          h('p', `page-${props.page.pageNumber}`),
          ...(slots.default?.() ?? []),
          ...(slots.left?.() ?? []),
        ])
      },
    }
    themeConfig.variant = 'acme'
    themeConfig.layoutSystem = 'kit'
    designExtensions.acme = { layouts: { cover: customLayout } }
    const html = await render(KitSlide, { kind: 'cover', frontmatter: { chrome: 'none', coverImage: '/cover.jpg' } }, {
      default: () => h('h1', 'Custom cover'),
      left: () => h('span', 'Named slot'),
    })
    expect(html).toContain('data-theme-layout="cover"')
    expect(html).toContain('data-page-number="1"')
    expect(html).toContain('data-chrome-mode="none"')
    expect(html).toContain('data-cover-image="/cover.jpg"')
    expect(html).toContain('Custom cover')
    expect(html).toContain('Named slot')
    expect(html).not.toContain('kit-body')
    delete designExtensions.acme
    delete themeConfig.layoutSystem
    themeConfig.variant = 'classic'
  })
  it('applies full, compact, and none chrome modes per slide', async () => {
    themeConfig.variant = 'classic'
    themeConfig.organization = 'Slidev Kit'
    const compact = await render(KitSlide, { kind: 'content', frontmatter: { chrome: 'compact' } }, { default: () => 'Body' })
    expect(compact).toContain('data-chrome="compact"')
    expect(compact).toContain('<header')
    expect(compact).toContain('<footer')
    const hidden = await render(KitSlide, { kind: 'content', frontmatter: { chrome: 'none' } }, { default: () => 'Body' })
    expect(hidden).toContain('data-chrome="none"')
    expect(hidden).not.toContain('<header')
    expect(hidden).not.toContain('<footer')
    delete themeConfig.organization
  })
  it('keeps legacy branches for the overlapping IDs and Classic fallback for other IDs', async () => {
    for (const id of ['cover', 'content', 'comparison', 'summary', 'end']) {
      const component = loadComponent(join(root, `packages/theme/layouts/${id}.vue`))
      for (const preset of [...kitPresets, 'default', 'mono', 'dark', 'custom']) {
        themeConfig.variant = preset
        const html = await render(component, { frontmatter: { title: 'Legacy' } }, { default: () => 'Body' })
        expect(html.includes('data-legacy')).toBe(!isKitPreset(preset))
        expect(html.includes('kit-slide')).toBe(isKitPreset(preset))
      }
    }
    themeConfig.variant = 'custom'
    for (const layout of registry.filter(l => !['cover', 'content', 'comparison', 'summary', 'end'].includes(l.id))) {
      const html = await render(loadComponent(join(root, `packages/theme/layouts/${layout.id}.vue`)), { frontmatter: {} })
      expect(html).toContain('data-design="classic"')
    }
    themeConfig.variant = 'acme'
    themeConfig.layoutSystem = 'kit'
    const customKit = await render(loadComponent(join(root, 'packages/theme/layouts/cover.vue')), { frontmatter: {} }, { default: () => 'Custom theme cover' })
    expect(customKit).toContain('data-design="acme"')
    expect(customKit).toContain('kit-slide')
    delete themeConfig.layoutSystem
  })
  it('renders actual expansion wrappers with each frontmatter density and each slot once', async () => {
    for (const preset of kitPresets) {
      themeConfig.variant = preset
      for (const layout of registry.slice(10)) for (const density of layout.density) {
        const component = loadComponent(join(root, `packages/theme/layouts/${layout.id}.vue`))
        const slots = { default: () => h('h1', 'Unique default') }
        for (const slot of layout.slots) slots[slot.name] = () => `unique-${slot.name}-payload`
        const html = await render(component, { frontmatter: { variant: 'balanced', density } }, slots)
        expect(html).toContain(`data-design="${preset}"`)
        expect(html).toContain(`data-density="${density}"`)
        expect(html).toContain('data-variant="balanced"')
        expect((html.match(/kit-region kit-panel/g) ?? []).length).toBe(layout.slots.length)
        let last = html.indexOf('Unique default')
        for (const slot of layout.slots) {
          const value = `unique-${slot.name}-payload`
          expect(html.split(value).length - 1).toBe(1)
          expect(html.indexOf(value)).toBeGreaterThan(last)
          last = html.indexOf(value)
        }
      }
    }
  })
  it('preserves legacy summary/end props and every slot', async () => {
    themeConfig.variant = 'default'
    const summary = await render(loadComponent(join(root, 'packages/theme/layouts/summary.vue')), { frontmatter: { title: 'Legacy title' }, takeaway: 'Takeaway', section: 'Section' }, { default: () => 'Lead', evidence: () => 'Evidence', request: () => 'Request' })
    for (const text of ['Legacy title', 'Takeaway', 'Section', 'Lead', 'Evidence', 'Request']) expect(summary).toContain(text)
    const end = await render(loadComponent(join(root, 'packages/theme/layouts/end.vue')), { frontmatter: { title: 'Closing', subtitle: 'Contact', note: 'Note' } }, { default: () => 'Body' })
    for (const text of ['Closing', 'Contact', 'Note', 'Body']) expect(end).toContain(text)
  })
  it('defines an identical semantic token contract and shares all geometry', () => {
    const names = tokens => Object.keys(kitVars(tokens)).sort()
    expect(names(minimalTokens)).toEqual(names(classicTokens))
    for (const preset of kitPresets) {
      expect(names(designTokens[preset])).toEqual(names(classicTokens))
      expect(existsSync(join(root, `packages/theme/designs/${preset}/tokens.css`))).toBe(false)
    }
    expect(readFileSync(join(root, 'packages/theme/designs/shared/tokens.css'), 'utf8')).toContain('--kit-padding:')
  })
  it('generates identical content from the registry without changing Phase1', async () => {
    const source = readFileSync(join(root, 'examples/theme-comparison/slides.md'), 'utf8')
    expect(source.replace('variant: minimal', 'variant: classic')).toBe(sampleDeck())
    expect(await checkDeck(source)).toEqual([])
  })
})
