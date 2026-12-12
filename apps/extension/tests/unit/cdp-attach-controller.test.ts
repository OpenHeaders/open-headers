/**
 * `CdpAttachController` — the derived reconciler proving the locked
 * invariant
 *
 *     attached = ( drivers(scopeMode) ∪ pinned ) ∩ { master switch ON }
 *
 * across the scope-mode matrix (devtools / active / both), the explicit
 * per-tab pin overlay, the handoff transitions (the
 * connect→disconnect-before-attach-resolves race, onDetach route-back, and
 * SW-wake re-attach), the user's answers on the debugging bar, and the
 * outcome the browser left a tab's page with.
 *
 * Spy source ({ attach, detach, onDetach }) + spy router ({ route }) — the
 * controller is effect-only over its injected inputs, so no chrome.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';

import { type CdpAnswers, createMemoryCdpAnswers } from '@/background/correlator-host/cdp-asks';
import { CdpAttachController } from '@/background/correlator-host/cdp-attach-controller';

/** Flush all pending microtasks (the per-tab attach op chain). */
function flush(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

function makeHarness(answers: CdpAnswers = createMemoryCdpAnswers()) {
  const attach = vi.fn<(tabId: number) => Promise<void>>().mockResolvedValue(undefined);
  const detach = vi.fn<(tabId: number) => Promise<void>>().mockResolvedValue(undefined);
  let detachListener: ((tabId: number, reason: string) => void) | null = null;
  const onDetach = vi.fn((listener: (tabId: number, reason: string) => void) => {
    detachListener = listener;
    return () => {
      detachListener = null;
    };
  });
  const route = vi.fn<(tabId: number, owner: 'heuristic' | 'cdp') => void>();
  const replayFn = vi.fn<(tabId: number) => void>();
  const release = vi.fn<(tabId: number) => void>();

  const source = { attach, detach, onDetach };
  const router = { route };
  const replay = { replay: replayFn, release };
  const controller = new CdpAttachController({ source, router, replay, answers });

  return {
    controller,
    answers,
    /** DevTools opens on the tab, as the given session. */
    open: (tabId: number, session = `session-${tabId}`) => controller.noteDevtoolsSessions(tabId, [session]),
    /** DevTools closes on the tab. */
    close: (tabId: number) => controller.noteDevtoolsSessions(tabId, []),
    attach,
    detach,
    route,
    onDetach,
    replayFn,
    release,
    fireDetach: (tabId: number, reason: string) => detachListener?.(tabId, reason),
  };
}

describe('CdpAttachController', () => {
  let h: ReturnType<typeof makeHarness>;

  beforeEach(() => {
    h = makeHarness();
  });

  it('port-connect while the flag is ON attaches + routes the tab to cdp (default devtools scope)', async () => {
    h.controller.setEnabled(true);
    h.open(5);
    await flush();

    expect(h.attach).toHaveBeenCalledWith(5);
    expect(h.route).toHaveBeenCalledWith(5, 'cdp', expect.any(Number));
  });

  describe('when the debugger was asked onto a tab', () => {
    it('is read before the ask, kept while the tab is attached, and gone with the attachment', async () => {
      const clock = vi.spyOn(Date, 'now').mockReturnValue(1_000);
      // The handshake takes a while: the answer is the moment of the ask, not of its end.
      h.attach.mockImplementation(async () => {
        clock.mockReturnValue(1_250);
      });
      h.controller.setEnabled(true);
      expect(h.controller.attachedAt(5)).toBeUndefined();
      h.open(5);
      await flush();
      expect(h.controller.attachedAt(5)).toBe(1_000);

      h.controller.setEnabled(false);
      await flush();
      expect(h.controller.attachedAt(5)).toBeUndefined();

      // Debug mode back on: a new attachment, asked for at its own moment.
      clock.mockReturnValue(2_000);
      h.controller.setEnabled(true);
      await flush();
      expect(h.controller.attachedAt(5)).toBe(2_000);

      h.fireDetach(5, 'canceled_by_user');
      expect(h.controller.attachedAt(5)).toBeUndefined();
      clock.mockRestore();
    });

    it('is each tab’s own, and none for a tab the debugger is not on while it is on others', async () => {
      const clock = vi.spyOn(Date, 'now').mockReturnValue(1_000);
      h.controller.setEnabled(true);
      h.open(5);
      await flush();
      clock.mockReturnValue(2_000);
      h.open(6);
      await flush();

      expect(h.controller.attachedAt(5)).toBe(1_000);
      expect(h.controller.attachedAt(6)).toBe(2_000);
      expect(h.controller.attachedAt(7)).toBeUndefined();
      clock.mockRestore();
    });

    it('is none for a tab whose handshake failed', async () => {
      h.attach.mockRejectedValueOnce(new Error('Cannot access a chrome:// URL'));
      h.controller.setEnabled(true);
      h.open(5);
      await flush();
      expect(h.controller.attachedAt(5)).toBeUndefined();
    });
  });

  it('port-connect while the flag is OFF attaches nothing', async () => {
    h.open(5);
    await flush();

    expect(h.attach).not.toHaveBeenCalled();
    expect(h.route).not.toHaveBeenCalled();
  });

  it('flag-ON while N ports are already live attaches all N', async () => {
    h.open(1);
    h.open(2);
    h.open(3);
    await flush();
    expect(h.attach).not.toHaveBeenCalled();

    h.controller.setEnabled(true);
    await flush();

    expect(h.attach.mock.calls.map((c) => c[0]).sort()).toEqual([1, 2, 3]);
    expect(h.route).toHaveBeenCalledWith(1, 'cdp', expect.any(Number));
    expect(h.route).toHaveBeenCalledWith(2, 'cdp', expect.any(Number));
    expect(h.route).toHaveBeenCalledWith(3, 'cdp', expect.any(Number));
  });

  it('flag-OFF while N tabs are attached detaches all N back to heuristic', async () => {
    h.controller.setEnabled(true);
    h.open(1);
    h.open(2);
    h.open(3);
    await flush();
    expect(h.attach).toHaveBeenCalledTimes(3);

    h.controller.setEnabled(false);
    await flush();

    expect(h.detach.mock.calls.map((c) => c[0]).sort()).toEqual([1, 2, 3]);
    expect(h.route).toHaveBeenCalledWith(1, 'heuristic', expect.any(Number));
    expect(h.route).toHaveBeenCalledWith(2, 'heuristic', expect.any(Number));
    expect(h.route).toHaveBeenCalledWith(3, 'heuristic', expect.any(Number));
  });

  it('port-disconnect detaches that one tab and leaves the others attached', async () => {
    h.controller.setEnabled(true);
    h.open(1);
    h.open(2);
    await flush();

    h.close(1);
    await flush();

    expect(h.detach).toHaveBeenCalledTimes(1);
    expect(h.detach).toHaveBeenCalledWith(1);
    expect(h.route).toHaveBeenCalledWith(1, 'heuristic', expect.any(Number));
    // Tab 2 untouched — still cdp-owned, never detached.
    expect(h.detach).not.toHaveBeenCalledWith(2);
  });

  it.each(['canceled_by_user', 'target_closed', 'replaced_with_devtools'])(
    'onDetach(%s) routes the tab back to heuristic and does not attach it again',
    async (reason) => {
      h.controller.setEnabled(true);
      h.open(5);
      await flush();
      expect(h.attach).toHaveBeenCalledTimes(1);
      h.route.mockClear();

      h.fireDetach(5, reason);
      await flush();

      expect(h.route).toHaveBeenCalledWith(5, 'heuristic', expect.any(Number));
      // DevTools is still open + flag still ON, yet the tab is NOT re-attached:
      // why it is out is now one of its inputs.
      expect(h.attach).toHaveBeenCalledTimes(1);
    },
  );

  it('is idempotent — re-connecting an attached tab and double flag-ON never re-attach', async () => {
    h.controller.setEnabled(true);
    h.open(5);
    await flush();
    expect(h.attach).toHaveBeenCalledTimes(1);

    h.open(5);
    h.controller.setEnabled(true);
    await flush();

    expect(h.attach).toHaveBeenCalledTimes(1);
    expect(h.route).toHaveBeenCalledTimes(1);
  });

  it('SW-wake — dispose detaches the live set; a fresh controller re-attaches on port reconnect', async () => {
    h.controller.setEnabled(true);
    h.open(7);
    await flush();
    expect(h.attach).toHaveBeenCalledTimes(1);

    h.controller.dispose();
    await flush();
    expect(h.detach).toHaveBeenCalledWith(7);

    // SW wakes: a fresh controller, the devtools_page port lazy-reconnects.
    const woken = makeHarness();
    woken.controller.setEnabled(true);
    woken.open(7);
    await flush();

    expect(woken.attach).toHaveBeenCalledWith(7);
    expect(woken.route).toHaveBeenCalledWith(7, 'cdp', expect.any(Number));
  });

  it('connect→disconnect before attach resolves leaves the tab heuristic-owned, never cdp-attached', async () => {
    let resolveAttach: () => void = () => {};
    h.attach.mockImplementationOnce(
      () =>
        new Promise<void>((resolve) => {
          resolveAttach = resolve;
        }),
    );

    h.controller.setEnabled(true);
    h.open(9);
    await flush(); // applyTab runs, attach(9) is now in-flight (deferred)
    expect(h.attach).toHaveBeenCalledWith(9);

    h.close(9); // port gone mid-handshake
    resolveAttach(); // the attach handshake completes
    await flush();

    // The post-await re-check saw the port vanish → undo the handshake.
    expect(h.detach).toHaveBeenCalledWith(9);
    // The tab was NEVER routed to cdp — it stays at its heuristic default.
    expect(h.route).not.toHaveBeenCalledWith(9, 'cdp', expect.any(Number));
  });

  it('dispose unsubscribes onDetach', () => {
    const { controller, onDetach, fireDetach, route } = makeHarness();
    expect(onDetach).toHaveBeenCalledTimes(1);
    controller.dispose();
    // The captured listener was torn down — a late detach reaches nobody.
    fireDetach(1, 'target_closed');
    expect(route).not.toHaveBeenCalled();
  });

  describe('scope modes (which driver sets are live)', () => {
    it('devtools mode (default): the active tab is ignored — only ports attach', async () => {
      h.controller.setEnabled(true);
      h.controller.noteActiveTab(5);
      await flush();
      expect(h.attach).not.toHaveBeenCalled();

      h.open(6);
      await flush();
      expect(h.attach).toHaveBeenCalledWith(6);
      expect(h.attach).not.toHaveBeenCalledWith(5);
    });

    it('active mode: the active tab attaches and a port-live tab does not', async () => {
      h.controller.setScopeMode('active');
      h.controller.setEnabled(true);
      h.open(5);
      h.controller.noteActiveTab(6);
      await flush();

      expect(h.attach).toHaveBeenCalledWith(6);
      expect(h.attach).not.toHaveBeenCalledWith(5);
      expect(h.route).toHaveBeenCalledWith(6, 'cdp', expect.any(Number));
    });

    it('active mode follows focus: a new active tab detaches the old one and attaches the new', async () => {
      h.controller.setScopeMode('active');
      h.controller.setEnabled(true);
      h.controller.noteActiveTab(5);
      await flush();
      expect(h.attach).toHaveBeenCalledWith(5);

      h.controller.noteActiveTab(6);
      await flush();
      expect(h.detach).toHaveBeenCalledWith(5);
      expect(h.route).toHaveBeenCalledWith(5, 'heuristic', expect.any(Number));
      expect(h.attach).toHaveBeenCalledWith(6);
    });

    it('active mode: clearing the active tab (null) detaches it', async () => {
      h.controller.setScopeMode('active');
      h.controller.setEnabled(true);
      h.controller.noteActiveTab(5);
      await flush();
      expect(h.attach).toHaveBeenCalledWith(5);

      h.controller.noteActiveTab(null);
      await flush();
      expect(h.detach).toHaveBeenCalledWith(5);
    });

    it('both mode: a port-live tab AND the active tab both attach', async () => {
      h.controller.setScopeMode('both');
      h.controller.setEnabled(true);
      h.open(5);
      h.controller.noteActiveTab(6);
      await flush();

      expect(h.attach.mock.calls.map((c) => c[0]).sort()).toEqual([5, 6]);
    });

    it('switching devtools→active detaches a port-only tab and attaches the active tab', async () => {
      h.controller.setEnabled(true);
      h.open(5);
      h.controller.noteActiveTab(6);
      await flush();
      // devtools mode: only the port tab attached.
      expect(h.attach).toHaveBeenCalledWith(5);
      expect(h.attach).not.toHaveBeenCalledWith(6);

      h.controller.setScopeMode('active');
      await flush();
      // active mode: port tab leaves the set, active tab joins.
      expect(h.detach).toHaveBeenCalledWith(5);
      expect(h.attach).toHaveBeenCalledWith(6);
    });

    it('a tab that is both port-live and active stays attached across a devtools→active switch', async () => {
      h.controller.setScopeMode('both');
      h.controller.setEnabled(true);
      h.open(5);
      h.controller.noteActiveTab(5);
      await flush();
      expect(h.attach).toHaveBeenCalledTimes(1);

      h.controller.setScopeMode('active');
      await flush();
      // Still desired via the active driver — never detached.
      expect(h.detach).not.toHaveBeenCalled();
    });
  });

  describe('pins (the explicit per-tab overlay)', () => {
    it('pinning a tab while the flag is ON attaches it regardless of mode', async () => {
      h.controller.setEnabled(true);
      h.controller.notePinned(5);
      await flush();

      expect(h.attach).toHaveBeenCalledWith(5);
      expect(h.route).toHaveBeenCalledWith(5, 'cdp', expect.any(Number));
    });

    it('pinning while the flag is OFF attaches nothing', async () => {
      h.controller.notePinned(5);
      await flush();
      expect(h.attach).not.toHaveBeenCalled();
    });

    it('a pinned tab stays attached when the active tab moves away (active mode)', async () => {
      h.controller.setScopeMode('active');
      h.controller.setEnabled(true);
      h.controller.noteActiveTab(5);
      h.controller.notePinned(5);
      await flush();
      expect(h.attach).toHaveBeenCalledTimes(1);

      // Focus moves to another tab → 5 is no longer active, but stays pinned.
      h.controller.noteActiveTab(6);
      await flush();
      expect(h.detach).not.toHaveBeenCalledWith(5);

      // Unpin too → now undesired, detaches.
      h.controller.noteUnpinned(5);
      await flush();
      expect(h.detach).toHaveBeenCalledWith(5);
    });

    it('unpinning a pin-only tab detaches it back to heuristic', async () => {
      h.controller.setEnabled(true);
      h.controller.notePinned(5);
      await flush();

      h.controller.noteUnpinned(5);
      await flush();
      expect(h.detach).toHaveBeenCalledWith(5);
      expect(h.route).toHaveBeenCalledWith(5, 'heuristic', expect.any(Number));
    });

    it('isPinned tracks the pin overlay; isInScope is true for any desired tab', () => {
      h.controller.setEnabled(true);
      h.open(5);
      // Attached via its port (in scope under devtools mode) but NOT pinned.
      expect(h.controller.isPinned(5)).toBe(false);
      expect(h.controller.isInScope(5)).toBe(true);

      h.controller.notePinned(5);
      expect(h.controller.isPinned(5)).toBe(true);
      expect(h.controller.isInScope(5)).toBe(true);

      h.controller.noteUnpinned(5);
      expect(h.controller.isPinned(5)).toBe(false);
      // Still in scope via its live port.
      expect(h.controller.isInScope(5)).toBe(true);
    });

    it('isInScope is false when the master switch is OFF, even for a pinned tab', () => {
      h.controller.notePinned(5);
      expect(h.controller.isInScope(5)).toBe(false);
    });
  });

  describe('control-plane replay (§4.6 replay over persistence)', () => {
    it('replays the derived control state once on a clean attach', async () => {
      h.controller.setEnabled(true);
      h.open(5);
      await flush();
      expect(h.replayFn).toHaveBeenCalledTimes(1);
      expect(h.replayFn).toHaveBeenCalledWith(5);
    });

    it('releases the control state on a port-disconnect detach', async () => {
      h.controller.setEnabled(true);
      h.open(5);
      await flush();

      h.close(5);
      await flush();
      expect(h.release).toHaveBeenCalledWith(5);
    });

    it('re-applies the control state on every re-attach — kill, then revive', async () => {
      h.controller.setEnabled(true);
      h.open(5);
      await flush();
      expect(h.replayFn).toHaveBeenCalledTimes(1);

      // Kill: the attachment dies underneath us (surfaces as onDetach). State
      // is released and the tab is NOT re-attached on its own.
      h.fireDetach(5, 'target_closed');
      expect(h.release).toHaveBeenCalledWith(5);

      // Revive: DevTools closed and opened again is a new ask, which
      // re-establishes the attachment, and the control state is replayed
      // afresh — recomputed, never restored from anything cached across the
      // detach.
      h.close(5);
      h.open(5);
      await flush();
      expect(h.replayFn).toHaveBeenCalledTimes(2);
    });

    it('pinning an already-attached (in-scope) tab does NOT re-apply — it is already controlled', async () => {
      h.controller.setEnabled(true);
      h.open(5);
      await flush();
      expect(h.replayFn).toHaveBeenCalledTimes(1); // the post-attach replay

      // A port-live tab is already in scope (full suite already applied);
      // there is no separate observe-vs-control gate for a pin to flip, so
      // pinning changes nothing and must not re-apply.
      h.controller.notePinned(5);
      await flush();
      expect(h.replayFn).toHaveBeenCalledTimes(1);
    });

    it('unpinning a still-port-live tab does NOT re-apply — it stays in scope via its port', async () => {
      h.controller.setEnabled(true);
      h.open(5);
      h.controller.notePinned(5);
      await flush();
      const before = h.replayFn.mock.calls.length;

      h.controller.noteUnpinned(5);
      await flush();
      expect(h.replayFn.mock.calls.length).toBe(before);
      expect(h.release).not.toHaveBeenCalledWith(5);
    });

    it('pinning a not-yet-attached tab replays once (post-attach), not twice', async () => {
      h.controller.setEnabled(true);
      h.controller.notePinned(5);
      await flush();
      expect(h.replayFn).toHaveBeenCalledTimes(1);
    });

    it('unpinning a pin-only tab does not re-apply — it detaches and releases', async () => {
      h.controller.setEnabled(true);
      h.controller.notePinned(5);
      await flush();
      expect(h.replayFn).toHaveBeenCalledTimes(1);

      h.controller.noteUnpinned(5);
      await flush();
      expect(h.replayFn).toHaveBeenCalledTimes(1);
      expect(h.release).toHaveBeenCalledWith(5);
    });

    it('does NOT replay when the attach is undone by a mid-handshake disconnect', async () => {
      let resolveAttach: () => void = () => {};
      h.attach.mockImplementationOnce(
        () =>
          new Promise<void>((resolve) => {
            resolveAttach = resolve;
          }),
      );

      h.controller.setEnabled(true);
      h.open(9);
      await flush();
      h.close(9); // port gone mid-handshake
      resolveAttach();
      await flush();

      // The attach was undone, so no control state was applied.
      expect(h.replayFn).not.toHaveBeenCalled();
    });
  });

  describe('answers (Cancel on the debugging bar)', () => {
    it.each([
      ['the user switches to another tab', (c: CdpAttachController) => c.noteActiveTab(9)],
      ['DevTools opens on another tab', (c: CdpAttachController) => c.noteDevtoolsSessions(9, ['session-9'])],
      ['another tab is pinned', (c: CdpAttachController) => c.notePinned(9)],
      ['the cancelled tab loads a new page', (c: CdpAttachController) => c.noteDocument(5)],
      [
        'the same DevTools session is reported again',
        (c: CdpAttachController) => c.noteDevtoolsSessions(5, ['session-5']),
      ],
    ])('a cancelled tab is not attached again when %s', async (_name, change) => {
      h.controller.setEnabled(true);
      h.open(5);
      await flush();

      h.fireDetach(5, 'canceled_by_user');
      change(h.controller);
      await flush();

      expect(h.attach.mock.calls.filter((c) => c[0] === 5)).toHaveLength(1);
      expect(h.controller.getState().attachedTabs).not.toContain(5);
      expect(h.controller.isInScope(5)).toBe(false);
    });

    it('DevTools closed and reopened on the tab is a new ask: it attaches again', async () => {
      h.controller.setEnabled(true);
      h.open(5, 'first');
      await flush();
      h.fireDetach(5, 'canceled_by_user');

      h.close(5);
      h.open(5, 'second');
      await flush();

      expect(h.attach.mock.calls.filter((c) => c[0] === 5)).toHaveLength(2);
      expect(h.controller.getState().attachedTabs).toEqual([5]);
      expect(h.controller.getState().lastFault).toBeNull();
    });

    it('a woken background keeps the answer: the cancelled session is not attached by a fresh controller', async () => {
      h.controller.setEnabled(true);
      h.open(5, 'first');
      await flush();
      h.fireDetach(5, 'canceled_by_user');

      const woken = makeHarness(h.answers);
      woken.controller.setEnabled(true);
      woken.open(5, 'first');
      woken.controller.noteActiveTab(9);
      await flush();
      expect(woken.attach).not.toHaveBeenCalled();

      woken.open(5, 'second');
      await flush();
      expect(woken.attach).toHaveBeenCalledWith(5);
    });

    it('a second DevTools window on the tab is refused with the first, and a third one is a new ask', async () => {
      h.controller.setEnabled(true);
      h.controller.noteDevtoolsSessions(5, ['a', 'b']);
      await flush();
      h.fireDetach(5, 'canceled_by_user');
      expect(h.answers.refusedSessions(5)).toEqual(['a', 'b']);

      h.controller.noteDevtoolsSessions(5, ['b']);
      await flush();
      expect(h.attach).toHaveBeenCalledTimes(1);

      h.controller.noteDevtoolsSessions(5, ['b', 'c']);
      await flush();
      expect(h.attach).toHaveBeenCalledTimes(2);
    });

    it('a Cancel on a pinned tab takes the pin back, and pinning again attaches', async () => {
      const states: Array<readonly number[]> = [];
      h.controller.setEnabled(true);
      h.controller.notePinned(5);
      await flush();
      h.controller.onChange((s) => states.push(s.pinnedTabs));

      h.fireDetach(5, 'canceled_by_user');
      expect(h.controller.isPinned(5)).toBe(false);
      expect(states.at(-1)).toEqual([]);

      h.controller.noteActiveTab(9);
      await flush();
      expect(h.attach).toHaveBeenCalledTimes(1);

      h.controller.notePinned(5);
      await flush();
      expect(h.attach).toHaveBeenCalledTimes(2);
      expect(h.controller.getState().attachedTabs).toEqual([5]);
    });

    it('a Cancel answers every ask standing for the tab — its DevTools session and its pin', async () => {
      h.controller.setEnabled(true);
      h.open(5, 'first');
      h.controller.notePinned(5);
      await flush();

      h.fireDetach(5, 'canceled_by_user');
      h.controller.noteActiveTab(9);
      await flush();

      expect(h.controller.isPinned(5)).toBe(false);
      expect(h.answers.refusedSessions(5)).toEqual(['first']);
      expect(h.attach).toHaveBeenCalledTimes(1);
    });

    it('active scope: a Cancel pauses it for every tab, so the next active tab is not attached', async () => {
      h.controller.setScopeMode('active');
      h.controller.setEnabled(true);
      h.controller.noteActiveTab(5);
      await flush();

      h.fireDetach(5, 'canceled_by_user');
      h.controller.noteActiveTab(6);
      h.controller.noteActiveTab(5);
      await flush();

      expect(h.attach).toHaveBeenCalledTimes(1);
      expect(h.answers.pausedScope()).toBe('active');
    });

    it('active scope paused: a pin still attaches its tab', async () => {
      h.controller.setScopeMode('active');
      h.controller.setEnabled(true);
      h.controller.noteActiveTab(5);
      await flush();
      h.fireDetach(5, 'canceled_by_user');

      h.controller.notePinned(6);
      await flush();
      expect(h.attach).toHaveBeenCalledWith(6);
      expect(h.attach.mock.calls.filter((c) => c[0] === 5)).toHaveLength(1);
    });

    it('active scope paused: choosing the scope again is a new ask', async () => {
      h.controller.setScopeMode('active');
      h.controller.setEnabled(true);
      h.controller.noteActiveTab(5);
      await flush();
      h.fireDetach(5, 'canceled_by_user');

      h.controller.setScopeMode('devtools');
      await flush();
      expect(h.answers.pausedScope()).toBeUndefined();
      h.controller.setScopeMode('active');
      await flush();

      expect(h.attach.mock.calls.filter((c) => c[0] === 5)).toHaveLength(2);
    });

    it('a pause found by a woken background under another scope is dropped at the seed', async () => {
      const answers = createMemoryCdpAnswers();
      answers.pauseScope('active');
      const woken = makeHarness(answers);

      woken.controller.setScopeMode('devtools');
      await flush();
      expect(answers.pausedScope()).toBeUndefined();
    });

    it('both scope: a Cancel on the active tab with DevTools open answers both asks', async () => {
      h.controller.setScopeMode('both');
      h.controller.setEnabled(true);
      h.open(5, 'first');
      h.controller.noteActiveTab(5);
      await flush();

      h.fireDetach(5, 'canceled_by_user');
      expect(h.answers.refusedSessions(5)).toEqual(['first']);
      expect(h.answers.pausedScope()).toBe('both');
    });

    it('Debug mode off and on starts over', async () => {
      h.controller.setEnabled(true);
      h.open(5);
      await flush();
      h.fireDetach(5, 'canceled_by_user');

      h.controller.setEnabled(false);
      expect(h.answers.refusedSessions(5)).toEqual([]);
      h.controller.setEnabled(true);
      await flush();

      expect(h.attach.mock.calls.filter((c) => c[0] === 5)).toHaveLength(2);
    });

    it('Debug mode found off by a woken background drops the kept answers at the seed', () => {
      const answers = createMemoryCdpAnswers();
      answers.refuseSessions(5, ['first']);
      answers.pauseScope('active');
      const woken = makeHarness(answers);

      woken.controller.setEnabled(false);

      expect(answers.refusedSessions(5)).toEqual([]);
      expect(answers.pausedScope()).toBeUndefined();
    });

    it('nothing attaches before the kept answers are readable', async () => {
      let resolveReady: () => void = () => {};
      const kept = createMemoryCdpAnswers();
      const answers: CdpAnswers = {
        ...kept,
        ready: new Promise<void>((resolve) => {
          resolveReady = resolve;
        }),
      };
      const woken = makeHarness(answers);

      woken.controller.setEnabled(true);
      woken.open(5, 'first');
      woken.open(6, 'other');
      await flush();
      expect(woken.attach).not.toHaveBeenCalled();

      // The kept answers arrive: session "first" was cancelled before the wake.
      kept.refuseSessions(5, ['first']);
      resolveReady();
      await flush();
      expect(woken.attach.mock.calls.map((c) => c[0])).toEqual([6]);
    });

    it('a Cancel that beats the handshake is still an answer: the tab is never routed to cdp', async () => {
      let resolveAttach: () => void = () => {};
      h.attach.mockImplementationOnce(
        () =>
          new Promise<void>((resolve) => {
            resolveAttach = resolve;
          }),
      );
      h.controller.setEnabled(true);
      h.open(9);
      await flush();

      h.fireDetach(9, 'canceled_by_user');
      resolveAttach();
      await flush();
      h.controller.noteActiveTab(3);
      await flush();

      expect(h.detach).toHaveBeenCalledWith(9);
      expect(h.route).not.toHaveBeenCalledWith(9, 'cdp', expect.any(Number));
      expect(h.attach).toHaveBeenCalledTimes(1);
    });

    it('a Cancel that beats the handshake of a pinned tab still tells the pin was taken back', async () => {
      h.attach.mockImplementationOnce(() => new Promise<void>(() => {}));
      h.controller.setEnabled(true);
      h.controller.notePinned(9);
      await flush();
      const states: Array<readonly number[]> = [];
      h.controller.onChange((s) => states.push(s.pinnedTabs));

      h.fireDetach(9, 'canceled_by_user');

      expect(states).toEqual([[]]);
    });

    it('a closed tab takes its pin, its answers and its outcome with it', async () => {
      h.controller.setEnabled(true);
      h.open(5, 'first');
      await flush();
      h.fireDetach(5, 'canceled_by_user');
      h.controller.notePinned(5);
      await flush();

      h.controller.forgetTab(5);

      expect(h.answers.refusedSessions(5)).toEqual([]);
      expect(h.controller.isPinned(5)).toBe(false);
    });
  });

  describe('a following Inspect window (one ask for every tab it moves to)', () => {
    const held = (tabId: number, turnOn = 'on-1') => ({ tabId, turnOn });

    it('the tab it holds is attached; a move lets that tab go and attaches the next', async () => {
      h.controller.setEnabled(true);
      h.controller.noteFollowedTab(held(5));
      await flush();
      expect(h.controller.getState().attachedTabs).toEqual([5]);

      h.controller.noteFollowedTab(held(6));
      await flush();
      expect(h.controller.getState().attachedTabs).toEqual([6]);
      expect(h.detach).toHaveBeenCalledWith(5);
    });

    it('holding none, the tab it left is let go', async () => {
      h.controller.setEnabled(true);
      h.controller.noteFollowedTab(held(5));
      await flush();

      h.controller.noteFollowedTab(null);
      await flush();
      expect(h.controller.getState().attachedTabs).toEqual([]);
    });

    it('a Cancel pauses it for every tab the window moves to', async () => {
      h.controller.setEnabled(true);
      h.controller.noteFollowedTab(held(5));
      await flush();

      h.fireDetach(5, 'canceled_by_user');
      h.controller.noteFollowedTab(held(6));
      h.controller.noteFollowedTab(held(5));
      await flush();

      expect(h.attach).toHaveBeenCalledTimes(1);
      expect(h.answers.pausedFollow()).toBe('on-1');
    });

    it('paused, the tab the window is on says so, and the next one as the window arrives', async () => {
      h.controller.setEnabled(true);
      h.controller.noteFollowedTab(held(5));
      await flush();
      const states: Array<readonly number[]> = [];
      h.controller.onChange((s) => states.push(s.pausedTabs));

      h.fireDetach(5, 'canceled_by_user');
      h.controller.noteFollowedTab(held(6));

      expect(states).toEqual([[5], [6]]);
    });

    it('paused: following turned on again is a new ask', async () => {
      h.controller.setEnabled(true);
      h.controller.noteFollowedTab(held(5));
      await flush();
      h.fireDetach(5, 'canceled_by_user');

      h.controller.noteFollowedTab(held(5, 'on-2'));
      await flush();
      expect(h.attach.mock.calls.filter((c) => c[0] === 5)).toHaveLength(2);
      expect(h.controller.getState().pausedTabs).toEqual([]);
    });

    it('resume on the tab it holds lifts the pause for every tab', async () => {
      h.controller.setEnabled(true);
      h.controller.noteFollowedTab(held(5));
      await flush();
      h.fireDetach(5, 'canceled_by_user');

      h.controller.resume(5);
      await flush();
      expect(h.answers.pausedFollow()).toBeUndefined();
      expect(h.controller.getState()).toMatchObject({ attachedTabs: [5], pausedTabs: [] });

      h.controller.noteFollowedTab(held(6));
      await flush();
      expect(h.controller.getState().attachedTabs).toEqual([6]);
    });

    it('resume on another tab leaves it paused', async () => {
      h.controller.setEnabled(true);
      h.open(9);
      h.controller.noteFollowedTab(held(5));
      await flush();
      h.fireDetach(5, 'canceled_by_user');
      h.fireDetach(9, 'canceled_by_user');

      h.controller.resume(9);
      await flush();
      expect(h.answers.pausedFollow()).toBe('on-1');
      expect(h.controller.getState()).toMatchObject({ attachedTabs: [9], pausedTabs: [5] });
    });

    it('a Cancel with DevTools open on its tab answers both asks', async () => {
      h.controller.setEnabled(true);
      h.open(5, 'first');
      h.controller.noteFollowedTab(held(5));
      await flush();

      h.fireDetach(5, 'canceled_by_user');
      expect(h.answers.refusedSessions(5)).toEqual(['first']);
      expect(h.answers.pausedFollow()).toBe('on-1');
    });

    it('active scope: the tab it holds is nobody’s ask', async () => {
      h.controller.setScopeMode('active');
      h.controller.setEnabled(true);
      h.controller.noteFollowedTab(held(5));
      await flush();

      expect(h.attach).not.toHaveBeenCalled();
    });

    it('a scope chosen later that asks by DevTools reaches the tab it holds', async () => {
      h.controller.setScopeMode('active');
      h.controller.setEnabled(true);
      h.controller.noteFollowedTab(held(5));
      await flush();

      h.controller.setScopeMode('devtools');
      await flush();
      expect(h.controller.getState().attachedTabs).toEqual([5]);
    });

    it('Debug mode off and on starts over', async () => {
      h.controller.setEnabled(true);
      h.controller.noteFollowedTab(held(5));
      await flush();
      h.fireDetach(5, 'canceled_by_user');

      h.controller.setEnabled(false);
      expect(h.answers.pausedFollow()).toBeUndefined();
      h.controller.setEnabled(true);
      await flush();

      expect(h.attach.mock.calls.filter((c) => c[0] === 5)).toHaveLength(2);
    });

    it('a woken background keeps the pause: the tab the window holds is not attached by a fresh controller', async () => {
      h.controller.setEnabled(true);
      h.controller.noteFollowedTab(held(5));
      await flush();
      h.fireDetach(5, 'canceled_by_user');

      const woken = makeHarness(h.answers);
      woken.controller.setEnabled(true);
      woken.controller.noteFollowedTab(held(6));
      await flush();

      expect(woken.attach).not.toHaveBeenCalled();
      expect(woken.controller.getState().pausedTabs).toEqual([6]);
    });

    it('a tab the browser refused is tried again when the window comes back to it', async () => {
      h.attach.mockRejectedValueOnce(new Error('Cannot access a chrome:// URL'));
      h.controller.setEnabled(true);
      h.controller.noteFollowedTab(held(5));
      await flush();
      h.controller.noteFollowedTab(held(6));
      await flush();

      h.controller.noteFollowedTab(held(5));
      await flush();
      expect(h.attach.mock.calls.filter((c) => c[0] === 5)).toHaveLength(2);
    });
  });

  describe('outcomes (what the browser left a tab’s page with)', () => {
    it.each([
      ['DevTools opens on another tab', (c: CdpAttachController) => c.noteDevtoolsSessions(9, ['session-9'])],
      ['the user switches to another tab', (c: CdpAttachController) => c.noteActiveTab(9)],
      ['another tab is pinned', (c: CdpAttachController) => c.notePinned(9)],
    ])('a refused tab is not tried again when %s', async (_name, change) => {
      h.attach.mockRejectedValueOnce(new Error('Cannot access a chrome:// URL'));
      h.controller.setEnabled(true);
      h.open(5);
      await flush();

      change(h.controller);
      await flush();

      expect(h.attach.mock.calls.filter((c) => c[0] === 5)).toHaveLength(1);
      expect(h.controller.isInScope(5)).toBe(false);
    });

    it('a refused tab gets one try for each new page it loads', async () => {
      h.attach.mockRejectedValueOnce(new Error('refused')).mockRejectedValueOnce(new Error('refused'));
      h.controller.setEnabled(true);
      h.open(5);
      await flush();

      h.controller.noteDocument(5);
      await flush();
      expect(h.attach).toHaveBeenCalledTimes(2);
      expect(h.controller.getState().attachedTabs).toEqual([]);

      h.controller.noteDocument(5);
      await flush();
      expect(h.attach).toHaveBeenCalledTimes(3);
      expect(h.controller.getState().attachedTabs).toEqual([5]);
    });

    it('a refused tab is tried again when it is asked for anew — a pin', async () => {
      h.attach.mockRejectedValueOnce(new Error('refused'));
      h.controller.setEnabled(true);
      h.open(5);
      await flush();

      h.controller.notePinned(5);
      await flush();
      expect(h.attach).toHaveBeenCalledTimes(2);
      expect(h.controller.getState().attachedTabs).toEqual([5]);
    });

    it('a tab the browser let go of is attached again when it loads a new page, and not before', async () => {
      h.controller.setEnabled(true);
      h.open(5);
      await flush();

      h.fireDetach(5, 'target_closed');
      h.controller.noteActiveTab(9);
      await flush();
      expect(h.attach).toHaveBeenCalledTimes(1);

      h.controller.noteDocument(5);
      await flush();
      expect(h.attach).toHaveBeenCalledTimes(2);
      expect(h.route).toHaveBeenLastCalledWith(5, 'cdp', expect.any(Number));
    });

    it('a new page on a tab with nothing remembered changes nothing', async () => {
      h.controller.setEnabled(true);
      h.open(5);
      await flush();

      h.controller.noteDocument(5);
      h.controller.noteDocument(77);
      await flush();

      expect(h.attach).toHaveBeenCalledTimes(1);
      expect(h.detach).not.toHaveBeenCalled();
    });

    it('active scope: reaching the tab again is its ask, so it is tried again', async () => {
      h.attach.mockRejectedValueOnce(new Error('refused'));
      h.controller.setScopeMode('active');
      h.controller.setEnabled(true);
      h.controller.noteActiveTab(5);
      await flush();

      h.controller.noteActiveTab(6);
      h.controller.noteActiveTab(5);
      await flush();

      expect(h.attach.mock.calls.filter((c) => c[0] === 5)).toHaveLength(2);
    });

    it('devtools scope: the refused tab becoming active again is nobody’s ask', async () => {
      h.attach.mockRejectedValueOnce(new Error('refused'));
      h.controller.setEnabled(true);
      h.open(5);
      await flush();

      h.controller.noteActiveTab(6);
      h.controller.noteActiveTab(5);
      await flush();

      expect(h.attach).toHaveBeenCalledTimes(1);
    });

    it('a scope change tries a refused tab anew', async () => {
      h.attach.mockRejectedValueOnce(new Error('refused'));
      h.controller.setEnabled(true);
      h.open(5);
      await flush();

      h.controller.setScopeMode('both');
      await flush();
      expect(h.attach).toHaveBeenCalledTimes(2);
    });

    it('a flag flip tries a refused tab anew', async () => {
      h.attach.mockRejectedValueOnce(new Error('refused'));
      h.controller.setEnabled(true);
      h.open(5);
      await flush();

      h.controller.setEnabled(false);
      h.controller.setEnabled(true);
      await flush();
      expect(h.attach).toHaveBeenCalledTimes(2);
    });
  });

  describe('paused tabs (what a Cancel leaves, and Resume)', () => {
    function pausedStates(): Array<readonly number[]> {
      const states: Array<readonly number[]> = [];
      h.controller.onChange((s) => states.push(s.pausedTabs));
      return states;
    }

    it('a Cancel on a tab with DevTools open leaves it paused, and says so at once', async () => {
      h.controller.setEnabled(true);
      h.open(5);
      await flush();
      const states = pausedStates();

      h.fireDetach(5, 'canceled_by_user');

      expect(states).toEqual([[5]]);
      expect(h.controller.getState().attachedTabs).toEqual([]);
    });

    it('a Cancel on a tab only a pin asked for leaves nothing paused: the pin is gone and nothing asks', async () => {
      h.controller.setEnabled(true);
      h.controller.notePinned(5);
      await flush();

      h.fireDetach(5, 'canceled_by_user');

      expect(h.controller.getState()).toMatchObject({ pausedTabs: [], pinnedTabs: [] });
    });

    it('a tab nothing asks for is not paused, whatever was answered for it before', async () => {
      h.controller.setEnabled(true);
      h.open(5);
      await flush();
      h.fireDetach(5, 'canceled_by_user');
      const states = pausedStates();

      // DevTools closes: the refused session is gone with the ask it answered.
      h.close(5);

      expect(states).toEqual([[]]);
      expect(h.controller.getState().pausedTabs).toEqual([]);
    });

    it('a paused tab that is pinned is attached, so it is no longer paused', async () => {
      h.controller.setEnabled(true);
      h.open(5);
      await flush();
      h.fireDetach(5, 'canceled_by_user');

      h.controller.notePinned(5);
      await flush();

      expect(h.controller.getState()).toMatchObject({ attachedTabs: [5], pausedTabs: [] });
    });

    it('active scope: the paused tab is the one the scope reaches, and it follows the focus', async () => {
      h.controller.setScopeMode('active');
      h.controller.setEnabled(true);
      h.controller.noteActiveTab(5);
      await flush();
      h.fireDetach(5, 'canceled_by_user');
      expect(h.controller.getState().pausedTabs).toEqual([5]);
      const states = pausedStates();

      h.controller.noteActiveTab(6);

      expect(states).toEqual([[6]]);
    });

    it('a scope that no longer asks by DevTools pauses no DevTools tab', async () => {
      h.controller.setEnabled(true);
      h.open(5);
      await flush();
      h.fireDetach(5, 'canceled_by_user');
      const states = pausedStates();

      h.controller.setScopeMode('active');
      await flush();

      expect(states.at(-1)).toEqual([]);
    });

    it('Debug mode off pauses nothing', async () => {
      h.controller.setEnabled(true);
      h.open(5);
      await flush();
      h.fireDetach(5, 'canceled_by_user');

      h.controller.setEnabled(false);

      expect(h.controller.getState().pausedTabs).toEqual([]);
    });

    it('resume attaches the tab again and leaves another paused tab paused', async () => {
      h.controller.setEnabled(true);
      h.open(5);
      h.open(6);
      await flush();
      h.fireDetach(5, 'canceled_by_user');
      h.fireDetach(6, 'canceled_by_user');
      expect([...h.controller.getState().pausedTabs].sort()).toEqual([5, 6]);

      h.controller.resume(5);
      await flush();

      expect(h.controller.getState()).toMatchObject({ attachedTabs: [5], pausedTabs: [6] });
      expect(h.route).toHaveBeenLastCalledWith(5, 'cdp', expect.any(Number));
      expect(h.answers.refusedSessions(5)).toEqual([]);
      expect(h.answers.refusedSessions(6)).toEqual(['session-6']);
    });

    it('resume says the tab is no longer paused before its attach commits', async () => {
      h.controller.setEnabled(true);
      h.open(5);
      await flush();
      h.fireDetach(5, 'canceled_by_user');
      h.attach.mockImplementationOnce(() => new Promise<void>(() => {}));
      const states = pausedStates();

      h.controller.resume(5);
      await flush();

      expect(states).toEqual([[]]);
    });

    it('active scope: resume on the tab the scope reaches lifts the pause for every tab', async () => {
      h.controller.setScopeMode('active');
      h.controller.setEnabled(true);
      h.controller.noteActiveTab(5);
      await flush();
      h.fireDetach(5, 'canceled_by_user');

      h.controller.resume(5);
      await flush();
      expect(h.answers.pausedScope()).toBeUndefined();
      expect(h.controller.getState()).toMatchObject({ attachedTabs: [5], pausedTabs: [] });

      h.controller.noteActiveTab(6);
      await flush();
      expect(h.controller.getState().attachedTabs).toEqual([6]);
    });

    it('both scope: resume on a DevTools tab the scope does not reach leaves the scope paused', async () => {
      h.controller.setScopeMode('both');
      h.controller.setEnabled(true);
      h.open(5);
      h.controller.noteActiveTab(9);
      await flush();
      h.fireDetach(5, 'canceled_by_user');
      h.fireDetach(9, 'canceled_by_user');
      expect([...h.controller.getState().pausedTabs].sort()).toEqual([5, 9]);

      h.controller.resume(5);
      await flush();

      expect(h.controller.getState()).toMatchObject({ attachedTabs: [5], pausedTabs: [9] });
      expect(h.answers.pausedScope()).toBe('both');
    });

    it('resume of a tab that is not paused attaches nothing', async () => {
      h.controller.setEnabled(true);
      h.controller.noteActiveTab(7);
      await flush();

      h.controller.resume(7);
      await flush();

      expect(h.attach).not.toHaveBeenCalled();
    });

    it('resume tries again a tab whose handshake a Cancel beat and the browser then refused', async () => {
      let rejectAttach: (error: Error) => void = () => {};
      h.attach.mockImplementationOnce(
        () =>
          new Promise<void>((_resolve, reject) => {
            rejectAttach = reject;
          }),
      );
      h.controller.setEnabled(true);
      h.open(9);
      await flush();
      h.fireDetach(9, 'canceled_by_user');
      rejectAttach(new Error('Detached while handling command'));
      await flush();
      expect(h.controller.getState()).toMatchObject({ attachedTabs: [], pausedTabs: [9] });

      h.controller.resume(9);
      await flush();

      expect(h.controller.getState()).toMatchObject({ attachedTabs: [9], pausedTabs: [], lastFault: null });
    });

    it('a woken background not yet told that Debug mode is on says nothing is paused', async () => {
      const answers = createMemoryCdpAnswers();
      answers.refuseSessions(5, ['first']);
      const woken = makeHarness(answers);
      woken.open(5, 'first');
      await flush();
      expect(woken.controller.getState().pausedTabs).toEqual([]);

      woken.controller.setEnabled(true);
      expect(woken.controller.getState().pausedTabs).toEqual([5]);
    });

    it('a woken background says what the kept answers pause once they are readable', async () => {
      let resolveReady: () => void = () => {};
      const kept = createMemoryCdpAnswers();
      const answers: CdpAnswers = {
        ...kept,
        ready: new Promise<void>((resolve) => {
          resolveReady = resolve;
        }),
      };
      const woken = makeHarness(answers);
      woken.controller.setEnabled(true);
      woken.open(5, 'first');
      await flush();
      const states: Array<readonly number[]> = [];
      woken.controller.onChange((s) => states.push(s.pausedTabs));

      kept.refuseSessions(5, ['first']);
      resolveReady();
      await flush();

      expect(states).toEqual([[5]]);
      expect(woken.attach).not.toHaveBeenCalled();
    });
  });

  describe('observability (status pill)', () => {
    it('getState baseline is OFF, no tabs, no fault', () => {
      expect(h.controller.getState()).toEqual({
        enabled: false,
        attachedTabs: [],
        attachingTabs: [],
        pausedTabs: [],
        pinnedTabs: [],
        lastFault: null,
      });
    });

    it('a pin while OFF emits and surfaces in pinnedTabs (so the control reflects it pre-enable)', () => {
      const states: Array<{ enabled: boolean; pinnedTabs: readonly number[] }> = [];
      h.controller.onChange((s) => states.push({ enabled: s.enabled, pinnedTabs: s.pinnedTabs }));

      h.controller.notePinned(9);
      expect(states.at(-1)).toEqual({ enabled: false, pinnedTabs: [9] });
      expect(h.controller.getState().pinnedTabs).toEqual([9]);

      h.controller.noteUnpinned(9);
      expect(states.at(-1)).toEqual({ enabled: false, pinnedTabs: [] });
    });

    it('flag-ON emits On-with-no-tabs first, then On-with-1-tab once the attach commits', async () => {
      const states: Array<{ enabled: boolean; attachedTabs: readonly number[] }> = [];
      h.controller.onChange((s) => states.push({ enabled: s.enabled, attachedTabs: s.attachedTabs }));

      h.open(5);
      h.controller.setEnabled(true);
      // Synchronous: flag flipped, attach still in-flight → no tabs yet.
      expect(states).toEqual([{ enabled: true, attachedTabs: [] }]);

      await flush();
      // Attach committed → roster holds tab 5.
      expect(states.at(-1)).toEqual({ enabled: true, attachedTabs: [5] });
      expect(h.controller.getState().attachedTabs).toEqual([5]);
    });

    it('the roster tracks N concurrent tabs and drops on a single port-disconnect', async () => {
      h.controller.setEnabled(true);
      h.open(1);
      h.open(2);
      await flush();
      expect([...h.controller.getState().attachedTabs].sort()).toEqual([1, 2]);

      h.close(1);
      await flush();
      expect(h.controller.getState().attachedTabs).toEqual([2]);
    });

    it('flag-OFF emits OFF exactly once, not per-tab during teardown', async () => {
      h.controller.setEnabled(true);
      h.open(1);
      h.open(2);
      await flush();

      const states: Array<{ enabled: boolean }> = [];
      h.controller.onChange((s) => states.push({ enabled: s.enabled }));
      h.controller.setEnabled(false);
      await flush();

      // One synchronous OFF emit; the per-tab detaches don't re-emit
      // (the rendered state is already OFF).
      expect(states).toEqual([{ enabled: false }]);
      expect(h.controller.getState().attachedTabs).toEqual([]);
    });

    it('a real attach failure surfaces an attach-failed fault and leaves the tab heuristic-owned', async () => {
      h.attach.mockRejectedValueOnce(new Error('Cannot access a chrome:// URL'));
      const states: Array<ReturnType<typeof h.controller.getState>> = [];
      h.controller.onChange((s) => states.push(s));

      h.controller.setEnabled(true);
      h.open(5);
      await flush();

      expect(h.controller.getState()).toEqual({
        enabled: true,
        attachedTabs: [],
        attachingTabs: [],
        pausedTabs: [],
        pinnedTabs: [],
        lastFault: { kind: 'attach-failed', tabId: 5 },
      });
      // Never marked cdp-owned — stays at its heuristic default.
      expect(h.route).not.toHaveBeenCalledWith(5, 'cdp', expect.any(Number));
      expect(states.at(-1)?.lastFault).toEqual({ kind: 'attach-failed', tabId: 5 });
    });

    it('banner Cancel (canceled_by_user) is no fault: the tab is paused', async () => {
      h.controller.setEnabled(true);
      h.open(5);
      await flush();

      h.fireDetach(5, 'canceled_by_user');
      expect(h.controller.getState()).toEqual({
        enabled: true,
        attachedTabs: [],
        attachingTabs: [],
        pausedTabs: [5],
        pinnedTabs: [],
        lastFault: null,
      });
    });

    it('a non-user detach (target_closed) drops the tab with no fault', async () => {
      h.controller.setEnabled(true);
      h.open(5);
      await flush();

      h.fireDetach(5, 'target_closed');
      expect(h.controller.getState()).toEqual({
        enabled: true,
        attachedTabs: [],
        attachingTabs: [],
        pausedTabs: [],
        pinnedTabs: [],
        lastFault: null,
      });
    });

    it('names a tab on its way in as attaching, from the ask to the attach, and fans both ends', async () => {
      let commit: () => void = () => {};
      h.attach.mockImplementationOnce(
        () =>
          new Promise<void>((resolve) => {
            commit = resolve;
          }),
      );
      const seen: Array<{ attaching: readonly number[]; attached: readonly number[] }> = [];
      h.controller.onChange((s) => seen.push({ attaching: s.attachingTabs, attached: s.attachedTabs }));

      h.controller.setEnabled(true);
      h.open(5);
      await flush();
      expect(h.controller.getState()).toMatchObject({ attachedTabs: [], attachingTabs: [5] });
      expect(seen.at(-1)).toEqual({ attaching: [5], attached: [] });

      commit();
      await flush();
      expect(h.controller.getState()).toMatchObject({ attachedTabs: [5], attachingTabs: [] });
      expect(seen.at(-1)).toEqual({ attaching: [], attached: [5] });
    });

    it('a switch turned on over a tab already asked for says at once that it is on its way in', () => {
      h.open(5);
      expect(h.controller.getState().attachingTabs).toEqual([]);
      const seen: Array<readonly number[]> = [];
      h.controller.onChange((s) => seen.push(s.attachingTabs));

      h.controller.setEnabled(true);

      expect(seen).toEqual([[5]]);
    });

    it('names no tab as attaching once the browser refused it, or once the user said no', async () => {
      h.attach.mockRejectedValueOnce(new Error('Cannot access a chrome:// URL'));
      h.controller.setEnabled(true);
      h.open(5);
      await flush();
      expect(h.controller.getState().attachingTabs).toEqual([]);

      h.open(6);
      await flush();
      h.fireDetach(6, 'canceled_by_user');
      expect(h.controller.getState()).toMatchObject({ attachingTabs: [], pausedTabs: [6] });
    });

    it('a new page in a tab the browser refused puts it on its way in again, and says so', async () => {
      h.attach.mockRejectedValueOnce(new Error('Cannot access a chrome:// URL'));
      h.controller.setEnabled(true);
      h.open(5);
      await flush();
      h.attach.mockImplementationOnce(() => new Promise<void>(() => {}));
      const seen: Array<readonly number[]> = [];
      h.controller.onChange((s) => seen.push(s.attachingTabs));

      h.controller.noteDocument(5);

      expect(seen).toEqual([[5]]);
      expect(h.controller.getState().attachingTabs).toEqual([5]);
    });

    it('a flag flip clears a stale fault', async () => {
      h.attach.mockRejectedValueOnce(new Error('boom'));
      h.controller.setEnabled(true);
      h.open(5);
      await flush();
      expect(h.controller.getState().lastFault).not.toBeNull();

      h.controller.setEnabled(false);
      expect(h.controller.getState().lastFault).toBeNull();
    });

    it('a clean attach supersedes a prior fault (last-event-wins)', async () => {
      h.attach.mockRejectedValueOnce(new Error('boom'));
      h.controller.setEnabled(true);
      h.open(5);
      await flush();
      expect(h.controller.getState().lastFault).toEqual({ kind: 'attach-failed', tabId: 5 });

      // Tab 5 loads a page the debugger may enter: it is tried again (now
      // resolving), and the clean attach clears the fault.
      h.controller.noteDocument(5);
      await flush();
      expect(h.controller.getState().enabled).toBe(true);
      expect(h.controller.getState().attachedTabs).toEqual([5]);
      expect(h.controller.getState().lastFault).toBeNull();
    });

    it('onChange returns an unsubscribe handle', async () => {
      const listener = vi.fn();
      const off = h.controller.onChange(listener);
      off();
      h.controller.setEnabled(true);
      await flush();
      expect(listener).not.toHaveBeenCalled();
    });
  });
});
