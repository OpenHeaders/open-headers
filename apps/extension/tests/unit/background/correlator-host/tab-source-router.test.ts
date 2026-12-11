/**
 * `TabSourceRouter` — the single owner of the per-tab invariant **exactly
 * one correlator feeds a tab** (Slice 3).
 *
 * Coverage:
 *   - default `attachTab` registers a tab at the heuristic owner only;
 *   - `route` to an owner attaches that correlator and releases the other at
 *     the instant it was given — never a detach, which would forget what the
 *     other had begun;
 *   - `route` is idempotent (no-op when already that owner);
 *   - `detachTab` detaches both correlators and clears the entry;
 *   - routing/detaching an unknown tab is well-defined.
 */

import { describe, expect, it, vi } from 'vitest';

import { TabSourceRouter } from '@/background/correlator-host/tab-source-router';

const TAB = 7;
const AT = 1_797_000_000_000;

function makeRouter() {
  const heuristic = { attachTab: vi.fn(), detachTab: vi.fn(), releaseTab: vi.fn() };
  const cdp = { attachTab: vi.fn(), detachTab: vi.fn(), releaseTab: vi.fn() };
  const router = new TabSourceRouter({ heuristic, cdp });
  return { router, heuristic, cdp };
}

describe('TabSourceRouter — default ownership', () => {
  it('attachTab registers a tab at the heuristic owner only', () => {
    const { router, heuristic, cdp } = makeRouter();
    router.attachTab(TAB);
    expect(heuristic.attachTab).toHaveBeenCalledWith(TAB);
    expect(cdp.attachTab).not.toHaveBeenCalled();
    expect(cdp.detachTab).not.toHaveBeenCalled();
  });

  it('attachTab is idempotent — a second call does not re-attach', () => {
    const { router, heuristic } = makeRouter();
    router.attachTab(TAB);
    router.attachTab(TAB);
    expect(heuristic.attachTab).toHaveBeenCalledTimes(1);
  });

  it('attachTab does not clobber an existing CDP claim', () => {
    const { router, heuristic, cdp } = makeRouter();
    router.attachTab(TAB);
    router.route(TAB, 'cdp', AT);
    cdp.attachTab.mockClear();
    heuristic.attachTab.mockClear();
    router.attachTab(TAB);
    expect(heuristic.attachTab).not.toHaveBeenCalled();
    expect(cdp.attachTab).not.toHaveBeenCalled();
  });
});

describe('TabSourceRouter — route never leaves a tab on two correlators', () => {
  it('route to cdp attaches cdp and releases heuristic at the given instant', () => {
    const { router, heuristic, cdp } = makeRouter();
    router.attachTab(TAB);
    heuristic.attachTab.mockClear();
    router.route(TAB, 'cdp', AT);
    expect(cdp.attachTab).toHaveBeenCalledWith(TAB);
    expect(heuristic.releaseTab).toHaveBeenCalledWith(TAB, AT);
    expect(heuristic.attachTab).not.toHaveBeenCalled();
  });

  it('route back to heuristic attaches heuristic and releases cdp at the given instant', () => {
    const { router, heuristic, cdp } = makeRouter();
    router.attachTab(TAB);
    router.route(TAB, 'cdp', AT);
    heuristic.attachTab.mockClear();
    router.route(TAB, 'heuristic', AT + 5_000);
    expect(heuristic.attachTab).toHaveBeenCalledWith(TAB);
    expect(cdp.releaseTab).toHaveBeenCalledWith(TAB, AT + 5_000);
  });

  it('a route forgets nothing: neither correlator is detached', () => {
    const { router, heuristic, cdp } = makeRouter();
    router.attachTab(TAB);
    router.route(TAB, 'cdp', AT);
    router.route(TAB, 'heuristic', AT + 5_000);
    expect(heuristic.detachTab).not.toHaveBeenCalled();
    expect(cdp.detachTab).not.toHaveBeenCalled();
  });

  it('the target is attached before the other is released', () => {
    const { router, heuristic, cdp } = makeRouter();
    router.attachTab(TAB);
    router.route(TAB, 'cdp', AT);
    expect(cdp.attachTab.mock.invocationCallOrder[0]).toBeLessThan(heuristic.releaseTab.mock.invocationCallOrder[0]!);
  });

  it('route is a no-op when the tab is already that owner', () => {
    const { router, heuristic, cdp } = makeRouter();
    router.attachTab(TAB);
    router.route(TAB, 'cdp', AT);
    cdp.attachTab.mockClear();
    heuristic.releaseTab.mockClear();
    router.route(TAB, 'cdp', AT + 1);
    expect(cdp.attachTab).not.toHaveBeenCalled();
    expect(heuristic.releaseTab).not.toHaveBeenCalled();
  });

  it('routing an unknown tab to cdp is well-defined (attach cdp, release heuristic)', () => {
    const { router, heuristic, cdp } = makeRouter();
    router.route(TAB, 'cdp', AT);
    expect(cdp.attachTab).toHaveBeenCalledWith(TAB);
    expect(heuristic.releaseTab).toHaveBeenCalledWith(TAB, AT);
  });
});

