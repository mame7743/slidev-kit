export type StoryNodeType = 'conclusion' | 'assertion' | 'question' | 'evidence' | 'hypothesis'
export type EvidenceStatus = 'confirmed' | 'hypothesis' | 'missing' | 'rejected'
export interface StoryNode {
  id: string
  type: StoryNodeType
  text: string
  parent: string | null
  order: number
  status?: EvidenceStatus
  sources?: string[]
}
export interface StorySource {
  id: string
  title: string
  path?: string
  url?: string
  locator?: string
}
export interface Story {
  version: 1
  id: string
  title: string
  nodes: StoryNode[]
  sources?: StorySource[]
}
export interface StoryDiagnostic {
  severity: 'error' | 'warning'
  code: string
  path: string
  message: string
}
export interface StoryValidationResult {
  valid: boolean
  diagnostics: StoryDiagnostic[]
}
export declare function parseStory(source: string): { data: unknown; body: string }
export declare function readStory(file?: string): { data: unknown; body: string }
export declare function validateStory(data: unknown): StoryValidationResult
export declare function renderPyramid(data: Story): string
