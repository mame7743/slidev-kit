const colorKeys = ['primary', 'accent', 'background', 'surface', 'text', 'muted', 'line']
const stringKeys = ['font', 'radius', 'border', 'topStyle', 'topWidth']
const topStyles = new Set(['solid', 'dashed', 'dotted', 'none'])
const hexPattern = /^#[0-9a-f]{6}$/i

/** Convert a DesignTokens value to the complete runtime CSS variable map. */
export function kitVars(tokens) {
  return {
    '--kit-primary': tokens.colors.primary,
    '--kit-accent': tokens.colors.accent,
    '--kit-background': tokens.colors.background,
    '--kit-surface': tokens.colors.surface,
    '--kit-text': tokens.colors.text,
    '--kit-muted': tokens.colors.muted,
    '--kit-line': tokens.colors.line,
    '--kit-chart-1': tokens.colors.chart[0],
    '--kit-chart-2': tokens.colors.chart[1],
    '--kit-font': tokens.font,
    '--kit-radius': tokens.radius,
    '--kit-border': tokens.border,
    '--kit-top-style': tokens.topStyle,
    '--kit-top-width': tokens.topWidth,
  }
}

function luminance(hex) {
  const values = hex.replace('#', '').match(/../g).map(part => parseInt(part, 16) / 255)
  const linear = values.map(value => value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4)
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2]
}

/** Calculate the WCAG contrast ratio between two #rrggbb colors. */
export function contrast(hexA, hexB) {
  const [light, dark] = [luminance(hexA), luminance(hexB)].sort((a, b) => b - a)
  return (light + 0.05) / (dark + 0.05)
}

/** Return all DesignTokens validation issues without throwing. */
export function tokenIssues(value) {
  const issues = []
  if (!value || typeof value !== 'object' || Array.isArray(value)) return ['tokens: expected an object']
  const colors = value.colors
  if (!colors || typeof colors !== 'object' || Array.isArray(colors)) {
    issues.push('colors: required object')
  } else {
    for (const key of colorKeys) {
      if (!(key in colors)) issues.push(`colors.${key}: required`)
      else if (typeof colors[key] !== 'string' || !hexPattern.test(colors[key])) issues.push(`colors.${key}: expected #rrggbb`)
    }
    if (!('chart' in colors)) issues.push('colors.chart: required')
    else if (!Array.isArray(colors.chart) || colors.chart.length !== 2) issues.push('colors.chart: expected exactly two colors')
    else {
      for (let index = 0; index < 2; index++) {
        if (typeof colors.chart[index] !== 'string' || !hexPattern.test(colors.chart[index])) issues.push(`colors.chart[${index}]: expected #rrggbb`)
      }
      if (colors.chart[0] === colors.chart[1]) issues.push('colors.chart: chart[0] and chart[1] must differ')
    }
    if (hexPattern.test(colors.text ?? '') && hexPattern.test(colors.background ?? '') && contrast(colors.text, colors.background) < 4.5) {
      issues.push('colors.text/colors.background: contrast must be >= 4.5')
    }
    if (hexPattern.test(colors.primary ?? '') && hexPattern.test(colors.background ?? '') && contrast(colors.primary, colors.background) < 3) {
      issues.push('colors.primary/colors.background: contrast must be >= 3')
    }
  }
  for (const key of stringKeys) {
    if (!(key in value)) issues.push(`${key}: required`)
    else if (typeof value[key] !== 'string' || value[key].length === 0) issues.push(`${key}: expected a non-empty string`)
  }
  if (typeof value.topStyle === 'string' && !topStyles.has(value.topStyle)) issues.push('topStyle: expected solid, dashed, dotted, or none')
  return issues
}

/** Validate DesignTokens and throw one Error containing the label and failing keys. */
export function assertTokens(value, label = 'tokens') {
  const issues = tokenIssues(value)
  if (issues.length) throw new Error(`${label}: ${issues.join('; ')}`)
  return value
}
