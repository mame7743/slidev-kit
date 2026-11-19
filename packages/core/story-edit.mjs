import { parseDocument } from 'yaml'
import { parseStory, validateStory } from './story.mjs'

/**
 * Explicit Story edits shared by the CLI/agents and the VS Code webview.
 * Every operation is a single user-intent edit: nothing infers evidence status,
 * nothing rewrites the Markdown body, and invalid results are never returned.
 */

const nodeTypes = ['conclusion', 'assertion', 'question', 'evidence', 'hypothesis']
const statuses = ['confirmed', 'hypothesis', 'missing', 'rejected']
const idPattern = /^[A-Za-z][A-Za-z0-9_-]*$/
const prefixes = { conclusion: 'c', assertion: 'a', question: 'q', evidence: 'e', hypothesis: 'h' }
const operations = ['update-text', 'update-type', 'set-evidence-status', 'set-sources', 'add-node', 'reorder-node', 'reparent-node', 'delete-node']
// bom | opening delimiter spaces | EOL | YAML | closing delimiter spaces | trailing newline
const frontmatterPattern = /^(\uFEFF?)---([ \t]*)(\r?\n)([\s\S]*?)^---([ \t]*)(\r?\n)?/m

export const storyEditOperations = [...operations]

const record = value => value !== null && typeof value === 'object' && !Array.isArray(value)
const text = value => typeof value === 'string' && value.trim().length > 0
const diagnostic = (code, path, message, severity = 'error') => ({ severity, code, path, message })
const message = error => (error instanceof Error ? error.message : String(error))

function splitFrontmatter(source) {
  const match = frontmatterPattern.exec(source)
  if (!match || match.index !== 0) return null
  const [, bom, openSpaces, eol, yamlText, closeSpaces, closeNewline] = match
  return { bom, openSpaces, eol, yamlText, closeSpaces, closeNewline: closeNewline ?? '', body: source.slice(match[0].length) }
}

/** Parse without throwing. Invalid files stay editable in the text editor; this never rewrites them. */
export function inspectStory(source) {
  if (typeof source !== 'string') {
    return { data: null, body: null, diagnostics: [diagnostic('frontmatter', '$', 'Story source must be a string')], valid: false }
  }
  const split = splitFrontmatter(source)
  try {
    const { data, body } = parseStory(source)
    const validation = validateStory(data)
    return { data, body, diagnostics: validation.diagnostics, valid: validation.valid }
  } catch (error) {
    return { data: null, body: split ? split.body : null, diagnostics: [diagnostic('frontmatter', '$', message(error))], valid: false }
  }
}

/** Deterministic per type prefix plus a random suffix, so a deleted ID is not silently reused. */
export function createNodeId(data, type = 'assertion') {
  const prefix = prefixes[type] ?? 'n'
  const taken = new Set((Array.isArray(data?.nodes) ? data.nodes : []).map(node => node?.id))
  const cryptoApi = globalThis.crypto
  for (let attempt = 0; attempt < 100; attempt += 1) {
    let suffix
    if (cryptoApi?.getRandomValues) {
      const bytes = new Uint8Array(4)
      cryptoApi.getRandomValues(bytes)
      suffix = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('')
    } else {
      suffix = Math.random().toString(16).slice(2, 10).padEnd(8, '0')
    }
    const candidate = `${prefix}-${suffix}`
    if (!taken.has(candidate)) return candidate
  }
  throw new Error('Could not allocate a unique node ID')
}

function descendantIds(nodes, id) {
  const children = new Map()
  for (const node of nodes) {
    if (!record(node) || typeof node.id !== 'string') continue
    const parent = typeof node.parent === 'string' ? node.parent : null
    if (!children.has(parent)) children.set(parent, [])
    children.get(parent).push(node)
  }
  const result = []
  const queue = [...(children.get(id) ?? [])]
  const seen = new Set([id])
  while (queue.length) {
    const node = queue.shift()
    if (seen.has(node.id)) continue
    seen.add(node.id)
    result.push(node)
    queue.push(...(children.get(node.id) ?? []))
  }
  return result
}

/** Consequence preview for delete confirmations. The root can never be deleted. */
export function describeDeletion(data, id) {
  const nodes = Array.isArray(data?.nodes) ? data.nodes : []
  const target = nodes.find(node => record(node) && node.id === id)
  if (!target) return { allowed: false, reason: 'missing', id, text: '', descendants: [], count: 0 }
  const item = { id: target.id, type: target.type, text: target.text, status: target.status }
  if (target.parent === null) return { allowed: false, reason: 'root', id, text: target.text, descendants: [], count: 0 }
  const descendants = descendantIds(nodes, id).map(node => ({ id: node.id, type: node.type, text: node.text, status: node.status }))
  return { allowed: true, id, text: target.text, descendants, count: descendants.length, node: item }
}

