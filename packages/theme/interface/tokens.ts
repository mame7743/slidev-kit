export interface DesignColors {
  /** Main brand color mapped to `--kit-primary`. */
  primary: string
  /** Accent and connector color mapped to `--kit-accent`. */
  accent: string
  /** Slide canvas color mapped to `--kit-background`. */
  background: string
  /** Panel and card color mapped to `--kit-surface`. */
  surface: string
  /** Primary text color mapped to `--kit-text`. */
  text: string
  /** Secondary text color mapped to `--kit-muted`. */
  muted: string
  /** Divider and border color mapped to `--kit-line`. */
  line: string
  /** Two chart series colors mapped to `--kit-chart-1` and `--kit-chart-2`. */
  chart: readonly [string, string]
}

export interface DesignTokens {
  /** Semantic colors mapped to the `--kit-*` color variables. */
  colors: DesignColors
  /** Body font stack mapped to `--kit-font`. */
  font: string
  /** Panel corner radius mapped to `--kit-radius`. */
  radius: string
  /** Panel border declaration mapped to `--kit-border`. */
  border: string
  /** Top rule style mapped to `--kit-top-style`. */
  topStyle: 'solid' | 'dashed' | 'dotted' | 'none'
  /** Top rule width mapped to `--kit-top-width`. */
  topWidth: string
}

/** Classic tokens used when a design does not provide its own token contract. */
export const defaultTokens: DesignTokens = {
  colors: {
    primary: '#24466b',
    accent: '#24466b',
    background: '#ffffff',
    surface: '#f1f5f9',
    text: '#273449',
    muted: '#65758a',
    line: '#d5dfe9',
    chart: ['#24466b', '#4d7ca8'],
  },
  font: "'Noto Sans JP', 'Yu Gothic', 'Meiryo UI', Arial, sans-serif",
  radius: '4px',
  border: '1px solid var(--kit-line)',
  topStyle: 'solid',
  topWidth: '3px',
}
