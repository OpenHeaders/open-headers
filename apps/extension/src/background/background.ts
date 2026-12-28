/**
 * Background service worker — thin orchestrator.
 *
 * Module-load ordering matters: every `install*` below must run before any
 * code that depends on the surface it wires. Concretely:
 *   - host-install populates the blob backend + sync persistence; every
 *     blob read throws if it runs first.
 *   - oracle-host-hooks must be in place before bootSyncEngine runs so the
 *     first envelope finds the broadcast / recordLog / reportStatus hooks.
 *   - ws-frame-routing installs the per-wire sync wiring whose handshake
 *     registry status-reporters and the probes below reference.
 *
 * The deep wiring lives under `./bootstrap/`. This file sequences it and
 * owns the public lifecycle entry points (`runtime.onStartup`/`onInstalled`).
 */

import '@/host/install-host-storage';
import '@/host/install-host-bridge';
import '@/host/install-host-logger';
import '@/host/install-cdp-capability';
import '@/host/install-lifeline-server';
import './modules/live-chain-adapter';
// Adapter installs for the shared backend client plane: websocket.ts
// hands the connection manager its chrome-bound deps; the aggregate
// module installs the sync-status roll-up sink.
import './websocket';
import './sync-status-aggregate';

import {
  getBackends,
  refreshBackendsFromHostStorage,
  resetBackendMockAddresses,
  resetBackendMockPlaces,
  resetBackendReach,
  watchBackendsInHostStorage,
} from '@openheaders/core/backends';
import { getIdentitySnapshot } from '@openheaders/core/identity';
import { getActiveEnvironmentId } from '@openheaders/oracle/entity/environment-store';
import { getRules } from '@openheaders/oracle/entity/rule-store';
import { bootSyncEngine } from '@openheaders/oracle/host-runtime';
import {
  getFallbackPriorityForWorkspace,
  maybeEnlistSelfInFallbackPriority,
} from '@openheaders/oracle/live/fallback-priority-store';
import { __setSyncWarmRunner, hydrateLiveCacheMirror } from '@openheaders/oracle/rule-engine/variables-resolver';
import { markBootPhase } from '@openheaders/oracle/sync/boot-telemetry';
import {
  connectWebSocket,
  isWebSocketConnected,
  shouldAttemptBackendConnection,
  subscribeOnWebSocketClose,
  subscribeOnWebSocketOpen,
} from '@openheaders/oracle/sync/client/backend-connection-manager';
import { installHomeOrgFloor } from '@openheaders/oracle/workspace/home-org-floor';
import { get as getSetting, subscribeKey } from '@openheaders/ui/workbench/settings/store';
import { broadcast } from '@utils/bridge';
import { isChrome, isEdge, isFirefox, isSafari, runtime } from '@utils/browser-api';
import { logger } from '@utils/logger';
import { bootstrapSettings } from '@utils/settings-bootstrap';
import { selfHostLabel } from '../utils/self-host-label';
import { installActivityBroadcasts } from './bootstrap/activity-broadcasts';
import { installAlarmDispatch } from './bootstrap/alarm-dispatch';
import { backgroundReady, resolveBackgroundReady } from './bootstrap/background-ready';
import { debouncedUpdateBadge } from './bootstrap/badge-update';
import { installCdpMasterSwitch } from './bootstrap/cdp-master-switch';
import { installCdpScopeMode } from './bootstrap/cdp-scope-mode';
import { setupDelayBypassCleanup } from './bootstrap/delay-bypass-cleanup';
import { installHostAdapters } from './bootstrap/host-install';
import { bootstrapIdentity } from './bootstrap/identity-init';
import { startLifecyclePipeline } from './bootstrap/lifecycle-pipeline';
import { installLifecycleStatusReporters } from './bootstrap/lifecycle-status-reporters';
import { installMessageRouting } from './bootstrap/message-routing';
import { installNetworkEventHandlers } from './bootstrap/network-events';
import { installOracleHostHooks } from './bootstrap/oracle-host-hooks';
import {
  installProductTelemetryCdpBeacon,
  installProductTelemetryRuleMatchBeacon,
  installProductTelemetryStorageBeacon,
  installProductTelemetrySyncBeacons,
} from './bootstrap/product-telemetry-beacons';
import { installStatusReporters } from './bootstrap/status-reporters';
import { installStorageListeners } from './bootstrap/storage-listeners';
import { installStoreBroadcasts } from './bootstrap/store-broadcasts';
import { installWsFrameRouting } from './bootstrap/ws-frame-routing';
import { installDelegatedMockRelay } from './delegated-mock-relay';
import { installDelegatedSocketRelay } from './delegated-socket-relay';
import { setRulesPaused } from './dnr-manager';
import { keepEarlyPorts } from './early-ports';
import { setupInjectListener } from './inject-manager';
import { updateExtensionBadge } from './modules/badge-manager';
import { initErrorReports, installServiceWorkerErrorListeners } from './modules/error-reports';
import {
  kickActiveContextRefresh,
  reconcileLiveSchedules,
  refreshLiveWorkflowSynchronously,
  setBackendConnectionProbe,
  setBackendEvictedProbe,
  setFallbackPriorityProbe,
  startLiveScheduler,
} from './modules/live-refresh-scheduler';
import { installWorkflowRunPlaces } from './modules/live-workflow-run-places';
import { resumeOrphanedMigrationPull } from './modules/migration-run/orphan-resume';
import { rehydrateCacheBypassFromSessionRules } from './modules/net/cache-bypass';
import { registerEditAndSend } from './modules/net/edit-and-send';
import { rehydrateNetworkConditionsFromSession } from './modules/net/network-conditions';
import { registerSendAgain } from './modules/net/send-again';
import { registerReadSentBody } from './modules/net/sent-body';
import { registerStreamSend } from './modules/net/stream-send';
import { runNmBootstrap } from './modules/nm-bootstrap';
import { installNmWatchSentinel } from './modules/nm-watch-sentinel';
import { reconcileOAuthSchedules, startOAuthScheduler } from './modules/oauth-refresh-scheduler';
import { hydrateObservabilityLog, recordLog } from './modules/observability-log';
import { openOnboardingAtInstall } from './modules/onboarding-open';
import { auditHostPermissions } from './modules/permissions-audit';
import { initProductTelemetry } from './modules/product-telemetry';
import { rehydrateTabTracking, restoreTrackingState } from './modules/request-tracker';
import { installParityFireReadback } from './modules/rules/parity-fire-readback';
import { installParityRuleImport } from './modules/rules/parity-rule-import';
import { scheduleUpdate } from './modules/rules/rule-engine';
import { rehydrateFromStorage as rehydrateObserverFromStorage } from './modules/rules/rule-state-observer';
import { followRestoredRules } from './modules/rules/set-cookie-condition-hold';
import { installCompileSecretManagerLifecycle } from './modules/secret-manager/compile-secret-scope';
import { installDesktopWireWatch } from './modules/secret-manager/loopback-broker';
import { hydrateSyncInstallId } from './modules/sync-install-id';
import { registerCdpTabControls } from './modules/tabs/cdp-tab-controls';
import {
  registerInspectorWindowFollow,
  registerInspectorWindowOpen,
  registerInspectorWindowUnsaved,
} from './modules/tabs/inspector-window-open';
import { initializeActiveTabTracking, setupPeriodicCleanup, setupTabListeners } from './modules/tabs/tab-listeners';
import { rehydrateTabOverridesFromSession } from './modules/tabs/tab-overrides';
import { buildToolbarMenu, installToolbarMenuClicks } from './modules/toolbar-menu';
import { bootstrapTotpScheduler } from './modules/totp-scheduler';
import { initializeViewMode } from './modules/view-mode';
import { hydrateActiveWorkspaceStores } from './modules/workspace/workspace-orchestrator';
import { bootstrap as bootstrapWorkspaces, getActiveWorkspaceId } from './modules/workspace/workspace-store';
import { setupWorkspaceTabRegistry } from './modules/workspace/workspace-tab-registry';
import { startProxyRoutingHost } from './proxy-routing-host';
import { startUpdateDeferral } from './update-deferral';