/** Presentation tree for the webview. Sorting is shared, never re-implemented in the UI. */
export function buildStoryTree(data) {
  const nodes = (Array.isArray(data?.nodes) ? data.nodes : []).filter(node => record(node) && typeof node.id === 'string')
  const children = new Map()
  for (const node of nodes) {
    const parent = typeof node.parent === 'string' ? node.parent : null
    if (!children.has(parent)) children.set(parent, [])
    children.get(parent).push(node)
  }
  const order = (a, b) => a.order - b.order || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
  const ids = new Set(nodes.map(node => node.id))
  const roots = nodes.filter(node => node.parent === null)
  const start = roots.length ? roots : nodes.filter(node => !ids.has(node.parent))
  const seen = new Set()
  const build = node => {
    if (seen.has(node.id)) return { ...node, children: [] }
    seen.add(node.id)
    return { ...node, children: [...(children.get(node.id) ?? [])].sort(order).map(build) }
  }
  return [...start].sort(order).map(build)
}

/** Everything the designer paints: sorted tree, delete/reparent consequences and per-node diagnostics. */
export function buildDesignerModel(data, diagnostics) {
  const attached = diagnosticsByNode(data, diagnostics)
  const subtrees = Object.create(null)
  if (data && Array.isArray(data.nodes)) {
    for (const node of data.nodes) {
      if (!record(node) || typeof node.id !== 'string') continue
      const deletion = describeDeletion(data, node.id)
      subtrees[node.id] = {
        allowed: deletion.allowed,
        reason: deletion.reason,
        count: deletion.count,
        ids: deletion.descendants.map(item => item.id),
      }
    }
  }
  return { tree: buildStoryTree(data), subtrees, storyDiagnostics: attached.story, nodeDiagnostics: attached.byNode }
}

/** Attach diagnostics to the node they belong to; everything else stays Story-level. */
export function diagnosticsByNode(data, diagnostics) {
  const nodes = Array.isArray(data?.nodes) ? data.nodes : []
  const byNode = Object.create(null)
  const story = []
  for (const item of Array.isArray(diagnostics) ? diagnostics : []) {
    const match = /^\$\.nodes\[(\d+)\]/.exec(typeof item?.path === 'string' ? item.path : '')
    const node = match ? nodes[Number(match[1])] : undefined
    if (node && typeof node.id === 'string') {
      if (!byNode[node.id]) byNode[node.id] = []
      byNode[node.id].push(item)
    } else {
      story.push(item)
    }
  }
  return { story, byNode }
}

const scalarValue = node => (record(node) && 'value' in node ? node.value : node)

function nodeEntry(sequence, id) {
  const items = sequence && Array.isArray(sequence.items) ? sequence.items : []
  const index = items.findIndex(item => record(item) && typeof item.get === 'function' && scalarValue(item.get('id')) === id)
  return { sequence, items, index, map: index === -1 ? null : items[index] }
}

function setField(document, map, key, value) {
  const previous = map.get(key, true)
  const replacement = document.createNode(value)
  // Preserve annotations on the edited value as well as untouched YAML nodes.
  if (previous && typeof previous === 'object') {
    for (const property of ['comment', 'commentBefore', 'spaceBefore']) {
      if (previous[property] !== undefined) replacement[property] = previous[property]
    }
  }
  map.set(key, replacement)
}

function maxOrder(nodes, parentId) {
  return nodes.filter(node => node.parent === parentId).reduce((max, node) => Math.max(max, node.order), -1)
}