describe('TabSourceRouter — ownership provenance (badge signal)', () => {
  it('ownerOf reports heuristic for an unknown or default tab and cdp after a route', () => {
    const { router } = makeRouter();
    expect(router.ownerOf(TAB)).toBe('heuristic');
    router.attachTab(TAB);
    expect(router.ownerOf(TAB)).toBe('heuristic');
    router.route(TAB, 'cdp', AT);
    expect(router.ownerOf(TAB)).toBe('cdp');
  });

  it('onOwnerChange fires on every route flip with the tab and new owner', () => {
    const { router } = makeRouter();
    const seen: Array<[number, string]> = [];
    router.onOwnerChange((tabId, owner) => seen.push([tabId, owner]));
    router.attachTab(TAB);
    router.route(TAB, 'cdp', AT);
    router.route(TAB, 'heuristic', AT + 1);
    expect(seen).toEqual([
      [TAB, 'cdp'],
      [TAB, 'heuristic'],
    ]);
  });

  it('onOwnerChange does not fire for a no-op route (already that owner)', () => {
    const { router } = makeRouter();
    const listener = vi.fn();
    router.route(TAB, 'cdp', AT);
    router.onOwnerChange(listener);
    router.route(TAB, 'cdp', AT + 1);
    expect(listener).not.toHaveBeenCalled();
  });

  it('unsubscribe stops further notifications', () => {
    const { router } = makeRouter();
    const listener = vi.fn();
    const off = router.onOwnerChange(listener);
    off();
    router.route(TAB, 'cdp', AT);
    expect(listener).not.toHaveBeenCalled();
  });
});

describe('TabSourceRouter — detachTab', () => {
  it('detaches both correlators and clears the entry', () => {
    const { router, heuristic, cdp } = makeRouter();
    router.attachTab(TAB);
    router.detachTab(TAB);
    expect(heuristic.detachTab).toHaveBeenCalledWith(TAB);
    expect(cdp.detachTab).toHaveBeenCalledWith(TAB);
    // Cleared: a subsequent attachTab re-registers (re-attaches) the tab.
    heuristic.attachTab.mockClear();
    router.attachTab(TAB);
    expect(heuristic.attachTab).toHaveBeenCalledWith(TAB);
  });

  it('detaches the heuristic correlator too when the tab was routed to cdp — it may still follow what it began', () => {
    const { router, heuristic, cdp } = makeRouter();
    router.attachTab(TAB);
    router.route(TAB, 'cdp', AT);
    router.detachTab(TAB);
    expect(cdp.detachTab).toHaveBeenCalledWith(TAB);
    expect(heuristic.detachTab).toHaveBeenCalledWith(TAB);
  });

  it('detaching an unknown tab is a no-op', () => {
    const { router, heuristic, cdp } = makeRouter();
    router.detachTab(TAB);
    expect(heuristic.detachTab).not.toHaveBeenCalled();
    expect(cdp.detachTab).not.toHaveBeenCalled();
  });
});
