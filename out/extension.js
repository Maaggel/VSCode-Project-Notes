"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.activate = activate;
exports.deactivate = deactivate;
const vscode = require("vscode");
const fs = require("fs");
const path = require("path");
const NOTES_FILENAME = '.project_notes';
class ProjectNotesProvider {
    constructor(_extensionUri, _context) {
        this._extensionUri = _extensionUri;
        this._context = _context;
    }
    resolveWebviewView(webviewView, _context, _token) {
        this._view = webviewView;
        webviewView.webview.options = {
            enableScripts: true,
            localResourceRoots: [vscode.Uri.joinPath(this._extensionUri, 'media')],
        };
        const mode = this._context.workspaceState.get('projectNotes.mode', 'text');
        webviewView.webview.html = this._getHtml(webviewView.webview, this._loadNotes(), mode);
        webviewView.webview.onDidReceiveMessage(message => {
            if (message.type === 'save') {
                this._saveNotes(message.content);
            }
            else if (message.type === 'mode') {
                this._context.workspaceState.update('projectNotes.mode', message.mode);
            }
        });
        // Reload notes when the workspace changes
        vscode.workspace.onDidChangeWorkspaceFolders(() => {
            this._refresh();
        });
    }
    _refresh() {
        if (this._view) {
            const mode = this._context.workspaceState.get('projectNotes.mode', 'text');
            this._view.webview.html = this._getHtml(this._view.webview, this._loadNotes(), mode);
        }
    }
    _getNotesFilePath() {
        const folders = vscode.workspace.workspaceFolders;
        if (!folders || folders.length === 0) {
            return undefined;
        }
        return path.join(folders[0].uri.fsPath, NOTES_FILENAME);
    }
    _loadNotes() {
        const filePath = this._getNotesFilePath();
        if (!filePath) {
            return '';
        }
        try {
            return fs.readFileSync(filePath, 'utf8');
        }
        catch {
            return '';
        }
    }
    _saveNotes(content) {
        const filePath = this._getNotesFilePath();
        if (!filePath) {
            vscode.window.showWarningMessage('Project Notes: No workspace folder open — notes cannot be saved.');
            return;
        }
        try {
            fs.writeFileSync(filePath, content, 'utf8');
        }
        catch (err) {
            vscode.window.showErrorMessage(`Project Notes: Failed to save — ${err}`);
        }
    }
    _getHtml(webview, content, mode) {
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
        const scriptUri = webview.asWebviewUri(vscode.Uri.joinPath(this._extensionUri, 'media', 'notes.js'));
        const cspSource = webview.cspSource;
        return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src ${cspSource}; style-src 'unsafe-inline';">
  <style>
    /* Reset & Layout */
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body { width: 100%; height: 100%; overflow: hidden; }

    /* Textarea (Text Mode) */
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
    #notes::placeholder { color: var(--vscode-input-placeholderForeground); }

    /* Markdown Editor (Markdown Mode) */
    #markdown-editor {
      display: none;
      width: 100%;
      height: 100vh;
      overflow-y: auto;
      background: var(--vscode-editor-background);
      color: var(--vscode-editor-foreground);
      font-family: var(--vscode-font-family, sans-serif);
      font-size: var(--vscode-editor-font-size, 13px);
      line-height: 1.6;
      border: none;
      outline: none;
      padding: 10px 12px;
      caret-color: var(--vscode-editorCursor-foreground);
      word-wrap: break-word;
      cursor: text;
    }
    #markdown-editor:empty::before {
      content: attr(data-placeholder);
      color: var(--vscode-input-placeholderForeground);
      pointer-events: none;
    }

    /* Markdown Content Styles */
    #markdown-editor h1 { font-size: 1.5em; font-weight: 600; margin: 0.4em 0 0.2em; }
    #markdown-editor h2 { font-size: 1.3em; font-weight: 600; margin: 0.35em 0 0.15em; }
    #markdown-editor h3 { font-size: 1.1em; font-weight: 600; margin: 0.3em 0 0.1em; }
    #markdown-editor p { margin: 0.25em 0; min-height: 1em; }
    #markdown-editor ul, #markdown-editor ol { margin: 0.25em 0; padding-left: 1.5em; }
    #markdown-editor li { margin: 0.1em 0; }
    #markdown-editor strong, #markdown-editor b { font-weight: bold; }
    #markdown-editor em, #markdown-editor i { font-style: italic; }
    #markdown-editor del, #markdown-editor s, #markdown-editor strike { text-decoration: line-through; }
    #markdown-editor code {
      background: var(--vscode-textCodeBlock-background, rgba(128,128,128,0.15));
      padding: 1px 4px;
      border-radius: 3px;
      font-family: var(--vscode-editor-font-family, monospace);
      font-size: 0.9em;
    }
    #markdown-editor blockquote {
      border-left: 3px solid var(--vscode-textBlockQuote-border, #666);
      margin: 0.3em 0;
      padding: 0.2em 0.8em;
      color: var(--vscode-descriptionForeground);
    }
    #markdown-editor hr {
      border: none;
      border-top: 1px solid var(--vscode-panel-border, #444);
      margin: 0.6em 0;
    }

    /* Toggle Button */
    #toggle-mode {
      position: fixed;
      top: 4px;
      right: 6px;
      z-index: 100;
      background: transparent;
      border: 1px solid transparent;
      border-radius: 4px;
      cursor: pointer;
      opacity: 0.2;
      transition: opacity 0.25s ease;
      padding: 3px;
      display: flex;
      align-items: center;
      justify-content: center;
      color: var(--vscode-editor-foreground);
    }
    #toggle-mode:hover {
      opacity: 1;
      background: var(--vscode-toolbar-hoverBackground, rgba(128,128,128,0.2));
    }
    #toggle-mode svg { width: 16px; height: 16px; }

    /* Selection Toolbar */
    #selection-toolbar {
      display: none;
      position: fixed;
      z-index: 200;
      background: var(--vscode-editorWidget-background, #252526);
      border: 1px solid var(--vscode-editorWidget-border, #454545);
      border-radius: 5px;
      padding: 2px 3px;
      box-shadow: 0 2px 8px rgba(0,0,0,0.35);
      flex-direction: row;
      align-items: center;
      gap: 1px;
    }
    #selection-toolbar.visible { display: flex; }
    .tb {
      background: transparent;
      border: none;
      color: var(--vscode-editor-foreground);
      font-size: 11px;
      font-family: var(--vscode-font-family, sans-serif);
      cursor: pointer;
      padding: 3px 6px;
      border-radius: 3px;
      min-width: 22px;
      text-align: center;
      line-height: 1;
      white-space: nowrap;
    }
    .tb:hover { background: var(--vscode-toolbar-hoverBackground, rgba(128,128,128,0.25)); }
    .tb:active { background: var(--vscode-toolbar-activeBackground, rgba(128,128,128,0.35)); }
    .tb-b { font-weight: 700; }
    .tb-i { font-style: italic; }
    .tb-s { text-decoration: line-through; }
    .tb-sep { width: 1px; height: 16px; background: var(--vscode-editorWidget-border, #454545); margin: 0 2px; }

    /* Status Indicator */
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
      z-index: 50;
    }
    #status.visible { opacity: 1; }
  </style>
</head>
<body data-mode="${mode}">
  <button id="toggle-mode" title="${mode === 'md' ? 'Switch to plain text' : 'Switch to Markdown view'}">
    <svg viewBox="0 0 16 16" fill="currentColor" id="icon-eye"${mode === 'md' ? ' style="display:none"' : ''}><path d="M8 3.5C4.2 3.5.8 7.6.7 7.8a.5.5 0 000 .4c.1.2 3.5 4.3 7.3 4.3s7.2-4.1 7.3-4.3a.5.5 0 000-.4C15.2 7.6 11.8 3.5 8 3.5zM8 11a3 3 0 110-6 3 3 0 010 6zm0-4.5a1.5 1.5 0 100 3 1.5 1.5 0 000-3z"/></svg>
    <svg viewBox="0 0 16 16" fill="currentColor" id="icon-pencil"${mode === 'md' ? '' : ' style="display:none"'}><path d="M13.1 2.3a1.2 1.2 0 00-1.7 0L4 9.7V12h2.3l7.4-7.4a1.2 1.2 0 000-1.7l-.6-.6zM5 11v-.6l6.3-6.3.6.6L5.6 11H5z"/></svg>
  </button>

  <textarea id="notes" placeholder="Write your project notes here..."${mode === 'md' ? ' style="display:none"' : ''}>${escapedContent}</textarea>
  <div id="markdown-editor" contenteditable="true" data-placeholder="Start writing with Markdown formatting..."${mode === 'md' ? ' style="display:block"' : ''}></div>

  <div id="selection-toolbar">
    <button class="tb tb-b" data-cmd="bold" title="Bold">B</button>
    <button class="tb tb-i" data-cmd="italic" title="Italic">I</button>
    <button class="tb tb-s" data-cmd="strikethrough" title="Strikethrough">S</button>
    <div class="tb-sep"></div>
    <button class="tb" data-cmd="h1" title="Heading 1">H1</button>
    <button class="tb" data-cmd="h2" title="Heading 2">H2</button>
    <button class="tb" data-cmd="h3" title="Heading 3">H3</button>
    <div class="tb-sep"></div>
    <button class="tb" data-cmd="ul" title="Bullet list">&bull;</button>
    <button class="tb" data-cmd="ol" title="Numbered list">1.</button>
    <button class="tb" data-cmd="quote" title="Blockquote">&ldquo;</button>
    <button class="tb" data-cmd="code" title="Inline code">&lt;/&gt;</button>
  </div>

  <span id="status">Saved</span>
  <script src="${scriptUri}"></script>
</body>
</html>`;
    }
}
ProjectNotesProvider.viewType = 'projectNotes.notesView';
function activate(context) {
    const provider = new ProjectNotesProvider(context.extensionUri, context);
    context.subscriptions.push(vscode.window.registerWebviewViewProvider(ProjectNotesProvider.viewType, provider, {
        webviewOptions: { retainContextWhenHidden: true },
    }));
}
function deactivate() { }
//# sourceMappingURL=extension.js.map