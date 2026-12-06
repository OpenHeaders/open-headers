/**
 * Where a host's Docs window is: the place shown, and the places left
 * behind that Back returns to.
 *
 * Held outside React state so that asking for a page re-renders the
 * Docs window alone — every "?" in the app holds this object and none
 * of them reads it. It knows no pages: a place names an area or a doc
 * id as asked, and the window, which holds the host's pages, says what
 * that id is.
 */

/** Home, an area's own list of pages, or one page — by a page's id or
 *  a part's. */
export type DocsPlace =
  | { readonly kind: 'contents' }
  | { readonly kind: 'area'; readonly areaId: string }
  | { readonly kind: 'page'; readonly docId: string };

export interface DocsNavState {
  place: DocsPlace;
  /** The places left behind, oldest first. */
  trail: readonly DocsPlace[];
  /** Counts the asks from outside the window: asking for the place
   *  already shown still lands on its part. */
  asks: number;
}

export interface DocsNav {
  /** Show the Docs window on a page or a part of one. */
  openDocs: (docId: string) => void;
  /** Move to a place from inside the window. */
  go: (place: DocsPlace) => void;
  /** Return to the place left last; from a place with nothing behind
   *  it, to home. */
  back: () => void;
  getState: () => DocsNavState;
  subscribe: (listener: () => void) => () => void;
  /** The host says how its Docs window is brought into view; `null`
   *  when the host leaves. */
  setReveal: (reveal: (() => void) | null) => void;
}

export const DOCS_CONTENTS: DocsPlace = { kind: 'contents' };

const TRAIL_LIMIT = 50;

function samePlace(a: DocsPlace, b: DocsPlace): boolean {
  if (a.kind === 'page') return b.kind === 'page' && a.docId === b.docId;
  if (a.kind === 'area') return b.kind === 'area' && a.areaId === b.areaId;
  return b.kind === 'contents';
}

/** Whether Back has somewhere to go. */
export function canGoBack(state: DocsNavState): boolean {
  return state.trail.length > 0 || state.place.kind !== 'contents';
}

export function createDocsNav(): DocsNav {
  let state: DocsNavState = { place: DOCS_CONTENTS, trail: [], asks: 0 };
  let reveal: (() => void) | null = null;
  const listeners = new Set<() => void>();

  const set = (next: DocsNavState): void => {
    state = next;
    for (const listener of listeners) listener();
  };

  const moved = (place: DocsPlace): Pick<DocsNavState, 'place' | 'trail'> =>
    samePlace(state.place, place)
      ? { place: state.place, trail: state.trail }
      : { place, trail: [...state.trail, state.place].slice(-TRAIL_LIMIT) };

  return {
    openDocs: (docId) => {
      set({ ...moved({ kind: 'page', docId }), asks: state.asks + 1 });
      reveal?.();
    },
    go: (place) => {
      if (!samePlace(state.place, place)) set({ ...moved(place), asks: state.asks });
    },
    back: () => {
      const last = state.trail.at(-1);
      if (last !== undefined) set({ place: last, trail: state.trail.slice(0, -1), asks: state.asks });
      else if (state.place.kind !== 'contents') set({ place: DOCS_CONTENTS, trail: [], asks: state.asks });
    },
    getState: () => state,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    setReveal: (next) => {
      reveal = next;
    },
  };
}
