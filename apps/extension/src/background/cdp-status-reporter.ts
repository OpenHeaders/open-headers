/**
 * CDP attach state → Status subsystem bridge.
 *
 * Mirrors the effective state of the {@link CdpAttachController} onto the
 * `cdp` Status pill. Same shape as {@link activity-status-reporter}: a
 * pure mapper plus a thin install-wiring function.
 *
 *   - {@link describeCdpStatus} — pure mapping; one {@link CdpAttachState}
 *     in, one StatusEntry-shaped row out. Always non-null: OFF reports an
 *     explicit green "Off" (the Status store has no per-subsystem clear,
 *     so an absent entry renders grey — reserved for "reporter never
 *     installed" on hosts without CDP).
 *   - {@link installCdpStatusReporter} — subscribes the controller and
 *     emits the baseline immediately so the pill starts green, not grey.
 *
 * Host-agnostic: it reads the controller's effective state, never
 * `chrome.*` or the `inspection.cdpEnabled` setting directly. The host
 * capability gate (install only where `chrome.debugger` exists) lives in
 * the bootstrap composition that wires this — see
 * `bootstrap/lifecycle-status-reporters`.
 */

import type { CdpRosterTab } from '@openheaders/core/types';
import type { CdpAttachState } from './correlator-host/cdp-attach-controller';

export interface CdpStatusEntry {
  readonly state: 'green' | 'red';
  readonly message: string;
  readonly context?: Record<string, unknown>;
}

function tabsWord(count: number): string {
  return count === 1 ? 'tab' : 'tabs';
}

/**
 * Pure mapping: the controller's effective state → the Status row the
 * pill renders. Precedence: OFF (faults are moot when off) → attach
 * failure (red) → attached and paused counts (green).
 *
 * A paused tab is the user's own Cancel, not a fault: the row says it and
 * stays green, and the Debug mode control offers the way back.
 *
 * `roster` and `paused` are the host-resolved per-tab detail (title / URL /
 * window / pinned) for {@link CdpAttachState.attachedTabs} and
 * {@link CdpAttachState.pausedTabs}; they ride in `context.tabs` and
 * `context.pausedTabs` so the chrome-free footer can render both lists and
 * jump to a tab. Empty when off. The tabs on their way in ride as ids in
 * `context.attachingTabs`, so a surface can tell a tab being attached from
 * one outside the scope.
 */
export function describeCdpStatus(
  state: CdpAttachState,
  roster: readonly CdpRosterTab[] = [],
  paused: readonly CdpRosterTab[] = [],
): CdpStatusEntry {
  const { enabled, attachedTabs, attachingTabs, pausedTabs, pinnedTabs, lastFault } = state;
  const attachedCount = attachedTabs.length;
  const pausedCount = pausedTabs.length;
  // `pinnedTabs` rides in every context (independent of the master switch) so
  // the control surface can reflect the per-tab pin before inspection is on.
  if (!enabled) {
    return {
      state: 'green',
      message: 'Off',
      context: { enabled: false, tabs: [], attachingTabs: [], pausedTabs: [], pinnedTabs },
    };
  }
  if (lastFault?.kind === 'attach-failed') {
    return {
      state: 'red',
      message: `Tab ${lastFault.tabId} attach failed`,
      context: {
        enabled: true,
        attachedCount,
        faultTabId: lastFault.tabId,
        tabs: roster,
        attachingTabs,
        pausedTabs: paused,
        pinnedTabs,
      },
    };
  }
  if (attachedCount <= 0) {
    return {
      state: 'green',
      message: pausedCount > 0 ? `On · paused on ${pausedCount} ${tabsWord(pausedCount)}` : 'On · no tabs attached yet',
      context: { enabled: true, attachedCount: 0, tabs: [], attachingTabs, pausedTabs: paused, pinnedTabs },
    };
  }
  const attachedText = `On · ${attachedCount} ${tabsWord(attachedCount)}`;
  return {
    state: 'green',
    message: pausedCount > 0 ? `${attachedText} · paused on ${pausedCount}` : attachedText,
    context: { enabled: true, attachedCount, tabs: roster, attachingTabs, pausedTabs: paused, pinnedTabs },
  };
}

/** Host-resolved tab metadata for a single roster entry, or `null` when the
 *  tab can't be resolved (closed mid-flight, internal page). */
export interface CdpTabInfo {
  readonly windowId: number;
  /** Zero-based position of the tab within its window. */
  readonly index: number;
  readonly title: string;
  readonly url: string;
}

export interface InstallCdpStatusReporterDeps {
  /** Status-subsystem write hook for the `cdp` slot. */
  readonly report: (entry: CdpStatusEntry) => void;
  /** Snapshot the controller's effective state — drives the baseline. */
  readonly getState: () => CdpAttachState;
  /** Subscribe to effective-state changes. The callback runs after each change. */
  readonly onChange: (listener: (state: CdpAttachState) => void) => () => void;
  /**
   * Resolve a tab id to its display metadata (host-side `chrome.tabs.get`).
   * Resolves `null` for a tab that vanished or can't be read; the reporter
   * then drops it from the roster.
   */
  readonly resolveTab: (tabId: number) => Promise<CdpTabInfo | null>;
  /** Whether a tab is explicitly pinned — the roster's per-tab pin flag. */
  readonly isPinned: (tabId: number) => boolean;
  /** When the debugger was asked onto a tab it is on now; none for a paused tab. */
  readonly attachedAt: (tabId: number) => number | undefined;
}

export interface CdpStatusReporterHandle {
  /** Tear down the subscription. Idempotent. */
  dispose(): void;
}

/**
 * Wire the reporter. A state that names no tab (off / none attached, none
 * paused) reports synchronously so the pill is never grey once installed;
 * the others resolve each tab's metadata first (one `chrome.tabs.get` per
 * attached or paused tab), then report. A monotonic generation guard drops
 * a stale resolution so a burst of rapid changes can't let an older roster
 * overwrite a newer one.
 */
export function installCdpStatusReporter(deps: InstallCdpStatusReporterDeps): CdpStatusReporterHandle {
  let disposed = false;
  let generation = 0;

  const buildRoster = async (tabIds: readonly number[]): Promise<CdpRosterTab[]> => {
    const resolved = await Promise.all(
      tabIds.map(async (tabId) => {
        const info = await deps.resolveTab(tabId);
        if (!info) return null;
        const attachedAtMs = deps.attachedAt(tabId);
        return {
          tabId,
          windowId: info.windowId,
          index: info.index,
          title: info.title,
          url: info.url,
          pinned: deps.isPinned(tabId),
          ...(attachedAtMs !== undefined ? { attachedAtMs } : {}),
        };
      }),
    );
    return resolved.filter((tab): tab is CdpRosterTab => tab !== null);
  };

  const emit = (state: CdpAttachState): void => {
    if (disposed) return;
    // Bump the generation on every emit — both branches — so an async roster
    // resolution still in flight is invalidated by a newer (sync or async)
    // state change.
    const gen = ++generation;
    if (state.attachedTabs.length === 0 && state.pausedTabs.length === 0) {
      deps.report(describeCdpStatus(state));
      return;
    }
    void Promise.all([buildRoster(state.attachedTabs), buildRoster(state.pausedTabs)]).then(([roster, paused]) => {
      if (disposed || gen !== generation) return;
      deps.report(describeCdpStatus(state, roster, paused));
    });
  };

  emit(deps.getState());
  const unsubscribe = deps.onChange((state) => emit(state));

  return {
    dispose(): void {
      if (disposed) return;
      disposed = true;
      unsubscribe();
    },
  };
}
