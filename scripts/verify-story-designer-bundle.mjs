import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

// Loads the built extension bundle with a stub `vscode` module. This proves the bundle is
// self-contained and activatable; it is NOT an Extension Host run.

const root = fileURLToPath(new URL('../', import.meta.url))
const bundle = join(root, 'packages/vscode-extension/dist/extension.cjs')
const webview = join(root, 'packages/vscode-extension/dist/webview/main.js')

function sourceFiles(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    const path = join(directory, entry.name)
    if (entry.isDirectory()) return sourceFiles(path)
    return /\.(vue|ts)$/.test(entry.name) ? [path] : []
  })
}

const source = readFileSync(bundle, 'utf8')
const forbidden = ['require("slidev-core")', "require('slidev-core')", 'require("yaml")', "require('yaml')"]
for (const pattern of forbidden) {
  if (source.includes(pattern)) throw new Error(`Extension bundle still resolves ${pattern} at runtime`)
}
for (const asset of [bundle, webview]) readFileSync(asset)
if (!source.includes('slidevKit.story.openPyramidDesigner')) throw new Error('Command id missing from the extension bundle')
for (const expected of ['Content-Security-Policy', 'nonce-', 'localResourceRoots', 'dist/webview']) {
  if (!source.includes(expected)) throw new Error(`Bundled webview host is missing ${expected}`)
}
const webviewSource = readFileSync(webview, 'utf8')
if (webviewSource.includes('process.env')) throw new Error('Webview bundle still reads process.env at runtime')
// Vue's own runtime legitimately contains innerHTML, so audit our application sources instead.
// The built bundle is checked by dist/webview/main.js above; raw HTML rendering there would require
// an application source to opt in, which this scan forbids.
for (const file of [...sourceFiles(join(root, 'packages/vscode-extension/webview/src')), ...sourceFiles(join(root, 'packages/vscode-extension/src'))]) {
  const text = readFileSync(file, 'utf8')
  for (const forbidden of ['v-html', 'innerHTML', 'outerHTML', 'insertAdjacentHTML']) {
    if (text.includes(forbidden)) throw new Error(`${forbidden} is not allowed in ${file}`)
  }
}

const work = mkdtempSync(join(tmpdir(), 'kit-vscode-bundle-'))
try {
  const stub = join(work, 'node_modules/vscode')
  mkdirSync(stub, { recursive: true })
  writeFileSync(join(stub, 'package.json'), JSON.stringify({ name: 'vscode', version: '0.0.0', main: 'index.js' }))
  writeFileSync(join(stub, 'index.js'), `
const state = { commands: [], errors: [] }
class Position { constructor(line, character) { this.line = line; this.character = character } }
class Range { constructor(start, end) { this.start = start; this.end = end } }
class Diagnostic { constructor(range, message, severity) { this.range = range; this.message = message; this.severity = severity } }
class Uri {
  constructor(path) { this.path = path; this.scheme = 'file' }
  static file(path) { return new Uri(path) }
  static joinPath(uri, ...parts) { return new Uri([uri.path, ...parts].join('/')) }
  toString() { return 'file://' + this.path }
}
module.exports = {
  state,
  Position,
  Range,
  Diagnostic,
  Uri,
  DiagnosticSeverity: { Error: 0, Warning: 1, Information: 2 },
  ViewColumn: { Beside: 2 },
  WorkspaceEdit: class { replace() { this.replaced = true } },
  commands: {
    registerCommand(id, callback) { state.commands.push({ id, callback }); return { dispose() {} } },
  },
  languages: {
    createDiagnosticCollection() { return { set() {}, delete() {}, dispose() {} } },
  },
  workspace: {
    textDocuments: [],
    onDidChangeTextDocument() { return { dispose() {} } },
    onDidCloseTextDocument() { return { dispose() {} } },
    async applyEdit() { return true },
  },
  window: {
    activeTextEditor: undefined,
    async showErrorMessage(message) { state.errors.push(message) },
    async showTextDocument() {},
    createWebviewPanel() { throw new Error('webview panel must not open during activation') },
  },
}
`)
  const runner = join(work, 'runner.cjs')
  writeFileSync(runner, `
const assert = require('node:assert/strict')
const vscode = require('vscode')
const extension = require(${JSON.stringify(bundle)})
assert.equal(typeof extension.activate, 'function')
assert.equal(typeof extension.deactivate, 'function')
const context = { subscriptions: [] }
extension.activate(context)
assert.ok(context.subscriptions.length >= 4, 'activate must register disposables')
assert.ok(vscode.state.commands.some(command => command.id === 'slidevKit.story.openPyramidDesigner'))
const command = vscode.state.commands.find(command => command.id === 'slidevKit.story.openPyramidDesigner')
command.callback()
return new Promise(resolve => setTimeout(resolve, 10)).then(() => {
  assert.equal(vscode.state.errors.length, 1, 'command without an active editor reports an error instead of throwing')
  assert.match(vscode.state.errors[0], /Story/)
  extension.deactivate()
  console.log('Extension bundle OK: activates, registers the command, guards missing editor, deactivates')
})
`)
  const result = spawnSync(process.execPath, [runner], {
    encoding: 'utf8',
    env: { ...process.env, NODE_PATH: join(work, 'node_modules') },
  })
  if (result.status !== 0) throw new Error(`Bundle smoke failed:\n${result.stdout}\n${result.stderr}`)
  console.log(result.stdout.trim())
  console.log(`Bundle size: ${(source.length / 1024).toFixed(0)} KiB (extension), webview asset present`)
} finally {
  rmSync(work, { recursive: true, force: true })
}
