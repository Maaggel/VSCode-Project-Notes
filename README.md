# Project Notes

A lightweight VS Code extension that gives you a persistent notepad, scoped per project. Notes are stored in a `.project_notes` file at the root of your workspace, so each project has its own notes that follow the project — not the machine.

## Features

- **Per-project notes** — notes live in `.project_notes` at your workspace root
- **Auto-save** — changes are saved automatically as you type (500ms debounce)
- **Markdown mode** — toggle between plain text and a live Markdown editor with rendered formatting
- **Formatting toolbar** — highlight text in Markdown mode to get a floating toolbar with Bold, Italic, Strikethrough, Headings (H1–H3), Bullet/Numbered lists, Blockquote, and Inline code
- **Remembers your view** — the text/Markdown toggle is persisted per project across VS Code restarts
- **Minimal UI** — a full-height editor in the activity bar sidebar, styled to match your VS Code theme
- **No dependencies** — zero runtime dependencies, just VS Code

## Installation

### From GitHub Release (recommended)

1. Download the `.vsix` file from the [Releases page](https://github.com/Maaggel/VSCode-Project-Notes/releases/latest)
2. In VS Code, open the Command Palette (`Ctrl+Shift+P` / `Cmd+Shift+P`)
3. Run **Extensions: Install from VSIX...**
4. Select the downloaded `.vsix` file

### From source

```bash
git clone https://github.com/Maaggel/VSCode-Project-Notes.git
cd vscode-project-notes
npm install
npm run compile
```

Then package it yourself with [vsce](https://github.com/microsoft/vscode-vsce):

```bash
npx vsce package
```

And install the generated `.vsix` as described above.

## Usage

1. Open a workspace folder in VS Code
2. Click the **Project Notes** icon in the activity bar (left sidebar)
3. Start typing — notes are saved automatically
4. Click the toggle icon in the upper-right corner to switch between plain text and Markdown view
5. In Markdown mode, highlight text to reveal a formatting toolbar

Notes are stored in `.project_notes` at the root of your workspace. You can commit this file to share notes with your team, or add it to `.gitignore` to keep notes local.

## Author

**Mikkel Bjørnmose Bundgaard**
[github.com/Maaggel](https://github.com/Maaggel)

## License

MIT
