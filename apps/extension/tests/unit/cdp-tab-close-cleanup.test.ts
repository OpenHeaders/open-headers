/**
 * CDP tab-close cleanup — the `TabLifecycleBus` subscription that tells
 * the attach controller a tab is gone.
 *
 * The controller's DevTools and active-tab inputs self-clear on tab close,
 * but what the user decided about the tab has no such source: its pin and
 * its answers to the debugging bar. Without this wire a pinned tab that is
 * closed leaves its id in the pin set: it lingers in the footer roster and
 * the next reconcile re-derives it into the desired set, so the controller
 * tries to attach a dead tab and surfaces a spurious attach fault. These
 * probes lock the cleanup against that leak.
 */

import { TabLifecycleBus } from '@openheaders/oracle/tab-lifecycle-bus';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { createMemoryCdpAnswers } from '@/background/correlator-host/cdp-asks';
import { CdpAttachController } from '@/background/correlator-host/cdp-attach-controller';
import { installCdpTabCloseCleanup } from '@/background/correlator-host/cdp-tab-close-cleanup';

/** Flush all pending microtasks (the per-tab attach op chain). */
function flush(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

function makeHarness() {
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
  const answers = createMemoryCdpAnswers();
  const controller = new CdpAttachController({
    source: { attach, detach, onDetach },
    router: { route },
    answers,
  });

  const bus = new TabLifecycleBus();
  const dispose = installCdpTabCloseCleanup({ bus, controller });

  return {
    controller,
    answers,
    bus,
    dispose,
    attach,
    fireDetach: (tabId: number, reason: string) => detachListener?.(tabId, reason),
  };
}

describe('cdp-tab-close-cleanup — TabLifecycleBus subscription', () => {
  let h: ReturnType<typeof makeHarness>;

  beforeEach(() => {
    h = makeHarness();
  });

  it('drops a pinned tab from the overlay on tab-forgotten', () => {
    h.controller.notePinned(5);
    expect(h.controller.isPinned(5)).toBe(true);

    h.bus.notifyTabForgotten(5);

    expect(h.controller.isPinned(5)).toBe(false);
    expect(h.controller.getState().pinnedTabs).toEqual([]);
  });

  it('leaves other pinned tabs untouched on tab-forgotten', () => {
    h.controller.notePinned(5);
    h.controller.notePinned(6);

    h.bus.notifyTabForgotten(5);

    expect(h.controller.isPinned(5)).toBe(false);
    expect(h.controller.isPinned(6)).toBe(true);
  });

  it('drops the closed tab’s answers and keeps the other tabs’', async () => {
    h.controller.setEnabled(true);
    h.controller.noteDevtoolsSessions(5, ['first']);
    h.controller.noteDevtoolsSessions(6, ['other']);
    await flush();
    h.fireDetach(5, 'canceled_by_user');
    h.fireDetach(6, 'canceled_by_user');

    h.bus.notifyTabForgotten(5);

    expect(h.answers.refusedSessions(5)).toEqual([]);
    expect(h.answers.refusedSessions(6)).toEqual(['other']);
  });

  it('forgotten on a tab the controller holds nothing about is a no-op', () => {
    expect(() => h.bus.notifyTabForgotten(999)).not.toThrow();
    expect(h.controller.getState().pinnedTabs).toEqual([]);
  });

  it('a closed pinned tab does not leak its pin into a later reconcile (no spurious attach)', async () => {
    h.controller.setEnabled(true);
    h.controller.notePinned(5);
    await flush();
    expect(h.attach).toHaveBeenCalledWith(5);
    expect(h.attach.mock.calls.filter((c) => c[0] === 5)).toHaveLength(1);

    // The tab closes: chrome.debugger.onDetach (target_closed) drops it from
    // the attached set, and chrome.tabs.onRemoved fans tab-forgotten on the bus.
    h.fireDetach(5, 'target_closed');
    h.bus.notifyTabForgotten(5);

    // A later, unrelated reconcile (DevTools opens on another tab) must not
    // re-derive the dead tab into the desired set and re-attach it.
    h.controller.noteDevtoolsSessions(99, ['other']);
    h.controller.noteDocument(5);
    await flush();

    expect(h.attach.mock.calls.filter((c) => c[0] === 5)).toHaveLength(1);
    expect(h.controller.getState().pinnedTabs).toEqual([]);
    expect(h.controller.getState().lastFault).toBeNull();
  });

  it('dispose detaches the bus subscription', () => {
    h.controller.notePinned(5);

    h.dispose();
    h.bus.notifyTabForgotten(5);

    expect(h.controller.isPinned(5)).toBe(true);
  });
});
