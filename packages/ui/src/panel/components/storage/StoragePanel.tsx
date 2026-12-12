/**
 * Storage tool window — application-storage inspector for the inspected
 * tab. The locked layout (the storage-panel plan §4) is a storage-type
 * rail on the left and the active section's view on the right, under a
 * scope bar that says which of the page's places the section lists.
 *
 * A section lists a SET of places — all, a few, or the page's alone:
 * Cookies by host (cookies belong to hosts), the other five by store (an
 * origin's, and a frame's embedded by another site). The rows of the
 * listed places are one list.
 *
 * DOM storage rides the standard data plane (SW injection) with
 * visibility-gated polling; writes ride the same plane and refetch
 * through the read path. Cookies reuse the shipped jar plane.
 * IndexedDB, Cache Storage and Usage ride their own hooks.
 */

import { useT } from '@openheaders/ui/context/LocaleContext';
import type { MessageKey } from '@openheaders/i18n';
import { createPanelHeaderWiring, PanelHeader } from '@openheaders/ui/shared/dock-layout';
import { RefreshIcon } from '@openheaders/ui/shared/icons';
import { useAskedRead, useAskedWrite, WorkingLine } from '@openheaders/ui/shared/working-line';
import type React from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ConfirmPopover } from '../ConfirmPopover';
import { PlaneCollapseCaret } from '../PlaneCollapseCaret';
import { type CookieEditFormValues, emptyEditForm, jarCookieToKey } from '../../data/cookies/cookie-edit';
import { cookieListingOrigin } from '../../data/cookies/cookie-hosts';
import {
  clearSiteJarCookies,
  type CookieWriteResult,
  isCookieJarReadable,
  isCookieJarSiteClearable,
  isCookieJarWritable,
  type JarCookie,
  type JarCookieEdit,
  jarCookieRowKey,
  removeJarCookie,
  type SiteJarCookie,
  writeJarCookie,
  writeJarCookies,
} from '../../data/cookies/cookie-jar-cache';
import type { CookieRevealTarget } from '../../data/cookies/cookie-reveal';
import type { ScopedJarCookie } from '../../data/cookies/site-jar-union';
import { useCookieScope } from '../../data/cookies/use-cookie-scope';
import { cacheEntryTabId, cookieTabId, domStorageEntryTabId, idbRecordTabId } from '../../data/inspector-tab';
import { buildStorageFooterStatus, type StorageFooterStatus } from '../../data/footer-status';
import { setStorageFooterStatus } from '../../data/stores/footer-status-store';
import type { DomStorageArea, SiteDataType } from '../../data/storage/storage-inspector-host';
import type { StorageSection } from '../../data/storage/storage-section';
import { jumpStore, type StorageStore, type StoreAddress, storeAddress } from '../../data/storage/storage-stores';
import {
  cacheEntryMatches,
  cacheMatches,
  cookieMatches,
  countIdbStoreMatches,
  domEntryMatches,
  idbRecordMatches,
} from '../../data/storage/storage-filter';
import { useCacheBrowser } from '../../data/storage/use-cache-browser';
import { type DomStorageSetState, type StoredDomEntry, useDomStorageSet } from '../../data/storage/use-dom-storage-set';
import { useIdbBrowser } from '../../data/storage/use-idb-browser';
import { useStorageScopes } from '../../data/storage/use-storage-scopes';
import { useStorageUsage } from '../../data/storage/use-storage-usage';
import { useStoreScope } from '../../data/storage/use-store-scope';
import { buildTextPredicate, DEFAULT_TEXT_MATCH_CONFIG } from '../../data/text-match';
import { useWindowViewChoice } from '../../data/window-view-choices';
import { CookieEditPopover } from '../detail/cookies/CookieEditPopover';
import { formatSize } from '../traffic/formatters';
import { type FilterHiddenHint, FilterHiddenNote } from '../FilterHiddenNote';
import { FilterInput } from '../FilterInput';
import { ColumnWidthsProvider } from '../held-column-widths';
import { CacheStorageSection } from './CacheStorageSection';
import { CookiesSection } from './CookiesSection';
import { IndexedDbSection, type OpenIdbRecordRequest } from './IndexedDbSection';
import { ScopeMenu, type ScopeMenuLabels } from './ScopeMenu';
import { StorageGrid } from './StorageGrid';
import { CookieIcon, DatabaseIcon, TableIcon, UsagePieIcon } from './StorageNavIcons';
import { ClearSiteDataControl, StorageQuotaCard } from './StorageQuotaCard';
import { useActiveRowScroll } from './use-active-row-scroll';
import {
  useAskedCacheWrites,
  useAskedDomWrites,
  useAskedIdbWrites,
  useAskedUsageWrites,
} from './use-asked-storage-writes';
import { OUTCOME_WORD_MS, useWriteWord, type WriteWord } from './use-write-word';

/** An editor-tab "Reveal in Storage" jump target — back to the record's
 *  IndexedDB store, the entry's DOM storage area, the Cookies section,
 *  or a Cache Storage cache's entry grid. `row` (a search-result jump)
 *  additionally opens that row's document once the section's data is
 *  in, so the grid highlights the exact matched row: the entry key
 *  (`dom`), the jar cookie row key (`cookies`), the record's wire key
 *  (`idb`), or `method + ' ' + url` (`cache`). A cookies `highlight`
 *  (a header row's "Show in Storage") marks its rows instead — no
 *  document opens, no row turns active.
 *
 *  A jump names the place it lands in, which joins the listed ones: the
 *  store of the page (`storeKey`), or for a cookie the origin of the
 *  host it was read through (`origin`). One that names none means the
 *  page's own. */
export type StorageRevealRequest =
  | { kind: 'idb'; database: string; store: string; storeKey?: string; row?: string }
  | { kind: 'dom'; area: DomStorageArea; storeKey?: string; row?: string }
  | { kind: 'cookies'; origin?: string; row?: string; highlight?: CookieRevealTarget }
  | { kind: 'cache'; cache: string; storeKey?: string; row?: string };

/** The reveals that open a drill-in — an object store's records, a
 *  cache's entries. */
type StorageDrillReveal = Extract<StorageRevealRequest, { kind: 'idb' | 'cache' }>;

/** What an editor-tab open needs from a DOM storage row (plus its
 *  store's address, which the Storage window adds). */
export interface OpenDomStorageEntryRequest {
  area: DomStorageArea;
  entryKey: string;
}

/** What an editor-tab open needs from a cookie row — the jar cookie
 *  plus the host URL its site-jar lookup rode (the tab's re-fetch
 *  scope). */
export interface OpenCookieRequest {
  cookie: SiteJarCookie;
  scopeUrl: string;
}

/** What an editor-tab open needs from a Cache Storage entry row (plus
 *  its store's address, which the Storage window adds). */
export interface OpenCacheEntryRequest {
  cache: string;
  url: string;
  method: string;
}

