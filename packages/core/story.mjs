import { readFileSync } from 'node:fs'
import { parseDocument } from 'yaml'

const types = ['conclusion', 'assertion', 'question', 'evidence', 'hypothesis']
const statuses = ['confirmed', 'hypothesis', 'missing', 'rejected']
const record = value => value !== null && typeof value === 'object' && !Array.isArray(value)
const text = value => typeof value === 'string' && value.trim().length > 0
const id = value => typeof value === 'string' && /^[A-Za-z][A-Za-z0-9_-]*$/.test(value)

/** Parse only frontmatter; retain Markdown notes without evaluating their content. */
export function parseStory(source) {
  const match = /^\uFEFF?---[ \t]*\r?\n([\s\S]*?)^---[ \t]*(?:\r?\n|$)/m.exec(source)
  if (!match || match.index !== 0) throw new Error('Story must begin with YAML frontmatter delimited by ---')
  const document = parseDocument(match[1], { schema: 'core', uniqueKeys: true })
  if (document.errors.length) throw new Error(`Invalid Story YAML: ${document.errors.map(error => error.message).join('; ')}`)
  return { data: document.toJS({ maxAliasCount: 0 }), body: source.slice(match[0].length) }
}

export function readStory(file = 'story.md') {
  return parseStory(readFileSync(file, 'utf8'))
}

/** Structural checks only. Confirmed is a recorded status, not a fact-check result. */
export function validateStory(data) {
  const diagnostics = []
  const report = (severity, code, path, message) => diagnostics.push({ severity, code, path, message })
  const error = (code, path, message) => report('error', code, path, message)
  const fields = (value, allowed, path) => {
    for (const key of Object.keys(value)) if (!allowed.includes(key)) error('unknown-field', `${path}.${key}`, `Unknown field: ${key}`)
  }
  const result = () => ({ valid: !diagnostics.some(item => item.severity === 'error'), diagnostics })
  if (!record(data)) {
    error('type', '$', 'Story frontmatter must be an object')
    return result()
  }
  fields(data, ['version', 'id', 'title', 'nodes', 'sources'], '$')
  if (data.version !== 1) error('version', '$.version', 'Expected Story version 1')
  if (!id(data.id)) error('id', '$.id', 'Expected a stable ASCII ID: [A-Za-z][A-Za-z0-9_-]*')
  if (!text(data.title)) error('required', '$.title', 'Expected a non-empty title')
  if (!Array.isArray(data.nodes) || data.nodes.length === 0) error('nodes', '$.nodes', 'Expected a non-empty nodes array')
  if (data.sources !== undefined && !Array.isArray(data.sources)) error('type', '$.sources', 'Expected a sources array')
  const sourceIds = new Set()
  for (const [i, source] of (Array.isArray(data.sources) ? data.sources : []).entries()) {
    const path = `$.sources[${i}]`
    if (!record(source)) { error('type', path, 'Expected a source object'); continue }
    fields(source, ['id', 'title', 'path', 'url', 'locator'], path)
    if (!id(source.id)) error('id', `${path}.id`, 'Expected a stable source ID')
    else if (sourceIds.has(source.id)) error('duplicate-id', `${path}.id`, `Duplicate source ID: ${source.id}`)
    else sourceIds.add(source.id)
    if (!text(source.title)) error('required', `${path}.title`, 'Expected a source title')
    if (!text(source.path) && !text(source.url)) error('required', path, 'Source requires path or url')
    for (const key of ['path', 'url', 'locator']) {
      if (source[key] !== undefined && !text(source[key])) error('type', `${path}.${key}`, 'Expected a non-empty string')
    }
    if (text(source.url)) {
      try {
        if (!['https:', 'http:'].includes(new URL(source.url).protocol)) throw new Error('protocol')
      } catch { error('url', `${path}.url`, 'Expected an HTTP(S) URL') }
    }
  }
  const nodes = Array.isArray(data.nodes) ? data.nodes : []
  const byId = new Map()
  const orders = new Set()
  for (const [i, node] of nodes.entries()) {
    const path = `$.nodes[${i}]`
    if (!record(node)) { error('type', path, 'Expected a node object'); continue }
    fields(node, ['id', 'type', 'text', 'parent', 'order', 'status', 'sources'], path)
    if (!id(node.id)) error('id', `${path}.id`, 'Expected a stable node ID')
    else if (byId.has(node.id)) error('duplicate-id', `${path}.id`, `Duplicate node ID: ${node.id}`)
    else byId.set(node.id, node)
    if (!types.includes(node.type)) error('type', `${path}.type`, `Expected one of: ${types.join(', ')}`)
    if (!text(node.text)) error('required', `${path}.text`, 'Expected non-empty node text')
    if (node.parent !== null && !id(node.parent)) error('parent', `${path}.parent`, 'Expected a parent ID or null for the conclusion')
    if (!Number.isInteger(node.order) || node.order < 0) error('order', `${path}.order`, 'Expected a non-negative integer')
    else {
      const key = JSON.stringify([node.parent, node.order])
      if (orders.has(key)) error('duplicate-order', `${path}.order`, 'Sibling order must be unique')
      orders.add(key)
    }
    if (node.type === 'evidence' && !statuses.includes(node.status)) error('status', `${path}.status`, `Evidence requires one of: ${statuses.join(', ')}`)
    if (node.type !== 'evidence' && node.status !== undefined) error('status', `${path}.status`, 'Evidence status is only valid on evidence nodes')
    if (node.sources !== undefined && (!Array.isArray(node.sources) || node.sources.some(ref => !id(ref)))) error('type', `${path}.sources`, 'Expected source IDs')
    else if (Array.isArray(node.sources)) {
      if (new Set(node.sources).size !== node.sources.length) error('duplicate-reference', `${path}.sources`, 'Duplicate source reference')
      for (const ref of node.sources) if (!sourceIds.has(ref)) error('missing-source', `${path}.sources`, `Unknown source: ${ref}`)
    }
    if (node.type === 'evidence') {
      if (['missing', 'hypothesis'].includes(node.status)) report('warning', 'unverified-evidence', path, `Evidence is ${node.status}`)
      if (node.status === 'confirmed' && (!Array.isArray(node.sources) || !node.sources.length)) report('warning', 'unsourced-evidence', path, 'Confirmed evidence has no source reference')
    }
  }
  const roots = nodes.filter(node => record(node) && node.parent === null)
  const conclusions = nodes.filter(node => record(node) && node.type === 'conclusion')
  if (roots.length !== 1 || roots[0].type !== 'conclusion' || conclusions.length !== 1) error('root', '$.nodes', 'Expected exactly one conclusion, as the only root (parent: null)')
  // Each node has one parent: walking parent chains detects both cycles and disconnected cycles.
  const done = new Set()
  for (const [i, node] of nodes.entries()) {
    if (!record(node)) continue
    if (id(node.parent) && !byId.has(node.parent)) error('missing-parent', `$.nodes[${i}].parent`, `Unknown parent: ${node.parent}`)
    const chain = new Set()
    let current = node
    while (current && !done.has(current.id)) {
      if (chain.has(current.id)) { error('cycle', `$.nodes[${i}].parent`, `Parent cycle includes: ${current.id}`); break }
      chain.add(current.id)
      current = byId.get(current.parent)
    }
    for (const key of chain) done.add(key)
  }
  return result()
}

