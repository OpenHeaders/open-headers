/**
 * DebugModePill capability gate.
 *
 * On a browser extension without the `cdpInspection` capability (Firefox /
 * Safari) the control stays visible-but-disabled with a tooltip pointing to
 * Chrome / Edge, so the feature stays discoverable. Non-browser hosts
 * (desktop) have nothing to debug and render nothing. Where the capability is
 * present the control is fully interactive.
 *
 * Plus the paused tabs: the surface's own paused tab says so on the
 * popover's first line, the others are listed, each with its Resume.
 *
 * Plus the switch: turning Debug mode on asks first, from the switch and
 * from the chord alike; turning it off does not.
 */

import '../helpers/resize-observer';
import '@openheaders/ui/workbench/settings/schema/inspection';
import '@openheaders/ui/workbench/settings/schema/keyboard';
import { registerCapability, unregisterCapability } from '@openheaders/core/capabilities';
import { type HostNavigation, setHostNavigation } from '@openheaders/core/navigation';
import type { CdpRosterTab } from '@openheaders/core/types';
import { DebugModePill } from '@openheaders/ui/shared/debug-mode';
import { setCurrentHost } from '@openheaders/ui/shared/host-vocabulary';
import type { DictStorage, SettingScope } from '@openheaders/ui/workbench/settings/storage/adapter';
import {
  __resetStoreForTests,
  configureSettingsStorage,
  get,
  initSettingsStore,
  set,
} from '@openheaders/ui/workbench/settings/store';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { askCardShown, findAskCard } from '../helpers/debug-mode-ask';

const HINT = /available in Chrome and Edge/i;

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

beforeEach(async () => {
  __resetStoreForTests();
  configureSettingsStorage(new NoopDictStorage());
  await initSettingsStore();
  mockCall.mockReset();
  mockCall.mockResolvedValue({ snapshot: {} });
  mockSubscribe.mockReset();
  mockSubscribe.mockReturnValue(() => {});
});

afterEach(() => {
  cleanup();
  unregisterCapability('cdpInspection');
  setCurrentHost('extension');
  __resetStoreForTests();
  vi.restoreAllMocks();
});

function pausedTab(tabId: number, title: string): CdpRosterTab {
  return { tabId, windowId: 1, index: tabId, title, url: `https://app.openheaders.io/${tabId}`, pinned: false };
}

function installPaused(tabs: CdpRosterTab[]): void {
  mockCall.mockResolvedValue({
    snapshot: { cdp: { state: 'green', message: 'On', context: { enabled: true, tabs: [], pausedTabs: tabs } } },
  });
}

