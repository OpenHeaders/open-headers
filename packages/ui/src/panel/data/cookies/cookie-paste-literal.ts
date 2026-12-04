/**
 * Reading the literal values written in pasted code — pure, and NEVER
 * an evaluation: text is scanned, nothing is run.
 *
 * A value is read as a literal when it is one as written — a string, a
 * number, `true` / `false` / `null`, an array or an object of those,
 * string literals joined by `+`. Anything else (a variable, a call, a
 * template with `${…}`) is an `expression`: its extent is found so the
 * values around it still read, and it is never looked into.
 *
 * The syntax is what a console takes AND what it prints: unquoted keys,
 * any quote, trailing commas, comments — and the curly quotes a chat or
 * a document turns straight ones into.
 *
 * The scan passes over a text once: what could not be read as a literal
 * is skipped from where the reading stopped, never from where it began,
 * so a large or a hostile paste costs its length and no more.
 */

export type Literal =
  | { kind: 'string'; value: string }
  | { kind: 'number'; value: number }
  | { kind: 'boolean'; value: boolean }
  | { kind: 'null' }
  | { kind: 'array'; items: Literal[] }
  | { kind: 'object'; entries: LiteralEntry[] }
  | { kind: 'expression' };

export interface LiteralEntry {
  key: string;
  value: Literal;
  /** The entry as written — `key: value`. */
  source: string;
}

/** A read value and the index just past it. */
export interface Read<T> {
  value: T;
  end: number;
}

/** A bracket or a quote that never closes — nothing past it can be
 *  told apart, so the whole reading stops. */
class Unclosed extends Error {}

