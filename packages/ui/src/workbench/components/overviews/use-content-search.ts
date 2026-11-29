/**
 * useContentSearch — the half of an Overview list's search that reads
 * what its entities HOLD, off the UI thread.
 *
 * The list answers a name on the keystroke, from its own model. This
 * hook answers the rest: it hands the list's documents to a search
 * worker (`shared/search`) and collects the documents that say the
 * query, each with the first place it does, as they stream back.
 *
 * - Content is read from two characters on: one letter is in nearly
 *   every document.
 * - The documents are built when a search needs them and the data
 *   behind them has changed — never at rest — and sent in chunks, so
 *   neither the building nor the sending holds the thread.
 * - The hits of the search before stay until the new one's first
 *   answer, or until the reading has lasted long enough to be said
 *   (`slow`): at the usual speed the rows are replaced within a frame
 *   or two, with no flicker of an empty list between.
 * - The worker starts with the first content search and is released
 *   once no search has run for a while, and when the list goes.
 */

import {
  createDefaultTransport,
  DEFAULT_TEXT_MATCH_CONFIG,
  SearchClient,
  type SearchDocCore,
  type SearchDocInput,
  type SearchFirstHit,
} from '@openheaders/ui/shared/search';
import { useEffect, useMemo, useRef, useState } from 'react';

/** The shortest query whose content hits are worth a list. */
export const CONTENT_QUERY_MIN = 2;
/** A reading shorter than this is not said: nothing to draw would outlast a blink. */
const QUIET_MS = 150;
/** No search for this long, and the worker is let go with its copy of the documents. */
const IDLE_RELEASE_MS = 30_000;
/** Text sent to the worker a message — a structured clone of this much blocks the thread about a millisecond. */
const CHUNK_CHARS = 1_000_000;

export interface ContentSearch {
  /** The documents that say the query, by id, each with where. */
  hits: ReadonlyMap<string, SearchFirstHit>;
  /** Content is still being read: an empty list is not yet "nothing matches". */
  reading: boolean;
  /** … and has been for long enough to say so. */
  slow: boolean;
}

const NO_HITS: ReadonlyMap<string, SearchFirstHit> = new Map();
const AT_REST: ContentSearch = { hits: NO_HITS, reading: false, slow: false };

interface Asked<D extends SearchDocCore> {
  needle: string;
  docs: (() => readonly SearchDocInput<D>[]) | null;
}
const NOT_ASKED: Asked<never> = { needle: '', docs: null };

/** Uses a module worker, as the devtools panel's search does. */
function spawnWorker(): Worker {
  return new Worker(new URL('./content-search.worker.ts', import.meta.url), {
    type: 'module',
    name: 'openheaders-overview-search',
  });
}

/**
 * `docs` gives the list's documents in the list's order; its identity
 * is the data's — a new function means the documents may have changed,
 * and a query in force is read again.
 */
export function useContentSearch<D extends SearchDocCore>(
  query: string,
  source: D['source'],
  docs: () => readonly SearchDocInput<D>[],
): ContentSearch {
  const [state, setState] = useState<ContentSearch>(AT_REST);
  // What `state` answers: the query and the documents its search was started for.
  const [asked, setAsked] = useState<Asked<D>>(NOT_ASKED);
  const clientRef = useRef<SearchClient<D> | null>(null);
  const releaseRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const needle = query.trim();

  useEffect(() => {
    if (needle.length < CONTENT_QUERY_MIN) {
      setState(AT_REST);
      setAsked(NOT_ASKED);
      return;
    }
    setAsked({ needle, docs });
    const holdWorker = (): void => {
      if (releaseRef.current !== null) clearTimeout(releaseRef.current);
      releaseRef.current = null;
    };
    const releaseWhenIdle = (): void => {
      holdWorker();
      releaseRef.current = setTimeout(() => {
        releaseRef.current = null;
        clientRef.current?.terminate();
        clientRef.current = null;
      }, IDLE_RELEASE_MS);
    };
    holdWorker();

    let client = clientRef.current;
    if (client === null || client.isDead()) {
      client = new SearchClient<D>(createDefaultTransport<D>(spawnWorker), { chunkChars: CHUNK_CHARS, ordered: true });
      clientRef.current = client;
    }

    // Null until this search has answered: the hits of the one before stay on screen meanwhile.
    let found: Map<string, SearchFirstHit> | null = null;
    setState((prev) => ({ hits: prev.hits, reading: true, slow: false }));
    const quiet = setTimeout(() => {
      found ??= new Map();
      const hits = found;
      setState({ hits, reading: true, slow: true });
    }, QUIET_MS);

    const handle = client.submitFirstHit(
      { docs: docs(), coveredSources: [source], query: needle, config: DEFAULT_TEXT_MATCH_CONFIG, sources: [source] },
      {
        onHits: (batch) => {
          const hits = new Map(found);
          for (const hit of batch) hits.set(hit.docId, hit);
          found = hits;
          setState((prev) => ({ hits, reading: true, slow: prev.slow }));
        },
        onDone: () => {
          clearTimeout(quiet);
          setState({ hits: found ?? NO_HITS, reading: false, slow: false });
          releaseWhenIdle();
        },
      },
    );

    return () => {
      clearTimeout(quiet);
      handle.abort();
      releaseWhenIdle();
    };
  }, [needle, source, docs]);

  // The list is gone: its worker with it. Declared last, so it runs after the search's own cleanup armed the release.
  useEffect(
    () => () => {
      if (releaseRef.current !== null) clearTimeout(releaseRef.current);
      releaseRef.current = null;
      clientRef.current?.terminate();
      clientRef.current = null;
    },
    [],
  );

  // A query the state does not answer yet — typed in this very render — is already being read: the list must not
  // say "nothing matches" in the frame before its search starts.
  const pending = useMemo((): ContentSearch => ({ hits: state.hits, reading: true, slow: false }), [state.hits]);
  if (needle.length < CONTENT_QUERY_MIN) return AT_REST;
  return asked.needle === needle && asked.docs === docs ? state : pending;
}