function installActiveTab(tabId: number | null): void {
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

async function openControls(): Promise<void> {
  fireEvent.click(screen.getByRole('button', { name: 'Debug mode controls' }));
  await screen.findByText('Attach to');
}

describe('DebugModePill paused tabs', () => {
  beforeEach(() => {
    registerCapability('cdpInspection', () => true);
    set('inspection.cdpEnabled', true);
  });

  it('says the surface’s own tab is paused on the first line, and resumes it', async () => {
    installPaused([pausedTab(7, 'Checkout')]);
    installActiveTab(7);
    render(<DebugModePill tabSource="active" />);
    await waitFor(() => expect(mockCall).toHaveBeenCalledWith('getStatusSnapshot'));
    await openControls();

    const line = await screen.findByTestId('debug-mode-paused-here');
    expect(line.textContent).toContain('Paused on this tab');
    // Its own tab is not listed a second time.
    expect(screen.queryByTestId('debug-mode-paused-tabs')).toBeNull();

    fireEvent.click(within(line).getByText('Resume'));
    expect(mockCall).toHaveBeenCalledWith('resumeCdpTab', { tabId: 7 });
  });

  it('lists the other paused tabs, each with its own Resume', async () => {
    installPaused([pausedTab(7, 'Checkout'), pausedTab(9, 'Cart')]);
    installActiveTab(7);
    render(<DebugModePill tabSource="active" />);
    await waitFor(() => expect(mockCall).toHaveBeenCalledWith('getStatusSnapshot'));
    await openControls();

    const list = await screen.findByTestId('debug-mode-paused-tabs');
    expect(list.textContent).toContain('Paused tabs');
    expect(list.textContent).toContain('Cart');
    expect(list.textContent).not.toContain('Checkout');

    fireEvent.click(within(list).getByText('Resume'));
    expect(mockCall).toHaveBeenCalledWith('resumeCdpTab', { tabId: 9 });
  });

  it('says nothing of its own tab when the pause is another tab’s, and lists that one', async () => {
    installPaused([pausedTab(9, 'Cart')]);
    installActiveTab(7);
    render(<DebugModePill tabSource="active" />);
    await waitFor(() => expect(mockCall).toHaveBeenCalledWith('getStatusSnapshot'));
    await openControls();

    const list = await screen.findByTestId('debug-mode-paused-tabs');
    expect(list.textContent).toContain('Cart');
    expect(screen.queryByTestId('debug-mode-paused-here')).toBeNull();
  });

  it('a surface with no tab of its own lists every paused tab', async () => {
    installPaused([pausedTab(7, 'Checkout'), pausedTab(9, 'Cart')]);
    installActiveTab(7);
    render(<DebugModePill tabSource="none" />);
    await waitFor(() => expect(mockCall).toHaveBeenCalledWith('getStatusSnapshot'));
    await openControls();

    const list = await screen.findByTestId('debug-mode-paused-tabs');
    expect(list.textContent).toContain('Checkout');
    expect(list.textContent).toContain('Cart');
    expect(screen.queryByTestId('debug-mode-paused-here')).toBeNull();
    expect(within(list).getAllByText('Resume')).toHaveLength(2);
  });

  it('shows neither while nothing is paused', async () => {
    installPaused([]);
    installActiveTab(7);
    render(<DebugModePill tabSource="active" />);
    await waitFor(() => expect(mockCall).toHaveBeenCalledWith('getStatusSnapshot'));
    await openControls();

    expect(screen.queryByTestId('debug-mode-paused-here')).toBeNull();
    expect(screen.queryByTestId('debug-mode-paused-tabs')).toBeNull();
  });
});

describe('DebugModePill switch', () => {
  beforeEach(() => {
    registerCapability('cdpInspection', () => true);
  });

  it('asks before it turns Debug mode on, and turns it on at the word', async () => {
    render(<DebugModePill tabSource="active" />);
    const toggle = await screen.findByRole('switch');
    fireEvent.click(toggle);

    const asked = await findAskCard();
    expect(get('inspection.cdpEnabled')).toBe(false);
    expect(toggle.getAttribute('aria-checked')).toBe('false');
    // The switch's hint steps aside for the question: Escape must reach the card, not a hint over it.
    fireEvent.mouseEnter(toggle);
    await new Promise((resolve) => setTimeout(resolve, 250));
    expect(document.querySelector('.ant-tooltip:not(.ant-tooltip-hidden)')).toBeNull();

    fireEvent.click(within(asked).getByRole('button', { name: 'Turn on' }));
    expect(get('inspection.cdpEnabled')).toBe(true);
    await waitFor(() => expect(toggle.getAttribute('aria-checked')).toBe('true'));
  });

  it('turns Debug mode off with no question', async () => {
    set('inspection.cdpEnabled', true);
    render(<DebugModePill tabSource="active" />);
    fireEvent.click(await screen.findByRole('switch'));

    expect(get('inspection.cdpEnabled')).toBe(false);
    expect(askCardShown()).toBe(false);
  });

  it('asks from the chord what the switch asks, and the chord again takes it back', async () => {
    const pressShiftD = (): void => {
      document.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'D', code: 'KeyD', shiftKey: true, bubbles: true, cancelable: true }),
      );
    };
    render(<DebugModePill tabSource="active" />);
    await screen.findByRole('switch');

    act(pressShiftD);
    await findAskCard();
    expect(get('inspection.cdpEnabled')).toBe(false);

    act(pressShiftD);
    await waitFor(() => expect(askCardShown()).toBe(false));
    expect(get('inspection.cdpEnabled')).toBe(false);
  });

  it('is one press where Settings says not to ask', async () => {
    set('inspection.cdpAskBeforeEnable', false);
    render(<DebugModePill tabSource="active" />);
    fireEvent.click(await screen.findByRole('switch'));

    expect(get('inspection.cdpEnabled')).toBe(true);
    expect(askCardShown()).toBe(false);
  });
});

describe('DebugModePill capability gate', () => {
  it('renders visible-but-disabled with a Chrome/Edge hint when the browser lacks the capability', async () => {
    // Firefox / Safari extension: the host never registered `cdpInspection`.
    const { container } = render(<DebugModePill tabSource="active" />);
    await screen.findByText('Debug mode');

    const wrapper = container.querySelector('[aria-disabled="true"]');
    expect(wrapper).not.toBeNull();
    expect(wrapper?.getAttribute('aria-label')).toMatch(HINT);

    expect((screen.getByRole('switch') as HTMLButtonElement).disabled).toBe(true);
    // No interactive controls trigger in the disabled state.
    expect(screen.queryByRole('button', { name: 'Debug mode controls' })).toBeNull();
  });

  it('renders nothing on a non-browser host (desktop)', async () => {
    setCurrentHost('desktop');
    const { container } = render(<DebugModePill tabSource="none" />);
    await waitFor(() => expect(mockCall).toHaveBeenCalledWith('getStatusSnapshot'));

    expect(screen.queryByText('Debug mode')).toBeNull();
    expect(container.firstChild).toBeNull();
  });

  it('renders the interactive control when the capability is present', async () => {
    registerCapability('cdpInspection', () => true);
    render(<DebugModePill tabSource="active" />);
    await waitFor(() => expect(mockCall).toHaveBeenCalledWith('getStatusSnapshot'));

    expect(screen.getByRole('button', { name: 'Debug mode controls' })).toBeTruthy();
    expect(screen.queryByLabelText(HINT)).toBeNull();
  });
});
