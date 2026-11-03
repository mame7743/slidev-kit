import type { DesignTokens } from '../../interface/tokens'

// Contract and palette validation only: kit layouts normalize the legacy default variant to classic.
// Default renders the classic PageRoot, so its token values intentionally match classic.
const tokens: DesignTokens = {
  colors: {
    primary: '#24466b', accent: '#24466b', background: '#ffffff', surface: '#f1f5f9',
    text: '#273449', muted: '#65758a', line: '#d5dfe9', chart: ['#24466b', '#4d7ca8'],
  },
  font: "'Noto Sans JP', 'Yu Gothic', 'Meiryo UI', Arial, sans-serif",
  radius: '4px',
  border: '1px solid var(--kit-line)',
  topStyle: 'solid',
  topWidth: '3px',
}

export default tokens
