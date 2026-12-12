/**
 * OwnBodyCaptureProvider — what the in-browser panel offers under the notice
 * of a request whose content nothing kept: a reload where content is being
 * kept for the tab now (DevTools open behind the panel, or the debugger on
 * the tab of a window of its own), its own Debug mode switch where nothing
 * keeps it, and on a tab the user paused the pause with Resume. It says
 * the same reading as the tab's standing, for the other sentences that turn
 * on what keeps a request now.
 */

import '../helpers/resize-observer';
import '@openheaders/ui/workbench/settings/schema/inspection';
import '@openheaders/ui/workbench/settings/schema/keyboard';
import { registerCapability, unregisterCapability } from '@openheaders/core/capabilities';
import { type HostNavigation, setHostNavigation } from '@openheaders/core/navigation';
import type { CdpRosterTab } from '@openheaders/core/types';
import BodyStateView from '@openheaders/ui/panel/components/detail/BodyStateView';
import { OwnBodyCaptureProvider } from '@openheaders/ui/panel/components/OwnBodyCaptureProvider';
import type { BodyState } from '@openheaders/ui/panel/data/response-body-state';
import { useTabDebugStanding } from '@openheaders/ui/panel/data/tab-debug-standing';
import type { DictStorage, SettingScope } from '@openheaders/ui/workbench/settings/storage/adapter';
import {
  __resetStoreForTests,
  configureSettingsStorage,
  initSettingsStore,
  set,
} from '@openheaders/ui/workbench/settings/store';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const PAUSED = 'Debug mode is paused on this tab.';
const NOTHING_KEEPS = 'Content is shown for requests made with Debug mode on.';
const BEFORE_DEVTOOLS = 'This request was made before DevTools was open.';
const BEFORE_DEBUG_MODE = 'This request was made before Debug mode was last turned on, so its content was not kept.';
const RELEASED = 'Debug mode no longer keeps this content.';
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

/** When the debugger was asked onto each debugged tab, as the background reports it. */
const ASKED_AT = 1_796_890_227_537;

interface StatusTabs {
  debugged?: number[];
  attaching?: number[];
  paused?: number[];
  /** When the debugger was asked onto a debugged tab, where it is not {@link ASKED_AT}. */
  askedAt?: Record<number, number>;
}

/** The status the background reports: the tabs the debugger is on, those on their way in, and the paused ones. */
function statusOf({ debugged = [], attaching = [], paused = [], askedAt = {} }: StatusTabs = {}) {
  return {
    cdp: {
      context: {
        tabs: debugged.map((tabId) => ({ ...rosterTab(tabId), attachedAtMs: askedAt[tabId] ?? ASKED_AT })),
        attachingTabs: attaching,
        pausedTabs: paused.map(rosterTab),
      },
    },
  };
}

type StatusListener = (status: ReturnType<typeof statusOf>) => void;

