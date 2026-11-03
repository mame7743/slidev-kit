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
}
