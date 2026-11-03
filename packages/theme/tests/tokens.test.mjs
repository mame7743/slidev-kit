import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join, resolve } from 'node:path'
import { parse, compileScript } from '@vue/compiler-sfc'
import ts from 'typescript'
import { createSSRApp, h, reactive, ref } from 'vue'
import { renderToString } from '@vue/server-renderer'
import { defaultTokens } from '../interface/tokens.ts'
import defaultDesignTokens from '../designs/default/tokens.ts'
import classicTokens from '../designs/classic/tokens.ts'
import minimalTokens from '../designs/minimal/tokens.ts'
import techTokens from '../designs/tech/tokens.ts'
import boldTokens from '../designs/bold/tokens.ts'
import monoTokens from '../designs/mono/tokens.ts'
import darkTokens from '../designs/dark/tokens.ts'
import { assertTokens, kitVars, tokenIssues } from '../lib/tokens.mjs'

const root = resolve(import.meta.dirname, '../../..')
const designs = { default: defaultDesignTokens, classic: classicTokens, minimal: minimalTokens, tech: techTokens, bold: boldTokens, mono: monoTokens, dark: darkTokens }

const require = createRequire(import.meta.url)
const themeConfig = reactive({ variant: 'tech' })
const context = { useKitContext: () => ({ frontmatter: {}, page: ref(1), nav: ref({ total: ref(17) }), themeConfig }) }
function loadComponent(file) {
  const source = readFileSync(file, 'utf8')
  const { descriptor } = parse(source)
  const script = compileScript(descriptor, { id: file, inlineTemplate: true })
  const code = ts.transpileModule(script.content, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText
  const module = { exports: {} }
  const localRequire = (id) => {
    if (id.endsWith('.css')) return {}
    if (id.endsWith('useKitContext.mjs')) return context
    if (id.endsWith('kit-presets.mjs')) return { isKitPreset: value => ['classic', 'minimal', 'tech', 'bold'].includes(value), normalizeKitPreset: value => ['classic', 'minimal', 'tech', 'bold'].includes(value) ? value : 'classic' }
    if (id.endsWith('kit-chrome.mjs')) return { getKitChrome: () => ({ Header: { render: () => h('header') }, Footer: { render: () => h('footer') } }) }
    if (id.endsWith('interface/registry')) return { resolveDesign: variant => ({ tokens: designs[variant] ?? defaultDesignTokens }) }
    if (id.endsWith('interface/tokens')) return { defaultTokens }
    if (id.endsWith('lib/tokens.mjs')) return { kitVars }
    if (id.endsWith('.vue')) return { setup: (_props, { attrs, slots }) => () => h('div', attrs, Object.values(slots).flatMap(slot => slot())) }
    return require(id)
  }
  new Function('require', 'module', 'exports', code)(localRequire, module, module.exports)
  return module.exports.default
}

const clone = value => structuredClone(value)

describe('DesignTokens contract', () => {
  it('validates all seven built-in designs and exposes tokens from every index', () => {
    expect(Object.keys(designs)).toEqual(['default', 'classic', 'minimal', 'tech', 'bold', 'mono', 'dark'])
    for (const [name, tokens] of Object.entries(designs)) {
      expect(() => assertTokens(tokens, name)).not.toThrow()
      expect(readFileSync(join(root, `packages/theme/designs/${name}/index.ts`), 'utf8')).toMatch(/\btokens\b/)
    }
    expect(defaultDesignTokens).toEqual(classicTokens)
    expect(monoTokens.colors).toEqual({
      primary: '#374151', accent: '#374151', background: '#ffffff', surface: '#f3f4f6',
      text: '#111827', muted: '#6b7280', line: '#d1d5db', chart: ['#6b7280', '#4b5563'],
    })
    expect(darkTokens.colors).toEqual({
      primary: '#7cc4ff', accent: '#7cc4ff', background: '#0f1820', surface: '#1a2730',
      text: '#e8f1f7', muted: '#9fb3c2', line: '#3b4c59', chart: ['#4f8fc4', '#5da57a'],
    })
  })

  it('maps the classic fallback to the complete 14-variable CSS contract', () => {
    expect(kitVars(defaultTokens)).toEqual({
      '--kit-primary': '#24466b',
      '--kit-accent': '#24466b',
      '--kit-background': '#ffffff',
      '--kit-surface': '#f1f5f9',
      '--kit-text': '#273449',
      '--kit-muted': '#65758a',
      '--kit-line': '#d5dfe9',
      '--kit-chart-1': '#24466b',
      '--kit-chart-2': '#4d7ca8',
      '--kit-font': "'Noto Sans JP', 'Yu Gothic', 'Meiryo UI', Arial, sans-serif",
      '--kit-radius': '4px',
      '--kit-border': '1px solid var(--kit-line)',
      '--kit-top-style': 'solid',
      '--kit-top-width': '3px',
    })
  })

  it('reports missing, malformed, duplicate-chart, and low-contrast keys', () => {
    const missing = clone(defaultTokens)
    delete missing.colors.text
    expect(tokenIssues(missing).join('\n')).toContain('colors.text')

    const shortHex = clone(defaultTokens)
    shortHex.colors.primary = '#fff'
    expect(tokenIssues(shortHex).join('\n')).toContain('colors.primary')

    const duplicateChart = clone(defaultTokens)
    duplicateChart.colors.chart = ['#24466b', '#24466b']
    expect(tokenIssues(duplicateChart).join('\n')).toContain('colors.chart')

    const lowContrast = clone(defaultTokens)
    lowContrast.colors.text = '#ffffff'
    lowContrast.colors.primary = '#ffffff'
    expect(tokenIssues(lowContrast).join('\n')).toContain('colors.text/colors.background')
    expect(tokenIssues(lowContrast).join('\n')).toContain('colors.primary/colors.background')
  })

  it('injects the selected design tokens into KitSlide SSR output and normalizes legacy variants', async () => {
    const KitSlide = loadComponent(join(root, 'packages/theme/components/kit/KitSlide.vue'))
    const render = () => renderToString(createSSRApp({ render: () => h(KitSlide, { kind: 'content' }, { default: () => h('h1', 'Tokens') }) }))
    themeConfig.variant = 'tech'
    const tech = await render()
    expect(tech).toContain('data-design="tech"')
    expect(tech).toContain('--kit-primary:#3ed2e6')
    for (const variant of ['default', 'mono', 'dark']) {
      themeConfig.variant = variant
      const legacy = await render()
      expect(legacy).toContain('data-design="classic"')
      expect(legacy).toContain('--kit-primary:#24466b')
    }
  })
})
