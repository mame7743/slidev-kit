import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { applyStoryEdit, storyEditOperations } from '../../core/story-edit.mjs'
import { isStaleRevision, parseWebviewMessage, STORY_EDIT_OPERATIONS } from '../shared/protocol'
import { findIdLine, frontmatterRange, minimalTextEdit } from '../src/text-edit'

const root = fileURLToPath(new URL('../../../', import.meta.url))
const sample = readFileSync(join(root, 'examples/story-mvp/story.md'), 'utf8')

const parseEdit = (operation: unknown, revision = 2) => parseWebviewMessage({ type: 'edit', revision, operation })

describe('webview message guard', () => {
  it('keeps the host and Core operation lists in sync', () => {
    expect([...STORY_EDIT_OPERATIONS]).toEqual(storyEditOperations)
  })

  it('accepts read-only requests without any document data', () => {
    expect(parseWebviewMessage({ type: 'ready' })).toEqual({ ok: true, message: { type: 'ready' } })
    expect(parseWebviewMessage({ type: 'show-source' })).toEqual({ ok: true, message: { type: 'show-source' } })
  })

  it('accepts each supported operation and drops unknown keys', () => {
    const cases = [
      { op: 'update-text', id: 'c1', text: 'x' },
      { op: 'update-type', id: 'a1', type: 'evidence', status: 'missing' },
      { op: 'set-evidence-status', id: 'e1', status: 'confirmed' },
      { op: 'set-sources', id: 'e1', sources: ['src1'] },
      { op: 'add-node', parentId: 'c1', type: 'question', text: 'x' },
      { op: 'reorder-node', id: 'a1', direction: 'up' },
      { op: 'reparent-node', id: 'a1', parentId: 'c1' },
      { op: 'delete-node', id: 'a1' },
    ]
    for (const operation of cases) {
      const parsed = parseEdit({ ...operation, extra: 'ignored', __proto__: { polluted: true } })
      expect(parsed.ok, JSON.stringify(parsed)).toBe(true)
      if (!parsed.ok) continue
      expect(parsed.message.type).toBe('edit')
      if (parsed.message.type !== 'edit') continue
      expect(Object.keys(parsed.message.operation)).toEqual(Object.keys(operation))
      expect(parsed.message.operation).toEqual(operation)
      expect((parsed.message.operation as Record<string, unknown>).extra).toBeUndefined()
    }
  })

  it.each([
    [null, 'Expected a message object'],
    ['text', 'Expected a message object'],
    [[], 'Expected a message object'],
    [{ type: 'unknown' }, 'Unsupported message type'],
    [{ type: 'edit', operation: { op: 'delete-node', id: 'a1' } }, 'revision'],
    [{ type: 'edit', revision: '2', operation: { op: 'delete-node', id: 'a1' } }, 'revision'],
    [{ type: 'edit', revision: 1.5, operation: { op: 'delete-node', id: 'a1' } }, 'revision'],
    [{ type: 'edit', revision: -1, operation: { op: 'delete-node', id: 'a1' } }, 'revision'],
    [{ type: 'edit', revision: 1 }, 'operation object'],
    [{ type: 'edit', revision: 1, operation: 'delete-node' }, 'operation object'],
  ])('rejects a malformed envelope %#', (raw, expected) => {
    const parsed = parseWebviewMessage(raw)
    expect(parsed.ok).toBe(false)
    if (!parsed.ok) expect(parsed.error).toContain(expected)
  })

  it.each([
    { op: 'delete-node' },
    { op: 'delete-node', id: 'a[1]' },
    { op: 'unknown-op', id: 'a1' },
    { op: 'update-text', id: 'a1', text: '   ' },
    { op: 'update-text', id: 'a1', text: 1 },
    { op: 'update-type', id: 'a1', type: 'summary' },
    { op: 'update-type', id: 'a1', type: 'assertion', status: 'strong' },
    { op: 'set-evidence-status', id: 'a1', status: 'approved' },
    { op: 'set-sources', id: 'a1', sources: 'src1' },
    { op: 'add-node', parentId: 'c1', type: 'assertion', text: '' },
    { op: 'add-node', parentId: 'c1', type: 'assertion', text: 'x', id: 'bad id' },
    { op: 'add-node', parentId: 'c1', type: 'evidence', text: 'x', status: 'unknown' },
    { op: 'reorder-node', id: 'a1', direction: 'left' },
    { op: 'reparent-node', id: 'a1' },
  ])('rejects an invalid operation %#', operation => {
    const parsed = parseEdit(operation)
    expect(parsed.ok).toBe(false)
    if (!parsed.ok) expect(parsed.error).not.toHaveLength(0)
  })

  it('treats a different TextDocument version as stale', () => {
    expect(isStaleRevision(3, 4)).toBe(true)
    expect(isStaleRevision(4, 4)).toBe(false)
    // A stale operation never reaches the Core editor: the host compares captured and current versions first.
    const stale = isStaleRevision(3, 4)
    expect(stale).toBe(true)
    const guarded = stale ? null : applyStoryEdit(sample, { op: 'delete-node', id: 'h1' })
    expect(guarded).toBeNull()
  })
})

