export interface HighlightToken {
  text: string;
  className: string;
}

const escapeHtml = (str: string): string =>
  str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

const JS_KEYWORDS = new Set([
  'async', 'await', 'break', 'case', 'catch', 'class', 'const', 'continue',
  'debugger', 'default', 'delete', 'do', 'else', 'enum', 'export', 'extends',
  'finally', 'for', 'from', 'function', 'if', 'import', 'in', 'instanceof',
  'interface', 'let', 'new', 'of', 'return', 'static', 'super', 'switch',
  'this', 'throw', 'try', 'type', 'typeof', 'var', 'void', 'while', 'with',
  'yield', 'as', 'implements', 'private', 'protected', 'public', 'readonly',
]);

const PY_KEYWORDS = new Set([
  'and', 'as', 'assert', 'async', 'await', 'break', 'class', 'continue',
  'def', 'del', 'elif', 'else', 'except', 'finally', 'for', 'from', 'global',
  'if', 'import', 'in', 'is', 'lambda', 'nonlocal', 'not', 'or', 'pass',
  'raise', 'return', 'try', 'while', 'with', 'yield',
]);

const SQL_KEYWORDS = new Set([
  'select', 'from', 'where', 'insert', 'into', 'values', 'update', 'set',
  'delete', 'create', 'table', 'drop', 'alter', 'join', 'inner', 'left',
  'right', 'on', 'group', 'by', 'order', 'asc', 'desc', 'limit', 'as', 'and',
  'or', 'not', 'null', 'is', 'primary', 'key', 'distinct', 'having', 'union',
]);

const LITERALS = new Set(['true', 'false', 'null', 'undefined', 'True', 'False', 'None', 'NaN', 'Infinity']);

function highlightJson(code: string): string {
  const tokenRegex = /("(?:\\.|[^"\\])*")(\s*:)?|\b(true|false|null)\b|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/g;
  let result = '';
  let lastIndex = 0;

  for (const match of code.matchAll(tokenRegex)) {
    const index = match.index ?? 0;
    result += escapeHtml(code.slice(lastIndex, index));

    const [full, str, colon, literal] = match;
    if (str) {
      if (colon) {
        result += `<span class="text-sky-300">${escapeHtml(str)}</span>${escapeHtml(colon)}`;
      } else {
        result += `<span class="text-emerald-300">${escapeHtml(str)}</span>`;
      }
    } else if (literal) {
      result += `<span class="text-amber-300">${escapeHtml(full)}</span>`;
    } else {
      result += `<span class="text-orange-300">${escapeHtml(full)}</span>`;
    }

    lastIndex = index + full.length;
  }

  result += escapeHtml(code.slice(lastIndex));
  return result;
}

function highlightMarkup(code: string): string {
  const tokenRegex = /(<!--[\s\S]*?-->)|(<\/?[a-zA-Z][\w:-]*)|(\s[a-zA-Z_:-]+)(=)("[^"]*"|'[^']*')|(\/?>)/g;
  let result = '';
  let lastIndex = 0;

  for (const match of code.matchAll(tokenRegex)) {
    const index = match.index ?? 0;
    result += escapeHtml(code.slice(lastIndex, index));

    const [full, comment, tag, attr, eq, val, close] = match;
    if (comment) {
      result += `<span class="text-zinc-500 italic">${escapeHtml(comment)}</span>`;
    } else if (tag) {
      result += `<span class="text-rose-300">${escapeHtml(tag)}</span>`;
    } else if (attr) {
      result += `<span class="text-amber-200">${escapeHtml(attr)}</span>${escapeHtml(eq)}<span class="text-emerald-300">${escapeHtml(val)}</span>`;
    } else if (close) {
      result += `<span class="text-rose-300">${escapeHtml(close)}</span>`;
    }

    lastIndex = index + full.length;
  }

  result += escapeHtml(code.slice(lastIndex));
  return result;
}

