/**
 * The part an open spec tab's caret is in — the tab's page opens that
 * part's row and the preview shows its card — and the part the sidebar
 * marks for the tab, the row selected there.
 *
 * The tab says each as the chain of outline keys down to the part
 * (`spec-outline-part`), and retracts both when it closes. A caret above
 * every part says an empty chain: the tab is open and its caret is in
 * the document's head. The mark is the caret's part while the tab shows
 * its text. Under the tab's page it is the part a row of the sidebar
 * last led to: nothing asked from the page moves it. A tab that has
 * said no mark yet is marked by its spec's own row.
 *
 * A third thing the tab says is the part a row's own press last opened
 * on its page: the preview shows that part's card in place of the
 * caret's, while no caret moved. The tab says it no longer once its
 * caret is led or used anew, and once its text shows.
 * Nothing is stored: the maps live for the page.
 */

type Chains = ReadonlyMap<string, readonly string[]>;

function sameChain(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((key, index) => key === b[index]);
}

/** One chain a spec, as its open tab says it — a new map on every change. */
function liveChains() {
  let chains: Chains = new Map();
  const listeners = new Set<() => void>();
  const replace = (next: Chains): void => {
    chains = next;
    for (const listener of listeners) listener();
  };
  return {
    publish(specUid: string, chain: readonly string[]): void {
      const held = chains.get(specUid);
      if (held !== undefined && sameChain(held, chain)) return;
      replace(new Map(chains).set(specUid, chain));
    },
    retract(specUid: string): void {
      if (!chains.has(specUid)) return;
      const next = new Map(chains);
      next.delete(specUid);
      replace(next);
    },
    subscribe(listener: () => void): () => void {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    get: (): Chains => chains,
    reset(): void {
      chains = new Map();
      listeners.clear();
    },
  };
}

const carets = liveChains();
const marks = liveChains();
const opened = liveChains();

export function publishSpecLiveCaret(specUid: string, chain: readonly string[]): void {
  carets.publish(specUid, chain);
}

export function publishSpecLiveMark(specUid: string, chain: readonly string[]): void {
  marks.publish(specUid, chain);
}

export function publishSpecLiveOpened(specUid: string, chain: readonly string[]): void {
  opened.publish(specUid, chain);
}

/** The caret was led or used anew, or the tab shows its text: the preview is the caret's again. */
export function retractSpecLiveOpened(specUid: string): void {
  opened.retract(specUid);
}

/** The tab closed: it says neither its caret, nor its mark, nor a row a press opened any longer. */
export function retractSpecLiveCaret(specUid: string): void {
  carets.retract(specUid);
  marks.retract(specUid);
  opened.retract(specUid);
}

/** Observe publishes and retractions. Returns unsubscribe. */
export function subscribeSpecLiveCarets(listener: () => void): () => void {
  return carets.subscribe(listener);
}

/** Where each open tab's caret is, by spec uid — a new map on every change. */
export function getSpecLiveCarets(): ReadonlyMap<string, readonly string[]> {
  return carets.get();
}

/** Observe publishes and retractions. Returns unsubscribe. */
export function subscribeSpecLiveMarks(listener: () => void): () => void {
  return marks.subscribe(listener);
}

/** The part the sidebar marks for each open tab that has said one, by spec uid — a new map on every change. */
export function getSpecLiveMarks(): ReadonlyMap<string, readonly string[]> {
  return marks.get();
}

/** Observe publishes and retractions. Returns unsubscribe. */
export function subscribeSpecLiveOpened(listener: () => void): () => void {
  return opened.subscribe(listener);
}

/** The part a row's own press last opened on each open tab's page, by spec uid — a new map on every change. */
export function getSpecLiveOpened(): ReadonlyMap<string, readonly string[]> {
  return opened.get();
}

export function __resetSpecLiveCaretsForTests(): void {
  carets.reset();
  marks.reset();
  opened.reset();
}
