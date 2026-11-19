import { randomBytes } from 'node:crypto'
import * as vscode from 'vscode'
import {
  applyStoryEdit,
  buildDesignerModel,
  inspectStory,
  type StoryEditOperation,
  type StoryEditResult,
} from 'slidev-core/story-edit'
import type { StoryDiagnostic } from 'slidev-core/story'
import { isStaleRevision, parseWebviewMessage, type DesignerNotice, type DesignerState } from '../shared/protocol'
import { webviewHtml, webviewRoot } from './html'
import { findIdLine, minimalTextEdit } from './text-edit'

export const commandId = 'slidevKit.story.openPyramidDesigner'

interface Session {
  panel: vscode.WebviewPanel
  uri: vscode.Uri
  subscriptions: vscode.Disposable[]
  pendingSelect?: string
  refreshTimer?: ReturnType<typeof setTimeout>
}

const sessions = new Map<string, Session>()
let diagnosticsCollection: vscode.DiagnosticCollection | undefined

export function activate(context: vscode.ExtensionContext): void {
  diagnosticsCollection = vscode.languages.createDiagnosticCollection('slidevStory')
  context.subscriptions.push(diagnosticsCollection)
  context.subscriptions.push(
    vscode.commands.registerCommand(commandId, () => {
      void openDesigner(context)
    }),
  )
  context.subscriptions.push(
    vscode.workspace.onDidChangeTextDocument(event => {
      const session = sessions.get(event.document.uri.toString())
      if (session) scheduleRefresh(session)
    }),
  )
  context.subscriptions.push(
    vscode.workspace.onDidCloseTextDocument(document => {
      const session = sessions.get(document.uri.toString())
      if (session) session.panel.dispose()
      diagnosticsCollection?.delete(document.uri)
    }),
  )
  context.subscriptions.push({
    dispose: () => {
      for (const session of [...sessions.values()]) session.panel.dispose()
      sessions.clear()
    },
  })
}

export function deactivate(): void {
  for (const session of [...sessions.values()]) session.panel.dispose()
  sessions.clear()
}

/** Opening is limited to saved files that already start with Story frontmatter. */
function isStoryDocument(text: string): boolean {
  return /^\uFEFF?---[ \t]*\r?\n/.test(text)
}

async function openDesigner(context: vscode.ExtensionContext): Promise<void> {
  const editor = vscode.window.activeTextEditor
  if (!editor) {
    void vscode.window.showErrorMessage('Story の Markdown を開いてからコマンドを実行してください。')
    return
  }
  const document = editor.document
  if (document.uri.scheme !== 'file' || document.isUntitled) {
    void vscode.window.showErrorMessage('保存済みの Story Markdown ファイルで実行してください。')
    return
  }
  if (!isStoryDocument(document.getText())) {
    void vscode.window.showErrorMessage('先頭に YAML frontmatter を持つ Story Markdown ではありません。docs/story.md の形式を確認してください。')
    return
  }
  const key = document.uri.toString()
  const existing = sessions.get(key)
  if (existing) {
    existing.panel.reveal(existing.panel.viewColumn ?? vscode.ViewColumn.Beside)
    refresh(existing)
    return
  }
  const panel = vscode.window.createWebviewPanel(
    'slidevKit.pyramidDesigner',
    `Pyramid: ${document.uri.path.split('/').pop() ?? 'Story'}`,
    vscode.ViewColumn.Beside,
    {
      enableScripts: true,
      retainContextWhenHidden: false,
      localResourceRoots: [webviewRoot(context.extensionUri)],
    },
  )
  const session: Session = { panel, uri: document.uri, subscriptions: [] }
  sessions.set(key, session)
  panel.webview.html = webviewHtml(panel.webview, context.extensionUri, randomBytes(16).toString('base64'))
  session.subscriptions.push(
    panel.webview.onDidReceiveMessage(raw => {
      void handleMessage(session, raw)
    }),
  )
  session.subscriptions.push(
    panel.onDidDispose(() => {
      if (session.refreshTimer) clearTimeout(session.refreshTimer)
      for (const subscription of session.subscriptions) subscription.dispose()
      if (sessions.get(key) === session) sessions.delete(key)
      diagnosticsCollection?.delete(session.uri)
    }),
  )
  refresh(session)
}

function currentDocument(session: Session): vscode.TextDocument | undefined {
  const key = session.uri.toString()
  return vscode.workspace.textDocuments.find(candidate => candidate.uri.toString() === key)
}

function scheduleRefresh(session: Session): void {
  if (session.refreshTimer) clearTimeout(session.refreshTimer)
  session.refreshTimer = setTimeout(() => {
    session.refreshTimer = undefined
    refresh(session)
  }, 120)
}

function postNotice(session: Session, severity: DesignerNotice['severity'], message: string): void {
  const notice: DesignerNotice = { type: 'notice', severity, message }
  void session.panel.webview.postMessage(notice)
}

