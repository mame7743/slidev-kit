import type { ComputedRef, Ref } from 'vue'

export function getKitThemeConfig(): Record<string, unknown>

export function useKitContext(): {
  frontmatter: Record<string, unknown>
  page: Ref<number>
  nav: Ref<{ total: ComputedRef<number> }>
  themeConfig: Record<string, unknown>
}
