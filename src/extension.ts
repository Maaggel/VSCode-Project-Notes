import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';

const NOTES_FILENAME = '.project_notes';

class ProjectNotesProvider implements vscode.WebviewViewProvider {
  public static readonly viewType = 'projectNotes.notesView';

  private _view?: vscode.WebviewView;

  constructor(private readonly _extensionUri: vscode.Uri) {}

  resolveWebviewView(
    webviewView: vscode.WebviewView,
    _context: vscode.WebviewViewResolveContext,
    _token: vscode.CancellationToken
  ) {
    this._view = webviewView;

    webviewView.webview.options = {
      enableScripts: true,
    };

    webviewView.webview.html = this._getHtml(webviewView.webview, this._loadNotes());

    webviewView.webview.onDidReceiveMessage(message => {
      if (message.type === 'save') {
        this._saveNotes(message.content);
      }
    });

    // Reload notes when the workspace changes
    vscode.workspace.onDidChangeWorkspaceFolders(() => {
      this._refresh();
    });
  }

  private _refresh() {
    if (this._view) {
      this._view.webview.html = this._getHtml(this._view.webview, this._loadNotes());
    }
  }

  private _getNotesFilePath(): string | undefined {
    const folders = vscode.workspace.workspaceFolders;
    if (!folders || folders.length === 0) {
      return undefined;
    }
    return path.join(folders[0].uri.fsPath, NOTES_FILENAME);
  }

  private _loadNotes(): string {
    const filePath = this._getNotesFilePath();
    if (!filePath) {
      return '';
    }
    try {
      return fs.readFileSync(filePath, 'utf8');
    } catch {
      return '';
    }
  }

  private _saveNotes(content: string): void {
    const filePath = this._getNotesFilePath();
    if (!filePath) {
      vscode.window.showWarningMessage('Project Notes: No workspace folder open — notes cannot be saved.');
      return;
    }
    try {
      fs.writeFileSync(filePath, content, 'utf8');
    } catch (err) {
      vscode.window.showErrorMessage(`Project Notes: Failed to save — ${err}`);
    }
  }

  private _getHtml(webview: vscode.Webview, content: string): string {
    const hasWorkspace = !!this._getNotesFilePath();
    const escapedContent = content
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

    if (!hasWorkspace) {
      return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <style>
    body {
      display: flex;
      align-items: center;
      justify-content: center;
      height: 100vh;
      margin: 0;
      color: var(--vscode-descriptionForeground);
      font-family: var(--vscode-font-family);
      font-size: var(--vscode-font-size);
      text-align: center;
      padding: 16px;
      box-sizing: border-box;
    }
  </style>
</head>
<body>
  <p>Open a workspace folder to start taking notes.</p>
</body>
</html>`;
    }

    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'nonce-notes123'; style-src 'unsafe-inline';">
  <style>
    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }
    html, body {
      width: 100%;
      height: 100%;
      overflow: hidden;
    }
    #notes {
      display: block;
      width: 100%;
      height: 100vh;
      background: var(--vscode-editor-background);
      color: var(--vscode-editor-foreground);
      font-family: var(--vscode-editor-font-family, monospace);
      font-size: var(--vscode-editor-font-size, 13px);
      line-height: 1.6;
      border: none;
      outline: none;
      resize: none;
      padding: 10px 12px;
      caret-color: var(--vscode-editorCursor-foreground);
    }
    #notes::placeholder {
      color: var(--vscode-input-placeholderForeground);
    }
    #status {
      position: fixed;
      bottom: 6px;
      right: 10px;
      font-family: var(--vscode-font-family);
      font-size: 10px;
      color: var(--vscode-descriptionForeground);
      opacity: 0;
      transition: opacity 0.4s;
      pointer-events: none;
    }
    #status.visible {
      opacity: 1;
    }
  </style>
</head>
<body>
  <textarea id="notes" placeholder="Write your project notes here...">${escapedContent}</textarea>
  <span id="status">Saved</span>
  <script nonce="notes123">
    const vscode = acquireVsCodeApi();
    const textarea = document.getElementById('notes');
    const status = document.getElementById('status');
    let saveTimer;
    let fadeTimer;

    function showSaved() {
      status.classList.add('visible');
      clearTimeout(fadeTimer);
      fadeTimer = setTimeout(() => status.classList.remove('visible'), 1500);
    }

    textarea.addEventListener('input', () => {
      clearTimeout(saveTimer);
      saveTimer = setTimeout(() => {
        vscode.postMessage({ type: 'save', content: textarea.value });
        showSaved();
      }, 500);
    });

    // Place cursor at end on load
    textarea.setSelectionRange(textarea.value.length, textarea.value.length);
    textarea.focus();
  </script>
</body>
</html>`;
  }
}

export function activate(context: vscode.ExtensionContext) {
  const provider = new ProjectNotesProvider(context.extensionUri);
  context.subscriptions.push(
    vscode.window.registerWebviewViewProvider(ProjectNotesProvider.viewType, provider, {
      webviewOptions: { retainContextWhenHidden: true },
    })
  );
}

export function deactivate() {}
