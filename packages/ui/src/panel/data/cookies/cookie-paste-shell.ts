/**
 * The words of a pasted command line — pure. A command is copied in
 * the quoting of the shell it was meant for, and a word is only what
 * that shell would hand the program:
 *
 *  - a POSIX shell quotes with `'…'` (nothing inside is special),
 *    `"…"` (a backslash escapes a quote, a backslash, `$` and a
 *    backtick) and `$'…'` (escapes as a string literal has them), and
 *    carries a line on with a trailing backslash;
 *  - the Windows prompt quotes with `"…"` alone, escapes with a caret
 *    — a copied command carets its own quotes, which is how the two
 *    are told apart — and carries a line on with a trailing caret.
 *
 * Quoted and bare runs that touch are one word.
 */

import { readString } from './cookie-paste-literal';

/** A careted quote — only a command written for the Windows prompt has one. */
const CARETED_QUOTE = /\^"/;
const CARET = /\^(\r?\n|[\s\S])/g;
/** What a backslash escapes inside a POSIX double quote. */
const DOUBLE_QUOTE_ESCAPES = '"\\$`';

/** A command for the Windows prompt as the program's own reading takes
 *  it: each caret gone, the character after it kept, a careted line
 *  break dropped. */
function withoutCarets(text: string): string {
  return text.replace(CARET, (_, next: string) => (next.endsWith('\n') ? '' : next));
}

/** The text of a double-quoted run that opens at `at`, and the index
 *  past it — to the end of the text when it never closes. */
function readDoubleQuoted(text: string, at: number, escapes: string): { value: string; end: number } {
  let value = '';
  let i = at + 1;
  while (i < text.length && text[i] !== '"') {
    const next = text[i + 1];
    if (text[i] !== '\\' || next === undefined) {
      value += text[i];
      i++;
    } else if (next === '\n') {
      i += 2;
    } else {
      value += escapes.includes(next) ? next : `\\${next}`;
      i += 2;
    }
  }
  return { value, end: i + 1 };
}

function readWords(text: string, posix: boolean): string[] {
  const words: string[] = [];
  let word: string | null = null;
  let i = 0;
  while (i < text.length) {
    const char = text[i];
    const next = text[i + 1];
    if (/\s/.test(char)) {
      if (word !== null) words.push(word);
      word = null;
      i++;
    } else if (char === '"') {
      const quoted = readDoubleQuoted(text, i, posix ? DOUBLE_QUOTE_ESCAPES : '"');
      word = (word ?? '') + quoted.value;
      i = quoted.end;
    } else if (posix && char === "'") {
      const close = text.indexOf("'", i + 1);
      const end = close === -1 ? text.length : close;
      word = (word ?? '') + text.slice(i + 1, end);
      i = end + 1;
    } else if (posix && char === '$' && next === "'") {
      const quoted = readString(text, i + 1);
      word = (word ?? '') + (quoted?.value ?? '$');
      i = quoted?.end ?? i + 1;
    } else if (posix && char === '\\' && next !== undefined) {
      if (next !== '\n' && next !== '\r') word = (word ?? '') + next;
      i += 2;
    } else {
      word = (word ?? '') + char;
      i++;
    }
  }
  if (word !== null) words.push(word);
  return words;
}

/** The words of a command line, in the quoting it was copied in. */
export function readShellWords(text: string): string[] {
  return CARETED_QUOTE.test(text) ? readWords(withoutCarets(text), false) : readWords(text, true);
}
