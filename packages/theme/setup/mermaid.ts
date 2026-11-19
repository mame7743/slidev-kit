import { defineMermaidSetup } from '@slidev/types'
import { getKitThemeConfig } from '../composables/useKitContext.mjs'
import { resolveDesign } from '../interface/registry'
import { defaultTokens } from '../interface/tokens'
import { isKitPreset, normalizeKitPreset } from '../lib/kit-presets.mjs'
import { kitVars } from '../lib/tokens.mjs'

export default defineMermaidSetup(() => {
  const themeConfig = getKitThemeConfig()
  const preset = themeConfig.variant
  if (!isKitPreset(preset, themeConfig.layoutSystem)) return {}
  // Mermaid renders inside a shadow root, so pass the same semantic tokens as the slide directly.
  const vars = kitVars(resolveDesign(normalizeKitPreset(preset, themeConfig.layoutSystem)).tokens ?? defaultTokens)
  const themeVariables = {
    primaryColor: vars['--kit-surface'], primaryTextColor: vars['--kit-text'],
    primaryBorderColor: vars['--kit-primary'], lineColor: vars['--kit-accent'],
    fontFamily: vars['--kit-font'],
    xyChart: {
      backgroundColor: vars['--kit-background'],
      plotColorPalette: `${vars['--kit-chart-1']},${vars['--kit-chart-2']}`,
      xAxisLabelColor: vars['--kit-text'], yAxisLabelColor: vars['--kit-text'],
    },
  }
  return {
    theme: 'base', themeVariables,
    xyChart: {
      width: 900, height: 340, useMaxWidth: false,
      xAxis: { labelFontSize: 20, titleFontSize: 20 },
      yAxis: { labelFontSize: 20, titleFontSize: 20 },
    },
  }
})