interface StoragePanelProps {
  onHide: () => void;
  /** Stacked-plane posture (Traffic Monitor): an always-visible leading
   *  caret collapses the plane to its strip row; the host CSS drops the
   *  − cluster. */
  collapseToggle?: () => void;
  /** Open one IndexedDB record as an editor tab (its store's address attached). */
  onOpenIdbRecord: (request: OpenIdbRecordRequest & StoreAddress) => void;
  /** Open one localStorage/sessionStorage entry as an editor tab. */
  onOpenDomEntry: (request: OpenDomStorageEntryRequest & StoreAddress) => void;
  /** Open one jar cookie as an editor tab. */
  onOpenCookie: (request: OpenCookieRequest) => void;
  /** Open a cookie's document carrying its edit popover's unsaved
   *  fields — a host whose tabs take a hand-off. Without it the
   *  popover's link waits for a clean form. */
  onOpenCookieWithEdits?: (request: OpenCookieRequest, form: CookieEditFormValues) => void;
  /** Move the Add cookie form into a draft document tab — a host whose
   *  tabs hold a cookie no jar has yet. Without it Add draws no link. */
  onOpenCookieDraft?: (form: CookieEditFormValues, scopeUrl: string) => void;
  /** Open one Cache Storage entry's stored response as an editor tab. */
  onOpenCacheEntry: (request: OpenCacheEntryRequest & StoreAddress) => void;
  /** Pending editor-tab jump back into a storage section — consumed
   *  exactly once via `onRevealConsumed` (a re-mount or section
   *  round-trip must not replay it). */
  reveal: StorageRevealRequest | null;
  onRevealConsumed: () => void;
  /** Id of the ACTIVE storage-document editor tab (null when the active
   *  tab is another kind) — exactly that row renders highlighted. */
  activeStorageTabId?: string | null;
  /** The origins the page's requests reached — hosts the Cookies section
   *  lists beside the page's frames. A surface with no request list
   *  passes none and lists the frames' hosts alone. */
  requestOrigins?: readonly string[];
}

const NO_REQUEST_ORIGINS: readonly string[] = [];
const NO_DOM_ENTRIES: readonly StoredDomEntry[] = [];

const SECTIONS: ReadonlyArray<{ value: StorageSection; labelKey: MessageKey; icon: React.ReactNode }> = [
  { value: 'local', labelKey: 'panel.storage.nav.local', icon: <TableIcon /> },
  { value: 'session', labelKey: 'panel.storage.nav.session', icon: <TableIcon /> },
  { value: 'cookies', labelKey: 'panel.storage.nav.cookies', icon: <CookieIcon /> },
  { value: 'indexeddb', labelKey: 'panel.storage.nav.indexeddb', icon: <DatabaseIcon /> },
  { value: 'cachestorage', labelKey: 'panel.storage.nav.cachestorage', icon: <DatabaseIcon /> },
  { value: 'quota', labelKey: 'panel.storage.nav.quota', icon: <UsagePieIcon /> },
];

const WRITE_WORD_KEYS: Record<WriteWord, MessageKey> = {
  added: 'panel.storage.wrote.added',
  saved: 'panel.storage.wrote.saved',
  deleted: 'panel.storage.wrote.deleted',
  cleared: 'panel.storage.cleared',
};

function areaName(section: StorageSection): string {
  return section === 'session' ? 'sessionStorage' : 'localStorage';
}

/** The Storage tool window. The grids' dragged column widths are held
 *  here, above the sections — a section unmounts when another is shown. */
export function StoragePanel(props: StoragePanelProps) {
  return (
    <ColumnWidthsProvider>
      <StoragePanelWindow {...props} />
    </ColumnWidthsProvider>
  );
}