const MAX_DEPTH = 32;
const CLOSING_QUOTES: Record<string, string> = { '"': '"', "'": "'", '`': '`', '“': '”“', '‘': '’‘' };
const SIMPLE_ESCAPES: Record<string, string> = { n: '\n', t: '\t', r: '\r', b: '\b', f: '\f', v: '\v', 0: '\0' };
const NUMBER = /-?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/y;
const WORD = /[A-Za-z_$][\w$]*/y;
const WORD_VALUES = new Map<string, Literal>([
  ['true', { kind: 'boolean', value: true }],
  ['false', { kind: 'boolean', value: false }],
  ['null', { kind: 'null' }],
  ['undefined', { kind: 'null' }],
]);
const EXPRESSION: Literal = { kind: 'expression' };
const VALUE_END = new Set([',', ')', ']', '}', ';']);
const OPENERS = new Set(['(', '[', '{']);
const CLOSERS = new Set([')', ']', '}']);
/** A line that starts with one of these carries on the expression above. */
const CONTINUES_LINE = /[.([+\-*/%?:=<>&|^`]/;
/** A line that ends on one of these is carried on by the line below. */
const LEAVES_OPEN = /[.([{+\-*/%?:=<>&|^,!~]/;

export function isQuote(char: string | undefined): boolean {
  return char !== undefined && char in CLOSING_QUOTES;
}

/** The index of the first character at or after `at` that is neither
 *  whitespace nor inside a comment. */
export function skipBlank(text: string, at: number): number {
  let i = at;
  while (i < text.length) {
    const char = text[i];
    if (char === '/' && text[i + 1] === '/') {
      const eol = text.indexOf('\n', i);
      i = eol === -1 ? text.length : eol;
    } else if (char === '/' && text[i + 1] === '*') {
      const close = text.indexOf('*/', i + 2);
      i = close === -1 ? text.length : close + 2;
    } else if (/\s/.test(char)) {
      i++;
    } else {
      break;
    }
  }
  return i;
}

function readEscape(text: string, at: number): Read<string> {
  const char = text[at];
  if (char === 'x') {
    const hex = /^[0-9a-fA-F]{2}/.exec(text.slice(at + 1, at + 3));
    if (hex) return { value: String.fromCharCode(Number.parseInt(hex[0], 16)), end: at + 3 };
  }
  if (char === 'u') {
    const braced = /^\{([0-9a-fA-F]{1,6})\}/.exec(text.slice(at + 1, at + 9));
    if (braced && Number.parseInt(braced[1], 16) <= 0x10ffff) {
      return { value: String.fromCodePoint(Number.parseInt(braced[1], 16)), end: at + 1 + braced[0].length };
    }
    const hex = /^[0-9a-fA-F]{4}/.exec(text.slice(at + 1, at + 5));
    if (hex) return { value: String.fromCharCode(Number.parseInt(hex[0], 16)), end: at + 5 };
  }
  if (char === '\r' && text[at + 1] === '\n') return { value: '', end: at + 2 };
  if (char === '\n' || char === '\r') return { value: '', end: at + 1 };
  return { value: SIMPLE_ESCAPES[char] ?? char, end: at + 1 };
}

/**
 * The string literal that opens at `at`, its own escapes undone. `null`
 * when no literal opens there, it never closes, or it is a template
 * that interpolates — that one is an expression, not a text.
 */
export function readString(text: string, at: number): Read<string> | null {
  const open = text[at];
  if (!isQuote(open)) return null;
  const closing = CLOSING_QUOTES[open];
  const chunks: string[] = [];
  let from = at + 1;
  let i = from;
  while (i < text.length) {
    const char = text[i];
    if (closing.includes(char)) {
      chunks.push(text.slice(from, i));
      return { value: chunks.join(''), end: i + 1 };
    }
    if (open === '`' ? char === '$' && text[i + 1] === '{' : char === '\n' || char === '\r') return null;
    if (char !== '\\' || i + 1 >= text.length) {
      i++;
      continue;
    }
    const escaped = readEscape(text, i + 1);
    chunks.push(text.slice(from, i), escaped.value);
    i = escaped.end;
    from = i;
  }
  return null;
}

/** The index just past the quoted text that opens at `at`, whatever it
 *  holds — `null` when it never closes. */
export function skipQuoted(text: string, at: number): number | null {
  const open = text[at];
  const closing = CLOSING_QUOTES[open];
  for (let i = at + 1; i < text.length; i++) {
    const char = text[i];
    if (char === '\\') i++;
    else if (closing.includes(char)) return i + 1;
    else if (open !== '`' && (char === '\n' || char === '\r')) return null;
  }
  return null;
}

function skipQuotedOrStop(text: string, at: number): number {
  const end = skipQuoted(text, at);
  if (end === null) throw new Unclosed();
  return end;
}

/** Whether a line break lies between two indexes. */
function breaksLine(text: string, from: number, to: number): boolean {
  for (let i = from; i < to; i++) {
    if (text[i] === '\n') return true;
  }
  return false;
}

/**
 * Whether the value that stops at `end` is over there: the text ends,
 * a separator or a closer follows, or the next line starts something
 * new. Anything else carries the value on, so it is no literal.
 */
function endsValue(text: string, end: number): boolean {
  const next = skipBlank(text, end);
  if (next >= text.length || VALUE_END.has(text[next])) return true;
  return breaksLine(text, end, next) && !CONTINUES_LINE.test(text[next]);
}

/**
 * The index where the expression running through `at` ends — at the
 * separator or closer that ends it, or at the end of the line it ends
 * on. `begun` says part of the expression lies before `at`.
 */
function skipExpression(text: string, at: number, begun: boolean): number {
  let depth = 0;
  let last = begun ? 'x' : '';
  let i = at;
  while (i < text.length) {
    const blank = skipBlank(text, i);
    if (blank > i) {
      const lineEnds = depth === 0 && last !== '' && !LEAVES_OPEN.test(last) && breaksLine(text, i, blank);
      if (lineEnds && (blank >= text.length || !CONTINUES_LINE.test(text[blank]))) return i;
      i = blank;
      continue;
    }
    const char = text[i];
    if (isQuote(char)) {
      i = skipQuotedOrStop(text, i);
    } else if (depth === 0 && VALUE_END.has(char)) {
      return i;
    } else {
      if (OPENERS.has(char)) depth++;
      else if (CLOSERS.has(char)) depth--;
      i++;
    }
    last = char;
  }
  if (depth > 0) throw new Unclosed();
  return text.length;
}

/** The index just past the closer of a bracket opened before `at`. */
function skipToCloser(text: string, at: number): number {
  let depth = 1;
  let i = at;
  while (i < text.length) {
    const blank = skipBlank(text, i);
    if (blank > i) {
      i = blank;
      continue;
    }
    const char = text[i];
    if (isQuote(char)) {
      i = skipQuotedOrStop(text, i);
      continue;
    }
    if (OPENERS.has(char)) depth++;
    else if (CLOSERS.has(char) && --depth === 0) return i + 1;
    i++;
  }
  throw new Unclosed();
}

/**
 * Values up to the closer that ends their list, separated by commas.
 * The value is `null` when the list is not one of values as written —
 * its end is still the index past its closer.
 */
function readList(text: string, at: number, close: string, depth: number): Read<Literal[] | null> {
  const items: Literal[] = [];
  let i = skipBlank(text, at);
  while (i < text.length) {
    if (text[i] === close) return { value: items, end: i + 1 };
    const item = readValue(text, i, depth);
    if (item === null) break;
    items.push(item.value);
    i = skipBlank(text, item.end);
    if (text[i] === ',') i = skipBlank(text, i + 1);
    else if (text[i] !== close) break;
  }
  return { value: null, end: skipToCloser(text, i) };
}

function readKey(text: string, at: number): Read<string> | null {
  const quoted = readString(text, at);
  if (quoted !== null) return quoted;
  for (const pattern of [WORD, NUMBER]) {
    pattern.lastIndex = at;
    const match = pattern.exec(text);
    if (match !== null) return { value: match[0], end: pattern.lastIndex };
  }
  return null;
}

/** An object whose every entry is written `key: value` — a shorthand
 *  or a spread makes it an expression. */
function readObject(text: string, at: number, depth: number): Read<Literal> {
  const entries: LiteralEntry[] = [];
  let i = skipBlank(text, at + 1);
  while (i < text.length) {
    if (text[i] === '}') return { value: { kind: 'object', entries }, end: i + 1 };
    const key = readKey(text, i);
    const colon = key === null ? i : skipBlank(text, key.end);
    if (key === null || text[colon] !== ':') break;
    const value = readValue(text, colon + 1, depth);
    if (value === null) break;
    entries.push({ key: key.value, value: value.value, source: text.slice(i, value.end).trim() });
    i = skipBlank(text, value.end);
    if (text[i] === ',') i = skipBlank(text, i + 1);
    else if (text[i] !== '}') break;
  }
  return { value: EXPRESSION, end: skipToCloser(text, i) };
}

function readOperand(text: string, at: number, depth: number): Read<Literal> | null {
  if (depth > MAX_DEPTH) return null;
  const char = text[at];
  if (isQuote(char)) {
    const string = readString(text, at);
    return string === null ? null : { value: { kind: 'string', value: string.value }, end: string.end };
  }
  if (char === '{') return readObject(text, at, depth + 1);
  if (char === '[') {
    const list = readList(text, at + 1, ']', depth + 1);
    return { value: list.value === null ? EXPRESSION : { kind: 'array', items: list.value }, end: list.end };
  }
  NUMBER.lastIndex = at;
  const number = NUMBER.exec(text);
  if (number !== null) return { value: { kind: 'number', value: Number(number[0]) }, end: NUMBER.lastIndex };
  WORD.lastIndex = at;
  const word = WORD.exec(text);
  const named = word === null ? undefined : WORD_VALUES.get(word[0]);
  return named === undefined ? null : { value: named, end: WORD.lastIndex };
}

/** An operand and every string joined to it by `+` — an expression, up
 *  to where the reading stopped, once something else is joined. */
function readJoined(text: string, at: number, depth: number): Read<Literal> | null {
  let read = readOperand(text, at, depth);
  while (read !== null) {
    const plus = skipBlank(text, read.end);
    if (text[plus] !== '+') break;
    const right = readOperand(text, skipBlank(text, plus + 1), depth);
    if (right === null || read.value.kind !== 'string' || right.value.kind !== 'string') {
      return { value: EXPRESSION, end: right?.end ?? read.end };
    }
    read = { value: { kind: 'string', value: read.value.value + right.value.value }, end: right.end };
  }
  return read;
}

/** The value at `at` — `null` when nothing is written there. */
function readValue(text: string, at: number, depth: number): Read<Literal> | null {
  const start = skipBlank(text, at);
  const read = readJoined(text, start, depth);
  if (read !== null && endsValue(text, read.end)) return read;
  const end = skipExpression(text, read?.end ?? start, read !== null);
  return end === start ? null : { value: EXPRESSION, end };
}

function unlessUnclosed<T>(read: () => T | null): T | null {
  try {
    return read();
  } catch (error) {
    if (error instanceof Unclosed) return null;
    throw error;
  }
}

/**
 * The value written at `at`. An `expression` when it is not a literal;
 * `null` when no value can be told apart there at all.
 */
export function readLiteral(text: string, at: number): Read<Literal> | null {
  return unlessUnclosed(() => readValue(text, at, 0));
}

/**
 * The array or object that runs from `at` to the end of the text —
 * `null` when what stands there is not one such value written out, or
 * anything but a closing `;` follows it.
 */
export function readWholeValue(text: string, at = 0): Literal | null {
  const start = skipBlank(text, at);
  if (text[start] !== '[' && text[start] !== '{') return null;
  const read = readLiteral(text, start);
  if (read === null || read.value.kind === 'expression') return null;
  const end = skipBlank(text, read.end);
  const over = text[end] === ';' ? skipBlank(text, end + 1) : end;
  return over === text.length ? read.value : null;
}

/** The arguments of a call, read from just past its `(` — `null` when
 *  they are not values as written, or the call never closes. */
export function readArguments(text: string, at: number): Read<Literal[]> | null {
  return unlessUnclosed(() => {
    const { value, end } = readList(text, at, ')', 0);
    return value === null ? null : { value, end };
  });
}
