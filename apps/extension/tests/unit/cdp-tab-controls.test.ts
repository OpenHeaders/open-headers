/**
 * `cdp-tab-controls` — the registration seam the `setCdpTabPin` and
 * `resumeCdpTab` RPCs drive.
 *
 * The per-tab controls are born inside the lifecycle pipeline closure; the
 * message handler reaches them only through this module-level seam. The
 * tests prove the full chain end-to-end against the real
 * {@link CdpAttachController}: `setCdpTabPin(tabId, true)` → `notePinned` →
 * `controller.isPinned(tabId)` flips, unpin reverses it, and
 * `resumeCdpTab(tabId)` attaches a tab the user had cancelled. Plus the
 * before-register no-op (so a stray RPC on a CDP-less host can't throw).
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { CdpAttachController } from '@/background/correlator-host/cdp-attach-controller';
import {
  __resetCdpTabControlsForTests,
  registerCdpTabControls,
  resumeCdpTab,
  setCdpTabPin,
} from '@/background/modules/tabs/cdp-tab-controls';

function makeController() {
  let detachListener: ((tabId: number, reason: string) => void) | null = null;
  const source = {
    attach: vi.fn<(tabId: number) => Promise<void>>().mockResolvedValue(undefined),
    detach: vi.fn<(tabId: number) => Promise<void>>().mockResolvedValue(undefined),
    onDetach: vi.fn((listener: (tabId: number, reason: string) => void) => {
      detachListener = listener;
      return () => {};
    }),
  };
  const router = { route: vi.fn() };
  const controller = new CdpAttachController({ source, router });
  return { controller, cancel: (tabId: number) => detachListener?.(tabId, 'canceled_by_user') };
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('cdp-tab-controls seam', () => {
  afterEach(() => {
    __resetCdpTabControlsForTests();
  });

  it('no-ops before the controls are registered (CDP-less host)', () => {
    expect(() => setCdpTabPin(7, true)).not.toThrow();
    expect(() => resumeCdpTab(7)).not.toThrow();
  });

  describe('wired to the real controller', () => {
    let controller: CdpAttachController;
    let cancel: (tabId: number) => void;

    beforeEach(() => {
      ({ controller, cancel } = makeController());
      registerCdpTabControls({
        pin: (tabId) => controller.notePinned(tabId),
        unpin: (tabId) => controller.noteUnpinned(tabId),
        resume: (tabId) => controller.resume(tabId),
      });
    });

    it('pins a tab → isPinned reflects it', () => {
      expect(controller.isPinned(3)).toBe(false);
      setCdpTabPin(3, true);
      expect(controller.isPinned(3)).toBe(true);
    });

    it('unpins a tab → isPinned clears', () => {
      setCdpTabPin(3, true);
      setCdpTabPin(3, false);
      expect(controller.isPinned(3)).toBe(false);
    });

    it('a pinned tab joins the desired set once the master switch is on', async () => {
      controller.setEnabled(true);
      setCdpTabPin(8, true);
      await settle();
      expect(controller.getState().attachedTabs).toContain(8);
      expect(controller.isPinned(8)).toBe(true);
    });

    it('resumes a cancelled tab → it is attached again and no longer paused', async () => {
      controller.setEnabled(true);
      controller.noteDevtoolsSessions(5, ['session-a']);
      await settle();
      cancel(5);
      await settle();
      expect(controller.getState()).toMatchObject({ attachedTabs: [], pausedTabs: [5] });

      resumeCdpTab(5);
      await settle();
      expect(controller.getState()).toMatchObject({ attachedTabs: [5], pausedTabs: [] });
    });
  });
});
