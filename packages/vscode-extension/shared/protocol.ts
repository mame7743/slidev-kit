import type { EvidenceStatus, Story, StoryDiagnostic, StoryNodeType } from 'slidev-core/story'
import type { StoryEditOperation, StoryTreeNode } from 'slidev-core/story-edit'

/**
 * Contract shared by the extension host and the webview.
 * The host treats every incoming message as untrusted: parseWebviewMessage returns a
 * freshly built object, so unknown keys never reach the Core editor or VS Code APIs.
 */

export const STORY_EDIT_OPERATIONS = [
  'update-text',
  'update-type',
  'set-evidence-status',
  'set-sources',
  'add-node',
  'reorder-node',
  'reparent-node',
  'delete-node',
] as const

export const STORY_NODE_TYPES = ['conclusion', 'assertion', 'question', 'evidence', 'hypothesis'] as const
export const EVIDENCE_STATUSES = ['confirmed', 'hypothesis', 'missing', 'rejected'] as const

export type { StoryEditOperation, StoryTreeNode }
export type { EvidenceStatus, StoryDiagnostic, StoryNodeType } from 'slidev-core/story'

export interface SubtreeInfo {
  allowed: boolean
  reason?: 'root' | 'missing'
  count: number
  ids: string[]
}

export interface DesignerState {
  type: 'state'
  revision: number
  fileName: string
  data: Story | null
  body: string | null
  diagnostics: StoryDiagnostic[]
  storyDiagnostics: StoryDiagnostic[]
  nodeDiagnostics: Record<string, StoryDiagnostic[]>
  tree: StoryTreeNode[]
  /** Consequence preview for delete confirmations and reparent candidates. */
  subtrees: Record<string, SubtreeInfo>
  editable: boolean
  selectId?: string
}

export interface DesignerNotice {
  type: 'notice'
  severity: 'error' | 'warning' | 'info'
  message: string
}

export type HostMessage = DesignerState | DesignerNotice

export type WebviewMessage =
  | { type: 'ready' }
  | { type: 'show-source' }
  | { type: 'edit'; revision: number; operation: StoryEditOperation }

export type ParseResult = { ok: true; message: WebviewMessage } | { ok: false; error: string }

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
const isId = (value: unknown): value is string => typeof value === 'string' && /^[A-Za-z][A-Za-z0-9_-]*$/.test(value)
const isText = (value: unknown): value is string => typeof value === 'string' && value.trim().length > 0
const isNodeType = (value: unknown): value is StoryNodeType => typeof value === 'string' && (STORY_NODE_TYPES as readonly string[]).includes(value)
const isStatus = (value: unknown): value is EvidenceStatus => typeof value === 'string' && (EVIDENCE_STATUSES as readonly string[]).includes(value)

function normalizeOperation(raw: Record<string, unknown>): StoryEditOperation | string {
  switch (raw.op) {
    case 'update-text':
      if (!isId(raw.id)) return 'update-text requires a valid node id'
      if (!isText(raw.text)) return 'update-text requires non-empty text'
      return { op: 'update-text', id: raw.id, text: raw.text }
    case 'update-type':
      if (!isId(raw.id)) return 'update-type requires a valid node id'
      if (!isNodeType(raw.type)) return 'update-type requires a supported node type'
      if (raw.status !== undefined && !isStatus(raw.status)) return 'update-type status is not supported'
      return raw.status === undefined ? { op: 'update-type', id: raw.id, type: raw.type } : { op: 'update-type', id: raw.id, type: raw.type, status: raw.status }
    case 'set-evidence-status':
      if (!isId(raw.id)) return 'set-evidence-status requires a valid node id'
      if (!isStatus(raw.status)) return 'set-evidence-status requires a supported status'
      return { op: 'set-evidence-status', id: raw.id, status: raw.status }
    case 'set-sources':
      if (!isId(raw.id)) return 'set-sources requires a valid node id'
      if (!Array.isArray(raw.sources) || raw.sources.some(item => typeof item !== 'string')) return 'set-sources requires a list of source ids'
      return { op: 'set-sources', id: raw.id, sources: raw.sources as string[] }
    case 'add-node':
      if (!isId(raw.parentId)) return 'add-node requires a valid parent id'
      if (!isNodeType(raw.type)) return 'add-node requires a supported node type'
      if (!isText(raw.text)) return 'add-node requires non-empty text'
      if (raw.id !== undefined && !isId(raw.id)) return 'add-node id must be a stable ASCII ID'
      if (raw.status !== undefined && !isStatus(raw.status)) return 'add-node status is not supported'
      return {
        op: 'add-node',
        parentId: raw.parentId,
        type: raw.type,
        text: raw.text,
        ...(raw.id === undefined ? {} : { id: raw.id }),
        ...(raw.status === undefined ? {} : { status: raw.status }),
      }
    case 'reorder-node':
      if (!isId(raw.id)) return 'reorder-node requires a valid node id'
      if (raw.direction !== 'up' && raw.direction !== 'down') return 'reorder-node direction must be up or down'
      return { op: 'reorder-node', id: raw.id, direction: raw.direction }
    case 'reparent-node':
      if (!isId(raw.id)) return 'reparent-node requires a valid node id'
      if (!isId(raw.parentId)) return 'reparent-node requires a valid parent id'
      return { op: 'reparent-node', id: raw.id, parentId: raw.parentId }
    case 'delete-node':
      if (!isId(raw.id)) return 'delete-node requires a valid node id'
      return { op: 'delete-node', id: raw.id }
    default:
      return `Unsupported operation: ${String(raw.op)}`
  }
}

export function parseWebviewMessage(raw: unknown): ParseResult {
  if (!isRecord(raw)) return { ok: false, error: 'Expected a message object' }
  if (raw.type === 'ready') return { ok: true, message: { type: 'ready' } }
  if (raw.type === 'show-source') return { ok: true, message: { type: 'show-source' } }
  if (raw.type === 'edit') {
    if (!Number.isInteger(raw.revision) || (raw.revision as number) < 0) return { ok: false, error: 'Expected a non-negative integer revision' }
    if (!isRecord(raw.operation)) return { ok: false, error: 'Expected an operation object' }
    const operation = normalizeOperation(raw.operation)
    if (typeof operation === 'string') return { ok: false, error: operation }
    return { ok: true, message: { type: 'edit', revision: raw.revision as number, operation } }
  }
  return { ok: false, error: `Unsupported message type: ${String(raw.type)}` }
}

/** The captured TextDocument version is authoritative; a mismatch means the UI model is stale. */
export function isStaleRevision(revision: number, current: number): boolean {
  return revision !== current
}
