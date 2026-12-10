/**
 * `cdp-status-reporter` — the CDP attach state → `cdp` Status pill bridge.
 *
 * Four concerns:
 *   - {@link describeCdpStatus} — the pure mapper, one row per state of
 *     the plan's table (incl. the green-not-grey OFF invariant) plus the
 *     host-resolved roster riding in `context.tabs`.
 *   - {@link installCdpStatusReporter} — baseline-on-install + transition
 *     forwarding over a fake controller surface, with async per-tab roster
 *     resolution and the stale-resolution generation guard.
 *   - {@link installLifecycleStatusReporters} — the host gate: no `cdp`
 *     report when `chrome.debugger` is absent (FF/Safari stay grey).
 */

import { __resetStatusForTests, getStatusSnapshot } from '@openheaders/ui/shared/status';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { installLifecycleStatusReporters } from '@/background/bootstrap/lifecycle-status-reporters';
import { type CdpTabInfo, describeCdpStatus, installCdpStatusReporter } from '@/background/cdp-status-reporter';
import type { CdpAttachState } from '@/background/correlator-host/cdp-attach-controller';
import { getBrowserAPI } from '@/types/browser';

/** Flush microtasks + the macrotask queue so the async roster resolution lands. */
function flush(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

function state(overrides: Partial<CdpAttachState> = {}): CdpAttachState {
  return {
    enabled: false,
    attachedTabs: [],
    attachingTabs: [],
    pausedTabs: [],
    pinnedTabs: [],
    lastFault: null,
    ...overrides,
  };
}

/** Default tab resolver — title/url/window keyed off the id. */
function resolveTabFake(): (tabId: number) => Promise<CdpTabInfo | null> {
  return vi.fn(async (tabId: number) => ({
    windowId: 100 + tabId,
    index: tabId,
    title: `Tab ${tabId}`,
    url: `https://openheaders.io/${tabId}`,
  }));
}

/** A fake of the controller's observable surface with a manual trigger. */
function fakeObservable(
  initial: CdpAttachState,
  pinned: ReadonlySet<number> = new Set(),
  attachedAt: ReadonlyMap<number, number> = new Map(),
) {
  let current = initial;
  const listeners = new Set<(s: CdpAttachState) => void>();
  return {
    getState: () => current,
    onChange: (listener: (s: CdpAttachState) => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    isPinned: (tabId: number) => pinned.has(tabId),
    attachedAt: (tabId: number) => attachedAt.get(tabId),
    push: (next: CdpAttachState) => {
      current = next;
      for (const l of [...listeners]) l(next);
    },
  };
}

describe('describeCdpStatus', () => {
  it.each([
    [state({ enabled: false }), { state: 'green', message: 'Off' }],
    [state({ enabled: true, attachedTabs: [] }), { state: 'green', message: 'On · no tabs attached yet' }],
    [state({ enabled: true, attachedTabs: [1] }), { state: 'green', message: 'On · 1 tab' }],
    [state({ enabled: true, attachedTabs: [1, 2, 3] }), { state: 'green', message: 'On · 3 tabs' }],
    [
      state({ enabled: true, lastFault: { kind: 'attach-failed', tabId: 5 } }),
      { state: 'red', message: 'Tab 5 attach failed' },
    ],
    [state({ enabled: true, pausedTabs: [7] }), { state: 'green', message: 'On · paused on 1 tab' }],
    [state({ enabled: true, pausedTabs: [7, 8] }), { state: 'green', message: 'On · paused on 2 tabs' }],
    [
      state({ enabled: true, attachedTabs: [1, 2], pausedTabs: [7] }),
      { state: 'green', message: 'On · 2 tabs · paused on 1' },
    ],
    [
      state({ enabled: true, pausedTabs: [7], lastFault: { kind: 'attach-failed', tabId: 5 } }),
      { state: 'red', message: 'Tab 5 attach failed' },
    ],
  ])('maps %o → %o', (input, expected) => {
    const entry = describeCdpStatus(input);
    expect(entry.state).toBe(expected.state);
    expect(entry.message).toBe(expected.message);
  });

  it('OFF is explicit green (never grey), even with a stale fault', () => {
    const entry = describeCdpStatus(state({ enabled: false, lastFault: { kind: 'attach-failed', tabId: 9 } }));
    expect(entry.state).toBe('green');
    expect(entry.message).toBe('Off');
  });

  it('carries the resolved roster in context.tabs for the attached case', () => {
    const roster = [
      { tabId: 2, windowId: 11, index: 0, title: 'Docs', url: 'https://openheaders.io/docs', pinned: true },
    ];
    const entry = describeCdpStatus(state({ enabled: true, attachedTabs: [2], pinnedTabs: [2] }), roster);
    expect(entry.context).toMatchObject({ enabled: true, attachedCount: 1, tabs: roster, pinnedTabs: [2] });
  });

  it('carries the resolved paused tabs in context.pausedTabs, apart from the roster', () => {
    const roster = [
      { tabId: 2, windowId: 11, index: 0, title: 'Docs', url: 'https://openheaders.io/docs', pinned: false },
    ];
    const paused = [
      { tabId: 7, windowId: 11, index: 1, title: 'Cart', url: 'https://openheaders.io/cart', pinned: false },
    ];
    expect(
      describeCdpStatus(state({ enabled: true, attachedTabs: [2], pausedTabs: [7] }), roster, paused).context,
    ).toEqual({
      enabled: true,
      attachedCount: 1,
      tabs: roster,
      attachingTabs: [],
      pausedTabs: paused,
      pinnedTabs: [],
    });
    expect(describeCdpStatus(state({ enabled: true, pausedTabs: [7] }), [], paused).context).toEqual({
      enabled: true,
      attachedCount: 0,
      tabs: [],
      attachingTabs: [],
      pausedTabs: paused,
      pinnedTabs: [],
    });
    const failed = state({ enabled: true, pausedTabs: [7], lastFault: { kind: 'attach-failed', tabId: 5 } });
    expect(describeCdpStatus(failed, [], paused).context).toMatchObject({ faultTabId: 5, pausedTabs: paused });
  });

  it('carries the tabs on their way in as ids, so a surface can tell them from tabs out of scope', () => {
    expect(describeCdpStatus(state({ enabled: true, attachingTabs: [5] })).context).toEqual({
      enabled: true,
      attachedCount: 0,
      tabs: [],
      attachingTabs: [5],
      pausedTabs: [],
      pinnedTabs: [],
    });
    const roster = [
      { tabId: 2, windowId: 10, index: 0, title: 'Docs', url: 'https://openheaders.io/docs', pinned: false },
    ];
    expect(
      describeCdpStatus(state({ enabled: true, attachedTabs: [2], attachingTabs: [5] }), roster).context,
    ).toMatchObject({ tabs: roster, attachingTabs: [5] });
    expect(describeCdpStatus(state({ enabled: false, attachingTabs: [5] })).context).toMatchObject({
      attachingTabs: [],
    });
  });

  it('carries pinnedTabs even while OFF (so the control reflects the pin pre-enable)', () => {
    expect(describeCdpStatus(state({ enabled: false, pinnedTabs: [4] })).context).toEqual({
      enabled: false,
      tabs: [],
      attachingTabs: [],
      pausedTabs: [],
      pinnedTabs: [4],
    });
  });

  it('reports an empty roster for the off + no-tabs cases', () => {
    expect(describeCdpStatus(state({ enabled: false })).context).toEqual({
      enabled: false,
      tabs: [],
      attachingTabs: [],
      pausedTabs: [],
      pinnedTabs: [],
    });
    expect(describeCdpStatus(state({ enabled: true, attachedTabs: [] })).context).toEqual({
      enabled: true,
      attachedCount: 0,
      tabs: [],
      attachingTabs: [],
      pausedTabs: [],
      pinnedTabs: [],
    });
  });
});

describe('installCdpStatusReporter', () => {
  const baseDeps = () => ({ resolveTab: resolveTabFake(), isPinned: () => false, attachedAt: () => undefined });

  it('emits a baseline immediately at install (sync, empty roster)', () => {
    const report = vi.fn();
    const obs = fakeObservable(state({ enabled: false }));

    installCdpStatusReporter({ report, getState: obs.getState, onChange: obs.onChange, ...baseDeps() });

    expect(report).toHaveBeenCalledTimes(1);
    expect(report).toHaveBeenCalledWith({
      state: 'green',
      message: 'Off',
      context: { enabled: false, tabs: [], attachingTabs: [], pausedTabs: [], pinnedTabs: [] },
    });
  });

  it('forwards each controller change (enabled→true, then 0→2 attached)', async () => {
    const report = vi.fn();
    const obs = fakeObservable(state({ enabled: false }), new Set([2]));
    installCdpStatusReporter({
      report,
      getState: obs.getState,
      onChange: obs.onChange,
      resolveTab: resolveTabFake(),
      isPinned: obs.isPinned,
      attachedAt: obs.attachedAt,
    });

    obs.push(state({ enabled: true, attachedTabs: [] }));
    obs.push(state({ enabled: true, attachedTabs: [1, 2] }));
    await flush();

    expect(report.mock.calls.map((c) => c[0].message)).toEqual(['Off', 'On · no tabs attached yet', 'On · 2 tabs']);
  });

  it('resolves the roster SW-side and stamps the per-tab pinned flag', async () => {
    const report = vi.fn();
    const obs = fakeObservable(state({ enabled: false }), new Set([2]));
    installCdpStatusReporter({
      report,
      getState: obs.getState,
      onChange: obs.onChange,
      resolveTab: resolveTabFake(),
      isPinned: obs.isPinned,
      attachedAt: obs.attachedAt,
    });

    obs.push(state({ enabled: true, attachedTabs: [1, 2], pinnedTabs: [2] }));
    await flush();

    expect(report).toHaveBeenLastCalledWith({
      state: 'green',
      message: 'On · 2 tabs',
      context: {
        enabled: true,
        attachedCount: 2,
        attachingTabs: [],
        pausedTabs: [],
        pinnedTabs: [2],
        tabs: [
          { tabId: 1, windowId: 101, index: 1, title: 'Tab 1', url: 'https://openheaders.io/1', pinned: false },
          { tabId: 2, windowId: 102, index: 2, title: 'Tab 2', url: 'https://openheaders.io/2', pinned: true },
        ],
      },
    });
  });

  it('stamps an attached tab with when the debugger was asked onto it, and a paused tab with nothing', async () => {
    const report = vi.fn();
    const obs = fakeObservable(state({ enabled: false }), new Set(), new Map([[1, 1_796_890_227_537]]));
    installCdpStatusReporter({
      report,
      getState: obs.getState,
      onChange: obs.onChange,
      resolveTab: resolveTabFake(),
      isPinned: obs.isPinned,
      attachedAt: obs.attachedAt,
    });

    obs.push(state({ enabled: true, attachedTabs: [1], pausedTabs: [4] }));
    await flush();

    expect(report.mock.lastCall?.[0].context).toMatchObject({
      tabs: [{ tabId: 1, attachedAtMs: 1_796_890_227_537 }],
      pausedTabs: [
        { tabId: 4, windowId: 104, index: 4, title: 'Tab 4', url: 'https://openheaders.io/4', pinned: false },
      ],
    });
    expect(report.mock.lastCall?.[0].context.pausedTabs[0]).not.toHaveProperty('attachedAtMs');
  });

  it('drops a tab that fails to resolve (closed mid-flight) from the roster', async () => {
    const report = vi.fn();
    const obs = fakeObservable(state({ enabled: false }));
    const resolveTab = vi.fn(async (tabId: number) =>
      tabId === 1 ? null : { windowId: 9, index: tabId, title: `Tab ${tabId}`, url: `https://openheaders.io/${tabId}` },
    );
    installCdpStatusReporter({
      report,
      getState: obs.getState,
      onChange: obs.onChange,
      resolveTab,
      isPinned: obs.isPinned,
      attachedAt: obs.attachedAt,
    });

    obs.push(state({ enabled: true, attachedTabs: [1, 2] }));
    await flush();

    const lastTabs = report.mock.lastCall?.[0].context.tabs as { tabId: number }[];
    expect(lastTabs.map((t) => t.tabId)).toEqual([2]);
  });

  it('generation guard: a burst keeps only the latest roster', async () => {
    const report = vi.fn();
    const obs = fakeObservable(state({ enabled: false }));
    installCdpStatusReporter({
      report,
      getState: obs.getState,
      onChange: obs.onChange,
      resolveTab: resolveTabFake(),
      isPinned: obs.isPinned,
      attachedAt: obs.attachedAt,
    });

    obs.push(state({ enabled: true, attachedTabs: [1] }));
    obs.push(state({ enabled: true, attachedTabs: [1, 2] }));
    obs.push(state({ enabled: true, attachedTabs: [1, 2, 3] }));
    await flush();

    // The two superseded resolutions are dropped — last report is the 3-tab roster.
    expect(report).toHaveBeenLastCalledWith(
      expect.objectContaining({ message: 'On · 3 tabs', context: expect.objectContaining({ attachedCount: 3 }) }),
    );
    const lastTabs = report.mock.lastCall?.[0].context.tabs as { tabId: number }[];
    expect(lastTabs.map((t) => t.tabId)).toEqual([1, 2, 3]);
  });

  it('forwards a paused tab as green, resolved like a roster tab, with nothing attached', async () => {
    const report = vi.fn();
    const obs = fakeObservable(state({ enabled: true, attachedTabs: [1] }));
    installCdpStatusReporter({
      report,
      getState: obs.getState,
      onChange: obs.onChange,
      resolveTab: resolveTabFake(),
      isPinned: obs.isPinned,
      attachedAt: obs.attachedAt,
    });

    obs.push(state({ enabled: true, attachedTabs: [], pausedTabs: [4] }));
    await flush();

    expect(report).toHaveBeenLastCalledWith({
      state: 'green',
      message: 'On · paused on 1 tab',
      context: {
        enabled: true,
        attachedCount: 0,
        tabs: [],
        attachingTabs: [],
        pausedTabs: [
          { tabId: 4, windowId: 104, index: 4, title: 'Tab 4', url: 'https://openheaders.io/4', pinned: false },
        ],
        pinnedTabs: [],
      },
    });
  });

  it('drops a paused tab that fails to resolve, and still counts it in the message', async () => {
    const report = vi.fn();
    const obs = fakeObservable(state({ enabled: false }));
    installCdpStatusReporter({
      report,
      getState: obs.getState,
      onChange: obs.onChange,
      resolveTab: vi.fn(async () => null),
      isPinned: obs.isPinned,
      attachedAt: obs.attachedAt,
    });

    obs.push(state({ enabled: true, pausedTabs: [4] }));
    await flush();

    expect(report).toHaveBeenLastCalledWith(
      expect.objectContaining({
        message: 'On · paused on 1 tab',
        context: expect.objectContaining({ pausedTabs: [] }),
      }),
    );
  });

  it('stops forwarding after dispose', async () => {
    const report = vi.fn();
    const obs = fakeObservable(state({ enabled: false }));
    const handle = installCdpStatusReporter({
      report,
      getState: obs.getState,
      onChange: obs.onChange,
      resolveTab: resolveTabFake(),
      isPinned: obs.isPinned,
      attachedAt: obs.attachedAt,
    });

    handle.dispose();
    obs.push(state({ enabled: true, attachedTabs: [1] }));
    await flush();

    expect(report).toHaveBeenCalledTimes(1); // baseline only
  });
});

describe('installLifecycleStatusReporters host gate', () => {
  afterEach(() => {
    __resetStatusForTests();
  });

  it('installs the cdp reporter (green Off baseline) when chrome.debugger exists', () => {
    __resetStatusForTests();
    const obs = fakeObservable(state({ enabled: false }));

    installLifecycleStatusReporters({
      cdpAttach: obs,
    });

    const cdp = getStatusSnapshot().cdp;
    expect(cdp?.state).toBe('green');
    expect(cdp?.message).toBe('Off');
  });

  it('never registers the reporter when chrome.debugger is absent (FF/Safari → grey)', () => {
    __resetStatusForTests();
    const api = getBrowserAPI();
    const original = api.debugger;
    Reflect.deleteProperty(api, 'debugger');
    try {
      const obs = fakeObservable(state({ enabled: false }));
      installLifecycleStatusReporters({
        cdpAttach: obs,
      });
      expect(getStatusSnapshot().cdp).toBeUndefined();
    } finally {
      Reflect.set(api, 'debugger', original);
    }
  });
});
