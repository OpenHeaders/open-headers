/**
 * when-source — a "when" row's `of`, as the editor shows it: a pick of
 * which value of the call is read, and the name it is read by. The row
 * stores one text, as the file writes it (`headers.X-Client`,
 * `body.apiKey`); the editor splits it here and joins it back, so
 * nobody has to know the spelling.
 *
 * The split is the editor's, more lenient than the call's own reader:
 * a name still being written (`headers.`) is a header with no name yet.
 */

export const WHEN_SOURCES = ['method', 'path', 'path-value', 'query', 'header', 'body', 'body-value'] as const;

export type WhenSource = (typeof WHEN_SOURCES)[number];

export interface WhenOf {
  source: WhenSource;
  /** What the value is read by: a name, or a path inside a JSON body. Empty for a source that has none. */
  name: string;
}

const PREFIX: Partial<Record<WhenSource, string>> = {
  'path-value': 'path.',
  query: 'query.',
  header: 'headers.',
  'body-value': 'body.',
};

/** Whether a source is read by a name. */
export function whenSourceTakesName(source: WhenSource): boolean {
  return PREFIX[source] !== undefined;
}

/** Read a row's `of`, or `null` where it names no value of the call. */
export function splitWhenOf(of: string): WhenOf | null {
  if (of === 'method' || of === 'path' || of === 'body') return { source: of, name: '' };
  // A body that is a list at its root is read as `body[0].id`.
  if (of.startsWith('body[')) return { source: 'body-value', name: of.slice('body'.length) };
  for (const source of WHEN_SOURCES) {
    const prefix = PREFIX[source];
    if (prefix !== undefined && of.startsWith(prefix)) return { source, name: of.slice(prefix.length) };
  }
  return null;
}

export function joinWhenOf({ source, name }: WhenOf): string {
  const prefix = PREFIX[source];
  if (prefix === undefined) return source;
  return source === 'body-value' && name.startsWith('[') ? `body${name}` : `${prefix}${name}`;
}
