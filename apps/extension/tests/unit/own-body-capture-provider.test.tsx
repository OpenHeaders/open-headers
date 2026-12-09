/**
 * OwnBodyCaptureProvider — what the in-browser panel offers under the
 * "content is available only with DevTools opened, or with Debug mode on"
 * notice: its own Debug mode switch, and on a tab the user paused, the
 * pause said in the notice's sentence with Resume in the switch's place.
 */

import '@openheaders/ui/workbench/settings/schema/inspection';
import '@openheaders/ui/workbench/settings/schema/keyboard';
import { registerCapability, unregisterCapability } from '@openheaders/core/capabilities';
import { type HostNavigation, setHostNavigation } from '@openheaders/core/navigation';
import type { CdpRosterTab } from '@openheaders/core/types';
import BodyStateView from '@openheaders/ui/panel/components/detail/BodyStateView';
import { OwnBodyCaptureProvider } from '@openheaders/ui/panel/components/OwnBodyCaptureProvider';
import type { BodyState } from '@openheaders/ui/panel/data/response-body-state';
import type { DictStorage, SettingScope } from '@openheaders/ui/workbench/settings/storage/adapter';
import {
  __resetStoreForTests,
  configureSettingsStorage,
  initSettingsStore,
  set,
} from '@openheaders/ui/workbench/settings/store';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const NOTICE = 'Content is available only with DevTools opened, or with Debug mode on.';
const PAUSED = 'Debug mode is paused on this tab.';
const NOTICE_OWN_WINDOW = 'Content is available only with Debug mode on.';
const FEED_CLOSED: BodyState = { kind: 'unavailable', reason: 'feed-closed' };

const { mockCall, mockSubscribe } = vi.hoisted(() => ({ mockCall: vi.fn(), mockSubscribe: vi.fn() }));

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

function installPaused(tabIds: number[]): void {
  mockCall.mockResolvedValue({ snapshot: { cdp: { context: { tabs: [], pausedTabs: tabIds.map(rosterTab) } } } });
}

function installInspectedTab(tabId: number | null): void {
  const nav: HostNavigation = {
    switchViewMode: () => Promise.resolve({ opened: false }),
    currentWindowId: () => Promise.resolve(undefined),
    activeTabUrl: () => Promise.resolve(undefined),
    openUrl: () => {},
    openShortcutSettings: () => {},
    getActiveTab: () => Promise.resolve(null),
    observeActiveTabContext: () => () => {},
    inspectedTabId: () => tabId,
    reloadInspectedTab: () => {},
    getInspectedHar: () => Promise.resolve(null),
    openResource: () => {},
  };
  setHostNavigation(nav);
}

function renderNotice(ownWindow = false) {
  return render(
    <OwnBodyCaptureProvider ownWindow={ownWindow}>
      <BodyStateView state={FEED_CLOSED} declaredMime="application/json" />
    </OwnBodyCaptureProvider>,
  );
}

beforeEach(async () => {
  __resetStoreForTests();
  configureSettingsStorage(new NoopDictStorage());
  await initSettingsStore();
  set('inspection.cdpEnabled', true);
  mockCall.mockReset();
  mockSubscribe.mockReset();
  mockSubscribe.mockReturnValue(() => {});
  installInspectedTab(7);
  registerCapability('cdpInspection', () => true);
});

afterEach(() => {
  cleanup();
  unregisterCapability('cdpInspection');
  __resetStoreForTests();
  vi.restoreAllMocks();
});

describe('OwnBodyCaptureProvider', () => {
  it('offers this browser’s Debug mode switch under the notice’s own sentence', async () => {
    installPaused([]);
    renderNotice();
    await waitFor(() => expect(mockCall).toHaveBeenCalledWith('getStatusSnapshot'));

    expect(screen.getByText(NOTICE)).toBeTruthy();
    expect(screen.getByRole('switch')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Resume' })).toBeNull();
  });

  it('in a window of its own names Debug mode alone, over the same switch', async () => {
    installPaused([]);
    renderNotice(true);
    await waitFor(() => expect(mockCall).toHaveBeenCalledWith('getStatusSnapshot'));

    expect(screen.getByText(NOTICE_OWN_WINDOW)).toBeTruthy();
    expect(screen.queryByText(NOTICE)).toBeNull();
    expect(screen.getByRole('switch')).toBeTruthy();
  });

  it('in a window of its own a paused tab still says the pause', async () => {
    installPaused([7]);
    renderNotice(true);

    expect(await screen.findByText(PAUSED)).toBeTruthy();
    expect(screen.queryByText(NOTICE_OWN_WINDOW)).toBeNull();
    expect(screen.getByRole('button', { name: 'Resume' })).toBeTruthy();
  });

  it('on a paused tab says the pause, with Resume in the switch’s place', async () => {
    installPaused([7]);
    renderNotice();

    expect(await screen.findByText(PAUSED)).toBeTruthy();
    expect(screen.getByText('Response body not available')).toBeTruthy();
    expect(screen.queryByText(NOTICE)).toBeNull();
    expect(screen.queryByRole('switch')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Resume' }));
    expect(mockCall).toHaveBeenCalledWith('resumeCdpTab', { tabId: 7 });
  });

  it('keeps the switch when the pause is another tab’s', async () => {
    installPaused([9]);
    renderNotice();
    await waitFor(() => expect(mockCall).toHaveBeenCalledWith('getStatusSnapshot'));

    await waitFor(() => expect(screen.getByRole('switch')).toBeTruthy());
    expect(screen.queryByText(PAUSED)).toBeNull();
  });

  it('keeps the switch once Debug mode is off, whatever the last status held', async () => {
    installPaused([7]);
    set('inspection.cdpEnabled', false);
    renderNotice();
    await waitFor(() => expect(mockCall).toHaveBeenCalledWith('getStatusSnapshot'));

    await waitFor(() => expect(screen.getByRole('switch')).toBeTruthy());
    expect(screen.queryByText(PAUSED)).toBeNull();
  });
});