// ── Eval-time wiring ──────────────────────────────────────────────

// Early ports: eval-time so the port that woke the worker is kept too, for
// the hosts that only start in initializeExtension.
keepEarlyPorts(backgroundReady);
installHostAdapters();
installOracleHostHooks();
const syncWiring = installWsFrameRouting();
installStatusReporters({ syncWiring });
installProductTelemetrySyncBeacons(syncWiring);
installProductTelemetryRuleMatchBeacon();
installProductTelemetryStorageBeacon();
installActivityBroadcasts();
// The worker's own uncaught failures reach the report channel (the error
// reports plan §3.3): eval-time so a throw during this very boot counts;
// the reports wait for the channel's boot in initializeExtension.
installServiceWorkerErrorListeners(self);
// Delegated sessions and gRPC calls: the place's delegatedSocketEvent frames come back
// down the backend wire — relay them to the page realm that opened them.
installDelegatedSocketRelay();
// A place that runs a mock for this device tells what changed there — relay it to the open pages.
installDelegatedMockRelay();
// A workflow this worker runs opens its connections at the workflow's place.
installWorkflowRunPlaces();
// Dev seams for the playground's probes/runners — inert unless the
// driver sets the parity-hook flag (see the module docs).
installParityRuleImport();
installParityFireReadback();
// Scoped browser routing (§5.1): eval-time on purpose — Firefox's
// standing proxy.onRequest listener must register before the event
// page could be woken for a proxy decision, and the inbound frame
// handler must exist before any wire dials.
startProxyRoutingHost();
// Deferred updates: eval-time so `onUpdateAvailable` registers before
// Chrome could apply a downloaded update mid-session and kill an open
// DevTools panel.
startUpdateDeferral();
// The toolbar button's right-click menu: eval-time so a click can wake
// the background; the items themselves are built once settings load.
installToolbarMenuClicks();

