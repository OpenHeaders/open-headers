import 'allotment/dist/style.css';
import { GlobalOutlined } from '@ant-design/icons';
import { hostNavigation } from '@openheaders/core/navigation';
import type { RequestLifecycle } from '@openheaders/core/request-lifecycle';
import { RULE_ENTITY_TYPE } from '@openheaders/core/sync';
import { generateUid, isFetchRealizableNow, isRuleComplete } from '@openheaders/core/utils';
import {
  EnvironmentProvider,
  FilesProvider,
  LiveVariablesProvider,
  LiveWorkflowsProvider,
  OAuthBundlesProvider,
  PauseMarkersProvider,
  RequestsProvider,
  RuleProvider,
  VaultProvider,
  WorkspaceVariablesProvider,
} from '@openheaders/ui/context';
import {
  ActiveEditorDirtyProvider,
  ActiveFieldFocusProvider,
  ActiveTabEntityProvider,
  AwarenessIdentityProvider,
  SurfaceAwarenessPublisher,
  type SurfaceIdentityHandle,
} from '@openheaders/ui/shared/awareness';
import type {
  BottomPanelAlignment,
  BottomPanelSplit,
  DockSlot,
  SidebarLayoutVariant,
} from '@openheaders/ui/shared/dock-layout';
import {
  createShellEventBus,
  makeEditorTabCollisionDetection,
  railWidths,
  ShellEventBusContext,
  ShellLayout,
  useFocusRegion,
} from '@openheaders/ui/shared/dock-layout';
import type { EditingScopeViewStateApi } from '@openheaders/ui/shared/editing-scope-view-state';
import ErrorBoundary from '@openheaders/ui/components/ErrorBoundary';
import UnitErrorFallback from '@openheaders/ui/components/UnitErrorFallback';
import { useT } from '@openheaders/ui/context/LocaleContext';
import {
  getNotificationsPanelInfo,
  NotificationsPanel,
  useAppUpdateNotification,
  useDesktopAppSuggestion,
  useSeedNotifications,
  useUpdatedNotification,
} from '@openheaders/ui/shared/notifications';
import { HoverNames } from '@openheaders/ui/shared/hover-name';
import { InfoPopoverContainerProvider } from '@openheaders/ui/shared/info-popover';
import { noteFeatureUsed, noteViewportSeen } from '@openheaders/ui/shared/product-telemetry';
import { COMPACT_VALUE_TITLE_KEYS } from '@openheaders/ui/shared/value-detection';
import type { ValueViewTabTarget } from '@openheaders/ui/workbench/components/value-editors/useValueViewAction';
import { DocsNavProvider, useDocsNav } from '@openheaders/ui/shared/docs/use-docs-nav';
import { useActiveWorkspaceId } from '@openheaders/ui/shared/hooks/readers/useActiveWorkspaceId';
import { useEnvironments } from '@openheaders/ui/shared/hooks/readers/useEnvironments';
import { VariablePopoverProvider } from '@openheaders/ui/workbench/components/template-input/VariablePopoverHost';
import WhatsNewModal from '@openheaders/ui/workbench/components/whats-new/WhatsNewModal';
import { ReportIssueDialog } from '@openheaders/ui/workbench/support';
import { EnvSwitcherProvider, useEnvSwitcher } from '@openheaders/ui/workbench/services/env-switcher';
import { useSetting } from '@openheaders/ui/workbench/settings/hooks';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { type ConsoleRevealRequest, ConsoleView } from './components/ConsoleView';
import PanelDocsWindow from './components/docs/PanelDocsWindow';
import { FILTER_BOX_DOC_ID } from './components/docs/registry';
import { FilterSyntaxDocsProvider } from './components/filter-syntax-docs';
import { ColumnWidthsProvider } from './components/held-column-widths';
import { HeldWindowStrip } from './components/HeldWindowStrip';
import { HeldWindowWaiting } from './components/HeldWindowWaiting';
import { InspectorDetailContent } from './components/InspectorDetailContent';
import { InspectorEditorGroupRenderer } from './components/InspectorEditorGroupRenderer';
import { OwnBodyCaptureProvider } from './components/OwnBodyCaptureProvider';
import { MatchedRulesPanel } from './components/MatchedRulesPanel';
import PanelStatusBar from './components/PanelStatusBar';
import { PanelToolbar } from './components/PanelToolbar';
import { useReloadPageShortcut } from './components/reload-page-shortcut';
import { RuleExecutions } from './components/RuleExecutions';
import { RulePopoverProvider } from './components/RulePopoverHost';
import { PanelOffersProviders } from './offers/PanelOffersProviders';
import { SearchPanel } from './components/SearchPanel';
import { CacheEntryEditorTab } from './components/storage/CacheEntryEditorTab';
import { CookieEditorTab } from './components/storage/CookieEditorTab';
import { DomStorageEntryEditorTab } from './components/storage/DomStorageEntryEditorTab';
import { IdbRecordEditorTab } from './components/storage/IdbRecordEditorTab';
import type { OpenIdbRecordRequest } from './components/storage/IndexedDbSection';
import {
  type OpenCacheEntryRequest,
  type OpenCookieRequest,
  type OpenDomStorageEntryRequest,
  StoragePanel,
  type StorageRevealRequest,
} from './components/storage/StoragePanel';
import type { FilterHiddenHint } from './components/FilterHiddenNote';
import { SiteWorkerLine } from './components/SiteWorkerLine';
import { TrafficList } from './components/TrafficList';
import type { ColumnKey } from './components/traffic/columns';
import { DEFAULT_VISIBLE_COLUMNS } from './components/traffic/columns';
import { matchesPanelFilters } from './components/traffic/row-filter';
import { type ConsoleRequestJoin, consoleRequestJoin } from './data/console-request-join';
import { hostEditsAndSends, requestSentSince } from './data/edit-and-send';
import { ListedRequestsContext, type SentRequest, useListedRequestsSource } from './data/sent-request';
import type { SearchFooterStatus } from './data/footer-status';
import { useHeldWindow, useHeldWindowTitle, useHeldWindowUnsaved } from './data/held-window';
import { deriveXhrLogEntries } from './data/console-xhr-log';
import { DEFAULT_FILTER_CONFIG, hasFilterError, parseFilter } from './data/filter-engine';
import { focusStore, setFocusedDock, setFocusedRegion } from './data/stores/focus-store';
import type { InspectorRowWithFires } from './data/inspector-row-projection';
import {
  type NewerRequest,
  newerRequestFiredBy,
  newerRequestWithContent,
  newerRequestWithSentBody,
} from './data/newer-request';
import type { TabDebugStanding } from './data/tab-debug-standing';
import { type PageReloadOffer, PageReloadOfferContext } from './data/page-reload-offer';
import {
  buildCacheEntryTab,
  buildCookieDraftTab,
  buildCookieTab,
  buildDomStorageEntryTab,
  buildIdbRecordTab,
  buildRequestEditTab,
  buildRuleEditorDraftTab,
  buildRuleEditorTab,
  buildRuleValueTab,
  buildValueViewTab,
  type DetailSection,
  type InspectorTab,
  tabIsDirty,
  tabPillLabel,
} from './data/inspector-tab';
import {
  type RuleEditorDocumentTarget,
  RuleEditorDocumentIntentProvider,
  useRegisterRuleEditorDocumentOpener,
} from './data/rule-editor-document-intent';
import {
  type RuleValueDocumentTarget,
  useRegisterValueDocumentOpener,
  ValueDocumentIntentProvider,
} from './data/value-document-intent';
import { jarUrlOrigin } from './data/cookies/cookie-hosts';
import type { CookieRevealTarget } from './data/cookies/cookie-reveal';
import { StorageRevealIntentProvider, useRegisterCookieRevealer } from './data/storage-reveal-intent';
import { useRegisterValueViewOpener, ValueViewIntentProvider } from './data/value-view-intent';
import { RequestEditTab } from './components/request-edit/RequestEditTab';
import { RuleEditorTab } from './components/rule-editor-document/RuleEditorTab';
import { ValueDocumentTab } from './components/value-document/ValueDocumentTab';
import { ValueViewDocumentTab } from './components/value-view/ValueViewDocumentTab';
import { type CookieEditFormValues, jarCookieToKey } from './data/cookies/cookie-edit';
import type { JarCookieKey } from './data/cookies/cookie-jar-cache';
import type { DomStorageArea } from './data/storage/storage-inspector-host';
import type { StoreAddress } from './data/storage/storage-stores';
import { tabBadge } from './components/method-color';
import { TabToolIcon } from './components/TabToolIcon';
import { useParityDebugHook } from './data/parity-debug-hook';
import { PANEL_TOOL_WINDOW_MAP, type PanelToolWindowId } from './data/tool-windows';
import { useConsoleClient } from './data/stores/use-console-client';
import { useFireClient } from './data/stores/use-fire-client';
import { useJsContexts } from './data/stores/use-js-contexts';
import { useInspectorEditorGroups } from './data/use-inspector-editor-groups';
import { type TabSaveRefMap, useTabCloseGuard } from './data/use-tab-close-guard';
import { useLifecycleClient } from './data/stores/use-lifecycle-client';
import { useNavClearFloor } from './data/use-nav-clear-floor';
import { usePageClient } from './data/stores/use-page-client';
import { usePanelData } from './data/use-panel-data';
import { useRequestOrigins } from './data/cookies/use-request-origins';
import { useResourceTimingClient } from './data/stores/use-resource-timing-client';
import { type PanelViewState, usePanelEditingScopeViewState, usePanelToolLayout } from './data/use-panel-tool-layout';
import { PanelResponsiveProvider, usePanelResponsive, useNarrowLayout } from './responsive';
import { usePanelUiState } from './data/use-panel-ui-state';
import { useWindowViewChoice, WindowViewChoicesProvider } from './data/window-view-choices';
import { useCacheBypass } from './data/use-cache-bypass';
import { useFooterSummary } from './data/use-footer-summary';
import { useHarExport } from './data/har/use-har-export';
import { useInspectorTabJumps } from './data/use-inspector-tab-jumps';
import { useRulesLookup } from './data/rule-create/use-rules-lookup';
import { consoleDocInputs } from './data/search/console-search-docs';
import type { SearchTarget } from './data/search/search-doc';
import { enumerateStorageDocs } from './data/search/storage-search-docs';
import type { SearchDocProviders } from './data/search/use-search';
import { useSearchSession } from './data/search/use-search-session';

