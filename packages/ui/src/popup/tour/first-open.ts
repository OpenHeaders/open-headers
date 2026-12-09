/**
 * The mark of a first open. The host's pre-mount script reads the
 * stored "tour finished" flag while the page's HTML is parsed and, where
 * it is not set, leaves this attribute on the document — so the tour is
 * part of the first frame, and the popup's stylesheet gives the window a
 * dialog's height from the start instead of growing it a moment later.
 * Where no script left it, the tour asks storage itself and comes up
 * when the answer does.
 */

const MARK = 'data-oh-first-open';

export function isFirstOpenMarked(): boolean {
  return document.documentElement.hasAttribute(MARK);
}

export function clearFirstOpenMark(): void {
  document.documentElement.removeAttribute(MARK);
}
