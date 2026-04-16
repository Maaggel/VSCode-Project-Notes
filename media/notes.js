(function () {
  var vscode = acquireVsCodeApi();
  var textarea = document.getElementById('notes');
  var editor = document.getElementById('markdown-editor');
  var status = document.getElementById('status');
  var toggleBtn = document.getElementById('toggle-mode');
  var toolbar = document.getElementById('selection-toolbar');
  var iconEye = document.getElementById('icon-eye');
  var iconPencil = document.getElementById('icon-pencil');

  var saveTimer, fadeTimer;
  var isMarkdownMode = document.body.dataset.mode === 'md';

  // --- Initialize ---
  if (isMarkdownMode) {
    editor.innerHTML = mdToHtml(textarea.value);
    editor.focus();
  } else {
    textarea.setSelectionRange(textarea.value.length, textarea.value.length);
    textarea.focus();
  }

  // --- Status indicator ---
  function showSaved() {
    status.classList.add('visible');
    clearTimeout(fadeTimer);
    fadeTimer = setTimeout(function () { status.classList.remove('visible'); }, 1500);
  }

  // --- Auto-save (debounced 500ms) ---
  function scheduleSave() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      var content = isMarkdownMode ? htmlToMarkdown(editor.innerHTML) : textarea.value;
      vscode.postMessage({ type: 'save', content: content });
      showSaved();
    }, 500);
  }

  textarea.addEventListener('input', scheduleSave);
  editor.addEventListener('input', function () {
    if (editor.innerHTML === '<br>' || editor.innerHTML === '<div><br></div>') {
      editor.innerHTML = '';
    }
    scheduleSave();
  });

  // =========================================================
  // Markdown → HTML
  // =========================================================
  function mdToHtml(md) {
    if (!md || !md.trim()) return '';
    var lines = md.split('\n');
    var out = '';
    var inUl = false, inOl = false;

    for (var i = 0; i < lines.length; i++) {
      var L = lines[i];

      // Close open lists when the current line doesn't continue them
      if (inUl && !/^\s*[-*+]\s/.test(L)) { out += '</ul>'; inUl = false; }
      if (inOl && !/^\s*\d+\.\s/.test(L)) { out += '</ol>'; inOl = false; }

      if (/^###\s+(.+)/.test(L))       out += '<h3>' + fmt(L.replace(/^###\s+/, '')) + '</h3>';
      else if (/^##\s+(.+)/.test(L))   out += '<h2>' + fmt(L.replace(/^##\s+/, '')) + '</h2>';
      else if (/^#\s+(.+)/.test(L))    out += '<h1>' + fmt(L.replace(/^#\s+/, '')) + '</h1>';
      else if (/^(-{3,}|\*{3,}|_{3,})\s*$/.test(L)) out += '<hr>';
      else if (/^>\s*(.*)/.test(L))     out += '<blockquote>' + fmt(L.replace(/^>\s*/, '')) + '</blockquote>';
      else if (/^\s*[-*+]\s+(.*)/.test(L)) {
        if (!inUl) { out += '<ul>'; inUl = true; }
        out += '<li>' + fmt(L.replace(/^\s*[-*+]\s+/, '')) + '</li>';
      }
      else if (/^\s*\d+\.\s+(.*)/.test(L)) {
        if (!inOl) { out += '<ol>'; inOl = true; }
        out += '<li>' + fmt(L.replace(/^\s*\d+\.\s+/, '')) + '</li>';
      }
      else if (L.trim() === '') out += '<br>';
      else out += '<p>' + fmt(L) + '</p>';
    }

    if (inUl) out += '</ul>';
    if (inOl) out += '</ol>';
    return out;
  }

  /** Inline formatting: bold, italic, strikethrough, code */
  function fmt(t) {
    t = t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    t = t.replace(/`([^`]+)`/g, '<code>$1</code>');
    t = t.replace(/\*\*\*(.+?)\*\*\*/g, '<strong><em>$1</em></strong>');
    t = t.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
    t = t.replace(/\*(.+?)\*/g, '<em>$1</em>');
    t = t.replace(/~~(.+?)~~/g, '<del>$1</del>');
    return t;
  }

  // =========================================================
  // HTML → Markdown
  // =========================================================
  function htmlToMarkdown(html) {
    var div = document.createElement('div');
    div.innerHTML = html;
    var md = walk(div);
    md = md.replace(/\u00A0/g, ' ');       // non-breaking space → space
    md = md.replace(/[ \t]+$/gm, '');       // trim trailing whitespace per line
    md = md.replace(/\n{3,}/g, '\n\n');     // collapse 3+ newlines
    return md.trim();
  }

  function walk(node) {
    var out = '';
    for (var c = 0; c < node.childNodes.length; c++) {
      var ch = node.childNodes[c];
      if (ch.nodeType === Node.TEXT_NODE) {
        out += ch.textContent;
      } else if (ch.nodeType === Node.ELEMENT_NODE) {
        var tag = ch.tagName.toLowerCase();
        var inner = walk(ch);
        switch (tag) {
          case 'h1': out += '# ' + inner.trim() + '\n'; break;
          case 'h2': out += '## ' + inner.trim() + '\n'; break;
          case 'h3': out += '### ' + inner.trim() + '\n'; break;
          case 'p':  out += inner + '\n'; break;
          case 'br': out += '\n'; break;
          case 'strong': case 'b': out += '**' + inner + '**'; break;
          case 'em': case 'i': out += '*' + inner + '*'; break;
          case 'del': case 's': case 'strike': out += '~~' + inner + '~~'; break;
          case 'code': out += '`' + inner + '`'; break;
          case 'blockquote': out += '> ' + inner.trim() + '\n'; break;
          case 'hr': out += '---\n'; break;
          case 'ul':
            for (var j = 0; j < ch.children.length; j++) {
              if (ch.children[j].tagName === 'LI') out += '- ' + walk(ch.children[j]).trim() + '\n';
            }
            break;
          case 'ol':
            var idx = 1;
            for (var j = 0; j < ch.children.length; j++) {
              if (ch.children[j].tagName === 'LI') { out += idx + '. ' + walk(ch.children[j]).trim() + '\n'; idx++; }
            }
            break;
          case 'li': out += inner; break;
          case 'div': out += inner + '\n'; break;
          default: out += inner; break;
        }
      }
    }
    return out;
  }

  // =========================================================
  // Mode toggle
  // =========================================================
  function enterMarkdownMode() {
    editor.innerHTML = mdToHtml(textarea.value);
    textarea.style.display = 'none';
    editor.style.display = 'block';
    isMarkdownMode = true;
    iconEye.style.display = 'none';
    iconPencil.style.display = 'block';
    toggleBtn.title = 'Switch to plain text';
    editor.focus();
    vscode.postMessage({ type: 'mode', mode: 'md' });
    scheduleSave();
  }

  function enterTextMode() {
    textarea.value = htmlToMarkdown(editor.innerHTML);
    editor.style.display = 'none';
    textarea.style.display = 'block';
    isMarkdownMode = false;
    iconPencil.style.display = 'none';
    iconEye.style.display = 'block';
    toggleBtn.title = 'Switch to Markdown view';
    hideToolbar();
    textarea.focus();
    vscode.postMessage({ type: 'mode', mode: 'text' });
    scheduleSave();
  }

  toggleBtn.addEventListener('click', function () {
    if (isMarkdownMode) enterTextMode();
    else enterMarkdownMode();
  });

  // =========================================================
  // Selection toolbar
  // =========================================================
  function showToolbar() {
    var sel = window.getSelection();
    if (!sel || sel.isCollapsed || !isMarkdownMode || !editor.contains(sel.anchorNode)) {
      hideToolbar();
      return;
    }
    var range = sel.getRangeAt(0);
    var rect = range.getBoundingClientRect();
    toolbar.classList.add('visible');

    var tbH = toolbar.offsetHeight;
    var tbW = toolbar.offsetWidth;
    var top = rect.top - tbH - 6;
    if (top < 2) top = rect.bottom + 6;
    var left = rect.left + (rect.width / 2) - (tbW / 2);
    left = Math.max(4, Math.min(left, window.innerWidth - tbW - 4));

    toolbar.style.top = top + 'px';
    toolbar.style.left = left + 'px';
  }

  function hideToolbar() {
    toolbar.classList.remove('visible');
  }

  document.addEventListener('selectionchange', function () {
    if (!isMarkdownMode) return;
    requestAnimationFrame(showToolbar);
  });

  // Prevent toolbar click from collapsing the selection
  toolbar.addEventListener('mousedown', function (e) { e.preventDefault(); });

  toolbar.addEventListener('click', function (e) {
    var btn = e.target.closest('.tb');
    if (!btn) return;
    var cmd = btn.dataset.cmd;
    var sel = window.getSelection();
    if (!sel || sel.isCollapsed) return;

    editor.focus();

    switch (cmd) {
      case 'bold':          document.execCommand('bold'); break;
      case 'italic':        document.execCommand('italic'); break;
      case 'strikethrough': document.execCommand('strikeThrough'); break;
      case 'h1':            document.execCommand('formatBlock', false, 'h1'); break;
      case 'h2':            document.execCommand('formatBlock', false, 'h2'); break;
      case 'h3':            document.execCommand('formatBlock', false, 'h3'); break;
      case 'ul':            document.execCommand('insertUnorderedList'); break;
      case 'ol':            document.execCommand('insertOrderedList'); break;
      case 'quote':         document.execCommand('formatBlock', false, 'blockquote'); break;
      case 'code':
        var text = sel.toString();
        document.execCommand('insertHTML', false,
          '<code>' + text.replace(/</g, '&lt;').replace(/>/g, '&gt;') + '</code>');
        break;
    }
    scheduleSave();
    setTimeout(hideToolbar, 100);
  });
})();