function highlightCss(code: string): string {
  const tokenRegex = /(\/\*[\s\S]*?\*\/)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')|(#[0-9a-fA-F]{3,8}\b)|(\b\d+(?:\.\d+)?(?:px|rem|em|%|vh|vw|dvh|ms|s|deg|fr)?\b)|([a-zA-Z-]+)(?=\s*:)|([.#][a-zA-Z_-][\w-]*)/g;
  let result = '';
  let lastIndex = 0;

  for (const match of code.matchAll(tokenRegex)) {
    const index = match.index ?? 0;
    result += escapeHtml(code.slice(lastIndex, index));

    const [full, comment, str, hex, num, prop, selector] = match;
    if (comment) {
      result += `<span class="text-zinc-500 italic">${escapeHtml(comment)}</span>`;
    } else if (str) {
      result += `<span class="text-emerald-300">${escapeHtml(str)}</span>`;
    } else if (hex) {
      result += `<span class="text-orange-300">${escapeHtml(hex)}</span>`;
    } else if (num) {
      result += `<span class="text-amber-300">${escapeHtml(num)}</span>`;
    } else if (prop) {
      result += `<span class="text-sky-300">${escapeHtml(prop)}</span>`;
    } else if (selector) {
      result += `<span class="text-violet-300">${escapeHtml(selector)}</span>`;
    }

    lastIndex = index + full.length;
  }

  result += escapeHtml(code.slice(lastIndex));
  return result;
}

function highlightMarkdown(code: string): string {
  return code
    .split('\n')
    .map(line => {
      if (/^#{1,6}\s/.test(line)) {
        return `<span class="text-sky-300 font-semibold">${escapeHtml(line)}</span>`;
      }
      if (/^\s*([-*+]|\d+\.)\s/.test(line)) {
        return escapeHtml(line).replace(/^(\s*(?:[-*+]|\d+\.))/, '<span class="text-amber-300">$1</span>');
      }
      return escapeHtml(line)
        .replace(/(`[^`]+`)/g, '<span class="text-emerald-300">$1</span>')
        .replace(/(\*\*[^*]+\*\*)/g, '<span class="text-white font-semibold">$1</span>');
    })
    .join('\n');
}

function highlightScript(code: string, ext: string): string {
  const isPython = ext === 'py';
  const isShell = ext === 'sh' || ext === 'bash' || ext === 'yaml' || ext === 'yml' || ext === 'env';
  const isSql = ext === 'sql';

  const commentPattern = isSql
    ? /--[^\n]*|\/\*[\s\S]*?\*\//
    : isPython || isShell
    ? /#[^\n]*/
    : /\/\/[^\n]*|\/\*[\s\S]*?\*\//;

  const tokenRegex = new RegExp(
    `(${commentPattern.source})|("(?:\\\\.|[^"\\\\])*"|'(?:\\\\.|[^'\\\\])*'|\`(?:\\\\.|[^\`\\\\])*\`)|(\\b\\d+(?:\\.\\d+)?\\b)|(\\b[a-zA-Z_$][\\w$]*\\b)`,
    'g'
  );

  const kwSet = isPython ? PY_KEYWORDS : isSql ? SQL_KEYWORDS : JS_KEYWORDS;
  let result = '';
  let lastIndex = 0;

  for (const match of code.matchAll(tokenRegex)) {
    const index = match.index ?? 0;
    result += escapeHtml(code.slice(lastIndex, index));

    const [full, comment, str, num, ident] = match;
    if (comment) {
      result += `<span class="text-zinc-500 italic">${escapeHtml(comment)}</span>`;
    } else if (str) {
      result += `<span class="text-emerald-300">${escapeHtml(str)}</span>`;
    } else if (num) {
      result += `<span class="text-orange-300">${escapeHtml(num)}</span>`;
    } else if (ident) {
      const checkIdent = isSql ? ident.toLowerCase() : ident;
      if (kwSet.has(checkIdent)) {
        result += `<span class="text-violet-300">${escapeHtml(ident)}</span>`;
      } else if (LITERALS.has(ident)) {
        result += `<span class="text-amber-300">${escapeHtml(ident)}</span>`;
      } else {
        result += escapeHtml(ident);
      }
    }

    lastIndex = index + full.length;
  }

  result += escapeHtml(code.slice(lastIndex));
  return result;
}

export function highlightCodeToHtml(code: string, extension: string): string {
  const ext = extension.toLowerCase();
  if (!code) return '';

  if (ext === 'json') return highlightJson(code);
  if (['html', 'htm', 'xml', 'svg'].includes(ext)) return highlightMarkup(code);
  if (['css', 'scss', 'less'].includes(ext)) return highlightCss(code);
  if (['md', 'markdown'].includes(ext)) return highlightMarkdown(code);
  if (['js', 'mjs', 'cjs', 'jsx', 'ts', 'mts', 'tsx', 'py', 'sh', 'bash', 'sql', 'yaml', 'yml', 'env', 'go', 'rs', 'java', 'c', 'cpp', 'php'].includes(ext)) {
    return highlightScript(code, ext);
  }

  return escapeHtml(code);
}
