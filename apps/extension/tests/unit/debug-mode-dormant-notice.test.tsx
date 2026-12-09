/**
 * DebugModeDormantNotice — the surface-agnostic "never-silent" dormancy chip.
 *
 * Renders "Paused on this tab" whenever the surface's tab is among the
 * paused tabs — whatever rules exist — with the way back in its card, and
 * "Tab out of scope" only when the background says Debug mode is on, a
 * realizable debug-tier rule exists, and the surface's tab is in none of the
 * background's lists — not while the tab is on its way in, and not on the
 * word of this surface's own copy of the switch. The tab is resolved from `tabSource`: the panel inspects a fixed
 * tab (`inspected`), the popup / side panel follow the active tab (`active`).
 * Pins both tab-source paths plus every silencing gate.
 */

import '../helpers/resize-observer';
import '@openheaders/ui/workbench/settings/schema/inspection';
import { registerCapability, unregisterCapability } from '@openheaders/core/capabilities';
import { type HostNavigation, setHostNavigation } from '@openheaders/core/navigation';
import type { CdpRosterTab } from '@openheaders/core/types';
import { DebugModeDormantNotice, type DebugModeTabSource } from '@openheaders/ui/shared/debug-mode';
import type { DictStorage, SettingScope } from '@openheaders/ui/workbench/settings/storage/adapter';
import {
  __resetStoreForTests,
  configureSettingsStorage,
  initSettingsStore,
  set,
} from '@openheaders/ui/workbench/settings/store';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const NOTICE_TEXT = 'Tab out of scope';
const PAUSED_TEXT = 'Paused on this tab';

const { mockCall, mockSubscribe } = vi.hoisted(() => ({
  mockCall: vi.fn(),
  mockSubscribe: vi.fn(),
}));

vi.mock('@openheaders/core/bridge', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@openheaders/core/bridge')>();
  return {
    ...actual,
    hostBridge: { call: mockCall, subscribe: mockSubscribe, broadcast: vi.fn(), presence: vi.fn() },
  };
});

class NoopDictStorage implements DictStorage {
  async load(_scope: SettingScope): Promise<Record<string, unknown>> {
    return {};
  }
  async save(): Promise<void> {}
  subscribe(): () => void {
    return () => {};
  }
}

function rosterTab(tabId: number): CdpRosterTab {
  return { tabId, windowId: 1, index: 0, title: '', url: 'https://app.openheaders.io', pinned: false };
}

/** The live `cdp` Status roster the SW reports back; an empty list ⇒ out of scope. */
function installRoster(tabIds: number[]): void {
  mockCall.mockResolvedValue({ snapshot: { cdp: { context: { tabs: tabIds.map(rosterTab) } } } });
}

/** The tabs the user's Cancel keeps out; none of them is in the roster. */
function installPaused(tabIds: number[]): void {
  mockCall.mockResolvedValue({ snapshot: { cdp: { context: { tabs: [], pausedTabs: tabIds.map(rosterTab) } } } });
}

/** Resolve the same id for both the inspected (panel) and active (popup) paths. */
function installNavigation(tabId: number | null): void {
  const nav: HostNavigation = {
    switchViewMode: () => Promise.resolve({ opened: false }),
    currentWindowId: () => Promise.resolve(undefined),
    activeTabUrl: () => Promise.resolve(undefined),
    openUrl: () => {},
    openShortcutSettings: () => {},
    getActiveTab: () => Promise.resolve(tabId == null ? null : { id: tabId }),
    observeActiveTabContext: () => () => {},
    inspectedTabId: () => tabId,
    reloadInspectedTab: () => {},
    getInspectedHar: () => Promise.resolve(null),
    openResource: () => {},
  };
  setHostNavigation(nav);
}

beforeEach(async () => {
  __resetStoreForTests();
  configureSettingsStorage(new NoopDictStorage());
  await initSettingsStore();
  set('inspection.cdpEnabled', true);
  mockCall.mockReset();
  mockSubscribe.mockReset();
  mockSubscribe.mockReturnValue(() => {});
  installRoster([]);
  installNavigation(7);
  registerCapability('cdpInspection', () => true);
});

afterEach(() => {
  cleanup();
  unregisterCapability('cdpInspection');
  __resetStoreForTests();
  vi.restoreAllMocks();
});