// ── Shell event bus (created once, stable across renders) ────────────

const busHandle = createShellEventBus();

// Scope editor-tab collisions to the devpanel's tab-bar selector so an
// in-flight tab drag doesn't light up activity bars / tool-window sidebars.
const editorTabCollisionDetection = makeEditorTabCollisionDetection('.dt-editor-tab-bar');

// ── Panel sizes ──────────────────────────────────────────────────────

/** The user's seam drags as shares of the panel document — null until
    dragged, so the seed applies. Session-local: the panel never persists
    pane sizes, but the shell reports each drag end here so a later size
    recompute (a settled re-dock width) re-applies the user's split
    instead of the seed. */
interface PanelPaneShares {
  sidebar: number | null;
  inspector: number | null;
  bottom: number | null;
}

const NO_PANE_SHARES: PanelPaneShares = { sidebar: null, inspector: null, bottom: null };

/** The search result a request's details mark, where a search led to them. */
interface RequestDetailSearch {
  highlight?: string;
  section?: string;
  lineNumber?: number;
  matchIndex?: number;
}

const clampPx = (px: number, min: number, max: number) => Math.max(min, Math.min(max, px));

function getPanelSizes(shares: PanelPaneShares, railsWidth: number) {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  // Half of the room between the two rails: the sidebar and the editor open even.
  const half = Math.round((vw - railsWidth) * 0.5);
  const sidebarMax = Math.round(vw * 0.65);
  return {
    // `resetTarget` = the seed, so a sash double-click restores the
    // default split (50/50 sidebar, seed-width inspector) instead of
    // the workbench's reset-to-min behavior.
    sidebar: {
      preferred: clampPx(shares.sidebar !== null ? Math.round(shares.sidebar * vw) : half, 180, sidebarMax),
      min: 180,
      max: sidebarMax,
      resetTarget: half,
    },
    inspector: {
      preferred: clampPx(shares.inspector !== null ? Math.round(shares.inspector * vw) : 400, 180, 500),
      min: 180,
      max: 500,
      resetTarget: 400,
    },
    bottom: {
      preferred: clampPx(shares.bottom !== null ? Math.round(shares.bottom * vh) : 160, 80, 400),
      min: 80,
      max: 400,
    },
    editorMin: 120,
  };
}

// ── App (provides the event bus context) ─────────────────────────────

interface AppProps {
  /**
   * Host-supplied surface identity resolver. The chrome
   * `devtools.inspectedWindow` / `tabs` lookups live in the extension
   * host (`resolveDevPanelIdentity`); this component stays host-agnostic.
   */
  resolveIdentity: () => SurfaceIdentityHandle;
  /**
   * The panel runs in a window of its own, not inside the browser's
   * developer tools — what it says about missing content names Debug mode
   * alone, the one way there.
   */
  ownWindow?: boolean;
  /**
   * The tab the panel inspects, as the host names it now. Where the host
   * can point the panel at another tab, everything bound to the tab mounts
   * again on the new one; the layout and the workspace around it stay.
   */
  inspectedTabId?: number | null;
}

export default function App({ resolveIdentity, ownWindow, inspectedTabId }: AppProps) {
  const devPanelIdentity = useMemo(() => resolveIdentity(), [resolveIdentity]);
  const workspaceId = useActiveWorkspaceId();
  return (
    <AwarenessIdentityProvider value={devPanelIdentity} workspaceId={workspaceId}>
      <ActiveFieldFocusProvider>
        <ActiveEditorDirtyProvider>
          <ActiveTabEntityProvider>
            <DevPanelAwarenessPublisher />
            <ShellEventBusContext.Provider value={busHandle.bus}>
              <PauseMarkersProvider surfaceId="panel">
                <RuleProvider surfaceId="panel">
                  <EnvironmentProvider surfaceId="panel">
                    <WorkspaceVariablesProvider surfaceId="panel">
                      <VaultProvider surfaceId="panel">
                        <LiveVariablesProvider surfaceId="panel">
                          <LiveWorkflowsProvider surfaceId="panel">
                            <RequestsProvider surfaceId="panel">
                              <FilesProvider>
                                <OAuthBundlesProvider surfaceId="panel">
                                  <EnvSwitcherProvider>
                                    {/* DocsNav must wrap the popover providers: the rule/variable
                                        popover bodies render docs `(i)` affordances (ConditionEditor's
                                        DocInfo), and the hover-host Provider renders them from ITS tree
                                        position — below DocsNav or `useDocsNav` throws. */}
                                    <DocsNavProvider>
                                      <InfoPopoverContainerProvider
                                        resolver={(trigger) =>
                                          // A trigger inside the toolbar's narrow-width "⋯"
                                          // overflow body portals into THAT body — keeping the
                                          // nested menu's DOM inside the overflow popover's
                                          // subtree, so interacting with it doesn't read as an
                                          // outside click and cascade-close the overflow menu.
                                          trigger.closest<HTMLElement>('.dt-toolbar-overflow-body') ??
                                          // A trigger inside the hover-anchored waterfall popover
                                          // portals into that popover's overlay — hovering the
                                          // nested info popover then still counts as hovering the
                                          // outer content, so the outer popover stays open.
                                          trigger.closest<HTMLElement>('.dt-waterfall-pop-overlay') ??
                                          trigger.closest<HTMLElement>('.dt-panel-root') ??
                                          null
                                        }
                                      >
                                        {/* Above the cards' host: a card is drawn from the host's
                                            tree position and reads what it may write from here. */}
                                        <PanelOffersProviders workspaceId={workspaceId}>
                                          <VariablePopoverProvider>
                                            {/* Above the rule popover host: its editor bodies render
                                                from the host's tree position and reach the editor
                                                tab group only through this intent seam. */}
                                            <ValueDocumentIntentProvider>
                                              <ValueViewIntentProvider>
                                                <RuleEditorDocumentIntentProvider>
                                                  <StorageRevealIntentProvider>
                                                    <RulePopoverProvider>
                                                      {/* Above the request tabs and the part mounted again
                                                          for each tab: a column dragged in one request's
                                                          tab is as wide in every other's, and one dragged
                                                          in the Storage tool on every tab it inspects. */}
                                                      <ColumnWidthsProvider>
                                                        {/* Above the part mounted again for each tab: a
                                                            filter or a column the person set is the
                                                            window's, on every tab it inspects. */}
                                                        <WindowViewChoicesProvider>
                                                          <PanelContent
                                                            ownWindow={ownWindow}
                                                            inspectedTabId={inspectedTabId ?? null}
                                                          />
                                                        </WindowViewChoicesProvider>
                                                      </ColumnWidthsProvider>
                                                    </RulePopoverProvider>
                                                  </StorageRevealIntentProvider>
                                                </RuleEditorDocumentIntentProvider>
                                              </ValueViewIntentProvider>
                                            </ValueDocumentIntentProvider>
                                          </VariablePopoverProvider>
                                        </PanelOffersProviders>
                                      </InfoPopoverContainerProvider>
                                    </DocsNavProvider>
                                  </EnvSwitcherProvider>
                                </OAuthBundlesProvider>
                              </FilesProvider>
                            </RequestsProvider>
                          </LiveWorkflowsProvider>
                        </LiveVariablesProvider>
                      </VaultProvider>
                    </WorkspaceVariablesProvider>
                  </EnvironmentProvider>
                </RuleProvider>
              </PauseMarkersProvider>
            </ShellEventBusContext.Provider>
          </ActiveTabEntityProvider>
        </ActiveEditorDirtyProvider>
      </ActiveFieldFocusProvider>
    </AwarenessIdentityProvider>
  );
}

