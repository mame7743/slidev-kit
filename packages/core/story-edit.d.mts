import type { EvidenceStatus, Story, StoryDiagnostic, StoryNode, StoryNodeType } from './story.mjs'

export type StoryEditOperationName =
  | 'update-text'
  | 'update-type'
  | 'set-evidence-status'
  | 'set-sources'
  | 'add-node'
  | 'reorder-node'
  | 'reparent-node'
  | 'delete-node'

export type StoryEditOperation =
  | { op: 'update-text'; id: string; text: string }
  | { op: 'update-type'; id: string; type: StoryNodeType; status?: EvidenceStatus }
  | { op: 'set-evidence-status'; id: string; status: EvidenceStatus }
  | { op: 'set-sources'; id: string; sources: string[] }
  | { op: 'add-node'; parentId: string; type: StoryNodeType; text: string; status?: EvidenceStatus; id?: string }
  | { op: 'reorder-node'; id: string; direction: 'up' | 'down' }
  | { op: 'reparent-node'; id: string; parentId: string }
  | { op: 'delete-node'; id: string }

export interface StoryInspection {
  data: Story | null
  body: string | null
  diagnostics: StoryDiagnostic[]
  valid: boolean
}

export interface StoryEditResult {
  applied: boolean
  source: string
  data: Story | null
  body: string | null
  diagnostics: StoryDiagnostic[]
  createdId?: string
  removed?: string[]
}

export interface StoryDeletion {
  allowed: boolean
  reason?: 'missing' | 'root'
  id: string
  text: string
  descendants: Array<{ id: string; type: StoryNodeType; text: string; status?: EvidenceStatus }>
  count: number
  node?: { id: string; type: StoryNodeType; text: string; status?: EvidenceStatus }
}

export interface StoryTreeNode extends StoryNode {
  children: StoryTreeNode[]
}

export declare const storyEditOperations: StoryEditOperationName[]
export declare function inspectStory(source: string): StoryInspection
export declare function createNodeId(data: { nodes?: Array<{ id?: string }> } | null, type?: StoryNodeType): string
export declare function describeDeletion(data: { nodes?: StoryNode[] } | null, id: string): StoryDeletion
export declare function buildStoryTree(data: { nodes?: StoryNode[] } | null): StoryTreeNode[]
export interface DesignerModel {
  tree: StoryTreeNode[]
  subtrees: Record<string, { allowed: boolean; reason?: 'missing' | 'root'; count: number; ids: string[] }>
  storyDiagnostics: StoryDiagnostic[]
  nodeDiagnostics: Record<string, StoryDiagnostic[]>
}
export declare function buildDesignerModel(data: { nodes?: StoryNode[] } | null, diagnostics: StoryDiagnostic[]): DesignerModel
export declare function diagnosticsByNode(
  data: { nodes?: StoryNode[] } | null,
  diagnostics: StoryDiagnostic[],
): { story: StoryDiagnostic[]; byNode: Record<string, StoryDiagnostic[]> }
export declare function applyStoryEdit(source: string, operation: StoryEditOperation): StoryEditResult