describe('DebugModeDormantNotice', () => {
  // Both surfaces' tab-source paths: the panel inspects a fixed tab, the popup
  // / side panel follow the active tab — the membership decision must hold for
  // each.
  describe.each<DebugModeTabSource>(['inspected', 'active'])('tabSource=%s', (tabSource) => {
    it('shows the out-of-scope chip when Debug mode is on but the tab is absent from the roster', async () => {
      installRoster([]);
      installNavigation(7);
      render(<DebugModeDormantNotice tabSource={tabSource} hasRealizableRule />);
      expect(await screen.findByText(NOTICE_TEXT)).toBeTruthy();
    });

    it('stays silent when the tab is in the roster (in scope)', async () => {
      installRoster([7]);
      installNavigation(7);
      render(<DebugModeDormantNotice tabSource={tabSource} hasRealizableRule />);
      await waitFor(() => expect(mockCall).toHaveBeenCalledWith('getStatusSnapshot'));
      await waitFor(() => expect(screen.queryByText(NOTICE_TEXT)).toBeNull());
    });
  });

  describe.each<DebugModeTabSource>(['inspected', 'active'])('paused, tabSource=%s', (tabSource) => {
    it('shows the paused chip alone — with no rule to be dormant, and in place of the out-of-scope chip', async () => {
      installPaused([7]);
      const { unmount } = render(<DebugModeDormantNotice tabSource={tabSource} hasRealizableRule={false} />);
      expect(await screen.findByText(PAUSED_TEXT)).toBeTruthy();
      unmount();

      render(<DebugModeDormantNotice tabSource={tabSource} hasRealizableRule />);
      expect(await screen.findByText(PAUSED_TEXT)).toBeTruthy();
      expect(screen.queryByText(NOTICE_TEXT)).toBeNull();
    });

    it('its card says the pause and resumes this tab', async () => {
      installPaused([7]);
      render(<DebugModeDormantNotice tabSource={tabSource} hasRealizableRule={false} />);
      fireEvent.click(await screen.findByText(PAUSED_TEXT));

      expect(await screen.findByText('Debug mode is paused on this tab.')).toBeTruthy();
      fireEvent.click(screen.getByRole('button', { name: 'Resume' }));
      expect(mockCall).toHaveBeenCalledWith('resumeCdpTab', { tabId: 7 });
    });

    it('says nothing of a pause on another tab', async () => {
      installPaused([9]);
      render(<DebugModeDormantNotice tabSource={tabSource} hasRealizableRule={false} />);
      await waitFor(() => expect(mockCall).toHaveBeenCalledWith('getStatusSnapshot'));
      await waitFor(() => expect(screen.queryByText(PAUSED_TEXT)).toBeNull());
    });
  });

  it('a paused tab is silent on a host without the cdpInspection capability', async () => {
    installPaused([7]);
    unregisterCapability('cdpInspection');
    render(<DebugModeDormantNotice tabSource="active" hasRealizableRule />);
    await waitFor(() => expect(mockCall).toHaveBeenCalledWith('getStatusSnapshot'));
    expect(screen.queryByText(PAUSED_TEXT)).toBeNull();
  });

  it('stays silent on a host without the cdpInspection capability', async () => {
    unregisterCapability('cdpInspection');
    render(<DebugModeDormantNotice tabSource="active" hasRealizableRule />);
    await waitFor(() => expect(mockCall).toHaveBeenCalledWith('getStatusSnapshot'));
    expect(screen.queryByText(NOTICE_TEXT)).toBeNull();
  });

  it('stays silent while the background says the master switch is off — the switch here moves first', async () => {
    // Just turned on here: the setting is on, the background has not acted on it yet.
    mockCall.mockResolvedValue({
      snapshot: { cdp: { context: { enabled: false, tabs: [], attachingTabs: [], pausedTabs: [], pinnedTabs: [] } } },
    });
    render(<DebugModeDormantNotice tabSource="active" hasRealizableRule />);
    await waitFor(() => expect(mockCall).toHaveBeenCalledWith('getStatusSnapshot'));
    expect(screen.queryByText(NOTICE_TEXT)).toBeNull();
  });

  it('stays silent while the tab is on its way in', async () => {
    mockCall.mockResolvedValue({
      snapshot: { cdp: { context: { enabled: true, attachedCount: 0, tabs: [], attachingTabs: [7], pausedTabs: [] } } },
    });
    render(<DebugModeDormantNotice tabSource="inspected" hasRealizableRule />);
    await waitFor(() => expect(mockCall).toHaveBeenCalledWith('getStatusSnapshot'));
    expect(screen.queryByText(NOTICE_TEXT)).toBeNull();
  });

  it('says out of scope once Debug mode is on and it is another tab that is on its way in', async () => {
    mockCall.mockResolvedValue({
      snapshot: { cdp: { context: { enabled: true, attachedCount: 0, tabs: [], attachingTabs: [8], pausedTabs: [] } } },
    });
    render(<DebugModeDormantNotice tabSource="inspected" hasRealizableRule />);
    expect(await screen.findByText(NOTICE_TEXT)).toBeTruthy();
  });

  it('says out of scope on the background’s word, whatever the switch here says', async () => {
    // Just turned off here: the background still reports Debug mode on, with the tab outside its scope.
    set('inspection.cdpEnabled', false);
    mockCall.mockResolvedValue({ snapshot: { cdp: { context: { enabled: true, tabs: [], attachingTabs: [] } } } });
    render(<DebugModeDormantNotice tabSource="active" hasRealizableRule />);
    expect(await screen.findByText(NOTICE_TEXT)).toBeTruthy();
  });

  it('stays silent when no realizable debug-tier rule exists', async () => {
    render(<DebugModeDormantNotice tabSource="active" hasRealizableRule={false} />);
    await waitFor(() => expect(mockCall).toHaveBeenCalledWith('getStatusSnapshot'));
    expect(screen.queryByText(NOTICE_TEXT)).toBeNull();
  });

  it('stays silent when the surface resolves no tab', async () => {
    installNavigation(null);
    render(<DebugModeDormantNotice tabSource="active" hasRealizableRule />);
    await waitFor(() => expect(mockCall).toHaveBeenCalledWith('getStatusSnapshot'));
    expect(screen.queryByText(NOTICE_TEXT)).toBeNull();
  });
});