/** The status the background answers with. */
function installStatus(tabs: StatusTabs = {}): void {
  mockCall.mockResolvedValue({ snapshot: statusOf(tabs) });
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

interface Mounted {
  ownWindow?: boolean;
  onReloadPage?: (() => void) | null;
  state?: BodyState;
}

async function renderNotice({ ownWindow = false, onReloadPage = () => {}, state = FEED_CLOSED }: Mounted = {}) {
  const view = render(
    <OwnBodyCaptureProvider ownWindow={ownWindow} onReloadPage={onReloadPage} reloadPageShortcut="⇧R">
      <BodyStateView state={state} declaredMime="application/json" />
    </OwnBodyCaptureProvider>,
  );
  await waitFor(() => expect(mockCall).toHaveBeenCalledWith('getStatusSnapshot'));
  return view;
}

const reloadButton = () => screen.queryByRole('button', { name: 'Reload page' });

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

describe('OwnBodyCaptureProvider — inside DevTools', () => {
  it('says the request was made before DevTools was open and offers a reload, its chord on hover, and no switch', async () => {
    installStatus();
    const onReloadPage = vi.fn();
    const view = await renderNotice({ onReloadPage });

    expect(screen.getByText('Response body not available')).toBeTruthy();
    expect(screen.getByText(BEFORE_DEVTOOLS)).toBeTruthy();
    expect(screen.queryByRole('switch')).toBeNull();
    // The chord is the button's hint, as the toolbar's reload says it: no caps stand under the button.
    expect(view.container.querySelector('.dt-response-notice-action')?.textContent).toBe('Reload page');
    fireEvent.mouseEnter(screen.getByRole('button', { name: 'Reload page' }));
    await waitFor(() =>
      expect(document.querySelector('.ant-tooltip:not(.ant-tooltip-hidden)')?.textContent).toMatch(/R.*Reload page$/),
    );

    fireEvent.click(screen.getByRole('button', { name: 'Reload page' }));
    expect(onReloadPage).toHaveBeenCalledTimes(1);
  });

  it('offers the same with Debug mode off', async () => {
    installStatus();
    set('inspection.cdpEnabled', false);
    await renderNotice();

    expect(screen.getByText(BEFORE_DEVTOOLS)).toBeTruthy();
    expect(reloadButton()).toBeTruthy();
    expect(screen.queryByRole('switch')).toBeNull();
  });

  it('offers the same in a browser with no Debug mode', async () => {
    unregisterCapability('cdpInspection');
    installStatus();
    await renderNotice();

    expect(screen.getByText(BEFORE_DEVTOOLS)).toBeTruthy();
    expect(reloadButton()).toBeTruthy();
    expect(screen.queryByRole('switch')).toBeNull();
  });

  it('on a paused tab says the pause, with Resume', async () => {
    installStatus({ paused: [7] });
    await renderNotice();

    expect(await screen.findByText(PAUSED)).toBeTruthy();
    expect(screen.queryByText(BEFORE_DEVTOOLS)).toBeNull();
    expect(reloadButton()).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Resume' }));
    expect(mockCall).toHaveBeenCalledWith('resumeCdpTab', { tabId: 7 });
  });

  it('keeps the reload when the pause is another tab’s, and once Debug mode is off', async () => {
    installStatus({ paused: [9] });
    const view = await renderNotice();
    await waitFor(() => expect(reloadButton()).toBeTruthy());
    expect(screen.queryByText(PAUSED)).toBeNull();
    view.unmount();

    installStatus({ paused: [7] });
    set('inspection.cdpEnabled', false);
    await renderNotice();
    await waitFor(() => expect(reloadButton()).toBeTruthy());
    expect(screen.queryByText(PAUSED)).toBeNull();
  });
});

describe('OwnBodyCaptureProvider — in a window of its own', () => {
  it('with Debug mode off offers the switch, under what it would bring', async () => {
    installStatus();
    set('inspection.cdpEnabled', false);
    await renderNotice({ ownWindow: true });

    expect(screen.getByText(NOTHING_KEEPS)).toBeTruthy();
    expect(screen.getByRole('switch').getAttribute('aria-checked')).toBe('false');
    expect(reloadButton()).toBeNull();
  });

  it('with the debugger on its tab says the request came too early and offers a reload, no switch', async () => {
    installStatus({ debugged: [7] });
    await renderNotice({ ownWindow: true });

    expect(await screen.findByText(BEFORE_DEBUG_MODE)).toBeTruthy();
    expect(reloadButton()).toBeTruthy();
    expect(screen.queryByRole('switch')).toBeNull();
    expect(screen.queryByText(NOTHING_KEEPS)).toBeNull();
  });

  it('with the debugger on its way onto its tab offers the reload already, no switch', async () => {
    installStatus({ attaching: [7] });
    const view = await renderNotice({ ownWindow: true });

    expect(await screen.findByText(BEFORE_DEBUG_MODE)).toBeTruthy();
    expect(reloadButton()).not.toBeNull();
    expect(view.container.querySelector('[role="switch"]')).toBeNull();
  });

  it('with the debugger on another tab alone keeps the switch', async () => {
    installStatus({ debugged: [9] });
    await renderNotice({ ownWindow: true });

    expect(screen.getByText(NOTHING_KEEPS)).toBeTruthy();
    expect(screen.getByRole('switch')).toBeTruthy();
    expect(reloadButton()).toBeNull();
  });

  it('on a paused tab says the pause, with Resume', async () => {
    installStatus({ paused: [7] });
    await renderNotice({ ownWindow: true });

    expect(await screen.findByText(PAUSED)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Resume' })).toBeTruthy();
    expect(reloadButton()).toBeNull();
  });

  it('with no page to reload offers no button', async () => {
    installStatus({ debugged: [7] });
    await renderNotice({ ownWindow: true, onReloadPage: null });

    expect(await screen.findByText(BEFORE_DEBUG_MODE)).toBeTruthy();
    expect(reloadButton()).toBeNull();
    expect(screen.queryByRole('switch')).toBeNull();
  });
});

describe('OwnBodyCaptureProvider — the tab’s standing', () => {
  function Standing() {
    const standing = useTabDebugStanding();
    return (
      <div>
        <span data-testid="keeping">{standing?.keeping ?? 'none'}</span>
        <span data-testid="since">{standing?.debuggerSinceMs ?? 'none'}</span>
        <span data-testid="way">{standing?.control}</span>
      </div>
    );
  }

  async function renderStanding(ownWindow: boolean) {
    render(
      <OwnBodyCaptureProvider ownWindow={ownWindow} onReloadPage={() => {}} reloadPageShortcut="⇧R">
        <Standing />
      </OwnBodyCaptureProvider>,
    );
    await waitFor(() => expect(mockCall).toHaveBeenCalledWith('getStatusSnapshot'));
  }
  const keeping = () => screen.getByTestId('keeping').textContent;
  const way = () => screen.getByTestId('way');
  const since = () => screen.getByTestId('since').textContent;

  it('in a window of its own with Debug mode off nothing keeps the tab, and the switch is the way', async () => {
    installStatus();
    set('inspection.cdpEnabled', false);
    await renderStanding(true);

    expect(keeping()).toBe('nothing');
    expect(way().querySelector('[role="switch"]')?.getAttribute('aria-checked')).toBe('false');
  });

  it('inside DevTools with no debugger on the tab DevTools keeps it, and the switch is still the way to Debug mode', async () => {
    installStatus();
    set('inspection.cdpEnabled', false);
    await renderStanding(false);

    expect(keeping()).toBe('devtools');
    expect(way().querySelector('[role="switch"]')).not.toBeNull();
  });

  it.each<[string, { debugged?: number[]; attaching?: number[] }, boolean]>([
    ['on its tab', { debugged: [7] }, true],
    ['on its way onto its tab', { attaching: [7] }, true],
    ['on its tab, inside DevTools', { debugged: [7] }, false],
  ])('with the debugger %s Debug mode keeps it, and no way is offered', async (_where, status, ownWindow) => {
    installStatus(status);
    await renderStanding(ownWindow);

    await waitFor(() => expect(keeping()).toBe('debug-mode'));
    expect(way().childElementCount).toBe(0);
    // Since when is known only once the debugger is on the tab.
    expect(since()).toBe(status.debugged ? String(ASKED_AT) : 'none');
  });

  it('says since when for no tab but its own, and for none the debugger is not on', async () => {
    installStatus({ debugged: [9] });
    await renderStanding(true);
    expect(keeping()).toBe('nothing');
    expect(since()).toBe('none');
    cleanup();

    installStatus({ paused: [7] });
    await renderStanding(true);
    await waitFor(() => expect(keeping()).toBe('paused'));
    expect(since()).toBe('none');
  });

  it('says its own tab’s since when where the debugger is on another tab too', async () => {
    installStatus({ debugged: [9, 7], askedAt: { 9: ASKED_AT - 60_000 } });
    await renderStanding(true);

    await waitFor(() => expect(since()).toBe(String(ASKED_AT)));
  });

  it('says since when once the debugger on its way is on the tab', async () => {
    const heard: StatusListener[] = [];
    mockSubscribe.mockImplementation((name: string, listener: StatusListener) => {
      if (name === 'statusUpdated') heard.push(listener);
      return () => {};
    });
    installStatus({ attaching: [7] });
    await renderStanding(true);
    await waitFor(() => expect(keeping()).toBe('debug-mode'));
    expect(since()).toBe('none');

    act(() => {
      for (const listener of heard) listener(statusOf({ debugged: [7] }));
    });
    await waitFor(() => expect(since()).toBe(String(ASKED_AT)));
  });

  it.each([true, false])(
    'on a paused tab the pause stands, and Resume is the way (own window: %s)',
    async (ownWindow) => {
      installStatus({ paused: [7] });
      await renderStanding(ownWindow);

      await waitFor(() => expect(keeping()).toBe('paused'));
      fireEvent.click(screen.getByRole('button', { name: 'Resume' }));
      expect(mockCall).toHaveBeenCalledWith('resumeCdpTab', { tabId: 7 });
    },
  );
});

describe('OwnBodyCaptureProvider — a request no debugger holds', () => {
  it.each([
    ['unwatched', BEFORE_DEBUG_MODE],
    ['released', RELEASED],
  ] as const)('%s keeps its own sentence over the offer of the moment', async (reason, sentence) => {
    installStatus({ debugged: [7] });
    const view = await renderNotice({ ownWindow: true, state: { kind: 'unavailable', reason } });
    expect(screen.getByText('Response body not available')).toBeTruthy();
    expect(screen.getByText(sentence)).toBeTruthy();
    await waitFor(() => expect(reloadButton()).toBeTruthy());
    view.unmount();

    installStatus();
    set('inspection.cdpEnabled', false);
    await renderNotice({ ownWindow: true, state: { kind: 'unavailable', reason } });
    expect(screen.getByText(sentence)).toBeTruthy();
    expect(screen.getByRole('switch')).toBeTruthy();
    expect(reloadButton()).toBeNull();
  });

  it('a body that failed to load is offered nothing', async () => {
    installStatus({ debugged: [7] });
    await renderNotice({ ownWindow: true, state: { kind: 'unavailable', reason: 'unknown' } });

    expect(screen.getByText('Failed to load response data')).toBeTruthy();
    expect(reloadButton()).toBeNull();
    expect(screen.queryByRole('switch')).toBeNull();
  });
});