function DevPanelAwarenessPublisher(): React.ReactElement {
  const workspaceId = useActiveWorkspaceId();
  return <SurfaceAwarenessPublisher workspaceId={workspaceId} migratedEntityTypes={[RULE_ENTITY_TYPE]} />;
}

// ── PanelContent (consumes the event bus via useFocusRegion) ─────────

function PanelContent({ ownWindow, inspectedTabId }: { ownWindow?: boolean; inspectedTabId: number | null }) {
  const perTab = usePanelEditingScopeViewState();
  if (!perTab.ready) {
    return <div className="rules-shell rules-shell-loading" />;
  }
  return (
    <PanelResponsiveProvider>
      {/* Keyed by the inspected tab: its streams, its Debug mode state and
          its open documents are taken at mount, so another tab mounts them
          again. The layout above is the window's own and stays, and so does
          what the person set in the tools (`window-view-choices`). */}
      <PanelContentReady key={inspectedTabId ?? 'none'} perTab={perTab} ownWindow={ownWindow} />
    </PanelResponsiveProvider>
  );
}

/** No resource type picked: the Network list shows every type. */
const NO_TYPES: ReadonlySet<string> = new Set();

function defaultColumns(): ReadonlySet<ColumnKey> {
  return new Set(DEFAULT_VISIBLE_COLUMNS);
}

function reloadInspectedPage(): void {
  hostNavigation.reloadInspectedTab();
}

