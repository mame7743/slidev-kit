import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { stringify } from 'yaml'
import { parseStory, validateStory } from '../story.mjs'
import {
  applyStoryEdit,
  buildDesignerModel,
  buildStoryTree,
  createNodeId,
  describeDeletion,
  diagnosticsByNode,
  inspectStory,
  storyEditOperations,
} from '../story-edit.mjs'

const root = fileURLToPath(new URL('../../../', import.meta.url))
const fixture = join(root, 'examples/story-mvp/story.md')
const sampleSource = () => readFileSync(fixture, 'utf8')

const story = () => ({
  version: 1, id: 's1', title: '検討',
  nodes: [
    { id: 'c1', type: 'conclusion', text: '改善する', parent: null, order: 0 },
    { id: 'a1', type: 'assertion', text: '課題がある', parent: 'c1', order: 0 },
    { id: 'a2', type: 'assertion', text: '効果が見込める', parent: 'c1', order: 1 },
    { id: 'e1', type: 'evidence', text: '検証用根拠', parent: 'a1', order: 0, status: 'confirmed', sources: ['src1'] },
    { id: 'q1', type: 'question', text: '何から始めるか', parent: 'a1', order: 1 },
  ],
  sources: [{ id: 'src1', title: '検証用', path: 'data/fixture.csv', locator: 'row 1' }],
})

/** Write a Story with hand-written comments so preservation can be asserted. */
const commented = (data = story()) => `---\n# Story header comment\n${stringify(data)}# trailing nodes comment\n---\n# 目的\n\n本文は変更しない。\n`

const source = data => commented(data)
const edit = (input, operation) => applyStoryEdit(input, operation)
const nodesOf = result => result.data.nodes
const node = (result, id) => nodesOf(result).find(item => item.id === id)
const codes = result => result.diagnostics.map(item => item.code)

