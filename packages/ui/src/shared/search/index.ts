/**
 * Full-text search over a surface's own documents, off the UI thread.
 *
 * A surface projects what it searches to flat docs (`search-doc`), a
 * `SearchClient` keeps a worker's copy of them in step and submits
 * searches, and the worker — the surface's own entry file around
 * `createSearchHandler` — scans them in time slices (`search-engine`).
 * Lifted from the devtools panel's search when the workbench's request
 * list needed the same machinery; the panel's doc shapes, its result
 * view and its hooks stay with the panel (`panel/data/search`).
 */

export {
  type FirstHitClientCallbacks,
  SearchClient,
  type SearchClientCallbacks,
  type SearchClientOptions,
  type SearchHandle,
  type SearchSubmission,
} from './search-client';
export type {
  SearchDocCore,
  SearchDocInput,
  SearchDocSection,
  SearchFirstHit,
  SearchGroupOf,
  SearchMatch,
} from './search-doc';
export {
  compileMatcher,
  type FirstHitCallbacks,
  lineMatches,
  type RunSearchOptions,
  runFirstHitSearch,
  runSearch,
  type SearchCallbacks,
  type SearchProgress,
  scanDoc,
} from './search-engine';
export {
  createDefaultTransport,
  createInlineTransport,
  createWorkerTransport,
  type SearchTransport,
} from './search-transport';
export {
  createSearchHandler,
  type SearchHandler,
  type SearchHandlerContext,
  type SearchHandlerOptions,
} from './search-worker-handler';
export type { MainToWorker, WorkerToMain } from './search-worker-protocol';
export { DEFAULT_TEXT_MATCH_CONFIG, type TextMatchConfig } from './text-match-config';
export { TEXT_MATCH_GLYPHS } from './text-match-glyphs';
