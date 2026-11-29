/// <reference lib="webworker" />
/**
 * The Overview lists' search Worker entry — a thin adapter that wires
 * the browser's Worker globals to the shared `SearchHandler` core. The
 * documents are scanned in the order the list sends them: the list's
 * own.
 */

import { createSearchHandler, type MainToWorker } from '@openheaders/ui/shared/search';

const ctx = self as unknown as DedicatedWorkerGlobalScope;

const handler = createSearchHandler({ post: (msg) => ctx.postMessage(msg) });

ctx.addEventListener('message', (e: MessageEvent<MainToWorker>) => {
  handler.handle(e.data);
});
