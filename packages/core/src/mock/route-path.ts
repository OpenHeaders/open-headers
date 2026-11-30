/**
 * A mock route's path, read into segments.
 *
 * The grammar is the request URL's own (`utils/url.ts`): a segment that
 * starts with `:` and an identifier takes a path value, with whatever
 * follows the identifier kept as a literal suffix (`/:id.json`); every
 * other segment is a literal. A route path starts with `/`, names no
 * query or fragment, and is never a template. One trailing `/` is not a
 * segment: `/notes/` and `/notes` are the same path, on a route and on
 * a call. A call's segments are percent-decoded before a route's are
 * held against them, so a route writes a literal as it reads, decoded.
 */

import { pathParamOfSegment } from '../utils/url';

export type RouteSegment = { kind: 'literal'; text: string } | { kind: 'value'; name: string; suffix: string };

/** The segments of a path, without the one trailing `/`. `/` has none. */
function splitSegments(path: string): string[] {
  const trimmed = path.length > 1 && path.endsWith('/') ? path.slice(0, -1) : path;
  return trimmed === '/' ? [] : trimmed.slice(1).split('/');
}

/** A route path's segments, or `null` when the text is not a route path. */
export function parseRoutePath(path: string): RouteSegment[] | null {
  if (!path.startsWith('/') || /[?#\s]/.test(path) || path.includes('{{')) return null;
  const segments: RouteSegment[] = [];
  for (const text of splitSegments(path)) {
    if (text === '') return null;
    const value = pathParamOfSegment(text);
    segments.push(value === null ? { kind: 'literal', text } : { kind: 'value', ...value });
  }
  return segments;
}

/**
 * The segments of the path a call came in on, each percent-decoded — a
 * segment that does not decode is kept as it came. `null` when the path
 * does not start with `/` or holds an empty segment.
 */
export function callPathSegments(path: string): string[] | null {
  if (!path.startsWith('/')) return null;
  const segments: string[] = [];
  for (const raw of splitSegments(path)) {
    if (raw === '') return null;
    segments.push(decodeSegment(raw));
  }
  return segments;
}

function decodeSegment(raw: string): string {
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}