describe('minimal WorkspaceEdit range', () => {
  it('returns null when nothing changed', () => {
    expect(minimalTextEdit('same', 'same')).toBeNull()
  })

  it.each([
    ['abcXdef', 'abcYdef', { start: 3, end: 4, newText: 'Y' }],
    ['abc', 'abcd', { start: 3, end: 3, newText: 'd' }],
    ['abcd', 'abc', { start: 3, end: 4, newText: '' }],
    ['abcdef', 'abXYef', { start: 2, end: 4, newText: 'XY' }],
    ['x', '', { start: 0, end: 1, newText: '' }],
    ['', 'new', { start: 0, end: 0, newText: 'new' }],
  ])('replaces only the changed region of %j', (before, after, expected) => {
    expect(minimalTextEdit(before, after)).toEqual(expected)
  })

  it('does not split surrogate pairs', () => {
    const before = '😀x'
    const after = '😁x'
    const change = minimalTextEdit(before, after)
    expect(change).not.toBeNull()
    if (!change) return
    expect(change.start).toBe(0)
    expect(change.start % 2).toBe(0)
    expect(change.end % 2).toBe(0)
    expect(`${before.slice(0, change.start)}${change.newText}${before.slice(change.end)}`).toBe(after)
  })

  it('reproduces the Core edit when applied to the original text', () => {
    const result = applyStoryEdit(sample, { op: 'add-node', parentId: 'c1', type: 'evidence', text: '追加の未確認根拠', status: 'missing' })
    expect(result.applied, JSON.stringify(result.diagnostics)).toBe(true)
    const change = minimalTextEdit(sample, result.source)
    expect(change).not.toBeNull()
    if (!change) return
    const applied = `${sample.slice(0, change.start)}${change.newText}${sample.slice(change.end)}`
    expect(applied).toBe(result.source)
    expect(change.newText.length).toBeLessThan(sample.length)
    expect(result.body).not.toBeNull()
    expect(result.source.endsWith(result.body ?? '')).toBe(true)
  })
})

describe('diagnostic line mapping', () => {
  it('finds the frontmatter id line, not body mentions', () => {
    const text = `${sample}\n- a1 は本文中の言及\n`
    const line = findIdLine(text, 'a1')
    expect(line).not.toBeNull()
    expect(text.split(/\r?\n/)[line ?? 0]).toContain('id: a1')
    expect(findIdLine(text, 'nope')).toBeNull()
  })

  it('reports the frontmatter block including the closing delimiter', () => {
    const range = frontmatterRange(sample)
    expect(range).not.toBeNull()
    if (!range) return
    expect(range.start).toBe(0)
    expect(sample.slice(range.end).startsWith('# 目的')).toBe(true)
    expect(sample.slice(0, range.end).trimEnd().endsWith('---')).toBe(true)
    expect(frontmatterRange('# no frontmatter')).toBeNull()
  })
})