function mutate(document, data, operation) {
  const nodes = data.nodes
  const target = nodes.find(node => node.id === operation.id)
  const sequence = document.get('nodes')
  const entry = operation.id === undefined
    ? { sequence, items: sequence && Array.isArray(sequence.items) ? sequence.items : [], index: -1, map: null }
    : nodeEntry(sequence, operation.id)
  const fail = (code, path, reason) => ({ error: [diagnostic(code, path, reason)] })

  switch (operation.op) {
    case 'update-text': {
      if (!text(operation.text)) return fail('text', '$.text', 'Expected non-empty node text')
      if (!target || !entry.map) return fail('missing-node', '$.id', `Unknown node: ${String(operation.id)}`)
      setField(document, entry.map, 'text', operation.text)
      return {}
    }
    case 'update-type': {
      if (!target || !entry.map) return fail('missing-node', '$.id', `Unknown node: ${String(operation.id)}`)
      if (!nodeTypes.includes(operation.type)) return fail('type', '$.type', `Expected one of: ${nodeTypes.join(', ')}`)
      if (target.parent === null && operation.type !== 'conclusion') return fail('root-type', '$.type', 'The root node must stay a conclusion')
      if (operation.type === 'evidence' && !statuses.includes(operation.status)) {
        return fail('status', '$.status', 'Evidence needs an explicit status; the designer never infers it')
      }
      if (operation.type !== 'evidence' && operation.status !== undefined) return fail('status', '$.status', 'Evidence status is only valid on evidence nodes')
      setField(document, entry.map, 'type', operation.type)
      if (operation.type === 'evidence') setField(document, entry.map, 'status', operation.status)
      else if (entry.map.get('status') !== undefined) entry.map.delete('status')
      return {}
    }
    case 'set-evidence-status': {
      if (!target || !entry.map) return fail('missing-node', '$.id', `Unknown node: ${String(operation.id)}`)
      if (target.type !== 'evidence') return fail('status', '$.status', 'Only evidence nodes have a status')
      if (!statuses.includes(operation.status)) return fail('status', '$.status', `Expected one of: ${statuses.join(', ')}`)
      setField(document, entry.map, 'status', operation.status)
      return {}
    }
    case 'set-sources': {
      if (!target || !entry.map) return fail('missing-node', '$.id', `Unknown node: ${String(operation.id)}`)
      if (!Array.isArray(operation.sources) || operation.sources.some(source => typeof source !== 'string')) {
        return fail('sources', '$.sources', 'Expected source IDs')
      }
      if (operation.sources.length === 0) {
        if (entry.map.get('sources') !== undefined) entry.map.delete('sources')
      } else {
        setField(document, entry.map, 'sources', [...operation.sources])
      }
      return {}
    }
    case 'add-node': {
      const parent = nodes.find(node => node.id === operation.parentId)
      if (!parent) return fail('missing-parent', '$.parentId', `Unknown parent: ${String(operation.parentId)}`)
      if (!nodeTypes.includes(operation.type)) return fail('type', '$.type', `Expected one of: ${nodeTypes.join(', ')}`)
      if (operation.type === 'conclusion') return fail('root', '$.type', 'A Story has exactly one conclusion; add assertions, questions, evidence or hypotheses instead')
      if (!text(operation.text)) return fail('text', '$.text', 'Expected non-empty node text')
      if (operation.type === 'evidence' && !statuses.includes(operation.status)) {
        return fail('status', '$.status', 'Evidence needs an explicit status; the designer never infers it')
      }
      if (operation.type !== 'evidence' && operation.status !== undefined) return fail('status', '$.status', 'Evidence status is only valid on evidence nodes')
      if (operation.id !== undefined && !idPattern.test(operation.id)) return fail('id', '$.id', 'Expected a stable ASCII ID: [A-Za-z][A-Za-z0-9_-]*')
      if (operation.id !== undefined && nodes.some(node => node.id === operation.id)) return fail('duplicate-id', '$.id', `Duplicate node ID: ${operation.id}`)
      let id
      try {
        id = operation.id ?? createNodeId(data, operation.type)
      } catch (error) {
        return fail('id', '$.id', message(error))
      }
      const values = { id, type: operation.type, text: operation.text, parent: operation.parentId, order: maxOrder(nodes, operation.parentId) + 1 }
      if (operation.status !== undefined) values.status = operation.status
      entry.sequence.add(document.createNode(values))
      return { createdId: id }
    }
    case 'reorder-node': {
      if (!target || !entry.map) return fail('missing-node', '$.id', `Unknown node: ${String(operation.id)}`)
      if (operation.direction !== 'up' && operation.direction !== 'down') return fail('direction', '$.direction', 'Expected up or down')
      if (target.parent === null) return fail('root-order', '$.id', 'The conclusion is the root and has no siblings to reorder against')
      const siblings = nodes
        .filter(node => node.parent === target.parent)
        .sort((a, b) => a.order - b.order || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
      const index = siblings.findIndex(node => node.id === target.id)
      const neighbor = siblings[operation.direction === 'up' ? index - 1 : index + 1]
      if (!neighbor) return fail('boundary', '$.direction', `Node is already at the ${operation.direction === 'up' ? 'top' : 'bottom'} of its siblings`)
      const neighborEntry = nodeEntry(sequence, neighbor.id)
      setField(document, entry.map, 'order', neighbor.order)
      setField(document, neighborEntry.map, 'order', target.order)
      return {}
    }
    case 'reparent-node': {
      if (!target || !entry.map) return fail('missing-node', '$.id', `Unknown node: ${String(operation.id)}`)
      const parent = nodes.find(node => node.id === operation.parentId)
      if (!parent) return fail('missing-parent', '$.parentId', `Unknown parent: ${String(operation.parentId)}`)
      if (target.parent === null) return fail('root', '$.id', 'The conclusion is the root and cannot be reparented')
      if (operation.parentId === target.id) return fail('cycle', '$.parentId', 'A node cannot be its own parent')
      if (descendantIds(nodes, target.id).some(node => node.id === operation.parentId)) {
        return fail('cycle', '$.parentId', 'A node cannot move under its own descendant')
      }
      setField(document, entry.map, 'parent', operation.parentId)
      setField(document, entry.map, 'order', maxOrder(nodes.filter(node => node.id !== target.id), operation.parentId) + 1)
      return {}
    }
    case 'delete-node': {
      if (!target || !entry.map) return fail('missing-node', '$.id', `Unknown node: ${String(operation.id)}`)
      if (target.parent === null) return fail('root', '$.id', 'The conclusion is the root and cannot be deleted')
      const removed = [target.id, ...descendantIds(nodes, target.id).map(node => node.id)]
      const removing = new Set(removed)
      for (let index = entry.items.length - 1; index >= 0; index -= 1) {
        if (removing.has(scalarValue(entry.items[index].get('id')))) entry.items.splice(index, 1)
      }
      return { removed }
    }
    default:
      return fail('edit-message', '$.op', `Unsupported operation: ${String(operation.op)}`)
  }
}

function reassemble(split, document) {
  const yamlText = document.toString({ lineWidth: 0 })
  const normalized = split.eol === '\r\n' ? yamlText.replace(/\r?\n/g, '\r\n') : yamlText.replace(/\r\n/g, '\n')
  const newline = normalized.endsWith(split.eol) ? normalized : `${normalized}${split.eol}`
  return `${split.bom}---${split.openSpaces}${split.eol}${newline}---${split.closeSpaces}${split.closeNewline}${split.body}`
}

/**
 * Apply one operation to Markdown source. Returns applied:false with diagnostics instead of
 * throwing or writing anything. `source` is the untouched input unless applied is true.
 */
export function applyStoryEdit(source, operation) {
  const current = inspectStory(source)
  const reject = (diagnostics, extra = {}) => ({
    applied: false,
    source,
    data: current.data,
    body: current.body,
    diagnostics,
    ...extra,
  })
  if (current.data === null) return reject(current.diagnostics)
  if (!current.valid) {
    return reject([...current.diagnostics, diagnostic('invalid-story', '$', 'Fix the structural errors in the Markdown source before using the designer')])
  }
  if (!record(operation) || typeof operation.op !== 'string') {
    return reject([diagnostic('edit-message', '$', 'Expected an edit operation object with an op name')])
  }
  if (!operations.includes(operation.op)) return reject([diagnostic('edit-message', '$.op', `Unsupported operation: ${operation.op}`)])
  const split = splitFrontmatter(source)
  if (!split) return reject(current.diagnostics)
  let document
  try {
    document = parseDocument(split.yamlText, { schema: 'core', uniqueKeys: true })
    if (document.errors.length) throw new Error(document.errors.map(error => error.message).join('; '))
  } catch (error) {
    return reject([diagnostic('frontmatter', '$', message(error))])
  }
  const outcome = mutate(document, current.data, operation)
  if (outcome.error) return reject(outcome.error)
  let next
  try {
    next = document.toJS({ maxAliasCount: 0 })
  } catch (error) {
    return reject([diagnostic('yaml', '$', message(error))])
  }
  const validation = validateStory(next)
  if (!validation.valid) {
    return reject([...validation.diagnostics, diagnostic('rejected-edit', '$', 'The edit would make the Story invalid and was not applied')])
  }
  let serialized
  try {
    serialized = reassemble(split, document)
    const roundTrip = parseStory(serialized)
    if (JSON.stringify(roundTrip.data) !== JSON.stringify(next) || roundTrip.body !== split.body) {
      throw new Error('Serialized frontmatter did not round-trip')
    }
  } catch (error) {
    return reject([diagnostic('serialization', '$', message(error))])
  }
  return {
    applied: true,
    source: serialized,
    data: next,
    body: split.body,
    diagnostics: validation.diagnostics,
    ...(outcome.createdId ? { createdId: outcome.createdId } : {}),
    ...(outcome.removed ? { removed: outcome.removed } : {}),
  }
}