function StoragePanelWindow({
  onHide,
  collapseToggle,
  onOpenIdbRecord,
  onOpenDomEntry,
  onOpenCookie,
  onOpenCookieWithEdits,
  onOpenCookieDraft,
  onOpenCacheEntry,
  reveal,
  onRevealConsumed,
  activeStorageTabId,
  requestOrigins = NO_REQUEST_ORIGINS,
}: StoragePanelProps) {
  const t = useT();
  const wiring = useMemo(() => createPanelHeaderWiring({ onHide }), [onHide]);
  // The section shown and the filter are the window's own: as set on every tab the panel inspects.
  const [section, setSection] = useWindowViewChoice('storageSection', 'local');
  const { available, scopes, refresh: refreshScopes } = useStorageScopes();
  const hasScopes = scopes.length > 0;
  const [textFilter, setTextFilter] = useWindowViewChoice('storageTextFilter', '');
  const [filterConfig, setFilterConfig] = useWindowViewChoice('storageFilterConfig', DEFAULT_TEXT_MATCH_CONFIG);
  const [adding, setAdding] = useState(false);

  // A reveal's row target, parked until the section's data is in — the
  // per-kind effects below resolve it to a document open (which makes
  // the grid row active) and bring the row into view.
  const [pendingRow, setPendingRow] = useState<(StorageRevealRequest & { row: string }) | null>(null);
  // A reveal's object store or cache, parked until the page's stores
  // are known — its drill-in opens in the store the reveal lands in.
  const [pendingDrill, setPendingDrill] = useState<StorageDrillReveal | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const revealActiveRow = useActiveRowScroll(rootRef);
  // Jar rows a header row's "Show in Storage" pointed at — marked, never
  // opened. They stay lit until cleared from the scope bar, replaced by
  // the next reveal, or the user leaves the section; `pendingHighlight`
  // parks the scroll to the first one until the scope's jar is in.
  const [highlightedCookies, setHighlightedCookies] = useState<ReadonlySet<string> | null>(null);
  const [pendingHighlight, setPendingHighlight] = useState(false);
  // The host the pointing header's request went to: until its jar is
  // read, nothing is known of the rows the header names.
  const [highlightOrigin, setHighlightOrigin] = useState<string | null>(null);
  const revealHighlightedRow = useActiveRowScroll(rootRef, '.dt-storage-row--highlighted');
  // The user moving to another section abandons the parked row —
  // resolving it later would tear them right back out of where they
  // went. Declared before the consume effect so the same-commit run
  // order stays "clear stale, then park fresh".
  // biome-ignore lint/correctness/useExhaustiveDependencies: section identity is the reset trigger
  useEffect(() => {
    setPendingRow(null);
    setPendingDrill(null);
    setHighlightedCookies(null);
    setHighlightOrigin(null);
    setPendingHighlight(false);
  }, [section]);

  const filterPredicate = useMemo(() => buildTextPredicate(textFilter, filterConfig), [textFilter, filterConfig]);
  const filterActive = !filterPredicate.empty;

  // The Cookies section is scoped by hosts, the others by stores. While
  // a filter is typed every section's data is wanted — the nav rail's
  // match counts.
  const cookieScope = useCookieScope(scopes, requestOrigins, section === 'cookies' || filterActive);
  const stores = useStoreScope(scopes);
  const domArea: DomStorageArea = section === 'session' ? 'session' : 'local';
  const domShown = section === 'local' || section === 'session';
  const local = useDomStorageSet('local', stores.roster, stores.selected, section === 'local' || filterActive);
  const session = useDomStorageSet('session', stores.roster, stores.selected, section === 'session' || filterActive);
  const dom = domArea === 'session' ? session : local;

  // "Revealed but filtered" note: a search jump opened a row's document
  // but the panel's filter hides that grid row. The filter is never
  // auto-cleared — the note offers it; clearing re-runs the active-row
  // scroll so the now-visible row centers.
  const [filterHint, setFilterHint] = useState<FilterHiddenHint | null>(null);
  const noteRowHiddenByFilter = useCallback(() => {
    setFilterHint((prev) => ({ nonce: (prev?.nonce ?? 0) + 1 }));
  }, []);
  const dismissFilterHint = useCallback(() => setFilterHint(null), []);
  const clearFilterForHint = useCallback(() => {
    setTextFilter('');
    setFilterHint(null);
    revealActiveRow();
  }, [revealActiveRow]);

  // Selection or section moved out from under an open add row — drop it.
  // biome-ignore lint/correctness/useExhaustiveDependencies: selection identity is the reset trigger
  useEffect(() => {
    setAdding(false);
  }, [stores.selection, section]);

  const entries = dom.entries ?? NO_DOM_ENTRIES;
  const filtered = useMemo<ReadonlyArray<StoredDomEntry>>(() => {
    if (filterPredicate.empty) return entries;
    return entries.filter((e) => domEntryMatches(e, filterPredicate));
  }, [entries, filterPredicate]);

  // The one store the scope bar names, when a store section lists one.
  const namedStore = section === 'cookies' ? null : stores.sole;

  // ── IndexedDB / Cache Storage / Usage section data (own hooks, own polls) ──
  // While a filter is typed, the sectioned stores' hooks activate too:
  // the nav rail's match-count badges need every section's data, not
  // just the active one's. Idle (no filter) keeps today's gating.
  const idb = useIdbBrowser(stores.roster, stores.selected, section === 'indexeddb' || filterActive);
  const cacheStorage = useCacheBrowser(stores.roster, stores.selected, section === 'cachestorage' || filterActive);
  const usage = useStorageUsage(stores.roster, stores.selected, section === 'quota');

  // The header's Refresh: the page's stores and the shown section read
  // again. The press is answered with the window's working line for as
  // long as those reads are out — the polls' own reads say nothing.
  const refreshDom = dom.refresh;
  const refreshCookies = cookieScope.refresh;
  const refreshIdb = idb.refresh;
  const refreshCaches = cacheStorage.refresh;
  const refreshUsage = usage.refresh;
  const readShownAgain = useCallback(async (): Promise<void> => {
    await Promise.allSettled([
      refreshScopes(),
      domShown ? refreshDom() : null,
      section === 'cookies' ? refreshCookies() : null,
      section === 'indexeddb' ? refreshIdb() : null,
      section === 'cachestorage' ? refreshCaches() : null,
      section === 'quota' ? refreshUsage() : null,
    ]);
  }, [section, domShown, refreshScopes, refreshDom, refreshCookies, refreshIdb, refreshCaches, refreshUsage]);
  const refreshAsked = useAskedRead(readShownAgain);

  // A write the person pressed for — an add, an edit, a delete, a Clear
  // — plays the same line and lands on it: it went in, or it failed.
  const { ask: askWrite, asked: writeAsked, landing: writeLanding } = useAskedWrite();
  // One that went in also says its word in the scope bar, left of Clear.
  const { word: writeWord, ask: askWordedWrite, drop: dropWriteWord } = useWriteWord(askWrite);
  const domAsked = useAskedDomWrites(dom, askWordedWrite);
  const idbAsked = useAskedIdbWrites(idb, askWordedWrite);
  const cacheAsked = useAskedCacheWrites(cacheStorage, askWordedWrite);
  const usageAsked = useAskedUsageWrites(usage, askWrite);

  // Per-section clear outcome — the button hides the moment the confirm
  // lands (no disarmed-label flash while the refetch drains the rows)
  // and a transient "✓ cleared" takes its place, like Clear everything's.
  // The bar says one outcome at a time: a Clear takes a write's word
  // away, and a write's word ends the Clear's.
  const [sectionClearOutcome, setSectionClearOutcome] = useState<'pending' | 'ok' | 'fail' | null>(null);
  const sectionClearTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const runSectionClear = useCallback(
    async (clear: () => Promise<boolean>): Promise<boolean> => {
      if (sectionClearTimer.current !== null) clearTimeout(sectionClearTimer.current);
      dropWriteWord();
      setSectionClearOutcome('pending');
      const ok = await clear();
      setSectionClearOutcome(ok ? 'ok' : 'fail');
      if (ok) sectionClearTimer.current = setTimeout(() => setSectionClearOutcome(null), OUTCOME_WORD_MS);
      return ok;
    },
    [dropWriteWord],
  );
  useEffect(() => {
    if (writeWord === null) return;
    if (sectionClearTimer.current !== null) clearTimeout(sectionClearTimer.current);
    setSectionClearOutcome((outcome) => (outcome === 'pending' ? outcome : null));
  }, [writeWord]);
  // Section or scope moved on — the note belongs to the old view.
  // biome-ignore lint/correctness/useExhaustiveDependencies: view identity is the reset trigger
  useEffect(() => {
    if (sectionClearTimer.current !== null) clearTimeout(sectionClearTimer.current);
    setSectionClearOutcome(null);
    dropWriteWord();
  }, [section, stores.selection]);
  useEffect(
    () => () => {
      if (sectionClearTimer.current !== null) clearTimeout(sectionClearTimer.current);
    },
    [],
  );

  // Site-data types UNchecked for Clear everything — owned here so the
  // scope bar's control and the quota card's checkboxes share it.
  const [clearExcluded, setClearExcluded] = useState<ReadonlySet<SiteDataType>>(new Set());
  const toggleClearType = useCallback((type: SiteDataType) => {
    setClearExcluded((prev) => {
      const next = new Set(prev);
      if (next.has(type)) next.delete(type);
      else next.add(type);
      return next;
    });
  }, []);

  // Hovering Clear everything lights up its reach: the nav rail's
  // covered sections and the card's checked type rows.
  const [clearHovered, setClearHovered] = useState(false);
  const clearTargetSections = useMemo(() => {
    const targets = new Set<StorageSection>();
    if (!clearHovered) return targets;
    if (!clearExcluded.has('cookies')) targets.add('cookies');
    if (!clearExcluded.has('localStorage')) targets.add('local');
    if (!clearExcluded.has('sessionStorage')) targets.add('session');
    if (!clearExcluded.has('indexedDB')) targets.add('indexeddb');
    if (!clearExcluded.has('cacheStorage')) targets.add('cachestorage');
    return targets;
  }, [clearHovered, clearExcluded]);

  // Editor-tab "Reveal in Storage": switch to the target section, then
  // park the target's drill-in (IndexedDB, Cache Storage) and hand the
  // request back as consumed. Two effects because activating a section
  // resets the browser hooks' drill-in (their own reset effect runs
  // first — hook call order — so the open lands after it).
  const revealSection: StorageSection | null =
    reveal === null
      ? null
      : reveal.kind === 'idb'
        ? 'indexeddb'
        : reveal.kind === 'cookies'
          ? 'cookies'
          : reveal.kind === 'cache'
            ? 'cachestorage'
            : reveal.area;
  useEffect(() => {
    if (revealSection !== null) setSection(revealSection);
  }, [revealSection]);
  const selectIdbStore = idb.selectStore;
  const selectCache = cacheStorage.selectCache;
  const pageStore = stores.page;
  const storeRoster = stores.roster;
  const includeStore = stores.includeStore;
  const { includeOrigin: includeCookieOrigin, includePage: includeCookiePage } = cookieScope;
  useEffect(() => {
    if (!reveal || section !== revealSection) return;
    setPendingDrill(reveal.kind === 'idb' || reveal.kind === 'cache' ? reveal : null);
    const row = reveal.row;
    const hasRow = row !== undefined && row !== '';
    if (reveal.kind === 'cookies') {
      if (reveal.highlight !== undefined) {
        const { rows, origin } = reveal.highlight;
        setHighlightedCookies(new Set(rows));
        setHighlightOrigin(origin);
        setPendingHighlight(true);
        // The request's own host joins the listed hosts — every cookie
        // the header names is in its jar; the hosts the user chose stay.
        includeCookieOrigin(origin);
      }
      // A jump's cookie was read through one host, which joins the
      // listed ones; a row with no host named is one of the page's own.
      if (reveal.origin !== undefined) includeCookieOrigin(reveal.origin);
      else if (hasRow) includeCookiePage();
    }
    setPendingRow(hasRow ? { ...reveal, row } : null);
    // An editor tab's own "Reveal in Storage" names no row — its document
    // IS the active row, so the section alone isn't the answer: bring
    // that row into view (the scroll waits for the section's data).
    if (!hasRow && !(reveal.kind === 'cookies' && reveal.highlight !== undefined)) {
      // The entry's store joins the listed ones, or its row is not there
      // to bring into view (a drill-in lists its store as it opens).
      if (reveal.kind === 'dom' && reveal.storeKey !== undefined) includeStore(reveal.storeKey);
      revealActiveRow();
    }
    onRevealConsumed();
  }, [
    reveal,
    revealSection,
    section,
    onRevealConsumed,
    includeStore,
    includeCookieOrigin,
    includeCookiePage,
    revealActiveRow,
  ]);

  // A record's and a cache entry's document is its store's: it opens
  // through the frame of the store the drill-in was opened in, and its
  // row lights by the store's key — whatever frame the store is read
  // through by now.
  const idbStore = idb.selection?.store ?? null;
  const openIdbRecord = useCallback(
    (request: OpenIdbRecordRequest) => {
      if (idbStore === null) return;
      onOpenIdbRecord({ ...request, ...storeAddress(idbStore) });
    },
    [onOpenIdbRecord, idbStore],
  );
  const isIdbRecordActive = useCallback(
    (database: string, store: string, primaryKeyWire: string) =>
      idbStore !== null &&
      activeStorageTabId != null &&
      activeStorageTabId === idbRecordTabId(idbStore.key, database, store, primaryKeyWire),
    [activeStorageTabId, idbStore],
  );
  const cacheStore = cacheStorage.selection?.store ?? null;
  const selectedCacheName = cacheStorage.selection?.cache ?? null;
  const openCacheEntry = useCallback(
    (url: string, method: string) => {
      if (cacheStore === null || selectedCacheName === null) return;
      onOpenCacheEntry({ cache: selectedCacheName, url, method, ...storeAddress(cacheStore) });
    },
    [onOpenCacheEntry, cacheStore, selectedCacheName],
  );
  const isCacheEntryActive = useCallback(
    (url: string, method: string) =>
      cacheStore !== null &&
      selectedCacheName !== null &&
      activeStorageTabId != null &&
      activeStorageTabId === cacheEntryTabId(cacheStore.key, selectedCacheName, url, method),
    [activeStorageTabId, cacheStore, selectedCacheName],
  );
  // A row's document is its store's: it opens through the frame the row
  // was read through.
  const openDomEntry = useCallback(
    (entry: StoredDomEntry) => {
      onOpenDomEntry({ area: domArea, entryKey: entry.key, ...storeAddress(entry.store) });
    },
    [onOpenDomEntry, domArea],
  );
  const isDomEntryActive = useCallback(
    (entry: StoredDomEntry) =>
      activeStorageTabId != null &&
      activeStorageTabId === domStorageEntryTabId(entry.store.key, domArea, entry.key),
    [activeStorageTabId, domArea],
  );

  // ── Cookies section data + write plumbing (jar plane reuse) ────────
  const openCookie = useCallback(
    (cookie: ScopedJarCookie) => {
      onOpenCookie({ cookie, scopeUrl: cookie.scopeUrl });
    },
    [onOpenCookie],
  );
  const openCookieWithEdits = useMemo(
    () =>
      onOpenCookieWithEdits === undefined
        ? undefined
        : (cookie: ScopedJarCookie, form: CookieEditFormValues) =>
            onOpenCookieWithEdits({ cookie, scopeUrl: cookie.scopeUrl }, form),
    [onOpenCookieWithEdits],
  );
  const isCookieActive = useCallback(
    (cookie: SiteJarCookie) => activeStorageTabId != null && activeStorageTabId === cookieTabId(jarCookieToKey(cookie)),
    [activeStorageTabId],
  );
  const jar = cookieScope.cookies;
  const sortedCookies = useMemo<ReadonlyArray<ScopedJarCookie> | null>(() => {
    if (!jar) return jar;
    return [...jar].sort(
      (a, b) => a.name.localeCompare(b.name) || a.domain.localeCompare(b.domain) || a.path.localeCompare(b.path),
    );
  }, [jar]);
  const filteredCookies = useMemo<ReadonlyArray<ScopedJarCookie>>(() => {
    if (!sortedCookies) return [];
    if (filterPredicate.empty) return sortedCookies;
    return sortedCookies.filter((c) => cookieMatches(c, filterPredicate));
  }, [sortedCookies, filterPredicate]);

  // ── Search-jump row resolution ────────────────────────────────────
  // Each effect resolves a parked row once ITS section's data is in:
  // opening the row's document is what makes the grid row active (the
  // grids' single-click semantics), and the reveal scroll brings it
  // into view. A row that no longer exists resolves to the plain
  // section reveal — live storage may have moved since the search ran,
  // and so may the page's stores: a jump whose store has left the page
  // resolves the same way. The page's own store is the sign the roster
  // is in.
  const pendingAreaEntries = pendingRow?.kind === 'dom' ? (pendingRow.area === 'session' ? session : local).entries : null;
  useEffect(() => {
    if (pendingRow?.kind !== 'dom' || pageStore === null) return;
    const landing = jumpStore(storeRoster, pendingRow.storeKey);
    if (landing === null) {
      setPendingRow(null);
      return;
    }
    // The jump's store joins the listed ones and its entry opens
    // through that store's frame.
    includeStore(landing.key);
    onOpenDomEntry({ area: pendingRow.area, entryKey: pendingRow.row, ...storeAddress(landing) });
    revealActiveRow();
    if (filterActive) {
      // Best-effort: the dom open doesn't wait for the read; when it's
      // already in, note a row the filter hides.
      const entry = pendingAreaEntries?.find((e) => e.store.key === landing.key && e.key === pendingRow.row);
      if (entry !== undefined && !domEntryMatches(entry, filterPredicate)) noteRowHiddenByFilter();
    }
    setPendingRow(null);
  }, [
    pendingRow,
    pageStore,
    storeRoster,
    includeStore,
    onOpenDomEntry,
    revealActiveRow,
    filterActive,
    pendingAreaEntries,
    filterPredicate,
    noteRowHiddenByFilter,
  ]);

  const cookieJarRead = cookieScope.hasRead;
  useEffect(() => {
    if (pendingRow?.kind !== 'cookies' || sortedCookies === null) return;
    const cookie = sortedCookies.find((c) => jarCookieRowKey(c) === pendingRow.row);
    // The host the jump named may still be reading: its cookie joins the
    // list with that jar.
    if (cookie === undefined && pendingRow.origin !== undefined && !cookieJarRead(pendingRow.origin)) return;
    if (cookie !== undefined) {
      openCookie(cookie);
      revealActiveRow();
      if (filterActive && !cookieMatches(cookie, filterPredicate)) noteRowHiddenByFilter();
    }
    setPendingRow(null);
  }, [
    pendingRow,
    sortedCookies,
    cookieJarRead,
    openCookie,
    revealActiveRow,
    filterActive,
    filterPredicate,
    noteRowHiddenByFilter,
  ]);

  // A highlight reveal scrolls to its first row once the jar is in; the
  // filter is never auto-cleared — a highlighted row it hides gets the
  // same note a search jump's does.
  useEffect(() => {
    if (!pendingHighlight || highlightedCookies === null || sortedCookies === null) return;
    revealHighlightedRow();
    if (
      filterActive &&
      sortedCookies.some((c) => highlightedCookies.has(jarCookieRowKey(c)) && !cookieMatches(c, filterPredicate))
    ) {
      noteRowHiddenByFilter();
    }
    setPendingHighlight(false);
  }, [
    pendingHighlight,
    highlightedCookies,
    sortedCookies,
    revealHighlightedRow,
    filterActive,
    filterPredicate,
    noteRowHiddenByFilter,
  ]);
  const isCookieHighlighted = useCallback(
    (cookie: SiteJarCookie) => highlightedCookies?.has(jarCookieRowKey(cookie)) ?? false,
    [highlightedCookies],
  );
  const highlightJarRead = highlightOrigin !== null && cookieJarRead(highlightOrigin);
  const highlightedInScope = useMemo(
    () =>
      highlightedCookies === null || sortedCookies === null
        ? 0
        : sortedCookies.filter((c) => highlightedCookies.has(jarCookieRowKey(c))).length,
    [highlightedCookies, sortedCookies],
  );

  // A reveal's drill-in opens in the store the reveal lands in, which
  // joins the listed ones — as a jump's entry does. With that store
  // gone from the page there is nothing to open, nor a row to wait for.
  useEffect(() => {
    if (pendingDrill === null || pageStore === null) return;
    const landing = jumpStore(storeRoster, pendingDrill.storeKey);
    setPendingDrill(null);
    if (landing === null) {
      setPendingRow(null);
      return;
    }
    includeStore(landing.key);
    if (pendingDrill.kind === 'idb') selectIdbStore(landing.key, pendingDrill.database, pendingDrill.store);
    else selectCache(landing.key, pendingDrill.cache);
  }, [pendingDrill, pageStore, storeRoster, includeStore, selectIdbStore, selectCache]);

  // A parked record or entry waits for the drill-in of ITS store: an
  // object store or cache of the same names may be open in another.
  const pendingDrillRowStore =
    pendingRow?.kind === 'idb' || pendingRow?.kind === 'cache' ? jumpStore(storeRoster, pendingRow.storeKey) : null;
  useEffect(() => {
    if (pendingRow?.kind !== 'idb' || pendingDrill !== null) return;
    if (idb.selection?.store.key !== pendingDrillRowStore?.key) return;
    if (idb.selection?.database !== pendingRow.database || idb.selection.objectStore !== pendingRow.store) return;
    if (idb.recordsPage === null) return;
    const record = idb.recordsPage.records.find((r) => r.primaryKeyWire === pendingRow.row);
    if (record !== undefined) {
      openIdbRecord({
        database: pendingRow.database,
        store: pendingRow.store,
        primaryKeyWire: pendingRow.row,
        keyPreview: record.primaryKeyPreview,
      });
      revealActiveRow();
      if (filterActive && !idbRecordMatches(record, filterPredicate)) noteRowHiddenByFilter();
    }
    setPendingRow(null);
  }, [
    pendingRow,
    pendingDrill,
    pendingDrillRowStore,
    idb.selection,
    idb.recordsPage,
    openIdbRecord,
    revealActiveRow,
    filterActive,
    filterPredicate,
    noteRowHiddenByFilter,
  ]);

  useEffect(() => {
    if (pendingRow?.kind !== 'cache' || pendingDrill !== null) return;
    if (cacheStore?.key !== pendingDrillRowStore?.key) return;
    if (selectedCacheName !== pendingRow.cache || cacheStorage.entriesPage === null) return;
    // The row key is `method + ' ' + url` — methods are space-free tokens.
    const sep = pendingRow.row.indexOf(' ');
    const method = pendingRow.row.slice(0, sep);
    const url = pendingRow.row.slice(sep + 1);
    const entry = cacheStorage.entriesPage.entries.find((e) => e.method === method && e.url === url);
    if (entry !== undefined) {
      openCacheEntry(entry.url, entry.method);
      revealActiveRow();
      if (filterActive && !cacheEntryMatches(entry, filterPredicate)) noteRowHiddenByFilter();
    }
    setPendingRow(null);
  }, [
    pendingRow,
    pendingDrill,
    pendingDrillRowStore,
    cacheStore,
    selectedCacheName,
    cacheStorage.entriesPage,
    openCacheEntry,
    revealActiveRow,
    filterActive,
    filterPredicate,
    noteRowHiddenByFilter,
  ]);

  // ── Nav-rail match badges (settings-sidebar idiom) ────────────────
  // While a filter is typed, every section tab shows how many of its
  // rows match — each from the data its hook already loads once
  // `filterActive` ungates it.
  const localEntries = local.entries;
  const sessionEntries = session.entries;
  const navMatchCounts = useMemo<Partial<Record<StorageSection, number>>>(() => {
    if (filterPredicate.empty) return {};
    const counts: Partial<Record<StorageSection, number>> = {};
    if (localEntries) counts.local = localEntries.filter((e) => domEntryMatches(e, filterPredicate)).length;
    if (sessionEntries) counts.session = sessionEntries.filter((e) => domEntryMatches(e, filterPredicate)).length;
    if (sortedCookies) counts.cookies = sortedCookies.filter((c) => cookieMatches(c, filterPredicate)).length;
    if (idb.databases) counts.indexeddb = countIdbStoreMatches(idb.databases, filterPredicate);
    if (cacheStorage.caches) {
      counts.cachestorage = cacheStorage.caches.filter((c) => cacheMatches(c, filterPredicate)).length;
    }
    return counts;
  }, [filterPredicate, localEntries, sessionEntries, sortedCookies, idb.databases, cacheStorage.caches]);

  const cookiesWritable = isCookieJarWritable() && hasScopes;
  const [cookieWriteFailed, setCookieWriteFailed] = useState(false);

  // ── Focused-tool footer status (published to the status bar) ──────
  // The active section's counts, the cross-section match note, and the
  // failure alert, mirrored from the same data the scope note reads.
  // `null` (no data yet / no scopes) makes the footer fall back to the
  // Network line.
  const matchingSections = useMemo(
    () => Object.values(navMatchCounts).filter((count) => count > 0).length,
    [navMatchCounts],
  );
  const usedStores = usage.stores;
  const soleStore = stores.sole;
  const footerStatus = useMemo<StorageFooterStatus | null>(() => {
    if (!hasScopes) return null;
    const common = { section, filterActive, matchingSections };
    if (section === 'cookies') {
      if (!sortedCookies) return null;
      return buildStorageFooterStatus(t, {
        ...common,
        filteredCount: filteredCookies.length,
        totalCount: sortedCookies.length,
        writeFailed: cookieWriteFailed,
        deleteFailed: false,
        readFailed: false,
        quotaUsage: null,
        quotaTotal: null,
      });
    }
    if (section === 'indexeddb' || section === 'cachestorage') {
      const total = section === 'indexeddb' ? idb.databases?.length : cacheStorage.caches?.length;
      if (total === undefined) return null;
      return buildStorageFooterStatus(t, {
        ...common,
        filteredCount: null,
        totalCount: total,
        writeFailed: false,
        deleteFailed: section === 'indexeddb' ? idb.mutationFailed : cacheStorage.mutationFailed,
        readFailed: false,
        quotaUsage: null,
        quotaTotal: null,
      });
    }
    if (section === 'quota') {
      if (usedStores === null) return null;
      // One store has a quota to read its usage against; several draw
      // on pools that do not add up.
      return buildStorageFooterStatus(t, {
        ...common,
        filteredCount: null,
        totalCount: 0,
        writeFailed: false,
        deleteFailed: false,
        readFailed: false,
        quotaUsage: usedStores.reduce((sum, entry) => sum + entry.quota.usage, 0),
        quotaTotal: soleStore !== null && usedStores.length === 1 ? usedStores[0].quota.quota : null,
      });
    }
    if (dom.entries === null) return null;
    return buildStorageFooterStatus(t, {
      ...common,
      filteredCount: filtered.length,
      totalCount: entries.length,
      writeFailed: dom.writeFailed,
      deleteFailed: false,
      readFailed: dom.readFailed,
      quotaUsage: null,
      quotaTotal: null,
    });
  }, [
    hasScopes,
    dom.entries,
    dom.writeFailed,
    dom.readFailed,
    section,
    filterActive,
    matchingSections,
    sortedCookies,
    filteredCookies,
    cookieWriteFailed,
    idb.databases,
    idb.mutationFailed,
    cacheStorage.caches,
    cacheStorage.mutationFailed,
    usedStores,
    soleStore,
    filtered,
    entries,
    t,
  ]);
  useEffect(() => {
    setStorageFooterStatus(footerStatus);
  }, [footerStatus]);
  useEffect(() => () => setStorageFooterStatus(null), []);

  // A cookie written to a host the section does not list joins the
  // listed ones: a save never lands out of sight.
  const cookieRoster = cookieScope.roster;
  const writeCookie = useCallback(
    async (word: WriteWord, edit: JarCookieEdit): Promise<CookieWriteResult> => {
      const writing = writeJarCookie(edit);
      void askWordedWrite(word, async () => (await writing).cookie !== null);
      const result = await writing;
      setCookieWriteFailed(result.cookie === null);
      if (result.cookie !== null) includeCookieOrigin(cookieListingOrigin(result.cookie, cookieRoster));
      return result;
    },
    [askWordedWrite, includeCookieOrigin, cookieRoster],
  );
  // The Add form's cookie is added, a row's form's is saved.
  const addCookie = useCallback((edit: JarCookieEdit) => writeCookie('added', edit), [writeCookie]);
  const saveCookie = useCallback((edit: JarCookieEdit) => writeCookie('saved', edit), [writeCookie]);

  // A pasted batch from the Add popover — the scope bar's "write failed"
  // note answers for the whole run; the popover lists the rows that failed.
  const cookieWriteUrl = cookieScope.writeUrl;
  const addCookieBatch = useMemo(
    () => ({
      scopeUrl: cookieWriteUrl,
      onSubmit: async (edits: readonly JarCookieEdit[]) => {
        const writing = writeJarCookies(edits);
        void askWordedWrite('added', async () => (await writing).every((result) => result.cookie !== null));
        const results = await writing;
        setCookieWriteFailed(results.some((result) => result.cookie === null));
        return results;
      },
    }),
    [cookieWriteUrl, askWordedWrite],
  );

  const deleteCookie = useCallback(
    (cookie: JarCookie) => {
      void askWordedWrite('deleted', async () => {
        const ok = await removeJarCookie(jarCookieToKey(cookie));
        setCookieWriteFailed(!ok);
        return ok;
      });
    },
    [askWordedWrite],
  );

  // Clears what is listed: each selected host's jar, one after another.
  const cookieClearUrls = cookieScope.selectedUrls;
  const clearCookies = useCallback(async (): Promise<boolean> => {
    let ok = true;
    for (const url of cookieClearUrls) ok = (await clearSiteJarCookies(url)) && ok;
    setCookieWriteFailed(!ok);
    return ok;
  }, [cookieClearUrls]);

  const addCookieCanonical = useMemo(() => {
    let domain = '';
    try {
      domain = new URL(cookieWriteUrl).hostname;
    } catch {
      domain = '';
    }
    return emptyEditForm({ domain, secure: cookieWriteUrl.startsWith('https:') });
  }, [cookieWriteUrl]);

  const canWrite = available && dom.entries !== null && stores.selected.length > 0;

  // The active section's scope-bar clear gesture, `null` when there is
  // nothing to clear (or nothing visible to clear yet).
  const sectionClear: (() => Promise<boolean>) | null =
    section === 'cookies'
      ? cookiesWritable && isCookieJarSiteClearable() && (sortedCookies?.length ?? 0) > 0
        ? clearCookies
        : null
      : section === 'indexeddb'
        ? (idb.databases?.length ?? 0) > 0
          ? idb.clearListed
          : null
        : section === 'cachestorage'
          ? (cacheStorage.caches?.length ?? 0) > 0
            ? cacheStorage.clearListed
            : null
          : section === 'quota'
            ? null
            : canWrite && entries.length > 0
              ? dom.clearListed
              : null;

  // The scope-bar note — the same keyed count/alert vocabulary the
  // footer line reads, ' · ' joined (independent-clause join).
  const scopeNote =
    section === 'cookies'
      ? [
          sortedCookies
            ? t('panel.storage.count.cookiesOf', { shown: filteredCookies.length, count: sortedCookies.length })
            : '',
          cookieWriteFailed ? ` · ${t('panel.storage.note.writeFailed')}` : '',
        ].join('')
      : section === 'indexeddb'
        ? [
            idb.databases ? t('panel.storage.count.databases', { count: idb.databases.length }) : '',
            idb.mutationFailed ? ` · ${t('panel.storage.note.deleteFailed')}` : '',
          ].join('')
        : section === 'cachestorage'
          ? [
              cacheStorage.caches ? t('panel.storage.count.caches', { count: cacheStorage.caches.length }) : '',
              cacheStorage.mutationFailed ? ` · ${t('panel.storage.note.deleteFailed')}` : '',
            ].join('')
          : section === 'quota'
            ? ''
            : [
                dom.entries ? t('panel.storage.count.itemsOf', { shown: filtered.length, count: entries.length }) : '',
                dom.truncated ? ` · ${t('panel.storage.note.truncated')}` : '',
                dom.readFailed ? ` · ${t('panel.storage.note.readFailed')}` : '',
                dom.writeFailed ? ` · ${t('panel.storage.note.writeFailed')}` : '',
              ].join('');

  const hostMenuLabels = useMemo<ScopeMenuLabels>(
    () => ({
      title: t('panel.storage.cookies.hosts.title'),
      all: t('panel.storage.cookies.hosts.all'),
      some: t('panel.storage.cookies.hosts.some'),
    }),
    [t],
  );
  const originMenuLabels = useMemo<ScopeMenuLabels>(
    () => ({
      title: t('panel.storage.origins.title'),
      all: t('panel.storage.origins.all'),
      some: t('panel.storage.origins.some'),
    }),
    [t],
  );
  const partitionedChip = (store: StorageStore): React.ReactNode =>
    store.partitioned ? (
      <span
        className="dt-storage-partition-chip"
        title={t('panel.storage.partitionedTitle', {
          site: store.scope.partition?.topLevelSite ?? t('panel.storage.partitionFallback'),
        })}
      >
        {t('panel.storage.partitionedChip')}
      </span>
    ) : null;

  return (
    <div className="dt-panel" ref={rootRef}>
      <PanelHeader
        wiring={wiring}
        title={
          <div className="dt-header-filter-row">
            {collapseToggle !== undefined ? (
              <PlaneCollapseCaret label={t('panel.toolWindows.storage')} onCollapse={collapseToggle} />
            ) : (
              <strong className="dt-header-panel-name">{t('panel.toolWindows.storage')}</strong>
            )}
            <div className="dt-filter-separator" />
            <FilterInput
              value={textFilter}
              onChange={setTextFilter}
              config={filterConfig}
              onConfigChange={setFilterConfig}
              hasError={filterPredicate.error}
              ariaLabel={t('panel.storage.filterAria')}
            />
            <div className="dt-filter-separator" />
            <button
              type="button"
              className="dt-toolbar-icon"
              onClick={refreshAsked.ask}
              data-hover-name={t('panel.storage.refreshTitle')}
              aria-label={t('panel.storage.refreshAria')}
            >
              <RefreshIcon />
            </button>
          </div>
        }
      />
      <WorkingLine active={refreshAsked.asked || writeAsked} landing={writeLanding} />
      <FilterHiddenNote
        hint={filterHint}
        message={t('panel.storage.revealedHidden')}
        onClearFilter={clearFilterForHint}
        onDismiss={dismissFilterHint}
      />

      <div className="dt-storage-layout">
        <nav className="dt-storage-nav" aria-label={t('panel.storage.nav.aria')}>
          {SECTIONS.map((s) => (
            <button
              key={s.value}
              type="button"
              className={`dt-storage-nav-item${
                clearTargetSections.has(s.value) ? ' dt-storage-nav-item--clear-target' : ''
              }`}
              data-active={section === s.value}
              onClick={() => setSection(s.value)}
              title={t(s.labelKey)}
            >
              <span className="dt-storage-nav-icon">{s.icon}</span>
              {/* Classed so the pane-width container query can collapse
                  the rail to icons-only (panel-responsive.css); the
                  button title above keeps the name discoverable there. */}
              <span className="dt-storage-nav-label">{t(s.labelKey)}</span>
              {navMatchCounts[s.value] !== undefined && navMatchCounts[s.value] !== 0 && (
                <span
                  className="dt-storage-nav-badge"
                  title={t('panel.storage.nav.badgeTitle', { count: navMatchCounts[s.value] ?? 0 })}
                >
                  {navMatchCounts[s.value]}
                </span>
              )}
            </button>
          ))}
        </nav>

        <div className="dt-storage-main">
          {hasScopes && (
            <div className="dt-storage-scope-bar">
              {section === 'cookies' ? (
                <ScopeMenu
                  roster={cookieScope.roster}
                  selection={cookieScope.selection}
                  counts={cookieScope.counts}
                  labels={hostMenuLabels}
                  onToggle={cookieScope.toggleHost}
                  onToggleAll={cookieScope.toggleAll}
                />
              ) : (
                // A store's count is what the section lists of it: its
                // rows — or, for Usage, the bytes it uses.
                <ScopeMenu
                  roster={stores.roster}
                  selection={stores.selection}
                  counts={
                    section === 'quota'
                      ? usage.counts
                      : section === 'indexeddb'
                        ? idb.counts
                        : section === 'cachestorage'
                          ? cacheStorage.counts
                          : dom.counts
                  }
                  formatCount={section === 'quota' ? formatSize : undefined}
                  labels={originMenuLabels}
                  onToggle={stores.toggleStore}
                  onToggleAll={stores.toggleAll}
                  renderTag={partitionedChip}
                />
              )}
              {namedStore !== null && partitionedChip(namedStore)}
              <span className="dt-storage-scope-note">{scopeNote}</span>
              {/* A header may name a cookie the jar does not hold — one the
                  browser dropped, or one gone since. Its host's jar read,
                  the chip says so rather than count no rows. */}
              {section === 'cookies' && highlightedCookies !== null && (highlightedInScope > 0 || highlightJarRead) && (
                <button
                  type="button"
                  className="dt-storage-highlight-chip"
                  title={t('panel.storage.cookies.clearHighlight')}
                  onClick={() => setHighlightedCookies(null)}
                >
                  {highlightedInScope > 0
                    ? t('panel.storage.cookies.highlighted', { count: highlightedInScope })
                    : t('panel.storage.cookies.notInJar')}
                  <span aria-hidden="true"> ×</span>
                </button>
              )}
              {section === 'quota' ? (
                <ClearSiteDataControl usage={usageAsked} excluded={clearExcluded} onHoverChange={setClearHovered} />
              ) : (
                // Clear, then Add at the edge — Add holds its place as
                // Clear comes and goes with the rows. A write's word
                // stands left of both and moves neither.
                <span className="dt-storage-scope-actions">
                  {writeWord !== null && (
                    <span className="dt-storage-write-word" data-word={writeWord} role="status">
                      {t(WRITE_WORD_KEYS[writeWord])}
                    </span>
                  )}
                  {(sectionClear !== null || sectionClearOutcome === 'ok' || sectionClearOutcome === 'fail') && (
                    <span className="dt-storage-clear-group">
                      {sectionClearOutcome === 'ok' ? (
                        <span className="dt-storage-quota-clear-done" role="status">
                          {t('panel.storage.cleared')}
                        </span>
                      ) : sectionClearOutcome === 'fail' ? (
                        <span className="dt-storage-quota-clear-failed">{t('panel.storage.clearFailed')}</span>
                      ) : null}
                      {sectionClear !== null &&
                        sectionClearOutcome !== 'pending' &&
                        sectionClearOutcome !== 'ok' && (
                          <ClearAllButton
                            section={section}
                            onClear={() => askWrite(() => runSectionClear(sectionClear))}
                          />
                        )}
                    </span>
                  )}
                  {section === 'cookies' ? (
                    cookiesWritable && (
                      <CookieEditPopover
                        mode="add"
                        canonical={addCookieCanonical}
                        batch={addCookieBatch}
                        onOpenDraft={
                          onOpenCookieDraft ? (form) => onOpenCookieDraft(form, cookieWriteUrl) : undefined
                        }
                        onSubmit={addCookie}
                      >
                        <button type="button" className="dt-storage-add" title={t('panel.storage.add.cookieTitle')}>
                          {t('panel.storage.add.cookie')}
                        </button>
                      </CookieEditPopover>
                    )
                  ) : section === 'local' || section === 'session' ? (
                    <button
                      type="button"
                      className="dt-storage-add"
                      onClick={() => setAdding(true)}
                      disabled={!canWrite}
                    >
                      {t('panel.storage.add.item')}
                    </button>
                  ) : null}
                </span>
              )}
            </div>
          )}

          <div className="dt-storage-body">
            {section === 'cookies' ? (
              <CookiesBody
                ready={available && hasScopes}
                cookies={sortedCookies}
                filteredCookies={filteredCookies}
                soleHost={cookieScope.soleHost}
                writable={cookiesWritable}
                onApplyEdit={saveCookie}
                onDelete={deleteCookie}
                onOpen={openCookie}
                onOpenWithEdits={openCookieWithEdits}
                isActive={isCookieActive}
                isHighlighted={isCookieHighlighted}
              />
            ) : section === 'indexeddb' || section === 'cachestorage' || section === 'quota' ? (
              available && hasScopes ? (
                section === 'indexeddb' ? (
                  <IndexedDbSection
                    idb={idbAsked}
                    stores={stores.selected}
                    filter={filterPredicate}
                    onOpenRecord={openIdbRecord}
                    isRecordActive={isIdbRecordActive}
                  />
                ) : section === 'cachestorage' ? (
                  <CacheStorageSection
                    cache={cacheAsked}
                    stores={stores.selected}
                    filter={filterPredicate}
                    onOpenEntry={openCacheEntry}
                    isEntryActive={isCacheEntryActive}
                  />
                ) : (
                  <StorageQuotaCard
                    usage={usageAsked}
                    single={stores.sole !== null}
                    excluded={clearExcluded}
                    onToggleType={toggleClearType}
                    highlightTargets={clearHovered}
                  />
                )
              ) : (
                <div className="dt-empty-hero">
                  <strong>{t('panel.storage.empty.noOriginsTitle')}</strong>
                  <span className="dt-empty-hero-sub">{t('panel.storage.empty.noOriginsSub')}</span>
                </div>
              )
            ) : (
              <StorageBody
                available={available}
                hasScopes={hasScopes}
                dom={domAsked}
                stores={stores.selected}
                section={section}
                entries={filtered}
                totalCount={entries.length}
                adding={adding}
                onCloseAdd={() => setAdding(false)}
                onOpenEntry={openDomEntry}
                isEntryActive={isDomEntryActive}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/** Two-step inline confirm — first click arms, second commits. The
 *  per-section wording is whole-sentence keys (no noun stitching);
 *  Usage never renders this button, so it falls back to the DOM areas. */
const CLEAR_ALL_KEYS: Partial<
  Record<StorageSection, { label: MessageKey; title: MessageKey; armedTitle: MessageKey }>
> = {
  local: {
    label: 'panel.storage.clear.label.local',
    title: 'panel.storage.clear.title.local',
    armedTitle: 'panel.storage.clear.armedTitle.local',
  },
  session: {
    label: 'panel.storage.clear.label.session',
    title: 'panel.storage.clear.title.session',
    armedTitle: 'panel.storage.clear.armedTitle.session',
  },
  cookies: {
    label: 'panel.storage.clear.label.cookies',
    title: 'panel.storage.clear.title.cookies',
    armedTitle: 'panel.storage.clear.armedTitle.cookies',
  },
  indexeddb: {
    label: 'panel.storage.clear.label.indexeddb',
    title: 'panel.storage.clear.title.indexeddb',
    armedTitle: 'panel.storage.clear.armedTitle.indexeddb',
  },
  cachestorage: {
    label: 'panel.storage.clear.label.cachestorage',
    title: 'panel.storage.clear.title.cachestorage',
    armedTitle: 'panel.storage.clear.armedTitle.cachestorage',
  },
};

/** A section's Clear — it asks in the panel's small question before it
 *  empties what is listed. */
function ClearAllButton({ section, onClear }: { section: StorageSection; onClear: () => Promise<boolean> }) {
  const t = useT();
  const keys = CLEAR_ALL_KEYS[section] ?? CLEAR_ALL_KEYS.local;
  if (!keys) return null;
  return (
    <ConfirmPopover
      title={t('panel.storage.confirmClear')}
      description={t(keys.armedTitle)}
      okText={t(keys.label)}
      onConfirm={() => void onClear()}
    >
      <button type="button" className="dt-storage-clear" title={t(keys.title)}>
        {t(keys.label)}
      </button>
    </ConfirmPopover>
  );
}

interface StorageBodyProps {
  available: boolean;
  hasScopes: boolean;
  dom: DomStorageSetState;
  /** The listed stores — the ones the rows come from. */
  stores: ReadonlyArray<StorageStore>;
  section: StorageSection;
  entries: ReadonlyArray<StoredDomEntry>;
  totalCount: number;
  adding: boolean;
  onCloseAdd: () => void;
  onOpenEntry: (entry: StoredDomEntry) => void;
  isEntryActive: (entry: StoredDomEntry) => boolean;
}

function StorageBody({
  available,
  hasScopes,
  dom,
  stores,
  section,
  entries,
  totalCount,
  adding,
  onCloseAdd,
  onOpenEntry,
  isEntryActive,
}: StorageBodyProps) {
  const t = useT();
  const origin = stores.length === 1 ? stores[0].label : null;

  if (!available) {
    return (
      <div className="dt-empty-hero">
        <strong>{t('panel.storage.empty.notAvailableTitle')}</strong>
        <span className="dt-empty-hero-sub">{t('panel.storage.empty.notAvailableSub')}</span>
      </div>
    );
  }
  if (!hasScopes) {
    return (
      <div className="dt-empty-hero">
        <strong>{t('panel.storage.empty.noOriginsTitle')}</strong>
        <span className="dt-empty-hero-sub">{t('panel.storage.empty.noOriginsDomSub')}</span>
      </div>
    );
  }
  if (dom.entries === null) {
    return <div className="dt-empty">{t('panel.storage.empty.loading')}</div>;
  }
  if (dom.unreadable) {
    return (
      <div className="dt-empty-hero">
        <strong>{t('panel.storage.empty.unavailableTitle')}</strong>
        <span className="dt-empty-hero-sub">
          {t('panel.storage.empty.unavailableSub', { origin: origin ?? t('panel.storage.thisOrigin') })}
        </span>
      </div>
    );
  }
  if (totalCount === 0 && !adding) {
    return (
      <div className="dt-empty">
        {origin === null
          ? t('panel.storage.empty.noItemsOrigins', { area: areaName(section) })
          : t('panel.storage.empty.noItems', { area: areaName(section), origin })}
      </div>
    );
  }
  if (entries.length === 0 && !adding) {
    return <div className="dt-empty">{t('panel.storage.empty.noItemsMatch')}</div>;
  }
  return (
    <StorageGrid
      area={section === 'session' ? 'session' : 'local'}
      entries={entries}
      stores={stores}
      adding={adding}
      onCloseAdd={onCloseAdd}
      onCommit={dom.applyEdit}
      onRemove={dom.removeEntry}
      fetchFullValue={dom.fetchFullValue}
      onOpenEntry={onOpenEntry}
      isEntryActive={isEntryActive}
    />
  );
}

interface CookiesBodyProps {
  /** A host is installed and the page has a frame to read cookies for. */
  ready: boolean;
  /** `null` while the first jar lookup for this scope is in flight. */
  cookies: ReadonlyArray<ScopedJarCookie> | null;
  filteredCookies: ReadonlyArray<ScopedJarCookie>;
  /** The one listed host, `null` when several (or none) are. */
  soleHost: string | null;
  writable: boolean;
  onApplyEdit: (edit: JarCookieEdit) => Promise<CookieWriteResult>;
  onDelete: (cookie: JarCookie) => void;
  onOpen: (cookie: ScopedJarCookie) => void;
  onOpenWithEdits?: (cookie: ScopedJarCookie, form: CookieEditFormValues) => void;
  isActive: (cookie: SiteJarCookie) => boolean;
  isHighlighted: (cookie: SiteJarCookie) => boolean;
}

function CookiesBody({
  ready,
  cookies,
  filteredCookies,
  soleHost,
  writable,
  onApplyEdit,
  onDelete,
  onOpen,
  onOpenWithEdits,
  isActive,
  isHighlighted,
}: CookiesBodyProps) {
  const t = useT();

  if (!isCookieJarReadable()) {
    return (
      <div className="dt-empty-hero">
        <strong>{t('panel.storage.empty.cookiesUnavailableTitle')}</strong>
        <span className="dt-empty-hero-sub">{t('panel.storage.empty.cookiesUnavailableSub')}</span>
      </div>
    );
  }
  if (!ready) {
    return (
      <div className="dt-empty-hero">
        <strong>{t('panel.storage.empty.noOriginsTitle')}</strong>
        <span className="dt-empty-hero-sub">{t('panel.storage.empty.noOriginsCookiesSub')}</span>
      </div>
    );
  }
  if (cookies === null) {
    return <div className="dt-empty">{t('panel.storage.empty.loading')}</div>;
  }
  if (cookies.length === 0) {
    return (
      <div className="dt-empty">
        {soleHost === null
          ? t('panel.storage.empty.noCookiesHosts')
          : t('panel.storage.empty.noCookies', { origin: soleHost })}
      </div>
    );
  }
  if (filteredCookies.length === 0) {
    return <div className="dt-empty">{t('panel.storage.empty.noCookiesMatch')}</div>;
  }
  return (
    <CookiesSection
      cookies={filteredCookies}
      writable={writable}
      onApplyEdit={onApplyEdit}
      onDelete={onDelete}
      onOpen={onOpen}
      onOpenWithEdits={onOpenWithEdits}
      isActive={isActive}
      isHighlighted={isHighlighted}
    />
  );
}
