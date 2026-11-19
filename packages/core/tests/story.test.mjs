import { afterAll, describe, expect, it } from 'vitest'
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'
import { stringify } from 'yaml'
import { parseStory, readStory, validateStory, renderPyramid } from '../story.mjs'

const root = fileURLToPath(new URL('../../../', import.meta.url))
const fixture = join(root, 'examples/story-mvp/story.md')
const work = mkdtempSync(join(tmpdir(), 'kit-story-'))
afterAll(() => rmSync(work, { recursive: true, force: true }))
const story = () => ({
  version: 1, id: 's1', title: '検討',
  nodes: [
    { id: 'c1', type: 'conclusion', text: '改善する', parent: null, order: 0 },
    { id: 'a1', type: 'assertion', text: '課題がある', parent: 'c1', order: 0 },
    { id: 'e1', type: 'evidence', text: '架空の検証用根拠', parent: 'a1', order: 0, status: 'confirmed', sources: ['src1'] },
  ],
  sources: [{ id: 'src1', title: '検証用', path: 'data/fixture.csv', locator: 'row 1' }],
})
const codes = data => validateStory(data).diagnostics.map(item => item.code)
function cli(args) {
  const result = spawnSync(process.execPath, [join(root, 'packages/cli/bin/cli.mjs'), 'story', ...args], { cwd: work, encoding: 'utf8' })
  expect(result.error).toBeUndefined()
  return result
}

describe('Story Markdown', () => {
  it('parses frontmatter without changing Markdown notes (including CRLF/BOM)', () => {
    const source = `---\n${stringify(story())}---\n# Notes\n\n---\n`
    expect(parseStory(source)).toEqual({ data: story(), body: '# Notes\n\n---\n' })
    expect(parseStory(`\uFEFF${source.replaceAll('\n', '\r\n')}`).data).toEqual(story())
    expect(readStory(fixture).body).toContain('架空')
  })
  it.each(['# Missing YAML', '\n---\nversion: 1\n---', '---\nversion: [\n---', '---\nversion: 1\nversion: 2\n---', '---\nx: &a [1]\ny: *a\n---'])('rejects malformed frontmatter', source => {
    expect(() => parseStory(source)).toThrow()
  })
  it('validates a complete structure and warns without inventing missing evidence', () => {
    expect(validateStory(story())).toEqual({ valid: true, diagnostics: [] })
    const sample = validateStory(readStory(fixture).data)
    expect(sample.valid).toBe(true)
    expect(sample.diagnostics).toContainEqual(expect.objectContaining({ severity: 'warning', code: 'unverified-evidence' }))
  })
  it.each([null, [], 'text', 1, {}, { nodes: [null, 1, [], {}], sources: [null, 1] }])('handles invalid shapes without throwing: %j', data => {
    expect(validateStory(data).valid).toBe(false)
  })
  it.each([
    [data => { data.version = 2 }, 'version'],
    [data => { data.nodes[1].id = 'c1' }, 'duplicate-id'],
    [data => { data.nodes[1].id = 'a[1]' }, 'id'],
    [data => { data.nodes[1].parent = 'unknown' }, 'missing-parent'],
    [data => { data.nodes[0].parent = 'e1' }, 'cycle'],
    [data => { data.nodes[1].parent = 'e1' }, 'cycle'],
    [data => { data.nodes[1].parent = 'a1' }, 'cycle'],
    [data => { data.nodes[1].parent = null }, 'root'],
    [data => { data.nodes[1].type = 'conclusion' }, 'root'],
    [data => { data.nodes[1].parent = undefined }, 'parent'],
    [data => { data.nodes[1].order = -1 }, 'order'],
    [data => { data.nodes[2].parent = 'c1' }, 'duplicate-order'],
    [data => { data.nodes[2].status = 'strong' }, 'status'],
    [data => { data.nodes[1].status = 'confirmed' }, 'status'],
    [data => { data.nodes[2].sources = ['unknown'] }, 'missing-source'],
    [data => { data.nodes[2].sources = ['src1', 'src1'] }, 'duplicate-reference'],
    [data => { data.sources.push(data.sources[0]) }, 'duplicate-id'],
    [data => { data.sources[0].url = 'javascript:alert(1)' }, 'url'],
    [data => { data.nodes[0].children = ['a1'] }, 'unknown-field'],
  ])('detects structural problem %#', (mutate, expected) => {
    const data = story()
    mutate(data)
    expect(validateStory(data).valid).toBe(false)
    expect(codes(data)).toContain(expected)
    expect(() => renderPyramid(data)).toThrow('Invalid Story')
  })
  it('separates evidence status from strength, and warns on unsourced confirmation', () => {
    const data = story()
    data.nodes[2].sources = []
    expect(validateStory(data).valid).toBe(true)
    expect(codes(data)).toContain('unsourced-evidence')
    data.nodes[2].status = 'rejected'
    expect(codes(data)).not.toContain('unsourced-evidence')
  })
  it('produces byte-identical diagrams across host locales', () => {
    const data = story()
    data.nodes[0].id = 'a'
    data.nodes[1].id = 'A'
    data.nodes[1].parent = 'a'
    data.nodes[2].parent = 'A'
    const script = `import { renderPyramid } from ${JSON.stringify(new URL('../story.mjs', import.meta.url).href)}; process.stdout.write(renderPyramid(${JSON.stringify(data)}))`
    const outputs = ['en_US.UTF-8', 'da_DK.UTF-8'].map(locale => {
      const result = spawnSync(process.execPath, ['--input-type=module', '-e', script], {
        encoding: 'utf8', env: { ...process.env, LANG: locale, LC_ALL: locale },
      })
      expect(result.status, result.stderr).toBe(0)
      return result.stdout
    })
    expect(outputs[0]).toBe(outputs[1])
    expect(outputs[0]).toBe(renderPyramid(data))
  })
  it('emits deterministic Mermaid independent of node array order and escapes untrusted text', () => {
    const data = story()
    data.nodes[1].text = '日本語 " ] --> evil <script> & #34;\nnext'
    const diagram = renderPyramid(data)
    expect(diagram).toMatch(/^flowchart TD\n/)
    expect(diagram).toContain(':::confirmed')
    expect(diagram.match(/ --> /g)).toHaveLength(2)
    expect(diagram).not.toContain('<script>')
    expect(diagram).not.toContain('evil')
    expect(renderPyramid({ ...data, nodes: [...data.nodes].reverse() })).toBe(diagram)
  })
})

