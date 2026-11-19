import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { createServer } from 'node:net'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { setTimeout as delay } from 'node:timers/promises'
import { chromium } from 'playwright-chromium'
import { PDFDocument } from 'pdf-lib'
import { assertMessageHierarchy } from './phase1/message-hierarchy.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))
const cli = join(root, 'node_modules/@slidev/cli/bin/slidev.mjs')
const output = join(root, 'dist/message-support-verification')
const sample = join(root, 'examples/message-support')
const source = readFileSync(join(sample, 'slides.md'), 'utf8')
const names = ['normal', 'compact', 'relaxed', 'comparison']
const results = []
mkdirSync(join(sample, 'previews'), { recursive: true })
mkdirSync(join(sample, 'exports'), { recursive: true })
mkdirSync(output, { recursive: true })
const browser = await chromium.launch({ headless: true })
try {
  for (const preset of ['classic', 'minimal', 'tech', 'bold']) {
    const dir = join(output, preset)
    mkdirSync(dir, { recursive: true })
    const deck = join(dir, 'slides.md')
    writeFileSync(deck, source.replace('theme: ../../packages/theme', `theme: ${join(root, 'packages/theme')}`).replace('variant: classic', `variant: ${preset}`))
    const socket = createServer()
    await new Promise(resolve => socket.listen(0, '127.0.0.1', resolve))
    const port = socket.address().port
    await new Promise(resolve => socket.close(resolve))
    let log = ''
    const server = spawn(process.execPath, [cli, deck, '--port', String(port)], { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] })
    server.stdout.on('data', data => { log += data })
    server.stderr.on('data', data => { log += data })
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } })
    try {
      let ready = false
      for (let attempt = 0; attempt < 120; attempt++) {
        if (server.exitCode !== null) throw new Error(`Dev server exited: ${log}`)
        try { if ((await fetch(`http://localhost:${port}/`)).ok) { ready = true; break } } catch {}
        await delay(500)
      }
      assert(ready, `Dev server timeout: ${log}`)
      const page = await context.newPage()
      const errors = []
      const diagnostics = new Set()
      const capture = message => {
        if (message.startsWith('Failed to patch FloatingVue') || message === 'Wake Lock permission request denied') diagnostics.add(message.split('\n')[0])
        else errors.push(message)
      }
      page.on('pageerror', error => capture(error.message))
      page.on('console', message => {
        if (message.type() === 'error') capture(message.text())
        if (message.type() === 'warning' && message.text().startsWith('[slidev-kit]')) errors.push(message.text())
      })
      page.on('response', response => { if (response.status() >= 400) errors.push(`HTTP ${response.status()}: ${response.url()}`) })
      let baseline, supportText
      for (const [index, name] of names.entries()) {
        await page.goto(`http://localhost:${port}/${index + 1}`, { waitUntil: 'networkidle' })
        const slide = page.locator('.kit-slide').filter({ visible: true })
        await slide.waitFor()
        await page.evaluate(() => document.fonts.ready)
        await delay(400)
        assert.equal(await slide.getAttribute('data-design'), preset)
        if (await slide.getAttribute('data-overflow') !== 'false') {
          await slide.screenshot({ path: join(dir, `overflow-${name}.png`) })
          console.error(await slide.evaluate(el => {
            const bounds = el.getBoundingClientRect()
            return [...el.querySelectorAll('.kit-region, .kit-region *')].filter(child => {
              const r = child.getBoundingClientRect()
              return r.right > bounds.right + 2 || r.bottom > bounds.bottom + 2 || r.left < bounds.left - 2 || r.top < bounds.top - 2 || child.scrollWidth > child.clientWidth + 2
            }).map(child => ({ tag: child.tagName, text: child.textContent.slice(0, 60), scroll: child.scrollWidth, client: child.clientWidth }))
          }))
        }
        assert.equal(await slide.getAttribute('data-overflow'), 'false', `${preset}/${name}: overflow`)
        const message = await assertMessageHierarchy(slide)
        if (index < 3) {
          const text = await slide.locator('.kit-intro').innerText()
          if (index === 0) { baseline = message; supportText = text }
          else {
            assert.deepEqual(message, baseline, `${preset}/${name}: density moved or resized message`)
            assert.equal(text, supportText, `${preset}/${name}: density changed content`)
          }
          assert.equal(await slide.locator('tbody tr').count(), 2)
          assert((await slide.locator('blockquote').innerText()).includes('架空データ'))
        } else assert.equal(await slide.locator('.kit-panel').count(), 2)
        await slide.screenshot({ path: preset === 'classic' ? join(sample, 'previews', `${name}.png`) : join(dir, `${name}.png`) })
      }
      assert.deepEqual(errors, [], `${preset}: browser errors`)
      results.push({ preset, slides: names, messageStableAcrossDensities: true, browserErrors: errors, upstreamDiagnostics: [...diagnostics] })
    } finally {
      await context.close()
      server.kill('SIGTERM')
      writeFileSync(join(dir, 'dev-server.log'), log)
    }
  }
} finally {
  await browser.close()
}
const pdfPath = join(sample, 'exports/message-support.pdf')
await new Promise((resolve, reject) => {
  const child = spawn(process.execPath, [cli, 'export', join(sample, 'slides.md'), '--output', pdfPath, '--wait', '1000', '--timeout', '120000'], { cwd: root, stdio: 'inherit' })
  child.once('error', reject)
  child.once('exit', code => code === 0 ? resolve() : reject(new Error(`PDF export exited ${code}`)))
})
const pdf = await PDFDocument.load(readFileSync(pdfPath))
assert.equal(pdf.getPageCount(), 4)
for (const page of pdf.getPages()) {
  const { width, height } = page.getSize()
  assert(Math.abs(width / height - 16 / 9) < .01, 'PDF aspect ratio')
  const contents = page.node.Contents()
  assert(contents, 'Empty PDF page')
  const streams = (typeof contents.asArray === 'function' ? contents.asArray() : [contents]).map(ref => pdf.context.lookup(ref))
  assert(streams.some(stream => stream.getContents().length > 0), 'Empty PDF content stream')
}
const report = { themes: results, pdf: { pages: pdf.getPageCount(), aspectRatio: '16:9', nonEmptyStreams: true } }
writeFileSync(join(output, 'report.json'), JSON.stringify(report, null, 2) + '\n')
console.log(JSON.stringify(report, null, 2))
