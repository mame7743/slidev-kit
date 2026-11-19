import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, join, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-chromium'
import { buildDesignerModel, inspectStory } from '../packages/core/story-edit.mjs'

// Renders the real built Vue webview in Chromium with a stub VS Code API.
// This is a webview UI smoke test, not an Extension Host test.

const root = fileURLToPath(new URL('../', import.meta.url))
const assetRoot = resolve(root, 'packages/vscode-extension/dist/webview')
const sample = await readFile(join(root, 'examples/story-mvp/story.md'), 'utf8')

function designerState(source, revision, selectId) {
  const inspection = inspectStory(source)
  const model = buildDesignerModel(inspection.data, inspection.diagnostics)
  return {
    type: 'state',
    revision,
    fileName: 'story.md',
    data: inspection.data,
    body: inspection.body,
    diagnostics: inspection.diagnostics,
    storyDiagnostics: model.storyDiagnostics,
    nodeDiagnostics: model.nodeDiagnostics,
    tree: model.tree,
    subtrees: model.subtrees,
    editable: inspection.valid,
    ...(selectId ? { selectId } : {}),
  }
}

const html = `<!doctype html>
<html lang="ja">
  <head><meta charset="utf-8" /><title>designer smoke</title><link rel="stylesheet" href="/style.css" /></head>
  <body>
    <div id="app"></div>
    <script>
      window.__messages = []
      window.acquireVsCodeApi = function () {
        return {
          postMessage: function (message) { window.__messages.push(message) },
          getState: function () { return undefined },
          setState: function (state) { window.__savedState = state },
        }
      }
    </script>
    <script type="module" src="/main.js"></script>
  </body>
</html>`

const server = createServer(async (request, response) => {
  if (request.url === '/') {
    response.setHeader('Content-Type', 'text/html; charset=utf-8')
    response.end(html)
    return
  }
  const file = resolve(assetRoot, `.${request.url}`)
  if (!file.startsWith(`${assetRoot}${sep}`)) {
    response.writeHead(403).end()
    return
  }
  try {
    const type = { '.js': 'text/javascript', '.css': 'text/css' }[extname(file)] ?? 'application/octet-stream'
    response.setHeader('Content-Type', type)
    response.end(await readFile(file))
  } catch {
    response.writeHead(404).end()
  }
})

const checks = []
function check(name, condition, detail = '') {
  checks.push({ name, ok: Boolean(condition), detail })
  if (!condition) throw new Error(`FAILED: ${name}${detail ? ` — ${detail}` : ''}`)
}