// Workspaces are bootstrapped first because every per-workspace store
// keys its reads off the active workspace id. The extension declares
// seed-on-empty: the local host IS the product here, so a fresh
// profile always boots into a usable home-Org workspace.
const workspacesReady = bootstrapWorkspaces({ seedOnEmpty: true });

// Settings load before the rule engine compiles so persisted knobs
// (`rulesEngine.paused`, `maxActiveRules`, `evaluationStrategy`) are live
// before the first DNR rebuild. The backend registry hydrates in the
// same phase — its mirror must be warm before the connection plane
// (websocket / alarm-dispatch / handshake) evaluates whether a wire is
// wanted, and its watch keeps cross-context settings-pane edits live.
const settingsReady = workspacesReady
  .then(bootstrapSettings)
  // The install id must be warm before the registry can trigger a dial —
  // every HELLO carries it as the peer's stable telemetry identity.
  .then(() => hydrateSyncInstallId())
  .then(() => refreshBackendsFromHostStorage())
  .then(() => {
    watchBackendsInHostStorage();
    markBootPhase('settings-ready');
    setRulesPaused(getSetting('rulesEngine.paused'));
    subscribeKey('rulesEngine.paused', () => {
      setRulesPaused(getSetting('rulesEngine.paused'));
      scheduleUpdate('pause', { immediate: true });
      debouncedUpdateBadge();
    });
    const rebuildOnPrefChange = (): void => scheduleUpdate('prefs', { immediate: true });
    subscribeKey('rulesEngine.maxActiveRules', rebuildOnPrefChange);
    subscribeKey('rulesEngine.evaluationStrategy', rebuildOnPrefChange);
    void buildToolbarMenu().catch((error: Error) => {
      logger.info('ToolbarMenu', 'build failed:', error.message);
    });
  });

// ── Initialization ────────────────────────────────────────────────

let extensionInitialized = false;
/** The lifecycle pipeline's word that the start is over; nothing to tell before the pipeline runs. */
let noteStartIsOver: () => void = () => {};

