import type { DesignTokens } from '../../interface/tokens'

// Contract and palette validation only: kit layouts normalize the legacy mono variant to classic.
const tokens: DesignTokens = {
  colors: {
    primary: '#374151', accent: '#374151', background: '#ffffff', surface: '#f3f4f6',
    text: '#111827', muted: '#6b7280', line: '#d1d5db', chart: ['#6b7280', '#4b5563'],
  },
  // The legacy mono route does not consume kit geometry tokens; retain classic values as safe defaults.
  font: "'Noto Sans JP', 'Yu Gothic', 'Meiryo UI', Arial, sans-serif",
  radius: '4px',
  border: '1px solid var(--kit-line)',
  topStyle: 'solid',
  topWidth: '3px',
}

export default tokens
