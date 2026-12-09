/**
 * Laying a body out for READING — the one formatter behind every
 * read-only body view of the Network panel (Response, Payload, the two
 * sides of a split and of a diff).
 *
 * Each kind of text has one way to be laid out:
 *
 *   - JSON is re-spaced by its tokens and nothing else, as the override
 *     editors lay it out: one member per line at every depth, and every
 *     number, escape and duplicate key as it was sent. A byte order mark
 *     and an XSSI guard (`)]}'`, `while(1);`, `for(;;);`, `{}&&`) stay in
 *     front of the body they protect. A body that is one record per line
 *     is laid out record by record, whether its type says so or only its
 *     shape does (a stream served as plain JSON).
 *   - XML goes through the XML formatter, which indents between elements
 *     and leaves the text inside one as it was sent.
 *   - HTML, CSS and JavaScript go through their Prettier parsers, loaded
 *     on first use.
 *
 * Every path fails open: `null` means "shown as sent" — nothing here to
 * format, a body cut mid-way, text that is not this kind after all, or a
 * body past the size the formatter is run on. The caller draws the wire
 * text and says so.
 */

import type { BodyReadingKind } from '../mime';
import { DEFAULT_BODY_INDENT, formatTokens } from './reformat';
import { type JsonishToken, MAX_TOKENIZE_LENGTH, tokenizeJsonish } from './tokenize';

export type TokenReadingKind = 'json' | 'ndjson';
export type CodeReadingKind = Exclude<BodyReadingKind, TokenReadingKind>;

/** Prettier runs on the main thread, about a second per million
 *  characters: past this a body is shown as sent. */
export const READING_CODE_CAP_CHARS = 1_000_000;

const BYTE_ORDER_MARK = '﻿';
const RECORD_SEPARATOR = '\u001E';
const XSSI_GUARD = /^(?:\)\]\}'?,?|while\s*\(\s*(?:1|true)\s*\)\s*;?|for\s*\(\s*;\s*;\s*\)\s*;?|\{\}\s*&&)\s*/;
/** A tag, a comment, a doctype or a processing instruction opens somewhere. */
const MARKUP = /<[a-zA-Z!?/]/;

export function isTokenReadingKind(kind: BodyReadingKind): kind is TokenReadingKind {
  return kind === 'json' || kind === 'ndjson';
}

/** Two values side by side have only the space between them to tell them
 *  apart: such a stream is not re-spaced. */
function standsApart(tokens: readonly JsonishToken[]): boolean {
  for (let i = 1; i < tokens.length; i++) {
    if (tokens[i].kind !== 'punct' && tokens[i - 1].kind !== 'punct') return false;
  }
  return true;
}

function formatContainer(text: string): string | null {
  const tokens = tokenizeJsonish(text);
  if (tokens === null || !standsApart(tokens)) return null;
  return formatTokens(tokens, DEFAULT_BODY_INDENT);
}

/**
 * One record per line: each line is laid out as its own body, blocks back
 * to back; blank lines separate nothing and drop. Every line must be a
 * record — the last may be cut, as a stream stopped mid-record is — and
 * there must be at least `atLeast` of them.
 */
function formatRecords(text: string, atLeast: number): string | null {
  const lines = text.split('\n').filter((line) => line.trim() !== '');
  if (lines.length < atLeast) return null;
  const out: string[] = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    // RFC 7464 frames each record with a leading separator byte: it stays.
    const framed = line.startsWith(RECORD_SEPARATOR);
    const formatted = formatContainer(framed ? line.slice(1) : line);
    if (formatted === null) {
      if (i !== lines.length - 1 || i === 0) return null;
      out.push(line.replace(/\r$/, ''));
      continue;
    }
    out.push(framed ? RECORD_SEPARATOR + formatted : formatted);
  }
  return out.join('\n');
}

/** JSON and line-delimited JSON, re-spaced by tokens alone. Synchronous and linear. */
export function formatJsonForReading(text: string, kind: TokenReadingKind): string | null {
  if (text.length === 0 || text.length > MAX_TOKENIZE_LENGTH) return null;
  const mark = text.startsWith(BYTE_ORDER_MARK) ? BYTE_ORDER_MARK : '';
  const body = mark === '' ? text : text.slice(1);
  if (kind === 'ndjson') {
    const records = formatRecords(body, 1);
    return records === null ? null : mark + records;
  }
  const whole = formatContainer(body);
  if (whole !== null) return mark + whole;
  const guard = XSSI_GUARD.exec(body);
  if (guard !== null) {
    const guarded = formatContainer(body.slice(guard[0].length));
    if (guarded !== null) return `${mark}${guard[0].trimEnd()}\n${guarded}`;
  }
  const records = formatRecords(body, 2);
  return records === null ? null : mark + records;
}

async function runPrettier(text: string, kind: CodeReadingKind): Promise<string> {
  const { format } = await import('prettier/standalone');
  const layout = { printWidth: 80, tabWidth: 2 };
  switch (kind) {
    case 'javascript': {
      const [babel, estree] = await Promise.all([import('prettier/plugins/babel'), import('prettier/plugins/estree')]);
      return format(text, { ...layout, parser: 'babel', plugins: [babel.default ?? babel, estree.default ?? estree] });
    }
    case 'css': {
      const postcss = await import('prettier/plugins/postcss');
      return format(text, { ...layout, parser: 'css', plugins: [postcss.default ?? postcss] });
    }
    case 'html': {
      const html = await import('prettier/plugins/html');
      return format(text, { ...layout, parser: 'html', plugins: [html.default ?? html] });
    }
    case 'xml': {
      const xml = await import('@prettier/plugin-xml');
      return format(text, { ...layout, parser: 'xml', plugins: [xml.default], xmlWhitespaceSensitivity: 'preserve' });
    }
  }
}

/** Markup and code, through Prettier. Asynchronous; never rejects. */
export async function formatCodeForReading(text: string, kind: CodeReadingKind): Promise<string | null> {
  if (text.length === 0 || text.length > READING_CODE_CAP_CHARS) return null;
  // The markup parsers take any text and reflow it as prose.
  if ((kind === 'xml' || kind === 'html') && !MARKUP.test(text)) return null;
  try {
    return await runPrettier(text, kind);
  } catch {
    return null;
  }
}

/** Either path, for a caller that waits anyway (both sides of a diff). */
export function formatForReading(text: string, kind: BodyReadingKind): Promise<string | null> {
  if (isTokenReadingKind(kind)) return Promise.resolve(formatJsonForReading(text, kind));
  return formatCodeForReading(text, kind);
}
