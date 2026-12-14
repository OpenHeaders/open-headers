/**
 * The plain value a YAML or JSON text writes under one key of its root —
 * read off the text, with no parse of the document: a version
 * declaration is asked of every spec a list shows, and of a text that
 * is still being typed.
 *
 * A JSON text is walked to the key at its root object's own depth; the
 * walk ends at the key, which a document writes first. A YAML text is
 * read by the line that starts with the key: in a root written in block
 * style a line that starts at the margin is the root's own. Not read: a
 * YAML root written in flow style (`{openapi: 3.1.0}`), and a key
 * written with an escape.
 */

const BYTE_ORDER_MARK = 0xfeff;

function skipSpace(text: string, from: number): number {
  let at = from;
  while (at < text.length && /\s/.test(text[at])) at += 1;
  return at;
}

/** The index of the quote that closes the string opened at `open`; -1 for a string the text does not close. */
function jsonStringEnd(text: string, open: number): number {
  for (let at = open + 1; at < text.length; at += 1) {
    if (text[at] === '\\') at += 1;
    else if (text[at] === '"') return at;
  }
  return -1;
}

const JSON_NUMBER = /-?\d[\d.eE+-]*/y;

function jsonPlainValue(text: string, at: number): string | null {
  if (text[at] === '"') {
    const end = jsonStringEnd(text, at);
    return end === -1 ? null : text.slice(at + 1, end);
  }
  JSON_NUMBER.lastIndex = at;
  return JSON_NUMBER.exec(text)?.[0] ?? null;
}

function jsonRootMember(text: string, open: number, key: string): string | null {
  let depth = 0;
  let at = open;
  while (at < text.length) {
    const char = text[at];
    if (char === '"') {
      const end = jsonStringEnd(text, at);
      if (end === -1) return null;
      if (depth === 1 && text.slice(at + 1, end) === key) {
        const colon = skipSpace(text, end + 1);
        if (text[colon] === ':') return jsonPlainValue(text, skipSpace(text, colon + 1));
      }
      at = end + 1;
      continue;
    }
    if (char === '{' || char === '[') depth += 1;
    else if (char === '}' || char === ']') depth -= 1;
    at += 1;
  }
  return null;
}

function yamlKeyLine(key: string): RegExp {
  return new RegExp(`^(['"]?)${key}\\1[ \\t]*:(?:[ \\t]+(.*))?$`, 'm');
}

/** A plain scalar ends where a comment starts; a quoted one at its quote. */
function yamlPlainValue(written: string): string | null {
  const quote = written[0];
  if (quote === '"' || quote === "'") {
    const end = written.indexOf(quote, 1);
    return end === -1 ? null : written.slice(1, end);
  }
  const value = written.replace(/\s+#.*$/, '').trim();
  return value === '' || value.startsWith('#') ? null : value;
}

export type RootMemberReader = (text: string) => string | null;

/** A reader of the plain value under `key` at a text's root; null where the text writes none there. */
export function rootMemberReader(key: string): RootMemberReader {
  const line = yamlKeyLine(key);
  return (source) => {
    const text = source.charCodeAt(0) === BYTE_ORDER_MARK ? source.slice(1) : source;
    const start = skipSpace(text, 0);
    if (text[start] === '{') return jsonRootMember(text, start, key);
    const written = line.exec(text)?.[2];
    return written === undefined ? null : yamlPlainValue(written);
  };
}
