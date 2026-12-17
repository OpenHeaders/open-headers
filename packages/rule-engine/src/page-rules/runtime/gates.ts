/**
 * The page's one test of what a rule asks of a request and of its reply. The
 * conditions are compiled in core (`compilePageRequestGate`,
 * `compilePageReplyGate`); here they are only run.
 */

import type { PageHeaderTest, PageReplyGate, PageRequestGate } from '@openheaders/core/utils';

/** Takes the ABSOLUTE address and the method in capitals. */
export type RequestTest = (url: string, method: string) => boolean;

export function compileGate(gate: PageRequestGate): RequestTest {
  const regexes = gate.regexSources.map((source) => new RegExp(source, 'i'));
  return (url, method) =>
    (!gate.methods || gate.methods.includes(method)) &&
    !gate.excludedMethods?.includes(method) &&
    regexes.some((regex) => regex.test(url));
}

/** The address the network sees: `fetch('/api/x')` against the page's base. */
export function absoluteUrl(url: string): string {
  try {
    return new URL(url, document.baseURI).href;
  } catch {
    return url;
  }
}

/** The headers a page may always read from a cross-origin reply. */
const ALWAYS_READABLE = new Set([
  'cache-control',
  'content-language',
  'content-length',
  'content-type',
  'expires',
  'last-modified',
  'pragma',
]);

/**
 * Whether a reply carries what the rule asks of it. `header` reads one of its
 * headers. A cross-origin reply hides most from a page, and a rule that
 * excludes a hidden one stands down rather than guess.
 */
export function replyMatches(
  gate: PageReplyGate | undefined,
  url: string,
  header: (name: string) => string | null,
): boolean {
  if (!gate) return true;
  const carries = ({ name, valueSources, itemSource }: PageHeaderTest): boolean => {
    const value = header(name);
    if (value === null) return false;
    if (valueSources.length === 0) return true;
    const items = itemSource ? (value.match(new RegExp(itemSource, 'g')) ?? ['']) : [value];
    return valueSources.some((source) => items.some((item) => new RegExp(source, 'i').test(item.trim())));
  };
  const hidden = ({ name }: PageHeaderTest): boolean =>
    header(name) === null && !ALWAYS_READABLE.has(name.toLowerCase()) && isCrossOrigin(url);
  return (
    (gate.include.length === 0 || gate.include.some(carries)) &&
    !gate.exclude.some((test) => carries(test) || hidden(test))
  );
}

/** A reply the page may not look into, such as a `no-cors` one: none can be
 *  made in its place, and the page would not see what changed. */
export function isHidden(reply: Response): boolean {
  return reply.status === 0;
}

function isCrossOrigin(url: string): boolean {
  try {
    return new URL(url, document.baseURI).origin !== window.location.origin;
  } catch {
    return false;
  }
}