/** Mermaid labels use numeric entities; user text never becomes Mermaid syntax. */
export function renderPyramid(data) {
  const validation = validateStory(data)
  if (!validation.valid) throw new Error(`Invalid Story: ${validation.diagnostics.filter(item => item.severity === 'error').map(item => `${item.path}: ${item.message}`).join('; ')}`)
  const escape = value => Array.from(value, char => `#${char.codePointAt(0)};`).join('')
  const sorted = [...data.nodes].sort((a, b) => a.order - b.order || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
  const names = new Map(sorted.map((node, index) => [node.id, `n${index}`]))
  const lines = ['flowchart TD']
  for (const node of sorted) {
    const label = `${node.id} [${node.type}${node.status ? ` / ${node.status}` : ''}] ${node.text}`
    lines.push(`  ${names.get(node.id)}["${escape(label)}"]${node.status ? `:::${node.status}` : ''}`)
  }
  for (const node of sorted) if (node.parent !== null) lines.push(`  ${names.get(node.parent)} --> ${names.get(node.id)}`)
  lines.push('  classDef missing fill:#fff1f2,stroke:#be123c', '  classDef hypothesis fill:#fffbeb,stroke:#b45309', '  classDef rejected fill:#f3f4f6,stroke:#6b7280,stroke-dasharray:4 4', '  classDef confirmed fill:#ecfdf5,stroke:#047857')
  return `${lines.join('\n')}\n`
}
