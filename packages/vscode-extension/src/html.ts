import * as vscode from 'vscode'

/**
 * The webview loads only bundled assets under extensionUri/dist/webview.
 * No repo-relative paths and no workspace symlinks are used at runtime.
 */
export function webviewHtml(webview: vscode.Webview, extensionUri: vscode.Uri, nonce: string): string {
  const root = vscode.Uri.joinPath(extensionUri, 'dist', 'webview')
  const script = webview.asWebviewUri(vscode.Uri.joinPath(root, 'main.js'))
  const style = webview.asWebviewUri(vscode.Uri.joinPath(root, 'style.css'))
  const csp = [
    "default-src 'none'",
    `img-src ${webview.cspSource} data:`,
    `style-src ${webview.cspSource} 'unsafe-inline'`,
    `font-src ${webview.cspSource}`,
    `script-src 'nonce-${nonce}'`,
  ].join('; ')
  return `<!DOCTYPE html>
<html lang="ja">
  <head>
    <meta charset="UTF-8" />
    <meta http-equiv="Content-Security-Policy" content="${csp}" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <link rel="stylesheet" href="${style}" />
    <title>Pyramid Designer</title>
  </head>
  <body>
    <div id="app"></div>
    <script nonce="${nonce}" type="module" src="${script}"></script>
  </body>
</html>`
}

export function webviewRoot(extensionUri: vscode.Uri): vscode.Uri {
  return vscode.Uri.joinPath(extensionUri, 'dist', 'webview')
}