describe('Story edit core', () => {
  it('exposes the operations the webview and host agree on', () => {
    expect(storyEditOperations).toEqual([
      'update-text', 'update-type', 'set-evidence-status', 'set-sources',
      'add-node', 'reorder-node', 'reparent-node', 'delete-node',
    ])
  })

  it('reports invalid input without throwing and never normalizes the source', () => {
    const invalid = '---\nversion: [\n---\nbody\n'
    const inspection = inspectStory(invalid)
    expect(inspection.valid).toBe(false)
    expect(inspection.data).toBeNull()
    expect(inspection.diagnostics[0].severity).toBe('error')
    const result = edit(invalid, { op: 'update-text', id: 'c1', text: 'x' })
    expect(result.applied).toBe(false)
    expect(result.source).toBe(invalid)
    expect(result.body).toBe('body\n')
    expect(inspectStory('# no frontmatter').valid).toBe(false)
    expect(inspectStory(42).valid).toBe(false)
  })

  it('rejects edits while the current Story has structural errors', () => {
    const broken = story()
    broken.nodes[1].parent = 'missing'
    const input = commented(broken)
    const result = edit(input, { op: 'update-text', id: 'c1', text: '変更' })
    expect(result.applied).toBe(false)
    expect(result.source).toBe(input)
    expect(codes(result)).toContain('missing-parent')
  })

  it('updates text and preserves the Markdown body, comments, sources and unrelated formatting', () => {
    const input = commented()
    const before = parseStory(input)
    const result = edit(input, { op: 'update-text', id: 'a1', text: '初期設定の負担が利用開始を妨げている' })
    expect(result.applied, JSON.stringify(result.diagnostics)).toBe(true)
    expect(result.source).toContain('# Story header comment')
    expect(result.source).toContain('# trailing nodes comment')
    expect(result.source).not.toContain('課題がある')
    expect(result.body).toBe(before.body)
    expect(result.source.endsWith(before.body)).toBe(true)
    expect(node(result, 'a1').text).toBe('初期設定の負担が利用開始を妨げている')
    expect(validateStory(result.data).valid).toBe(true)
    expect(result.data.sources).toEqual(before.data.sources)

    const sample = sampleSource()
    const sampleBefore = parseStory(sample)
    const sampleResult = edit(sample, { op: 'update-text', id: 'a1', text: '初期設定の負担が利用開始を妨げている' })
    expect(sampleResult.applied, JSON.stringify(sampleResult.diagnostics)).toBe(true)
    expect(sampleResult.body).toBe(sampleBefore.body)
    expect(sampleResult.source).toContain('title: オンボーディング改善の検討')
    expect(sampleResult.source).toContain('status: missing')
  })

  it('preserves inline comments on edited fields', () => {
    const input = commented().replace('text: 課題がある', 'text: 課題がある # preserve this explanation')
    const result = edit(input, { op: 'update-text', id: 'a1', text: '更新した主張' })
    expect(result.applied).toBe(true)
    expect(result.source).toContain('text: 更新した主張 # preserve this explanation')
  })

  it('handles valid IDs that overlap Object prototype properties', () => {
    const data = story()
    data.nodes[1].id = 'constructor'
    data.nodes[3].parent = 'constructor'
    data.nodes[4].parent = 'constructor'
    const diagnostics = [{ severity: 'warning', code: 'test', path: '$.nodes[1]', message: 'Review' }]
    const model = buildDesignerModel(data, diagnostics)
    expect(model.nodeDiagnostics.constructor).toEqual(diagnostics)
    expect(model.subtrees.constructor.count).toBe(2)
    expect(Object.hasOwn(model.nodeDiagnostics, 'toString')).toBe(false)
    expect(Object.hasOwn(model.subtrees, 'toString')).toBe(false)
  })

  it('rejects empty text and unknown nodes without changing anything', () => {
    const input = source()
    for (const operation of [
      { op: 'update-text', id: 'c1', text: '   ' },
      { op: 'update-text', id: 'nope', text: 'x' },
      { op: 'unknown-op', id: 'c1' },
      null,
    ]) {
      const result = edit(input, operation)
      expect(result.applied).toBe(false)
      expect(result.source).toBe(input)
    }
  })

  it('adds a child with a unique stable ID at the end of its siblings', () => {
    const input = source()
    const generated = edit(input, { op: 'add-node', parentId: 'a1', type: 'evidence', text: '未測定', status: 'missing' })
    expect(generated.applied, JSON.stringify(generated.diagnostics)).toBe(true)
    expect(generated.createdId).toMatch(/^e-[0-9a-f]{8}$/)
    const created = node(generated, generated.createdId)
    expect(created).toMatchObject({ parent: 'a1', type: 'evidence', status: 'missing', text: '未測定', order: 2 })
    expect(generated.data.nodes.filter(item => item.id === generated.createdId)).toHaveLength(1)

    const second = edit(generated.source, { op: 'add-node', parentId: 'a1', type: 'evidence', text: 'さらに未測定', status: 'missing' })
    expect(second.createdId).not.toBe(generated.createdId)
    expect(second.data.nodes).toHaveLength(generated.data.nodes.length + 1)

    const explicit = edit(input, { op: 'add-node', parentId: 'c1', type: 'hypothesis', text: '仮説', id: 'h9' })
    expect(explicit.applied).toBe(true)
    expect(node(explicit, 'h9').order).toBe(2)
    expect(edit(input, { op: 'add-node', parentId: 'c1', type: 'hypothesis', text: '仮説', id: 'a1' }).applied).toBe(false)
    expect(edit(input, { op: 'add-node', parentId: 'c1', type: 'hypothesis', text: '仮説', id: '9bad' }).applied).toBe(false)
    expect(edit(input, { op: 'add-node', parentId: 'c1', type: 'conclusion', text: '結論' }).applied).toBe(false)
    expect(edit(input, { op: 'add-node', parentId: 'ghost', type: 'assertion', text: 'x' }).applied).toBe(false)
  })

  it('requires an explicit evidence status when creating or converting evidence', () => {
    const input = source()
    const missingStatus = edit(input, { op: 'add-node', parentId: 'c1', type: 'evidence', text: '根拠' })
    expect(missingStatus.applied).toBe(false)
    expect(codes(missingStatus)).toContain('status')
    const convert = edit(input, { op: 'update-type', id: 'a1', type: 'evidence' })
    expect(convert.applied).toBe(false)
    expect(codes(convert)).toContain('status')
    const converted = edit(input, { op: 'update-type', id: 'a1', type: 'evidence', status: 'hypothesis' })
    expect(converted.applied).toBe(true)
    expect(node(converted, 'a1')).toMatchObject({ type: 'evidence', status: 'hypothesis' })
    const back = edit(converted.source, { op: 'update-type', id: 'a1', type: 'assertion' })
    expect(back.applied).toBe(true)
    expect(node(back, 'a1').status).toBeUndefined()
    expect(back.source).not.toContain('status: hypothesis\n    parent: c1')
  })

  it('never changes evidence state implicitly and only changes it on explicit request', () => {
    const input = source()
    expect(node(edit(input, { op: 'reorder-node', id: 'a1', direction: 'down' }), 'e1').status).toBe('confirmed')
    expect(node(edit(input, { op: 'update-text', id: 'a2', text: '別の主張' }), 'e1').status).toBe('confirmed')
    expect(node(edit(input, { op: 'reparent-node', id: 'e1', parentId: 'a2' }), 'e1').status).toBe('confirmed')
    expect(node(edit(input, { op: 'set-evidence-status', id: 'e1', status: 'confirmed' }), 'e1').status).toBe('confirmed')
    expect(node(edit(input, { op: 'set-evidence-status', id: 'e1', status: 'rejected' }), 'e1').status).toBe('rejected')
    expect(edit(input, { op: 'set-evidence-status', id: 'a1', status: 'confirmed' }).applied).toBe(false)
  })

  it('swaps sibling order and reports boundaries instead of renumbering', () => {
    const down = edit(source(), { op: 'reorder-node', id: 'a1', direction: 'down' })
    expect(down.applied).toBe(true)
    expect(node(down, 'a1').order).toBe(1)
    expect(node(down, 'a2').order).toBe(0)
    expect(edit(down.source, { op: 'reorder-node', id: 'a1', direction: 'up' }).applied).toBe(true)
    expect(edit(source(), { op: 'reorder-node', id: 'a1', direction: 'up' }).applied).toBe(false)
    expect(edit(source(), { op: 'reorder-node', id: 'a2', direction: 'down' }).applied).toBe(false)
    expect(edit(source(), { op: 'reorder-node', id: 'c1', direction: 'up' }).applied).toBe(false)
    expect(edit(source(), { op: 'reorder-node', id: 'a1', direction: 'left' }).applied).toBe(false)
  })

  it('reparents without cycles and rejects cycle, root and missing-parent moves', () => {
    const moved = edit(source(), { op: 'reparent-node', id: 'e1', parentId: 'a2' })
    expect(moved.applied, JSON.stringify(moved.diagnostics)).toBe(true)
    expect(node(moved, 'e1')).toMatchObject({ parent: 'a2', order: 0, status: 'confirmed', sources: ['src1'] })
    expect(edit(source(), { op: 'reparent-node', id: 'a1', parentId: 'e1' }).applied).toBe(false)
    expect(edit(source(), { op: 'reparent-node', id: 'a1', parentId: 'a1' }).applied).toBe(false)
    expect(edit(source(), { op: 'reparent-node', id: 'c1', parentId: 'a1' }).applied).toBe(false)
    expect(edit(source(), { op: 'reparent-node', id: 'e1', parentId: 'ghost' }).applied).toBe(false)
    const self = edit(source(), { op: 'reparent-node', id: 'q1', parentId: 'q1' })
    expect(codes(self)).toContain('cycle')
  })

  it('describes and deletes a subtree but never the root', () => {
    const input = source()
    const preview = describeDeletion(parseStory(input).data, 'a1')
    expect(preview).toMatchObject({ allowed: true, count: 2 })
    expect(preview.descendants.map(item => item.id)).toEqual(expect.arrayContaining(['e1', 'q1']))
    expect(describeDeletion(parseStory(input).data, 'c1')).toMatchObject({ allowed: false, reason: 'root', count: 0 })
    expect(describeDeletion(parseStory(input).data, 'ghost')).toMatchObject({ allowed: false, reason: 'missing' })

    const deleted = edit(input, { op: 'delete-node', id: 'a1' })
    expect(deleted.applied, JSON.stringify(deleted.diagnostics)).toBe(true)
    expect(deleted.removed).toEqual(expect.arrayContaining(['a1', 'e1', 'q1']))
    expect(nodesOf(deleted).map(item => item.id)).toEqual(['c1', 'a2'])
    expect(validateStory(deleted.data).valid).toBe(true)
    expect(deleted.source).toContain('# trailing nodes comment')
    expect(deleted.body).toBe(parseStory(input).body)
    expect(edit(input, { op: 'delete-node', id: 'c1' }).applied).toBe(false)
  })

  it('rejects invalid source references instead of dropping them', () => {
    const unknown = edit(source(), { op: 'set-sources', id: 'e1', sources: ['ghost'] })
    expect(unknown.applied).toBe(false)
    expect(codes(unknown)).toContain('missing-source')
    const duplicate = edit(source(), { op: 'set-sources', id: 'e1', sources: ['src1', 'src1'] })
    expect(duplicate.applied).toBe(false)
    const cleared = edit(source(), { op: 'set-sources', id: 'e1', sources: [] })
    expect(cleared.applied).toBe(true)
    expect(node(cleared, 'e1').sources).toBeUndefined()
    expect(cleared.source).not.toContain('sources: []\n    status')
  })

  it('keeps CRLF frontmatter and preserves the exact body bytes', () => {
    const input = `---\r\n${stringify(story()).replaceAll('\n', '\r\n')}---\r\nbody line\r\n`
    const result = edit(input, { op: 'update-text', id: 'c1', text: '新しい結論' })
    expect(result.applied, JSON.stringify(result.diagnostics)).toBe(true)
    expect(result.source.startsWith('---\r\n')).toBe(true)
    expect(result.source).toContain('\r\n---\r\nbody line\r\n')
    expect(result.body).toBe('body line\r\n')
    expect(result.source.endsWith('body line\r\n')).toBe(true)
    expect(result.source).not.toMatch(/[^\r]\n/)
  })

  it('builds a sorted tree from parent/order without duplicating children', () => {
    const tree = buildStoryTree(story())
    expect(tree.map(item => item.id)).toEqual(['c1'])
    expect(tree[0].children.map(item => item.id)).toEqual(['a1', 'a2'])
    expect(tree[0].children[0].children.map(item => item.id)).toEqual(['e1', 'q1'])
    expect(buildStoryTree(null)).toEqual([])
    expect(buildStoryTree({ nodes: [] })).toEqual([])
  })

  it('attaches diagnostics to their node and keeps Story-level diagnostics separate', () => {
    const data = story()
    data.nodes[1].order = -1
    const validation = validateStory(data)
    const attached = diagnosticsByNode(data, validation.diagnostics)
    expect(attached.byNode.a1.some(item => item.code === 'order')).toBe(true)
    expect(attached.story.length).toBe(0)
    expect(diagnosticsByNode(data, [{ severity: 'error', code: 'version', path: '$.version', message: 'x' }]).story).toHaveLength(1)
  })

  it('builds the designer model (tree, subtree consequences, diagnostics) in one shared place', () => {
    const data = story()
    const validation = validateStory(data)
    const model = buildDesignerModel(data, validation.diagnostics)
    expect(model.tree.map(item => item.id)).toEqual(['c1'])
    expect(model.subtrees.a1).toEqual({ allowed: true, reason: undefined, count: 2, ids: expect.arrayContaining(['e1', 'q1']) })
    expect(model.subtrees.c1).toEqual({ allowed: false, reason: 'root', count: 0, ids: [] })
    expect(model.subtrees.e1).toEqual({ allowed: true, reason: undefined, count: 0, ids: [] })
    expect(model.storyDiagnostics).toEqual([])
    expect(buildDesignerModel(null, [])).toEqual({ tree: [], subtrees: {}, storyDiagnostics: [], nodeDiagnostics: {} })
  })

  it('allocates IDs that are unique and match the ID grammar', () => {
    const data = story()
    const ids = new Set()
    for (let index = 0; index < 20; index += 1) {
      const id = createNodeId(data, 'assertion')
      expect(id).toMatch(/^a-[0-9a-f]{8}$/)
      expect(ids.has(id)).toBe(false)
      ids.add(id)
    }
    expect(createNodeId({ nodes: [{ id: 'a-00000000' }] }, 'assertion')).not.toBe('a-00000000')
  })
})
