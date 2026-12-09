/**
 * Shared MIME-type classification used by every body-rendering surface —
 * the panel's response/payload viewers and the workbench's body editors
 * both answer "what language should Monaco highlight as?" from here so
 * a body can never color differently across surfaces.
 */

export type BodyLanguage = 'json' | 'css' | 'javascript' | 'html';

/** What a body is laid out AS when it is formatted for reading. */
export type BodyReadingKind = 'json' | 'ndjson' | 'xml' | 'html' | 'css' | 'javascript';

/** The grammar each kind is highlighted with. */
export const READING_GRAMMAR: Record<BodyReadingKind, 'json' | 'xml' | 'html' | 'css' | 'javascript'> = {
  json: 'json',
  ndjson: 'json',
  xml: 'xml',
  html: 'html',
  css: 'css',
  javascript: 'javascript',
};

function isJsonMime(mime: string): boolean {
  return /\bjson\b/i.test(mime);
}

/** One JSON record per line: ndjson, JSON Lines, and RFC 7464 sequences. */
function isRecordsMime(mime: string): boolean {
  return /ndjson|jsonl|json-seq/i.test(mime);
}

function isXmlMime(mime: string): boolean {
  return /\b(xml|xhtml)\b/i.test(mime);
}

function isCssMime(mime: string): boolean {
  return /\bcss\b/i.test(mime);
}

function isJsMime(mime: string): boolean {
  return /\b(javascript|ecmascript)\b/i.test(mime);
}

function isHtmlMime(mime: string): boolean {
  return /\bhtml\b/i.test(mime);
}

/** `mime` looks like text (either text/*, JSON, or XML variants). */
export function isTextMime(mime: string): boolean {
  return /^text\//i.test(mime) || isJsonMime(mime) || isXmlMime(mime);
}

/** Map a MIME to the Monaco language we should drive the viewer with. */
export function detectLanguage(mime: string): BodyLanguage | null {
  if (isJsonMime(mime)) return 'json';
  if (isCssMime(mime)) return 'css';
  if (isJsMime(mime)) return 'javascript';
  if (isHtmlMime(mime) || isXmlMime(mime)) return 'html';
  return null;
}

/**
 * What a body of this MIME is laid out as for reading; `null` for one
 * with no layout of its own (plain text, a form, a multipart body). XML is
 * its own kind here — a feed, a SOAP envelope, an SVG — and XHTML is XML.
 */
export function readingKindOf(mime: string): BodyReadingKind | null {
  if (isRecordsMime(mime)) return 'ndjson';
  if (isJsonMime(mime)) return 'json';
  if (isCssMime(mime)) return 'css';
  if (isJsMime(mime)) return 'javascript';
  if (isHtmlMime(mime)) return 'html';
  if (isXmlMime(mime)) return 'xml';
  return null;
}
