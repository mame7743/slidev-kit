import type { DesignTokens } from '../../interface/tokens'

// Contract and palette validation only: kit layouts normalize the legacy dark variant to classic.
const tokens: DesignTokens = {
  colors: {
    primary: '#7cc4ff', accent: '#7cc4ff', background: '#0f1820', surface: '#1a2730',
    text: '#e8f1f7', muted: '#9fb3c2', line: '#3b4c59', chart: ['#4f8fc4', '#5da57a'],
  },
  // The legacy dark route does not consume kit geometry tokens; retain classic values as safe defaults.
  font: "'Noto Sans JP', 'Yu Gothic', 'Meiryo UI', Arial, sans-serif",
  radius: '4px',
  border: '1px solid var(--kit-line)',
  topStyle: 'solid',
  topWidth: '3px',
}

export default tokens