let browser
try {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  browser = await chromium.launch({ headless: true })
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', error => errors.push(String(error)))
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()) })

  await page.goto(`http://127.0.0.1:${server.address().port}/`)
  await page.waitForFunction(() => window.__messages?.some(message => message.type === 'ready'))
  check('webview announces ready', true)

  const state1 = designerState(sample, 1)
  await page.evaluate(message => window.postMessage(message, '*'), state1)
  await page.waitForFunction(count => document.querySelectorAll('.node-row').length === count, state1.data.nodes.length)
  check('renders every Story node', (await page.locator('.node-row').count()) === state1.data.nodes.length)
  check('shows the root conclusion text', (await page.locator('.node-row').first().innerText()).includes('オンボーディング改善の小規模検証を提案する'))
  check('shows the intro/ending scope note', (await page.locator('.scope-note').innerText()).includes('ピラミッドの外側'))
  check('shows the document revision', (await page.locator('.revision').innerText()).includes('1'))
  check('renders read-only Markdown body', (await page.locator('.body-preview pre').textContent()).includes('# 目的'))

  await page.locator('.node-select', { hasText: 'a1' }).click()
  const textArea = page.locator('textarea').first()
  await textArea.waitFor()
  check('selects node detail', (await page.locator('.detail-pane h2').innerText()).includes('a1'))
  check('loads the node text into the form', (await textArea.inputValue()).includes('初期設定の負担'))

  await textArea.fill('初期設定の負担が利用開始を妨げている')
  await page.getByRole('button', { name: 'テキストを適用' }).click()
  const lastEdit = async () => page.evaluate(() => [...window.__messages].reverse().find(message => message.type === 'edit'))
  const textEdit = await lastEdit()
  check('sends a guarded update-text edit', JSON.stringify(textEdit) === JSON.stringify({ type: 'edit', revision: 1, operation: { op: 'update-text', id: 'a1', text: '初期設定の負担が利用開始を妨げている' } }), JSON.stringify(textEdit))

  await page.evaluate(() => window.postMessage({ type: 'notice', severity: 'warning', message: 'Markdown が更新されました。' }, '*'))
  await page.waitForSelector('.notice.warning')
  check('shows host notices', (await page.locator('.notice.warning').innerText()).includes('Markdown が更新されました'))
  check('does not overwrite the form on a notice', (await textArea.inputValue()) === '初期設定の負担が利用開始を妨げている')

  const updatedSource = sample.replace('初期設定の負担が利用開始を妨げている可能性がある', '初期設定の負担が利用開始を妨げている')
  await page.evaluate(message => window.postMessage(message, '*'), designerState(updatedSource, 2))
  await page.waitForFunction(() => document.querySelector('.revision')?.textContent?.includes('2'))
  check('refreshes from the authoritative document', (await page.locator('.node-select', { hasText: 'a1' }).innerText()).includes('初期設定の負担が利用開始を妨げている'))
  check('revision label follows the host', (await page.locator('.revision').innerText()).includes('2'))

  await page.locator('.node-select', { hasText: 'a1' }).click()
  await page.getByRole('button', { name: '削除の確認へ' }).click()
  check('shows subtree consequences before deletion', (await page.locator('.field.danger').innerText()).includes('子孫 1 件'))
  check('waits for explicit confirmation', !(await lastEdit())?.operation?.op?.startsWith('delete'))
  const editsBeforeCancel = await page.evaluate(() => window.__messages.filter(message => message.type === 'edit').length)
  await page.getByRole('button', { name: 'やめる' }).click()
  await page.getByRole('button', { name: '削除の確認へ' }).waitFor()
  const editsAfterCancel = await page.evaluate(() => window.__messages.filter(message => message.type === 'edit').length)
  check('cancels deletion without sending an edit', editsAfterCancel === editsBeforeCancel, `edits=${editsAfterCancel}`)
  await page.getByRole('button', { name: '削除の確認へ' }).click()
  await page.getByRole('button', { name: '削除する', exact: true }).click()
  const deleteEdit = await lastEdit()
  check('sends delete-node only after confirmation', JSON.stringify(deleteEdit.operation) === JSON.stringify({ op: 'delete-node', id: 'a1' }), JSON.stringify(deleteEdit))

  await page.locator('.node-select', { hasText: 'q1' }).click()
  await page.locator('.node-row', { hasText: 'q1' }).locator('button.toggle').click()
  check('collapses a subtree', (await page.locator('.node-select', { hasText: 'a1' }).count()) === 0)
  await page.locator('.node-row', { hasText: 'q1' }).locator('button.toggle').click()
  check('expands a subtree', (await page.locator('.node-select', { hasText: 'a1' }).count()) === 1)

  await page.locator('.node-select', { hasText: 'c1' }).click()
  await page.getByLabel('子ノードのテキスト').fill('新しい問い')
  await page.getByRole('button', { name: '子ノードを追加' }).click()
  const addEdit = await lastEdit()
  check(
    'sends add-node under the selected node',
    addEdit.operation.op === 'add-node' && addEdit.operation.parentId === 'c1' && addEdit.operation.text === '新しい問い' && addEdit.operation.type === 'assertion',
    JSON.stringify(addEdit),
  )

  await page.locator('.node-select', { hasText: 'h1' }).click()
  await page.locator('#type-h1').selectOption('evidence')
  check('requires an explicit evidence status when converting a type', await page.getByRole('button', { name: '種別を適用' }).isDisabled())
  await page.locator('#type-status-h1').selectOption('hypothesis')
  await page.getByRole('button', { name: '種別を適用' }).click()
  const convertEdit = await lastEdit()
  check(
    'sends update-type with the chosen status',
    JSON.stringify(convertEdit.operation) === JSON.stringify({ op: 'update-type', id: 'h1', type: 'evidence', status: 'hypothesis' }),
    JSON.stringify(convertEdit),
  )

  await page.locator('.node-select', { hasText: 'c1' }).click()
  await page.locator('#new-type-c1').selectOption('evidence')
  check('requires an explicit evidence status when adding', await page.getByRole('button', { name: '子ノードを追加' }).isDisabled())
  const hostile = designerState(sample.replace('オンボーディング改善の小規模検証を提案する', '<img src=x onerror="window.__xss=1">'), 3)
  await page.evaluate(message => window.postMessage(message, '*'), hostile)
  await page.waitForFunction(() => document.querySelector('.node-row')?.textContent?.includes('<img src=x'))
  check('escapes untrusted node text', (await page.evaluate(() => window.__xss)) === undefined)
  check('creates no injected elements', (await page.locator('.tree img').count()) === 0)
  check('renders hostile text literally', (await page.locator('.node-row').first().innerText()).includes('<img src=x onerror="window.__xss=1">'))

  const invalid = {
    type: 'state', revision: 4, fileName: 'broken.md', data: null, body: '# notes\n', diagnostics: [
      { severity: 'error', code: 'frontmatter', path: '$', message: 'Invalid Story YAML: bad indentation' },
    ], storyDiagnostics: [], nodeDiagnostics: {}, tree: [], subtrees: {}, editable: false,
  }
  await page.evaluate(message => window.postMessage(message, '*'), invalid)
  await page.waitForSelector('.invalid')
  check('shows invalid-YAML diagnostics', (await page.locator('.invalid').innerText()).includes('読み取り専用'))
  check('keeps the Markdown source reachable', (await page.locator('.invalid button').innerText()).includes('Markdownを開く'))
  await page.locator('.invalid button').click()
  const messages = await page.evaluate(() => window.__messages)
  check('requests the text editor for invalid files', messages.some(message => message.type === 'show-source'))

  check('no uncaught page errors', errors.length === 0, errors.join(' | '))
  console.log(`Story designer browser OK: ${checks.length} checks passed (${state1.data.nodes.length} nodes, revision flow, delete confirmation, escaping, invalid YAML)`)
} finally {
  await browser?.close()
  server.close()
}
