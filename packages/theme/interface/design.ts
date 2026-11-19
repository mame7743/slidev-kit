import type { Component } from 'vue'
import type { DesignTokens } from './tokens'

export interface HeaderData {
  title?: string
  section?: string
  organization?: string
  affiliation?: string
  presenter?: string
  date?: string
  logo?: string
  classification?: string
  options?: Record<string, unknown>
}

export interface FooterData {
  department?: string
  documentId?: string
  revision?: string
  pageNumber?: number | string
  totalPages?: number | string
  logo?: string
  options?: Record<string, unknown>
}

export interface GeneralPageData {
  header: HeaderData
  footer: FooterData
  takeaway?: string | boolean
  chrome: { mode: 'full' | 'compact' | 'none'; showHeader: boolean; showFooter: boolean }
}

export interface CoverPageData {
  title?: string
  subtitle?: string
  author?: string
  date?: string
  image?: string
  imageAlt?: string
  imageFit?: string
  imagePosition?: string
}

export interface EndPageData {
  title?: string
  subtitle?: string
  note?: string
}

export type KitLayoutId =
  | 'cover' | 'section' | 'content' | 'split' | 'comparison' | 'cards' | 'visual'
  | 'chart' | 'table' | 'roadmap' | 'agenda' | 'summary' | 'end' | 'quote'
  | 'metrics' | 'process' | 'code'

/** Normalized page context passed to theme-owned layout components. */
export interface LayoutPageData {
  kind: KitLayoutId
  frontmatter: Record<string, unknown>
  variant: string
  density: string
  pageNumber: number | string
  totalPages?: number | string
  chrome: { mode: 'full' | 'compact' | 'none'; showHeader: boolean; showFooter: boolean }
  header: HeaderData
  footer: FooterData
  components: { Header?: Component; Footer?: Component }
}

/** Visual implementation contract. Slide/layout data is normalized by the kit before reaching themes. */
export interface Design {
  Root: Component
  /** Optional semantic tokens used by kit layouts and Mermaid; classic values are the fallback. */
  tokens?: DesignTokens
  /** Optional full composition override; receives GeneralPageData as `page` and body content as default slot. */
  DefaultPage?: Component
  /** Optional reusable parts consumed by the standard page composition. */
  Header?: Component
  Body?: Component
  Footer?: Component
  CoverPage?: Component
  EndPage?: Component
  /** Optional theme-owned implementations. Each receives a `page: LayoutPageData` prop and the layout's named slots. */
  layouts?: Partial<Record<KitLayoutId, Component>>
}