function nodeIdForDiagnostic(data: DesignerState['data'], diagnostic: StoryDiagnostic): string | undefined {
  const match = /^\$\.nodes\[(\d+)\]/.exec(diagnostic.path)
  if (!match || !data) return undefined
  return data.nodes[Number(match[1])]?.id
}

function toVsCodeDiagnostic(text: string, data: DesignerState['data'], diagnostic: StoryDiagnostic): vscode.Diagnostic {
  const nodeId = nodeIdForDiagnostic(data, diagnostic)
  const line = nodeId ? findIdLine(text, nodeId) : null
  const range = line === null || line === undefined ? new vscode.Range(0, 0, 0, 0) : new vscode.Range(line, 0, line, 0)
  const severity = diagnostic.severity === 'error' ? vscode.DiagnosticSeverity.Error : vscode.DiagnosticSeverity.Warning
  const item = new vscode.Diagnostic(range, `${diagnostic.path}: ${diagnostic.message}`, severity)
  item.source = 'Story'
  item.code = diagnostic.code
  return item
}

/** The whole state is rebuilt from the TextDocument; the webview never owns Story data. */
function buildState(document: vscode.TextDocument, selectId?: string): DesignerState {
  const inspection = inspectStory(document.getText())
  const model = buildDesignerModel(inspection.data, inspection.diagnostics)
  return {
    type: 'state',
    revision: document.version,
    fileName: document.uri.path.split('/').pop() ?? 'story.md',
    data: inspection.data,
    body: inspection.body,
    diagnostics: inspection.diagnostics,
    storyDiagnostics: model.storyDiagnostics,
    nodeDiagnostics: model.nodeDiagnostics,
    tree: model.tree,
    subtrees: model.subtrees,
    editable: inspection.valid,
    selectId,
  }
}

function refresh(session: Session): void {
  const document = currentDocument(session)
  if (!document) return
  const state = buildState(document, session.pendingSelect)
  session.pendingSelect = undefined
  diagnosticsCollection?.set(document.uri, state.diagnostics.map(item => toVsCodeDiagnostic(document.getText(), state.data, item)))
  void session.panel.webview.postMessage(state)
}

async function handleMessage(session: Session, raw: unknown): Promise<void> {
  const parsed = parseWebviewMessage(raw)
  if (!parsed.ok) {
    postNotice(session, 'error', `不正なメッセージを無視しました: ${parsed.error}`)
    return
  }
  const message = parsed.message
  if (message.type === 'ready') {
    refresh(session)
    return
  }
  if (message.type === 'show-source') {
    await vscode.window.showTextDocument(session.uri, { preview: false })
    return
  }
  await applyEdit(session, message.revision, message.operation)
}

function failureMessage(result: StoryEditResult): string {
  const errors = result.diagnostics.filter(item => item.severity === 'error')
  const shown = errors.slice(0, 3).map(item => `${item.path}: ${item.message}`)
  return `編集を適用しませんでした。${shown.join(' / ')}${errors.length > 3 ? ' …' : ''}`
}

async function applyEdit(session: Session, revision: number, operation: StoryEditOperation): Promise<void> {
  const document = currentDocument(session)
  if (!document) {
    postNotice(session, 'error', 'Markdown ファイルが開かれていません。テキストエディタで開き直してください。')
    return
  }
  if (isStaleRevision(revision, document.version)) {
    refresh(session)
    postNotice(session, 'warning', 'Markdown が更新されました。最新の状態を読み込み直しました。もう一度操作してください。')
    return
  }
  const before = document.getText()
  const inspection = inspectStory(before)
  if (!inspection.valid) {
    refresh(session)
    postNotice(session, 'error', 'Story の構造エラーがあるため編集できません。Markdown を直接修正してください。')
    return
  }
  const result = applyStoryEdit(before, operation)
  if (!result.applied) {
    refresh(session)
    postNotice(session, 'error', failureMessage(result))
    return
  }
  const change = minimalTextEdit(before, result.source)
  if (!change) {
    refresh(session)
    return
  }
  // TextDocument is authoritative: re-check the version immediately before applying.
  if (document.version !== revision) {
    refresh(session)
    postNotice(session, 'warning', '操作中に Markdown が更新されました。最新の状態を読み込み直しました。')
    return
  }
  const edit = new vscode.WorkspaceEdit()
  edit.replace(
    document.uri,
    new vscode.Range(document.positionAt(change.start), document.positionAt(change.end)),
    change.newText,
  )
  const applied = await vscode.workspace.applyEdit(edit)
  if (!applied) {
    refresh(session)
    postNotice(session, 'error', 'エディタが編集を適用できませんでした。Markdown の状態を確認してください。')
    return
  }
  session.pendingSelect = result.createdId
  refresh(session)
}