describe('Story CLI', () => {
  it('validates the default file as JSON without rewriting it', () => {
    const source = readFileSync(fixture, 'utf8')
    writeFileSync(join(work, 'story.md'), source)
    const result = cli(['validate', '--json'])
    expect(result.status, result.stderr).toBe(0)
    expect(JSON.parse(result.stdout)).toMatchObject({ valid: true, file: 'story.md' })
    expect(readFileSync(join(work, 'story.md'), 'utf8')).toBe(source)
  })
  it('emits Mermaid only, and human validation messages', () => {
    expect(cli(['pyramid', fixture]).stdout).toMatch(/^flowchart TD\n/)
    expect(cli(['validate', fixture]).stdout).toContain('valid')
    expect(cli(['validate', fixture]).stderr).toContain('unverified-evidence')
  })
  it('returns nonzero and machine-readable errors for missing, malformed and invalid files', () => {
    for (const source of ['---\nversion: [\n---', '---\nversion: 9\n---']) {
      writeFileSync(join(work, 'invalid.md'), source)
      const result = cli(['validate', 'invalid.md', '--json'])
      expect(result.status).toBe(1)
      expect(JSON.parse(result.stdout).valid).toBe(false)
      expect(cli(['pyramid', 'invalid.md']).stdout).toBe('')
    }
    expect(JSON.parse(cli(['validate', 'absent.md', '--json']).stdout).valid).toBe(false)
  })
  it.each([[], ['unknown'], ['validate', '--bad'], ['validate', 'a.md', 'b.md'], ['pyramid', '--json']].map(args => ({ args })))('rejects invalid arguments $args', ({ args }) => {
    const result = cli(args)
    expect(result.status).toBe(1)
    expect(result.stderr).toContain('Usage:')
  })
})