function PanelContentReady({
  perTab,
  ownWindow,
}: {
  perTab: EditingScopeViewStateApi<PanelViewState>;
  ownWindow?: boolean;
}) {
  const t = useT();
  // The Inspect window: its title names the tab it is on, and its Network
  // list waits for a tab while it holds none.
  const heldWindow = useHeldWindow();
  useHeldWindowTitle(heldWindow?.view ?? null);
  const waitingForTab = heldWindow !== null && heldWindow.view.tab === null;
  const reloadPage = waitingForTab ? null : reloadInspectedPage;
  const reloadPageShortcut = useReloadPageShortcut(reloadPage);
  const reloadOffer = useMemo<PageReloadOffer | null>(
    () => (reloadPage ? { onReload: reloadPage, shortcut: reloadPageShortcut } : null),
    [reloadPage, reloadPageShortcut],
  );
  // Three port-bound clients (lifecycle / page / fire) plus
  // `usePanelUiState`, which owns the panel-local toggles
  // (preserveLog / recording) and the `clear()` action that fans out
  // to every registered store.
  const lifecycleClient = useLifecycleClient();
  const pageClient = usePageClient();
  const fireClient = useFireClient();
  const resourceTimingClient = useResourceTimingClient();
  // Console stream lives at the panel root (like the other port clients) so its
  // buffer + port survive tool-window switches — re-opening the Console tab
  // replays nothing. Clear is console-local, so it stays out of the panel-wide
  // `ui.clear()` resettables below.
  const consoleClient = useConsoleClient();
  // Live JS execution contexts (JS contexts Phase C) — same root-owned port
  // pattern; the registry is replace-semantics live state, replayed on
  // reconnect, and feeds the Console's context selector.
  const jsContexts = useJsContexts();

  // Host-reported app updates land in the Notifications timeline
  // (no-op on hosts without the getAppUpdate capability).
  useAppUpdateNotification();
  useSeedNotifications();
  useDesktopAppSuggestion();
  // Store-updated hosts: the post-update timeline entry. "See what's
  // new" opens the bundled notes in a modal right here — the panel
  // never bounces the user out of DevTools (SettingsModal precedent).
  const [whatsNewOpen, setWhatsNewOpen] = useState(false);
  const openWhatsNew = useCallback(() => setWhatsNewOpen(true), []);
  useUpdatedNotification(openWhatsNew);
  const ui = usePanelUiState({
    resettables: useMemo(
      // Lifecycle clears via `clearSession` (local mirror + engine session
      // floor) so a Clear survives reconnects; the others clear locally.
      () => [
        { clear: lifecycleClient.clearSession },
        pageClient.store,
        fireClient.store,
        resourceTimingClient.store,
      ],
      [lifecycleClient.clearSession, pageClient.store, fireClient.store, resourceTimingClient.store],
    ),
  });
  // Preserve-log boundary: a monotonic clear floor that advances on
  // navigation while the toggle is off and freezes when on, so re-enabling
  // never resurrects the past (browser-parity).
  const navClearFloorMs = useNavClearFloor(lifecycleClient.snapshot.ordered, pageClient.snapshot.pages, ui.preserveLog);
  const data = usePanelData({
    lifecycle: lifecycleClient.snapshot,
    page: pageClient.snapshot,
    fire: fireClient.snapshot,
    // Every observed attempt is a real row (browser-parity); retry
    // consolidation is intentionally off and no longer tied to the
    // Preserve-log toggle.
    opts: useMemo(() => ({ consolidateRetries: false }), []),
    navClearFloorMs,
    // Stop recording → requests that start while stopped are dropped from the
    // view (browser-parity); resuming records from that point forward.
    recordingWindows: ui.recordingWindows,
    // Renderer memory-cache hits, reconciled panel-local against real rows.
    resourceTiming: resourceTimingClient.snapshot,
    // Manual-Clear floor for the RT feed — the panel-local analog of the
    // engine clear floor that scopes real rows; without it, clearing the
    // real rows resurfaces their cached entries as `(memory cache)` rows.
    clearFloorMs: ui.clearFloorMs,
  });
  // The hosts the page's requests reached — the Storage window lists
  // their cookies beside the page's own.
  const requestOrigins = useRequestOrigins(data.rows);

  // Resolver passed down to detail panes — pure projection over the
  // panel-data lookup map, no traversal at render time.
  const getRowByUrl = useCallback(
    (url: string): InspectorRowWithFires | null => data.lookupByUrl.get(url) ?? null,
    [data.lookupByUrl],
  );
  const getNewerRequest = useCallback(
    (lifecycle: RequestLifecycle, bodyOnDemand: boolean): NewerRequest | null =>
      newerRequestWithContent(data.rows, lifecycle, bodyOnDemand),
    [data.rows],
  );
  const getNewerSentBodyRequest = useCallback(
    (lifecycle: RequestLifecycle, standing: TabDebugStanding): NewerRequest | null =>
      newerRequestWithSentBody(data.rows, lifecycle, standing),
    [data.rows],
  );
  const getNewerFiredRequest = useCallback(
    (lifecycle: RequestLifecycle, ruleUid: string): NewerRequest | null =>
      newerRequestFiredBy(data.rows, lifecycle, ruleUid),
    [data.rows],
  );

  // Parity capture loop reads the rendered rows — the same merged, scoped
  // set the list renders (including synthetic memory-cache rows), with
  // their attached fires so a capture can assert the fire-evidence plane —
  // plus the footer projection so a capture can assert the redirect-leg
  // anchoring.
  useParityDebugHook(
    data.rows,
    {
      source: lifecycleClient.source,
      footerDclMs: data.footerDclMs ?? null,
      footerLoadMs: data.footerLoadMs ?? null,
      finishTimeMs: data.finishTimeMs,
      aggregateDclMs: data.aggregateDclMs ?? null,
      aggregateLoadMs: data.aggregateLoadMs ?? null,
      aggregateFinishMs: data.aggregateFinishMs,
      footerAnchorMs: data.footerAnchorMs,
      legMs: data.legMs,
      pages: data.pages.map((p) => ({
        id: p.id,
        url: p.url,
        startedAtMs: p.startedAtMs,
        committedAtMs: p.committedAtMs ?? null,
        dclMs: p.dclMs ?? null,
        loadMs: p.loadMs ?? null,
        loaderId: p.loaderId ?? null,
        documentId: p.documentId ?? null,
      })),
    },
    ui.clear,
    data.pages,
    data.dangling,
  );

  const groups = useInspectorEditorGroups({ perTab, liveSessionToken: lifecycleClient.sessionToken });
  const rawTl = usePanelToolLayout(perTab);
  // Responsive width state (settled, provider-owned) + the narrow
  // single-surface controller. `tl` below is the DECORATED layout API —
  // pass-through when wide; while narrow it also tracks which surface
  // the user's activations pull forward. Everything downstream
  // (toolbar, shell, status bar, reveal helpers) uses the decorated
  // one so no other call site needs width-awareness.
  const responsive = usePanelResponsive();
  const narrowApi = useNarrowLayout({ tl: rawTl, narrow: responsive.singleSurface, tabCount: groups.allTabs.length });
  const tl = narrowApi.tl;
  // Product telemetry: an active tool window is the panel feature in
  // use — network on first paint (the panel IS the traffic view),
  // console/storage when their tab activates. `noteFeatureUsed` guards
  // per document; the host session latch dedupes per browser session.
  useEffect(() => {
    for (const dock of Object.values(tl.state.docks)) {
      if (dock.active === 'network') noteFeatureUsed('traffic-panel');
      if (dock.active === 'console') noteFeatureUsed('console-panel');
      if (dock.active === 'storage') noteFeatureUsed('storage-panel');
    }
  }, [tl.state.docks]);
  // The panel's size class on first paint — the DevTools drawer is the
  // one surface whose room varies the most between people.
  useEffect(() => {
    noteViewportSeen('devpanel', window.innerWidth, window.innerHeight);
  }, []);
  // How this host brings its Docs window into view when a page is asked
  // for from anywhere in the panel tree.
  const docsNav = useDocsNav();
  const { openDocs } = docsNav;
  useEffect(() => {
    docsNav.setReveal(() => {
      if (tl.state.hidden.includes('docs')) tl.restoreWindow('docs');
      tl.activateWindow('docs');
    });
    return () => docsNav.setReveal(null);
  }, [tl, docsNav]);
  // This host's Docs window holds the Filter Syntax pages: every filter
  // box's `(i)` card links to the one on its toggles.
  const openFilterSyntaxDocs = useCallback(() => openDocs(FILTER_BOX_DOC_ID), [openDocs]);
  // Footprint chip → Matched Rules tool window. Same restore-then-
  // activate shape as `openDocs` above: never a toggle, so clicking the
  // chip with the window already open just focuses it.
  const showMatchedRules = useCallback(() => {
    if (tl.state.hidden.includes('matched-rules')) tl.restoreWindow('matched-rules');
    tl.activateWindow('matched-rules');
  }, [tl]);
  // DevTools re-docks (right ↔ bottom) resize this document in place —
  // sizes derived from the mount-time innerWidth would keep clamping
  // the sidebar to the old geometry's max. The memo's real input — the
  // settled viewport width — lives in PanelResponsiveProvider
  // (trailing-edge updates, so a window drag never re-renders the
  // whole shell per frame). Seam drags flow back as shares so the
  // recompute preserves the user's split.
  const [paneShares, setPaneShares] = useState<PanelPaneShares>(NO_PANE_SHARES);
  const handleHorizontalResize = useCallback((px: number[]) => {
    const vw = window.innerWidth;
    if (vw <= 0) return;
    setPaneShares((prev) => ({
      ...prev,
      sidebar: px[0] > 0 ? px[0] / vw : prev.sidebar,
      inspector: px[2] > 0 ? px[2] / vw : prev.inspector,
    }));
  }, []);
  const handleVerticalResize = useCallback((px: number[]) => {
    const vh = window.innerHeight;
    if (vh <= 0) return;
    setPaneShares((prev) => ({ ...prev, bottom: px[1] > 0 ? px[1] / vh : prev.bottom }));
  }, []);
  // Search session lives at the panel level — SearchPanel itself
  // mounts/unmounts as the user toggles the Search tool window, and
  // we don't want that to discard the user's query and results.
  // Providers for the non-network sources: Console reads the live
  // buffer through a ref (identity-stable provider object, fresh data
  // at run time); Storage enumerates over the host RPCs on demand — the
  // page's stores, and the cookies of the hosts its requests reached.
  const consoleEntriesRef = useRef(consoleClient.snapshot.entries);
  consoleEntriesRef.current = consoleClient.snapshot.entries;
  const requestOriginsRef = useRef(requestOrigins);
  requestOriginsRef.current = requestOrigins;
  const searchProviders = useMemo<SearchDocProviders>(
    () => ({
      console: () => consoleDocInputs(consoleEntriesRef.current),
      storage: () => enumerateStorageDocs(requestOriginsRef.current),
    }),
    [],
  );
  const searchSession = useSearchSession(data.rows, searchProviders);
  // Rules registry — needed to attribute which request/response
  // headers were added / modified / removed by an Open Headers rule.
  const rulesByUid = useRulesLookup();
  // Never-silent (C3·S3): does a live debug-tier rule exist whose extended
  // reach Debug mode could realize now? Gates the footer dormant-notice chip
  // so it stays silent when there's nothing to be dormant about.
  const hasRealizableDebugRule = useMemo(
    () => [...rulesByUid.values()].some((r) => r.enabled && isRuleComplete(r) && isFetchRealizableNow(r)),
    [rulesByUid],
  );
  // "Disable Cache" toolbar toggle — panel-scoped, auto-cleans on unmount.
  const cacheBypass = useCacheBypass();
  // Live Rules Mode setting — drives per-rule cache-bypass attribution
  // (yellow) for request headers on any request that matched a user
  // header rule without explicit Cache-Control handling.
  const [liveRulesMode] = useSetting('rulesEngine.liveRulesMode');
  const envApi = useEnvironments();
  const { pickActiveEnvironment: handlePanelSwitchEnv } = useEnvSwitcher();

  // A cleared list holds none of the requests its tabs showed; a copy to
  // edit, a storage document or a rule's editor is no part of the list.
  const clear = useCallback(() => {
    ui.clear();
    groups.closeRequestTabs();
  }, [ui, groups]);

  // ── Layout settings (persisted via settings store) ────────────
  const [activityLabels, setActivityLabels] = useSetting('devpanelLayout.showToolWindowLabels');
  const [bottomPanelAlignment] = useSetting('devpanelLayout.bottomPanelAlignment');
  const [bottomPanelSplit] = useSetting('devpanelLayout.bottomPanelSplit');
  const [sidebarLayout] = useSetting('devpanelLayout.sidebarLayout');
  const [barWidthLeft, setBarWidthLeft] = useSetting('devpanelLayout.activityBarWidthLeft');
  const [barWidthRight, setBarWidthRight] = useSetting('devpanelLayout.activityBarWidthRight');
  const toggleLabels = useCallback(() => setActivityLabels(!activityLabels), [activityLabels, setActivityLabels]);
  const handleBarResize = useCallback(
    (sizes: { left: number; right: number }) => {
      setBarWidthLeft(sizes.left);
      setBarWidthRight(sizes.right);
    },
    [setBarWidthLeft, setBarWidthRight],
  );
  const rails = railWidths(activityLabels, { left: barWidthLeft, right: barWidthRight });
  const railsWidth = rails.left + rails.right;
  // biome-ignore lint/correctness/useExhaustiveDependencies: responsive.width IS getPanelSizes's input (window.innerWidth), read at call time
  const panelSizes = useMemo(() => getPanelSizes(paneShares, railsWidth), [responsive.width, paneShares, railsWidth]);

  // ── Panel-level state: the window's own, kept on every tab it inspects ──
  const [filter, setFilter] = useWindowViewChoice('networkTypeFilter', NO_TYPES);
  const [urlFilter, setUrlFilter] = useWindowViewChoice('networkUrlFilter', '');
  const [filterConfig, setFilterConfig] = useWindowViewChoice('networkFilterConfig', DEFAULT_FILTER_CONFIG);
  const [showFilter, setShowFilter] = useWindowViewChoice('networkFilterShown', true);
  const [visibleColumns, setVisibleColumns] = useWindowViewChoice('networkColumns', defaultColumns);

  // Sync inspected-window origin into filter config so "Hide 3rd party"
  // has a baseline to compare against.
  useLayoutEffect(() => {
    const navTiming = data.navTiming;
    if (!navTiming) return;
    setFilterConfig((prev) =>
      prev.pageOrigin === navTiming.pageOrigin ? prev : { ...prev, pageOrigin: navTiming.pageOrigin },
    );
  }, [data.navTiming]);

  // ── Shell event bus + focus region ─────────────────────────
  const shellRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => busHandle.attach(shellRef.current), []);

  useFocusRegion({
    shellRef,
    setFocusedRegion,
    setFocusedDock,
  });

  // ── Derived ────────────────────────────────────────────────

  const iconState = useCallback(
    (windowId: PanelToolWindowId): 'focused' | 'active' | undefined => {
      const slot = tl.dockOf(windowId);
      if (!slot) return undefined;
      if (tl.state.docks[slot].active !== windowId) return undefined;
      return 'active';
    },
    [tl],
  );

  // ── Filter ─────────────────────────────────────────────────
  const filterTokens = useMemo(() => parseFilter(urlFilter, filterConfig), [urlFilter, filterConfig]);
  const filterError = useMemo(() => hasFilterError(filterTokens), [filterTokens]);
  // The displayed (filtered) row set, computed once here — the filter-state
  // owner — and shared with both the table and the footer subset so the two
  // can never disagree about which rows passed.
  const filteredRows = useMemo(
    () => data.rows.filter((r) => matchesPanelFilters(r.lifecycle, { filter, filterTokens, filterConfig }, r.fires)),
    [data.rows, filter, filterTokens, filterConfig],
  );

  // "Revealed but filtered" note for the network grid: a search jump
  // opened the request's document, but the active filter hides its
  // grid row. Filters are never auto-cleared — the note offers it.
  const [networkFilterHint, setNetworkFilterHint] = useState<FilterHiddenHint | null>(null);
  const dismissNetworkFilterHint = useCallback(() => setNetworkFilterHint(null), []);
  const clearNetworkFilter = useCallback(() => {
    setUrlFilter('');
    setFilter(NO_TYPES);
    setNetworkFilterHint(null);
  }, [setUrlFilter, setFilter]);

  // ── Open request as tab ────────────────────────────────────
  const {
    lastSectionRef,
    handleSelect,
    handleCrossNav,
    handleAnnotationJump,
    handleSearchResult,
    searchHighlight,
    searchSection,
    searchLineNumber,
    searchMatchIndex,
  } = useInspectorTabJumps({ lookupByRequestId: data.lookupByRequestId, groups, tl });

  // Row selection while narrow must surface the editor even when the
  // request's tab is ALREADY open (no tab-count change for the narrow
  // controller to observe) — the explicit gesture says "show me the
  // document". No-op while wide.
  const handleSelectRow = useCallback(
    (requestId: string) => {
      handleSelect(requestId);
      narrowApi.showEditor();
    },
    [handleSelect, narrowApi.showEditor],
  );

  // ── Storage-document editor tabs (open + reveal-back) ───────
  // Save actions the editor bodies register — the close guard's
  // "Save changes" path routes through them.
  const storageSaveRefs = useRef<TabSaveRefMap>(new Map());
  const closeGuard = useTabCloseGuard(groups, storageSaveRefs);
  // In the Inspect window an edit not yet saved keeps the window on its tab: a move would drop it.
  useHeldWindowUnsaved(groups.allTabs.some(tabIsDirty));
  const [revealStorage, setRevealStorage] = useState<StorageRevealRequest | null>(null);
  const [revealConsole, setRevealConsole] = useState<ConsoleRevealRequest | null>(null);
  const handleConsoleRevealConsumed = useCallback(() => setRevealConsole(null), []);
  const openIdbRecord = useCallback(
    (request: OpenIdbRecordRequest & StoreAddress) => {
      groups.addTab(buildIdbRecordTab({ ...request, timestamp: Date.now() }));
    },
    [groups],
  );
  const openDomStorageEntry = useCallback(
    (request: OpenDomStorageEntryRequest & StoreAddress) => {
      groups.addTab(buildDomStorageEntryTab({ ...request, timestamp: Date.now() }));
    },
    [groups],
  );
  // Key-shaped: the Cookies tab's edit popover holds a jar identity, not
  // the full jar row. A hand-off is the popover's unsaved fields — the
  // document lays them over the jar's, so moving a form into a tab loses
  // nothing.
  const openCookieDocumentByKey = useCallback(
    (cookieKey: JarCookieKey, scopeUrl: string, handOff?: CookieEditFormValues) => {
      groups.addTab(
        buildCookieTab({
          cookieKey,
          scopeUrl,
          ...(handOff !== undefined ? { handOff } : {}),
          timestamp: Date.now(),
        }),
      );
    },
    [groups],
  );
  const openCookieDocument = useCallback(
    (request: OpenCookieRequest, handOff?: CookieEditFormValues) =>
      openCookieDocumentByKey(jarCookieToKey(request.cookie), request.scopeUrl, handOff),
    [openCookieDocumentByKey],
  );
  // A new cookie's Add form moved into a tab: a draft document, its own
  // every time (there is no cookie to dedupe against until Save writes
  // one), named as the form it came from until it has a name.
  const openCookieDraft = useCallback(
    (form: CookieEditFormValues, scopeUrl: string) => {
      groups.addTab(
        buildCookieDraftTab({
          nonce: generateUid(),
          form,
          title: t('panel.storage.add.cookie'),
          scopeUrl,
          timestamp: Date.now(),
        }),
      );
    },
    [groups, t],
  );
  const openCacheEntry = useCallback(
    (request: OpenCacheEntryRequest & StoreAddress) => {
      groups.addTab(buildCacheEntryTab({ ...request, timestamp: Date.now() }));
    },
    [groups],
  );
  // Rule-value documents open through the intent seam — the quick-editor
  // popovers render outside this component's tree (see
  // `value-document-intent`), so they can't take the opener as a prop.
  const openValueDocument = useCallback(
    (target: RuleValueDocumentTarget) => {
      groups.addTab(buildRuleValueTab({ ...target, timestamp: Date.now() }));
    },
    [groups],
  );
  useRegisterValueDocumentOpener(openValueDocument);
  // Value-view snapshot documents ride the same seam shape — the eye's
  // glance popover lives on row surfaces far from the tab-group owner.
  // Every escalation is its own snapshot tab (nonce identity).
  const openValueViewDocument = useCallback(
    (target: ValueViewTabTarget) => {
      groups.addTab(
        buildValueViewTab({
          nonce: generateUid(),
          detected: target.detected,
          typeTitle: t(COMPACT_VALUE_TITLE_KEYS[target.detected.type]),
          ...(target.sourceLabel !== undefined ? { sourceLabel: target.sourceLabel } : {}),
          timestamp: Date.now(),
        }),
      );
    },
    [groups, t],
  );
  useRegisterValueViewOpener(openValueViewDocument);
  // Rule-editor documents ride the same seam: edit mode keys on the
  // rule uid (re-open activates), create mode mints a fresh draft nonce
  // per escalation (nothing to dedupe against until Save re-keys).
  const openRuleEditorDocument = useCallback(
    (target: RuleEditorDocumentTarget) => {
      if (target.mode === 'edit') {
        groups.addTab(
          buildRuleEditorTab({
            ruleUid: target.ruleUid,
            ruleName: target.ruleName,
            ...(target.handOff !== undefined ? { handOff: target.handOff } : {}),
            timestamp: Date.now(),
          }),
        );
        return;
      }
      groups.addTab(
        buildRuleEditorDraftTab({
          nonce: generateUid(),
          name: target.name,
          draft: target.draft,
          ...(target.conditions !== undefined ? { conditions: target.conditions } : {}),
          timestamp: Date.now(),
        }),
      );
    },
    [groups],
  );
  useRegisterRuleEditorDocumentOpener(openRuleEditorDocument);
  // The ACTIVE editor tab's document identity — the Storage window
  // highlights exactly that one row, tracking tab switches.
  const activeStorageTabId = useMemo(() => {
    const active = groups.focusedLeaf.tabs.find((t) => t.id === groups.activeTabId);
    const ofStorage = active !== undefined && active.kind !== 'request' && active.kind !== 'request-edit';
    return ofStorage ? active.id : null;
  }, [groups.focusedLeaf, groups.activeTabId]);
  const showStorageWindow = useCallback(() => {
    if (tl.state.hidden.includes('storage')) tl.restoreWindow('storage');
    tl.activateWindow('storage');
  }, [tl]);
  // An editor tab's "Reveal in Storage" names the place its document
  // lives in — its store of the page, a cookie's host — so the section
  // lists it whatever the scope menu was narrowed to.
  const revealInStorage = useCallback(
    (storeKey: string, database: string, store: string) => {
      showStorageWindow();
      setRevealStorage({ kind: 'idb', database, store, storeKey });
    },
    [showStorageWindow],
  );
  const revealDomInStorage = useCallback(
    (storeKey: string, area: DomStorageArea) => {
      showStorageWindow();
      setRevealStorage({ kind: 'dom', area, storeKey });
    },
    [showStorageWindow],
  );
  const revealCookiesInStorage = useCallback(
    (scopeUrl: string) => {
      showStorageWindow();
      const origin = jarUrlOrigin(scopeUrl);
      setRevealStorage(origin === null ? { kind: 'cookies' } : { kind: 'cookies', origin });
    },
    [showStorageWindow],
  );
  // A Cookie / Set-Cookie header row's "Show in Storage": the Cookies
  // section with that header's jar rows highlighted, none opened.
  const revealCookieRowsInStorage = useCallback(
    (highlight: CookieRevealTarget) => {
      showStorageWindow();
      setRevealStorage({ kind: 'cookies', highlight });
    },
    [showStorageWindow],
  );
  useRegisterCookieRevealer(revealCookieRowsInStorage);
  const revealCacheInStorage = useCallback(
    (storeKey: string, cache: string) => {
      showStorageWindow();
      setRevealStorage({ kind: 'cache', cache, storeKey });
    },
    [showStorageWindow],
  );
  const handleRevealConsumed = useCallback(() => setRevealStorage(null), []);

  // Search-result activation routes by the group's target: a network
  // match opens the request tab (highlight plumbing included), a
  // storage match rides the same reveal seam the editor tabs use —
  // with the matched line's row key attached, so the section opens the
  // exact row's document in the store (or the cookie's host) the match
  // was read from — and a console match focuses the Console
  // tool window and scrolls to the matched message (the doc's line
  // number IS the buffer position).
  const handleSearchTarget = useCallback(
    (target: SearchTarget, highlight: string, section: string, lineNumber: number, matchIndex: number) => {
      if (target.kind === 'request') {
        handleSearchResult(target.requestId, highlight, section, lineNumber, matchIndex);
        if (
          data.lookupByRequestId.has(target.requestId) &&
          !filteredRows.some((r) => r.lifecycle.requestId === target.requestId)
        ) {
          setNetworkFilterHint((prev) => ({ nonce: (prev?.nonce ?? 0) + 1 }));
        }
        return;
      }
      if (target.kind === 'storage') {
        showStorageWindow();
        const row = target.rowKeys[lineNumber - 1];
        const origin = target.rowOrigins?.[lineNumber - 1];
        const reveal: StorageRevealRequest =
          target.reveal.kind === 'cookies' && origin !== undefined && origin !== ''
            ? { ...target.reveal, origin }
            : target.reveal;
        setRevealStorage(row !== undefined && row !== '' ? { ...reveal, row } : reveal);
        return;
      }
      if (tl.state.hidden.includes('console')) tl.restoreWindow('console');
      tl.activateWindow('console');
      setRevealConsole((prev) => ({ entryIndex: lineNumber - 1, nonce: (prev?.nonce ?? 0) + 1 }));
    },
    [handleSearchResult, showStorageWindow, tl, data.lookupByRequestId, filteredRows],
  );

  // "Edit and Send again": a listed request's copy opens in a tab of its own,
  // beside the request's tab. Handed to the list and to a request's details
  // only on a host that hands a request over for an edit and sends it.
  const openRequestEdit = useCallback(
    (requestId: string) => {
      const row = data.lookupByRequestId.get(requestId);
      if (row) groups.addTab(buildRequestEditTab({ lifecycle: row.lifecycle, displayId: row.displayId }), requestId);
    },
    [data.lookupByRequestId, groups],
  );
  const onEditAndSend = hostEditsAndSends() ? openRequestEdit : undefined;

  // The row a request's copy made at its send — the copy draws its details below itself.
  const findSentRequest = useCallback((sent: SentRequest) => requestSentSince(data.rows, sent), [data.rows]);
  // The list as a part that says why a send failed reads it: at the press, and until the failed request's row lands.
  const listedRequests = useListedRequestsSource(data.rows);

  // A listed request's details, as its own tab draws them and as a request's
  // copy draws those of the request its send made.
  const renderRequestDetail = useCallback(
    (
      requestId: string,
      activeSection: DetailSection,
      onSectionChange: (section: DetailSection) => void,
      search?: RequestDetailSearch,
      onJumpToRequest?: () => void,
    ) => {
      const row = data.lookupByRequestId.get(requestId);
      if (!row) {
        return <div className="dt-editor-empty">{t('panel.inspector.detailEmpty.requestGone')}</div>;
      }
      return (
        <InspectorDetailContent
          row={row}
          rulesByUid={rulesByUid}
          pages={data.pages}
          getInitiatorChildren={data.getInitiatorChildren}
          getConnectionReuse={data.getConnectionReuse}
          getRepeatStats={data.getRepeatStats}
          baselineMs={data.baselineMs}
          pageOrigin={filterConfig.pageOrigin}
          onOpenRequest={handleCrossNav}
          onJumpToRequest={onJumpToRequest}
          getRowByUrl={getRowByUrl}
          getNewerRequest={getNewerRequest}
          getNewerSentBodyRequest={getNewerSentBodyRequest}
          getNewerFiredRequest={getNewerFiredRequest}
          cacheBypassEnabled={cacheBypass.enabled}
          liveRulesMode={liveRulesMode}
          activeSection={activeSection}
          onSectionChange={onSectionChange}
          source={lifecycleClient.source}
          requestResponseBody={lifecycleClient.requestResponseBody}
          onEditAndSend={onEditAndSend}
          onShowMatchedRules={showMatchedRules}
          onOpenCookieDocument={openCookieDocumentByKey}
          onOpenCookieDraft={openCookieDraft}
          searchHighlight={search?.highlight}
          searchSection={search?.section}
          searchLineNumber={search?.lineNumber}
          searchMatchIndex={search?.matchIndex}
        />
      );
    },
    [
      data.lookupByRequestId,
      data.pages,
      data.getInitiatorChildren,
      data.getConnectionReuse,
      data.getRepeatStats,
      data.baselineMs,
      rulesByUid,
      filterConfig.pageOrigin,
      handleCrossNav,
      getRowByUrl,
      getNewerRequest,
      getNewerSentBodyRequest,
      getNewerFiredRequest,
      cacheBypass.enabled,
      liveRulesMode,
      lifecycleClient.source,
      lifecycleClient.requestResponseBody,
      onEditAndSend,
      showMatchedRules,
      openCookieDocumentByKey,
      openCookieDraft,
      t,
    ],
  );

  // Under a copy, the request its send made is drawn away from its own tab:
  // the view leads there.
  const renderSentRequestDetail = useCallback(
    (requestId: string, activeSection: DetailSection, onSectionChange: (section: DetailSection) => void) =>
      renderRequestDetail(requestId, activeSection, onSectionChange, undefined, () => handleCrossNav(requestId)),
    [renderRequestDetail, handleCrossNav],
  );

  // ── Editor group tab body ──────────────────────────────────
  const renderTabBodyContent = useCallback(
    ({ tab }: { tab: InspectorTab; leafId: string; isFocusedLeaf: boolean }) => {
      if (tab.kind === 'idb-record') {
        return (
          <IdbRecordEditorTab
            tab={tab}
            onRevealInStorage={(database, store) => revealInStorage(tab.storeKey, database, store)}
            isActiveDocument={tab.id === groups.activeTabId}
            onDirtyChange={(dirty) => groups.updateTab(tab.id, { dirty })}
            registerSave={(save) => {
              if (save) storageSaveRefs.current.set(tab.id, save);
              else storageSaveRefs.current.delete(tab.id);
            }}
          />
        );
      }
      if (tab.kind === 'dom-storage-entry') {
        return (
          <DomStorageEntryEditorTab
            tab={tab}
            onRevealInStorage={(area) => revealDomInStorage(tab.storeKey, area)}
            isActiveDocument={tab.id === groups.activeTabId}
            onDirtyChange={(dirty) => groups.updateTab(tab.id, { dirty })}
            // A committed rename moved the entry — re-key the tab so its
            // id/label follow (the body remounts and re-fetches).
            onRenamed={(newKey) => groups.updateTab(tab.id, { entryKey: newKey, dirty: false })}
            registerSave={(save) => {
              if (save) storageSaveRefs.current.set(tab.id, save);
              else storageSaveRefs.current.delete(tab.id);
            }}
          />
        );
      }
      if (tab.kind === 'cache-entry') {
        return (
          <CacheEntryEditorTab tab={tab} onRevealInStorage={(cache) => revealCacheInStorage(tab.storeKey, cache)} />
        );
      }
      if (tab.kind === 'value-view') {
        return <ValueViewDocumentTab tab={tab} />;
      }
      if (tab.kind === 'rule-editor') {
        return (
          <RuleEditorTab
            tab={tab}
            isActiveDocument={tab.id === groups.activeTabId}
            onDirtyChange={(dirty) => groups.updateTab(tab.id, { dirty })}
            // First Save minted the rule (or an edit save shed its
            // hand-off) — re-key the tab to the committed binding.
            onRekeyed={(ruleUid, label) => groups.updateTab(tab.id, { ruleUid, label, dirty: false })}
            registerSave={(save) => {
              if (save) storageSaveRefs.current.set(tab.id, save);
              else storageSaveRefs.current.delete(tab.id);
            }}
          />
        );
      }
      if (tab.kind === 'request-edit') {
        return (
          <RequestEditTab
            tab={tab}
            onDirtyChange={(dirty) => groups.updateTab(tab.id, { dirty })}
            findSentRequest={findSentRequest}
            drawRequestDetails={renderSentRequestDetail}
          />
        );
      }
      if (tab.kind === 'rule-value') {
        return (
          <ValueDocumentTab
            tab={tab}
            isActiveDocument={tab.id === groups.activeTabId}
            onDirtyChange={(dirty) => groups.updateTab(tab.id, { dirty })}
            registerSave={(save) => {
              if (save) storageSaveRefs.current.set(tab.id, save);
              else storageSaveRefs.current.delete(tab.id);
            }}
          />
        );
      }
      if (tab.kind === 'cookie') {
        return (
          <CookieEditorTab
            tab={tab}
            onRevealInStorage={() => revealCookiesInStorage(tab.scopeUrl)}
            isActiveDocument={tab.id === groups.activeTabId}
            onDirtyChange={(dirty) => groups.updateTab(tab.id, { dirty })}
            // A committed identity change moved the cookie — re-key the
            // tab so its id/label follow (the body remounts and re-fetches).
            onRekeyed={(newKey) => groups.updateTab(tab.id, { cookieKey: newKey, dirty: false })}
            registerSave={(save) => {
              if (save) storageSaveRefs.current.set(tab.id, save);
              else storageSaveRefs.current.delete(tab.id);
            }}
          />
        );
      }
      // A search result is marked in the tab that is shown, and in no other.
      const search: RequestDetailSearch | undefined =
        tab.id === groups.activeTabId
          ? {
              highlight: searchHighlight,
              section: searchSection,
              lineNumber: searchLineNumber,
              matchIndex: searchMatchIndex,
            }
          : undefined;
      return renderRequestDetail(
        tab.requestId,
        tab.activeSection,
        (s) => {
          lastSectionRef.current = s;
          groups.updateTab(tab.id, { activeSection: s });
        },
        search,
      );
    },
    [
      groups,
      findSentRequest,
      renderRequestDetail,
      renderSentRequestDetail,
      revealInStorage,
      revealDomInStorage,
      revealCookiesInStorage,
      revealCacheInStorage,
      searchHighlight,
      searchSection,
      searchLineNumber,
      searchMatchIndex,
      t,
    ],
  );

  // Each editor tab mounts inside its own containment boundary (the
  // crash-and-error-reports plan §3.1): a tab that throws shows the
  // fallback in its own area — Reload remounts, Close tab closes it —
  // while the other tabs and the tool windows keep working.
  const renderTabBody = useCallback(
    (ctx: { tab: InspectorTab; leafId: string; isFocusedLeaf: boolean }) => (
      <ErrorBoundary
        fallback={({ error, reset }) => (
          <UnitErrorFallback
            kind="tab"
            error={error}
            onReload={reset}
            onClose={() => closeGuard.closeTab(ctx.tab.id)}
            onCrashed={() => storageSaveRefs.current.delete(ctx.tab.id)}
          />
        )}
      >
        {renderTabBodyContent(ctx)}
      </ErrorBoundary>
    ),
    [renderTabBodyContent, closeGuard],
  );

  const renderEmpty = useCallback(
    () => (
      <div className="dt-editor-empty">
        {/* Single span: the container is a flex centerer, which would
          * swallow the whitespace between its anonymous text items. */}
        <span>
          {t('panel.inspector.detailEmpty.selectPrefix')} <GlobalOutlined aria-hidden="true" />{' '}
          {t('panel.inspector.detailEmpty.selectSuffix')}
        </span>
      </div>
    ),
    [t],
  );

  const activeTab = groups.focusedLeaf.tabs.find((t) => t.id === groups.activeTabId);
  const selectedId = activeTab?.kind === 'request' ? activeTab.requestId : null;
  const footer = useFooterSummary(data, filteredRows);
  // Search summary for the focused-tool footer. Derived here because the
  // search session lives at App level (already re-rendering per stream
  // flush); Storage/Console publish theirs through the footer-status store.
  const searchFooterStatus = useMemo<SearchFooterStatus>(() => {
    const st = searchSession.search.state;
    let streamed = 0;
    for (const g of st.results) streamed += g.matches.length;
    return {
      status: st.status,
      done: st.progress.done,
      total: st.progress.total,
      matches: st.progress.totalMatchCount ?? streamed,
      files: st.progress.matchedFileCount ?? st.results.length,
      elapsedMs: st.progress.elapsedMs,
    };
  }, [searchSession.search.state]);

  // ── HAR export helpers ─────────────────────────────────────
  const { handleSaveAllAsHar, handleSaveAsHar, handleCopyAllAsHar, handleCopyAsHar } = useHarExport({
    rows: data.rows,
    pages: data.pages,
  });

  // Exact console↔network join: a browser console entry carries the same
  // session-namespaced request id the lifecycle rows are keyed by.
  const resolveConsoleRequest = useCallback(
    (requestId: string): ConsoleRequestJoin | null => {
      const row = data.lookupByRequestId.get(requestId);
      return row ? consoleRequestJoin(row.lifecycle) : null;
    },
    [data.lookupByRequestId],
  );

  // "Log XMLHttpRequests" rows, derived from the network plane (the pref
  // gates them inside ConsoleView, where the console settings live).
  const xhrLogEntries = useMemo(() => deriveXhrLogEntries(data.rows), [data.rows]);

  // ── Tool window content ────────────────────────────────────
  const renderToolWindowContent = useCallback(
    (windowId: PanelToolWindowId, _slot: DockSlot): React.ReactNode => {
      switch (windowId) {
        case 'network':
          return (
            <TrafficList
              rows={data.rows}
              filteredRows={filteredRows}
              pages={data.pages}
              cdpEnhanced={lifecycleClient.source === 'cdp'}
              selectedId={selectedId}
              onSelect={handleSelectRow}
              filter={filter}
              onFilterChange={setFilter}
              filterConfig={filterConfig}
              onFilterConfigChange={setFilterConfig}
              urlFilter={urlFilter}
              onUrlFilterChange={setUrlFilter}
              filterError={filterError}
              showFilter={showFilter}
              recording={ui.recording}
              onStartRecording={() => ui.setRecording(true)}
              onReloadPage={reloadInspectedPage}
              reloadPageShortcut={reloadPageShortcut}
              visibleColumns={visibleColumns}
              onVisibleColumnsChange={setVisibleColumns}
              onCopyAsHar={handleCopyAsHar}
              onSaveAsHar={handleSaveAsHar}
              onSaveAllAsHar={handleSaveAllAsHar}
              onCopyAllAsHar={handleCopyAllAsHar}
              onEditAndSend={onEditAndSend}
              onHide={() => tl.toggleWindow('network')}
              onAnnotationJump={handleAnnotationJump}
              filterHiddenHint={networkFilterHint}
              onFilterHintClear={clearNetworkFilter}
              onFilterHintDismiss={dismissNetworkFilterHint}
              emptyHero={waitingForTab ? <HeldWindowWaiting /> : undefined}
              belowHead={<SiteWorkerLine />}
            />
          );
        case 'console':
          return (
            <ConsoleView
              entries={consoleClient.snapshot.entries}
              xhrLogEntries={xhrLogEntries}
              contexts={jsContexts.snapshot.contexts}
              resolveRequest={resolveConsoleRequest}
              onRequestClick={handleCrossNav}
              onClear={() => consoleClient.store.clear()}
              onHide={() => tl.toggleWindow('console')}
              reveal={revealConsole}
              onRevealConsumed={handleConsoleRevealConsumed}
            />
          );
        case 'storage':
          return (
            <StoragePanel
              onHide={() => tl.toggleWindow('storage')}
              onOpenIdbRecord={openIdbRecord}
              onOpenDomEntry={openDomStorageEntry}
              onOpenCookie={openCookieDocument}
              onOpenCookieWithEdits={openCookieDocument}
              onOpenCookieDraft={openCookieDraft}
              onOpenCacheEntry={openCacheEntry}
              reveal={revealStorage}
              onRevealConsumed={handleRevealConsumed}
              activeStorageTabId={activeStorageTabId}
              requestOrigins={requestOrigins}
            />
          );
        case 'rules':
          return (
            <RuleExecutions
              rows={data.rows}
              danglingFires={data.dangling}
              onRequestClick={handleCrossNav}
              onHide={() => tl.toggleWindow('rules')}
            />
          );
        case 'search':
          return (
            <SearchPanel
              session={searchSession}
              onClose={() => tl.toggleWindow('search')}
              onResultClick={handleSearchTarget}
            />
          );
        case 'notifications':
          return (
            <NotificationsPanel
              info={getNotificationsPanelInfo(t)}
              onClose={() => tl.toggleWindow('notifications')}
            />
          );
        case 'docs':
          return (
            <PanelDocsWindow onClose={() => tl.toggleWindow('docs')} />
          );
        case 'matched-rules': {
          const selectedRow = selectedId ? data.lookupByRequestId.get(selectedId) ?? null : null;
          return (
            <MatchedRulesPanel
              row={selectedRow}
              rulesByUid={rulesByUid}
              onClose={() => tl.toggleWindow('matched-rules')}
            />
          );
        }
      }
    },
    [
      data.rows,
      data.dangling,
      data.lookupByRequestId,
      data.pages,
      consoleClient,
      resolveConsoleRequest,
      xhrLogEntries,
      lifecycleClient.source,
      selectedId,
      handleSelectRow,
      filter,
      filteredRows,
      filterConfig,
      filterError,
      showFilter,
      urlFilter,
      ui,
      handleCrossNav,
      handleSearchTarget,
      handleAnnotationJump,
      openIdbRecord,
      openDomStorageEntry,
      openCookieDocument,
      openCookieDraft,
      revealStorage,
      handleRevealConsumed,
      activeStorageTabId,
      tl,
      iconState,
      visibleColumns,
      handleSaveAsHar,
      handleSaveAllAsHar,
      handleCopyAllAsHar,
      searchSession,
      rulesByUid,
      waitingForTab,
      t,
    ],
  );

  // Same containment as the tabs: a tool window that throws shows its
  // fallback in its own dock slot (Reload remounts, Hide toggles the
  // window off) and the rest of the panel keeps working.
  const renderToolWindow = useCallback(
    (windowId: PanelToolWindowId, slot: DockSlot): React.ReactNode => (
      <ErrorBoundary
        fallback={({ error, reset }) => (
          <UnitErrorFallback kind="window" error={error} onReload={reset} onClose={() => tl.toggleWindow(windowId)} />
        )}
      >
        {renderToolWindowContent(windowId, slot)}
      </ErrorBoundary>
    ),
    [renderToolWindowContent, tl],
  );

  // ── Editor content ─────────────────────────────────────────
  const renderEditor = useCallback(
    () => (
      <InspectorEditorGroupRenderer
        groups={groups}
        renderTabBody={renderTabBody}
        renderEmpty={renderEmpty}
        onCloseTab={closeGuard.closeTab}
        onCloseOther={closeGuard.closeOtherTabs}
        onCloseAll={closeGuard.closeAllTabs}
        onCloseToLeft={closeGuard.closeTabsToLeft}
        onCloseToRight={closeGuard.closeTabsToRight}
        recentlyClosed={groups.recentlyClosed}
      />
    ),
    [groups, closeGuard, renderTabBody, renderEmpty],
  );

  const renderEditorTabDragPreview = useCallback(
    (tabId: string): React.ReactNode => {
      const tab = groups.allTabs.find((t) => t.id === tabId);
      if (!tab) return null;
      const badge = tabBadge(tab);
      return (
        <div className="dt-editor-tab active" style={{ boxShadow: '0 2px 8px rgba(0,0,0,0.2)', opacity: 0.9 }}>
          <TabToolIcon tab={tab} />
          <span className="dt-method-badge" style={{ color: badge.color }}>
            {badge.text}
          </span>
          <span className="dt-editor-tab-label">{tabPillLabel(tab)}</span>
        </div>
      );
    },
    [groups.allTabs],
  );

  const rulesVisible = iconState('rules') !== undefined;

  // ── Layout ─────────────────────────────────────────────────

  const shell = (
    <FilterSyntaxDocsProvider value={openFilterSyntaxDocs}>
      <div className="dt-panel-root" ref={shellRef}>
        <HeldWindowStrip />

        <PanelToolbar
          onReloadPage={reloadPage}
          reloadPageShortcut={reloadPageShortcut}
          recording={ui.recording}
          onToggleRecording={() => ui.setRecording(!ui.recording)}
          onClear={clear}
          showFilter={showFilter}
          onToggleFilter={() => setShowFilter(!showFilter)}
          searchActive={iconState('search') !== undefined}
          onToggleSearch={() => tl.toggleWindow('search')}
          preserveLog={ui.preserveLog}
          onPreserveLogChange={ui.setPreserveLog}
          rulesVisible={rulesVisible}
          filterConfig={filterConfig}
          onFilterConfigChange={setFilterConfig}
          onExportHar={handleSaveAllAsHar}
          onCopyAllHar={handleCopyAllAsHar}
          canExport={data.rows.length > 0}
          cacheBypassEnabled={cacheBypass.enabled}
          onToggleCacheBypass={cacheBypass.toggle}
          showToolWindowLabels={activityLabels}
          tl={tl}
          perTab={perTab}
          environments={envApi.environments}
          activeEnvironmentId={envApi.activeEnvironmentId}
          onSwitchEnvironment={handlePanelSwitchEnv}
        />

        <ShellLayout<PanelToolWindowId>
          tl={tl}
          windowMap={PANEL_TOOL_WINDOW_MAP}
          renderToolWindow={renderToolWindow}
          renderEditor={renderEditor}
          onHorizontalResize={handleHorizontalResize}
          onVerticalResize={handleVerticalResize}
          renderEditorTabDragPreview={renderEditorTabDragPreview}
          bottomPanelAlignment={bottomPanelAlignment as BottomPanelAlignment}
          bottomPanelSplit={bottomPanelSplit as BottomPanelSplit}
          showToolWindowLabels={activityLabels}
          sidebarLayout={sidebarLayout as SidebarLayoutVariant}
          onToggleLabels={toggleLabels}
          activityBarWidths={{ left: barWidthLeft, right: barWidthRight }}
          onActivityBarResize={handleBarResize}
          sizes={panelSizes}
          collisionDetection={editorTabCollisionDetection}
          focusStore={focusStore}
          // The panel's container flips geometry on every DevTools
          // re-dock (right ↔ bottom ↔ undocked), so its horizontal
          // splits are fraction-stable: a 50/50 split is 50/50 in every
          // dock, and drags carry over as shares of the grid.
          proportionalHorizontal
          singleSurface={narrowApi.surface}
        />

        <PanelStatusBar
          requestCount={data.rows.length}
          transferredSize={footer.transferredSize}
          resourceSize={footer.resourceSize}
          subset={footer.footerSubset}
          finishTime={footer.finishTime}
          dclMs={footer.footerDclMs}
          loadMs={footer.footerLoadMs}
          tabCount={groups.allTabs.length}
          modifiedCount={data.modifiedCount}
          failedCount={data.failedCount}
          cachedCount={data.cachedCount}
          pageCount={data.pageCount}
          pageOrigin={data.navTiming?.pageOrigin}
          hasRealizableDebugRule={hasRealizableDebugRule}
          tl={tl}
          searchStatus={searchFooterStatus}
        />

        <WhatsNewModal open={whatsNewOpen} onClose={() => setWhatsNewOpen(false)} />
        <ReportIssueDialog />
        <HoverNames rootRef={shellRef} />
      </div>
    </FilterSyntaxDocsProvider>
  );
  return (
    <PageReloadOfferContext.Provider value={reloadOffer}>
      <ListedRequestsContext.Provider value={listedRequests}>
        <OwnBodyCaptureProvider ownWindow={ownWindow} onReloadPage={reloadPage} reloadPageShortcut={reloadPageShortcut}>
          {shell}
        </OwnBodyCaptureProvider>
      </ListedRequestsContext.Provider>
    </PageReloadOfferContext.Provider>
  );
}
