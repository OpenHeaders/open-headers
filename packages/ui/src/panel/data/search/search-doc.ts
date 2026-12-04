/**
 * The devtools panel's searchable document — what the shared search
 * engine (`shared/search`) scans for the Search tool window.
 *
 * Search covers more than network rows (Storage sections, Console
 * messages), and the scan runs in a Worker. Projecting every source to
 * a flat `SearchDoc` (id + label + plain-text sections) on the main
 * thread keeps the worker free of row/HAR knowledge AND keeps the wire
 * payload minimal: a doc is strings all the way down, so syncing one is
 * a cheap structured clone, and unchanged docs never re-ship (see
 * `SearchClient`'s version-diffed sync).
 *
 * `target` is the click routing payload: which thing to open when the
 * user activates a match from this document.
 */

import type {
  SearchDocCore,
  SearchGroupOf,
  SearchDocInput as SharedSearchDocInput,
} from '@openheaders/ui/shared/search';
import type { DomStorageArea } from '../storage/storage-inspector-host';

export type SearchSourceKind = 'network' | 'storage' | 'console';

export const ALL_SEARCH_SOURCES: ReadonlyArray<SearchSourceKind> = ['network', 'storage', 'console'];

/** Storage-section jump a storage match resolves to — mirrors the
 *  Storage panel's reveal vocabulary. `storeKey` names the store of the
 *  page the doc was read from: the jump lands in that one. */
export type StorageSearchReveal =
  | { kind: 'dom'; area: DomStorageArea; storeKey: string }
  | { kind: 'cookies' }
  | { kind: 'idb'; database: string; store: string; storeKey: string }
  | { kind: 'cache'; cache: string; storeKey: string };

export type SearchTarget =
  | { kind: 'request'; requestId: string }
  | {
      kind: 'storage';
      reveal: StorageSearchReveal;
      /**
       * Row identity per doc line (`rowKeys[i]` addresses line `i + 1`),
       * interpreted by the reveal kind: the entry key (`dom`), the
       * site-jar cookie row key (`cookies`), the record's lossless wire
       * key (`idb`), or `method + ' ' + url` (`cache`). An empty string
       * marks a row that can't be addressed (e.g. a record without a
       * wire key) — the click falls back to the section reveal.
       */
      rowKeys: ReadonlyArray<string>;
      /**
       * Cookies only: the origin of the host each line's cookie was read
       * through (`rowOrigins[i]` beside `rowKeys[i]`) — the Cookies doc
       * is one list over several hosts, and a jump lists its row's host.
       */
      rowOrigins?: ReadonlyArray<string>;
    }
  | { kind: 'console' };

/**
 * Canonical section names of a network document.
 */
export const SECTION = {
  General: 'General',
  RequestHeaders: 'Request Headers',
  ResponseHeaders: 'Response Headers',
  QueryParams: 'Query Params',
  RequestBody: 'Request Body',
  Response: 'Response',
} as const;

export type SectionName = (typeof SECTION)[keyof typeof SECTION];

/**
 * Sections whose matches reference document coordinates the user can
 * navigate to (line + column inside a multi-line body). Headers, URL,
 * query params render as tables where only line has meaning.
 */
const LINE_COLUMN_SECTIONS: ReadonlySet<string> = new Set<string>([SECTION.RequestBody, SECTION.Response]);

/** True when `L:C` coordinates make sense for the given section. */
export function sectionHasLineColumn(section: string): boolean {
  return LINE_COLUMN_SECTIONS.has(section);
}

export interface SearchDoc extends SearchDocCore {
  /** Globally unique, source-namespaced (`net:`, `st:`, `console`). */
  docId: string;
  source: SearchSourceKind;
  /** What to open when a match in this document is activated. */
  target: SearchTarget;
  /** Network row number; `null` for non-network documents. */
  displayId: number | null;
  filename: string;
  /** Where the document's subject lives — a request's host and path, a
   *  store's origin; empty for a document that spans several places
   *  (the cookies of several hosts, the console). */
  origin: string;
  /** A storage document of a store the browser keeps apart from its
   *  origin's own: the site the store's frame sits under. */
  partitionSite?: string;
  /** Wall-clock ms the document's subject started/was captured at. */
  timestamp: number;
}

/**
 * One document the client keeps in sync with the worker's cache —
 * versioned by an unchanged lifecycle reference or an equal snapshot
 * string.
 */
export type SearchDocInput = SharedSearchDocInput<SearchDoc>;

/** A document's matches, under the document's own identity and label. */
export type SearchGroup = SearchGroupOf<SearchDoc>;

const SOURCE_RANK: Record<SearchSourceKind, number> = { network: 0, storage: 1, console: 2 };

/**
 * Scan order: network rows first (by capture time), then storage, then
 * console — result groups stream in the order the panel lists its
 * tools.
 */
export function compareSearchDocs(a: SearchDoc, b: SearchDoc): number {
  return SOURCE_RANK[a.source] - SOURCE_RANK[b.source] || a.timestamp - b.timestamp;
}

/** What a progress report calls a document: `#42` for a network row, the filename otherwise. */
export function searchDocLabel(doc: SearchDoc): string {
  return doc.displayId != null ? `#${doc.displayId}` : doc.filename;
}
