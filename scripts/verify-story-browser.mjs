import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { dirname, resolve, sep } from 'node:path'
import { chromium } from 'playwright-chromium'
import { readStory, renderPyramid } from '../packages/core/story.mjs'

// Test the emitter with the installed Mermaid renderer, not a syntax-only snapshot.
const require = createRequire(import.meta.url)
const dist = resolve(dirname(require.resolve('mermaid/package.json')), 'dist')
const server = createServer(async (request, response) => {
  if (request.url === '/') {
    response.setHeader('Content-Type', 'text/html')
    response.end('<!doctype html><html><body></body></html>')
    return
  }
  const file = resolve(dist, `.${request.url}`)
  if (!file.startsWith(`${dist}${sep}`)) { response.writeHead(403).end(); return }
  try {
    response.setHeader('Content-Type', 'text/javascript')
    response.end(await readFile(file))
  } catch { response.writeHead(404).end() }
})
let browser
try {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  browser = await chromium.launch({ headless: true })
  const page = await browser.newPage()
  await page.goto(`http://127.0.0.1:${server.address().port}`)
  const sample = readStory(new URL('../examples/story-mvp/story.md', import.meta.url)).data
  const hostile = structuredClone(sample)
  const label = '日本語 " ] --> evil <script> & #34; next'
  hostile.nodes[0].text = label
  const diagrams = [renderPyramid(sample), renderPyramid(hostile)]
  const result = await page.evaluate(async ({ diagrams, label }) => {
    const { default: mermaid } = await import('/mermaid.esm.min.mjs')
    mermaid.initialize({ startOnLoad: false, securityLevel: 'strict' })
    const counts = []
    for (const [index, text] of diagrams.entries()) {
      await mermaid.parse(text)
      const { svg } = await mermaid.render(`story${index}`, text)
      const element = document.createElement('div')
      element.innerHTML = svg
      document.body.append(element)
      counts.push(element.querySelectorAll('.node').length)
      if (element.querySelector('script')) throw new Error('Unsafe Mermaid output')
      if (index === 1 && !element.textContent.includes(label)) throw new Error(`Label did not round-trip: ${element.textContent}`)
    }
    return counts
  }, { diagrams, label })
  if (result.some(count => count !== sample.nodes.length)) throw new Error(`Unexpected rendered node counts: ${result}`)
  console.log(`Story browser OK: sample and escaped labels rendered (${result.join(', ')} nodes)`)
} finally {
  await browser?.close()
  server.close()
}