async function initializeExtension(): Promise<void> {
  await settingsReady;
  if (extensionInitialized) {
    if (shouldAttemptBackendConnection()) await connectWebSocket();
    return;
  }
  extensionInitialized = true;

  await bootstrapIdentity();

  // After settingsReady (awaited above): the enabled gates read the
  // hydrated settings store. Fire-and-forget — nothing awaits telemetry.
  // The error channel boots BEHIND the usage one on the shared session
  // store, so exactly one session id is minted per browser launch.
  void initProductTelemetry().then(initErrorReports);

  await hydrateObservabilityLog();
  recordLog({
    subsystem: 'extension',
    op: 'sw-init',
    level: 'info',
    message: 'Service worker initialized',
    context: {},
  });
  // Permissions audit flips the Status pill but never blocks init.
  void auditHostPermissions();

  await updateExtensionBadge({
    connected: false,
    isPaused: false,
    reconnectAttempts: 0,
    matchedRuleCount: 0,
    configuredRuleCount: 0,
  });

  const {
    lifecycleStore,
    setCdpEnabled,
    setCdpScopeMode,
    cdpAttach,
    pinCdpTab,
    unpinCdpTab,
    resumeCdpTab,
    openInspectorWindow,
    setInspectorWindowFollow,
    setInspectorWindowUnsaved,
    sendRequestAgain,
    editAndSend,
    readSentBody,
    sendStreamMessage,
    noteStartIsOver: notePipelineStartIsOver,
  } = startLifecyclePipeline();
  noteStartIsOver = notePipelineStartIsOver;
  installCdpMasterSwitch(setCdpEnabled);
  installCdpScopeMode(setCdpScopeMode);
  registerCdpTabControls({ pin: pinCdpTab, unpin: unpinCdpTab, resume: resumeCdpTab });
  registerInspectorWindowOpen(openInspectorWindow);
  registerInspectorWindowFollow(setInspectorWindowFollow);
  registerInspectorWindowUnsaved(setInspectorWindowUnsaved);
  registerSendAgain(sendRequestAgain);
  registerEditAndSend(editAndSend);
  registerReadSentBody(readSentBody);
  registerStreamSend(sendStreamMessage);
  installLifecycleStatusReporters({ cdpAttach });
  installProductTelemetryCdpBeacon(cdpAttach);

  setupTabListeners({ updateBadge: debouncedUpdateBadge, lifecycleStore });
  setupPeriodicCleanup();
  initializeActiveTabTracking();
  setupWorkspaceTabRegistry();
  void initializeViewMode();
  setupInjectListener();
  setupDelayBypassCleanup();

  installStoreBroadcasts({
    refreshFanOut: () => syncWiring.refreshFanOut(),
    tryAdoptPendingWorkspace: () => syncWiring.tryAdoptPendingWorkspaces(),
  });

  // OAuth scheduler reads tokens directly from storage so it can reconcile
  // before workspace hydration. Subscribe before reconcile so a write that
  // races init still triggers rescheduling.
  startOAuthScheduler();
  void reconcileOAuthSchedules().catch((err: unknown) => {
    logger.warn('Background', 'OAuth scheduler reconcile failed', err);
  });

  // Live scheduler subscribes here, but its reconcile is deferred below —
  // `collectEntries` reads in-memory workflow/variable stores populated by
  // hydration, and running reconcile early would wipe every alarm as orphan.
  startLiveScheduler();
  // Cadence ownership (WS-C C8): give the live scheduler a live read of
  // the backend socket so a connected peer defers its own cadence to the
  // backend's runner, and re-reconcile the moment connectivity flips —
  // socket close → drop back to the peer's own (earlier) cadence; socket
  // open → re-defer as synced values land and re-stamp the rows. These
  // callbacks only fire on real socket events (well after hydration), so
  // registering them here doesn't trip the early-reconcile orphan-wipe
  // hazard the deferred `reconcileLiveSchedules` below guards against.
  setBackendConnectionProbe(isWebSocketConnected);
  // Eviction signal (audit X-1): tell the offline-fallback gate when the
  // socket is down because the backend REJECTED this peer (revoked/rotated
  // token), not because it's unreachable. A revoked peer must NOT self-elect
  // an exclusive cred against the still-live backend — it banners + re-pairs
  // instead. Sticky across the reconnect-backoff flap (see `isBackendEvicting`).
  setBackendEvictedProbe(() => syncWiring.isAnyBackendEvicting());
  // NM identity bootstrap (the observability plan Phase 7): a loopback
  // backend with no credential — or one actively evicting this peer —
  // asks the desktop's native-messaging host for an nmSession token.
  // Fire-and-forget: a written token flips the registry fingerprint and
  // the connection plane redials on its own; every failure leaves the
  // device-flow pairing gesture as the path.
  const attemptNmBootstrap = (): void => {
    void runNmBootstrap({
      isBackendEvicting: (backendId) => syncWiring.get(backendId)?.isBackendEvicting() ?? false,
    }).catch((err: unknown) => logger.warn('Background', 'NM bootstrap attempt failed', err));
  };
  attemptNmBootstrap();
  // NM auto-connect sentinel: while a loopback backend is wanted but
  // disconnected, a watch port at the NM host signals the moment the
  // desktop app comes up and the wire dials instantly — the reconnect
  // alarm below stays the safety net, not the attach path.
  installNmWatchSentinel();
  // Offline fallback (WS-C C14): give the live scheduler a read of the
  // workspace's frozen priority list + this host's identity so an
  // *exclusive* workflow whose configured backend is offline runs on
  // exactly one elected peer instead of racing across the partitioned
  // browsers. Pure Mode-1 (no backend attached) returns null → the gate
  // stays off and the SW remains the self-sufficient sole runner (plan §8).
  // An empty `order` is the safe default (no host elected → "reconnect the
  // desktop" banner, never a race).
  setFallbackPriorityProbe((workspaceId) => {
    if (!getBackends().some((b) => b.enabled)) return null;
    return {
      order: getFallbackPriorityForWorkspace(workspaceId),
      selfPrincipalId: getIdentitySnapshot()?.principal.id ?? null,
    };
  });
  // Auto-seed (WS-C C14): enlist this host in the active workspace's
  // offline-fallback ranking when it holds an exclusive workflow's consumed
  // seed and isn't already listed. Gated on a live, non-in-browser backend
  // so the seed has caught up and the enlist mutation can sync up. The list
  // only has to be correct by the time the backend next goes offline, so
  // running this on every (re)connect is sufficient — the enlist itself is
  // idempotent (a no-op when already listed or ineligible).
  const enlistActiveWorkspaceFallbackPriority = (): void => {
    if (!getBackends().some((b) => b.enabled)) return;
    if (!isWebSocketConnected()) return;
    void maybeEnlistSelfInFallbackPriority(getActiveWorkspaceId(), selfHostLabel()).catch((err: unknown) =>
      logger.warn('Background', 'Fallback-priority enlist failed', err),
    );
  };
  subscribeOnWebSocketOpen(() => {
    void reconcileLiveSchedules().catch((err: unknown) =>
      logger.warn('Background', 'Live reconcile after socket open failed', err),
    );
    enlistActiveWorkspaceFallbackPriority();
  });
  subscribeOnWebSocketClose(() => {
    void reconcileLiveSchedules().catch((err: unknown) =>
      logger.warn('Background', 'Live reconcile after socket close failed', err),
    );
    // A close caused by eviction (revoked/rotated token) is the NM
    // re-bootstrap trigger; the module's per-token guard makes every
    // other close a no-op.
    attemptNmBootstrap();
  });
  // The rules' secret-manager values ride the desktop app's wire: its
  // close strips them from the session layer, its open asks again.
  installDesktopWireWatch(syncWiring);
  installCompileSecretManagerLifecycle({
    rebuild: () => scheduleUpdate('secret-managers', { immediate: true }),
    onBrokerChange: (broker) => broadcast('secretManagerBrokerChanged', { broker }),
  });
  __setSyncWarmRunner(refreshLiveWorkflowSynchronously);

  setTimeout(() => restoreTrackingState(debouncedUpdateBadge), 1000);

  await hydrateActiveWorkspaceStores();
  markBootPhase('hydration-done');

  await bootSyncEngine();
  // The home Org keeps a workspace at runtime, not only at boot — a
  // peer's delete of the last one is answered by a fresh seed.
  installHomeOrgFloor();
  markBootPhase('sync-init-done');
  markBootPhase('bridge-done');
  // Release the alarm-dispatch barrier here rather than at end-of-init —
  // the remaining steps either read storage directly or aren't on the
  // alarm dispatch path.
  markBootPhase('interactive');
  resolveBackgroundReady();

  void reconcileLiveSchedules().catch((err: unknown) => {
    logger.warn('Background', 'Live scheduler reconcile failed', err);
  });
  // Cold-wake enlist: an SW that restarts while the backend is already
  // connected won't see a fresh socket-open, so enlist here too (gated on
  // a live connection inside the helper).
  enlistActiveWorkspaceFallbackPriority();
  // Cold-wake catch-up — reconcile alone schedules the next alarm at the
  // MV3 30 s floor, so anything already-overdue needs an inline refresh
  // to repopulate the cache within one network round-trip of wake-up.
  void kickActiveContextRefresh(getActiveWorkspaceId(), getActiveEnvironmentId()).catch((err: unknown) => {
    logger.warn('Background', 'Live scheduler wake-up catch-up failed', err);
  });
  await hydrateLiveCacheMirror();
  await bootstrapTotpScheduler(() => scheduleUpdate('totp', { immediate: true }));

  // Orphaned account-pull detection: an SW that died mid-pull resumes
  // silently with the session key, or surfaces the run as interrupted
  // when a browser restart cleared it. After hydration + sync boot so a
  // resumed run's materialization tail writes through live stores.
  void resumeOrphanedMigrationPull().catch((err: unknown) => {
    logger.warn('Background', 'Migration pull orphan detection failed', err);
  });

  const restoredRules = getRules();
  // A rule that reads `Set-Cookie` holds its headers from here, before the
  // first apply: what the worker before this one left is still standing.
  followRestoredRules(restoredRules);
  // Observer + cache-bypass + tab-tracking must rehydrate BEFORE the first
  // rebuildAll so diffs see the pre-sleep baseline rather than empty state.
  await rehydrateObserverFromStorage();
  await rehydrateCacheBypassFromSessionRules();
  await rehydrateNetworkConditionsFromSession();
  await rehydrateTabOverridesFromSession();
  await rehydrateTabTracking();
  let didInitialApply = false;
  if (restoredRules.length > 0) {
    logger.info('Background', `Restored ${restoredRules.length} rules from storage`);
    scheduleUpdate('init', { immediate: true });
    didInitialApply = true;
  }

  // Reach is live connection state; clear any entries left over from a
  // prior SW lifetime so a stale tier never outlives its socket. Each
  // WELCOME repopulates its own entry; no socket correctly leaves none.
  void resetBackendReach().catch(() => {
    /* best-effort */
  });
  // The backends that run mocks are live connection state too.
  void resetBackendMockPlaces().catch(() => {
    /* best-effort */
  });
  void resetBackendMockAddresses().catch(() => {
    /* best-effort */
  });

  if (shouldAttemptBackendConnection()) {
    await connectWebSocket();
  } else if (!getBackends().some((b) => b.enabled)) {
    logger.info('Background', 'no back-end connection configured — service worker is the back-end, no wire to open');
  } else {
    logger.info('Background', 'auto-connect is off — skipping initial connect');
  }

  // Fallback: storage had no rules AND no WebSocket — flush any stale DNR
  // state from a previous run. Skipped when the hydrate path already
  // applied an init snapshot.
  setTimeout(() => {
    if (!didInitialApply && !isWebSocketConnected()) {
      scheduleUpdate('init', { immediate: true });
    }
  }, 1000);
}

installAlarmDispatch();
installNetworkEventHandlers();
installStorageListeners({ isExtensionInitialized: () => extensionInitialized });
installMessageRouting();

// ── Startup ───────────────────────────────────────────────────────

runtime.onStartup.addListener(() => {
  logger.info('Background', 'Browser started up');
  void initializeExtension();
});

runtime.onInstalled.addListener((details: chrome.runtime.InstalledDetails) => {
  logger.info('Background', 'Extension installed/updated:', details.reason);
  logger.info(
    'Background',
    'Browser:',
    isFirefox ? 'Firefox' : isChrome ? 'Chrome' : isEdge ? 'Edge' : isSafari ? 'Safari' : 'Unknown',
  );
  void initializeExtension();
  void openOnboardingAtInstall(details);
});

logger.info('Background', 'Background script started');
// Release the barrier even on init failure — better to dispatch alarms
// against partially-hydrated state than to stall them forever.
void initializeExtension()
  .catch((err: unknown) => {
    logger.error('Background', 'Extension initialization failed', err);
  })
  .finally(() => {
    resolveBackgroundReady();
    // However the start ended, it is over: nothing left by the worker
    // before this one is kept for a reader that did not come back.
    noteStartIsOver();
  });
