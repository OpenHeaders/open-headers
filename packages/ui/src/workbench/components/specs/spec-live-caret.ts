/**
 * The part an open spec tab's caret is in — the sidebar selects that
 * part's row, and the preview shows its card.
 *
 * The tab says the chain of outline keys down to the part
 * (`spec-outline-part`) whenever the caret reaches another part, and
 * retracts it when it closes. A caret above every part says an empty
 * chain: the tab is open and its caret is in the document's head.
 * Nothing is stored: the map lives for the page.
 */

let carets: ReadonlyMap<string, readonly string[]> = new Map();
const listeners = new Set<() => void>();

function replace(next: Map<string, readonly string[]>): void {
  carets = next;
  for (const listener of listeners) listener();
}

function sameChain(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((key, index) => key === b[index]);
}

export function publishSpecLiveCaret(specUid: string, chain: readonly string[]): void {
  const held = carets.get(specUid);
  if (held !== undefined && sameChain(held, chain)) return;
  const next = new Map(carets);
  next.set(specUid, chain);
  replace(next);
}

export function retractSpecLiveCaret(specUid: string): void {
  if (!carets.has(specUid)) return;
  const next = new Map(carets);
  next.delete(specUid);
  replace(next);
}

/** Observe publishes and retractions. Returns unsubscribe. */
export function subscribeSpecLiveCarets(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Where each open tab's caret is, by spec uid — a new map on every change. */
export function getSpecLiveCarets(): ReadonlyMap<string, readonly string[]> {
  return carets;
}

export function __resetSpecLiveCaretsForTests(): void {
  carets = new Map();
  listeners.clear();
}
