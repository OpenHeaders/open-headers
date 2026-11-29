/// <reference lib="webworker" />
/**
 * The panel's search Worker entry — a thin adapter that wires the
 * browser's Worker globals (`self.postMessage`,
 * `self.addEventListener('message')`) to the shared `SearchHandler`
 * core, scanning the panel's documents in the panel's order. All search
 * logic lives in `shared/search` so it can be unit-tested off-thread.
 */

import { createSearchHandler, type MainToWorker } from '@openheaders/ui/shared/search';
import { compareSearchDocs, type SearchDoc, searchDocLabel } from '../data/search/search-doc';

const ctx = self as unknown as DedicatedWorkerGlobalScope;

const handler = createSearchHandler<SearchDoc>(
  { post: (msg) => ctx.postMessage(msg) },
  { compare: compareSearchDocs, label: searchDocLabel },
);

ctx.addEventListener('message', (e: MessageEvent<MainToWorker<SearchDoc>>) => {
  handler.handle(e.data);
});
