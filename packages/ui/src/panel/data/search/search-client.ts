/**
 * The panel's search client — the shared `SearchClient` over the
 * panel's own worker (`workers/search.worker.ts`), which scans the
 * panel's documents in the panel's order.
 *
 * One singleton client per panel lifetime. The underlying worker is
 * created with it, on the first search.
 */

import {
  createDefaultTransport,
  type SearchHandle,
  SearchClient as SharedSearchClient,
  type SearchSubmission as SharedSearchSubmission,
} from '@openheaders/ui/shared/search';
import { compareSearchDocs, type SearchDoc, searchDocLabel } from './search-doc';

export type { SearchHandle };
export type SearchClient = SharedSearchClient<SearchDoc>;
export type SearchSubmission = SharedSearchSubmission<SearchDoc>;

/** Uses a module worker. Minimum-version floors (Chrome 80+, Firefox 115+,
 *  Safari 15+, Edge 80+) all support `type: 'module'`. */
function spawnSearchWorker(): Worker {
  return new Worker(new URL('../../workers/search.worker.ts', import.meta.url), {
    type: 'module',
    name: 'openheaders-search',
  });
}

let defaultClient: SearchClient | null = null;

/**
 * Lazily-constructed singleton client for the panel. Creating a Worker
 * has non-trivial cost (tens of ms on first use) and we want to
 * amortise that across the panel's lifetime, not pay it per hook
 * instance or per render. Where no Worker can be had the search runs
 * in-process, under the same order and labels the worker entry gives.
 */
export function getDefaultSearchClient(): SearchClient {
  if (defaultClient?.isDead()) defaultClient = null;
  if (!defaultClient) {
    defaultClient = new SharedSearchClient<SearchDoc>(
      createDefaultTransport<SearchDoc>(spawnSearchWorker, { compare: compareSearchDocs, label: searchDocLabel }),
    );
  }
  return defaultClient;
}
