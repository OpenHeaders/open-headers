/**
 * The popup's and the side panel's home — the way to the workspace and
 * to its two pillars.
 *
 * Pins:
 *   - Open workspace stands first, then Browser Interceptor and API
 *     Requests, each with its companion;
 *   - each card says what its area holds, and says nothing until it knows;
 *   - where the site's service worker did something to a rule of the tab,
 *     the interceptor says so after its count and offers the one act that
 *     answers it: beside "New rule" in a card, on a line of its own in a row;
 *   - a press opens: every control sends its one intent, as the surface
 *     it is drawn on, and a side action does not also open its area;
 *   - the Active switch writes the setting the header's switch wrote;
 *   - the keys: W, 1, 2, A and Shift+P, quiet while a field has the focus;
 *   - the side panel draws rows, the popup cards;
 *   - where the host opens the panel in a window, Inspect this tab stands
 *     beside Open workspace as the home's second action, asks first while
 *     Debug mode is off, and never turns it on unasked.
 */

import '../helpers/resize-observer';
import '@openheaders/ui/workbench/settings/schema/inspection';
import '@openheaders/ui/workbench/settings/schema/keyboard-popup';
import '@openheaders/ui/workbench/settings/schema/rules-engine';
import { registerCapability, unregisterCapability } from '@openheaders/core/capabilities';
import { type HostNavigation, setHostNavigation } from '@openheaders/core/navigation';
import type { SiteWorkerState, TreeNode } from '@openheaders/core/types';
import Home from '@openheaders/ui/popup/home/Home';
import { KeyboardNavProvider } from '@openheaders/ui/popup/shortcuts/KeyboardNavContext';
import { SurfaceProvider } from '@openheaders/ui/shared/surface';
import type { DictStorage, SettingScope } from '@openheaders/ui/workbench/settings/storage/adapter';
import {
  __resetStoreForTests,
  configureSettingsStorage,
  initSettingsStore,
  get as storeGet,
  set as storeSet,
} from '@openheaders/ui/workbench/settings/store';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { App } from 'antd';
import type React from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { askCardShown, findAskCard } from '../helpers/debug-mode-ask';

interface TabRule {
  id: string;
  isEnabled: boolean;
}

const { page, siteWorker, mockOpenWorkspace } = vi.hoisted(() => {
  /** What the home's readers hold, as a case sets it. */
  const page: {
    rules: { uid: string }[];
    pausedUids: Set<string>;
    rulesLoaded: boolean;
    tabUrl: string | undefined;
    tabRules: TabRule[] | null;
    collectionTrees: { tree: TreeNode[] }[];
    requestsReady: boolean;
    workflows: { uid: string }[];
    workflowsReady: boolean;
  } = {
    rules: [],
    pausedUids: new Set(),
    rulesLoaded: true,
    tabUrl: undefined,
    tabRules: [],
    collectionTrees: [],
    requestsReady: true,
    workflows: [],
    workflowsReady: true,
  };
  /** What the site's service worker did on the tab, and the acts a press reaches. */
  const state: SiteWorkerState = { handling: 'none', addresses: [] };
  const siteWorker = {
    state,
    setStopped: vi.fn<(stopped: boolean) => void>(),
    reload: vi.fn<() => void>(),
    reloadPastWorker: vi.fn<() => void>(),
    clearCopies: vi.fn<() => void>(),
  };
  return { page, siteWorker, mockOpenWorkspace: vi.fn() };
});

vi.mock('@openheaders/ui/shared/hooks/readers/useRules', () => ({
  useRules: () => ({ rules: page.rules, pausedUids: page.pausedUids, isStatusLoaded: page.rulesLoaded }),
}));
vi.mock('@openheaders/ui/shared/hooks/readers/useRequests', () => ({
  useRequests: () => ({ collectionTrees: page.collectionTrees, isReady: page.requestsReady }),
}));
vi.mock('@openheaders/ui/shared/hooks/readers/useLiveWorkflows', () => ({
  useLiveWorkflows: () => ({ workflows: page.workflows, isReady: page.workflowsReady }),
}));
vi.mock('@openheaders/ui/popup/home/useTabRules', () => ({
  useTabRules: () => ({ url: page.tabUrl, rules: page.tabRules }),
}));
vi.mock('@openheaders/ui/popup/home/useTabSiteWorker', () => ({ useTabSiteWorker: () => siteWorker }));
vi.mock('@openheaders/ui/shared/workspace-intent', () => ({ openWorkspace: mockOpenWorkspace }));

class NoopDictStorage implements DictStorage {
  async load(_scope: SettingScope): Promise<Record<string, unknown>> {
    return {};
  }
  async save(): Promise<void> {}
  subscribe(): () => void {
    return () => {};
  }
}

const request = (uid: string): TreeNode => ({ type: 'request', uid, name: uid, path: uid, method: 'GET' });

function drawHome(mode: 'popup' | 'sidepanel' = 'popup'): HTMLElement {
  const { container } = render(
    <App>
      <SurfaceProvider mode={mode}>
        <KeyboardNavProvider>
          <Home />
        </KeyboardNavProvider>
      </SurfaceProvider>
    </App>,
  );
  return container;
}

function one<T extends Element>(container: ParentNode, selector: string): T {
  const found = container.querySelectorAll<T>(selector);
  if (found.length !== 1) throw new Error(`${found.length} × ${selector}, not one`);
  return found[0];
}

const INTERCEPTOR = '[data-pillar="interceptor"] .oh-home-card-face';
const API_REQUESTS = '[data-pillar="api-requests"] .oh-home-card-face';
const WORKFLOWS = '[data-companion="workflows"]';
const DEVTOOLS = '[data-companion="devtools"]';

const factOf = (container: HTMLElement, place: string): string =>
  one<HTMLElement>(container, `${place} .oh-home-fact`).textContent ?? '';
const press = (container: HTMLElement, selector: string): void => {
  fireEvent.click(one<HTMLElement>(container, selector));
};
const key = (init: KeyboardEventInit): void => {
  fireEvent.keyDown(document, init);
};
const BLANK = ' ';

// antd reads the width's breakpoints, which jsdom does not answer.
beforeAll(() => {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => undefined,
      removeListener: () => undefined,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      dispatchEvent: () => false,
    }),
  });
});

beforeEach(async () => {
  page.rules = [{ uid: 'rule-1' }, { uid: 'rule-2' }, { uid: 'rule-3' }];
  page.pausedUids = new Set();
  page.rulesLoaded = true;
  page.tabUrl = 'https://app.openheaders.io/dashboard';
  page.tabRules = [
    { id: 'rule-1', isEnabled: true },
    { id: 'rule-2', isEnabled: true },
  ];
  page.collectionTrees = [{ tree: [request('request-1'), request('request-2')] }, { tree: [request('request-3')] }];
  page.requestsReady = true;
  page.workflows = [{ uid: 'workflow-1' }, { uid: 'workflow-2' }];
  page.workflowsReady = true;
  siteWorker.state = { handling: 'none', addresses: [] };
  siteWorker.setStopped.mockReset();
  siteWorker.reload.mockReset();
  siteWorker.reloadPastWorker.mockReset();
  siteWorker.clearCopies.mockReset();
  mockOpenWorkspace.mockReset();
  mockOpenWorkspace.mockResolvedValue({ ok: true, tabId: 1, path: '' });
  __resetStoreForTests();
  configureSettingsStorage(new NoopDictStorage());
  await initSettingsStore();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  __resetStoreForTests();
});

describe('what the home draws', () => {
  it('stands Open workspace first, then Browser Interceptor and API Requests, each with its companion', () => {
    const container = drawHome();
    const home = one<HTMLElement>(container, '.oh-home');

    const actions = one<HTMLElement>(home, ':scope > .oh-home-actions');
    expect(home.firstElementChild).toBe(actions);
    expect(actions.childElementCount).toBe(1);
    expect(actions.firstElementChild?.classList.contains('oh-home-open-workspace')).toBe(true);
    expect(one<HTMLElement>(actions, '.oh-home-action-name').textContent).toBe('Open workspace');
    expect(one<HTMLElement>(actions, '.oh-home-action-hint').textContent).toBe('Switches to its tab when it is open');
    const pillars = [...container.querySelectorAll<HTMLElement>('.oh-home-card')];
    expect(pillars.map((card) => card.dataset.pillar)).toEqual(['interceptor', 'api-requests']);
    expect(one<HTMLElement>(pillars[0], '.oh-home-card-name').textContent).toBe('Browser Interceptor');
    expect(one<HTMLElement>(pillars[0], '.oh-home-companion-name').textContent).toBe('DevTools panel');
    expect(one<HTMLElement>(pillars[1], '.oh-home-card-name').textContent).toBe('API Requests');
    expect(one<HTMLElement>(pillars[1], '.oh-home-companion-name').textContent).toBe('Workflows');
  });

  it('draws the popup as cards and the side panel as rows', () => {
    expect(one<HTMLElement>(drawHome('popup'), '.oh-home').dataset.layout).toBe('card');
    cleanup();
    expect(one<HTMLElement>(drawHome('sidepanel'), '.oh-home').dataset.layout).toBe('row');
  });

  it('in a card words its side actions and shows the way in; in a row keeps the plus alone', () => {
    const card = drawHome('popup');
    expect(one<HTMLElement>(card, `${INTERCEPTOR} .oh-home-create`).textContent).toBe('New rule');
    expect(one<HTMLElement>(card, `${API_REQUESTS} .oh-home-create`).textContent).toBe('Add request');
    expect(one<HTMLElement>(card, '.oh-home-inspect').textContent).toBe('Inspect this tab');
    expect(card.querySelectorAll('.oh-home-open-pill')).toHaveLength(2);
    cleanup();

    const row = drawHome('sidepanel');
    expect(one<HTMLElement>(row, `${INTERCEPTOR} .oh-home-create`).textContent).toBe('');
    expect(one<HTMLElement>(row, `${INTERCEPTOR} .oh-home-create`).getAttribute('aria-label')).toBe('New rule');
    expect(one<HTMLElement>(row, `${API_REQUESTS} .oh-home-create`).getAttribute('aria-label')).toBe('Add request');
    expect(one<HTMLElement>(row, '.oh-home-inspect').textContent).toBe('Inspect');
    expect(row.querySelectorAll('.oh-home-open-pill')).toHaveLength(0);
  });

  it('gives the Workflows plus no words on either surface, and names it for a reader', () => {
    for (const mode of ['popup', 'sidepanel'] as const) {
      const container = drawHome(mode);
      const plus = one<HTMLElement>(container, `${WORKFLOWS} .oh-home-create`);
      expect(plus.textContent).toBe('');
      expect(plus.getAttribute('aria-label')).toBe('New workflow');
      cleanup();
    }
  });
});

describe('what a card says its area holds', () => {
  it('says the rules and how many apply on this tab: switched on, and not paused', () => {
    page.tabRules = [
      { id: 'rule-1', isEnabled: true },
      { id: 'rule-2', isEnabled: true },
      { id: 'rule-3', isEnabled: false },
    ];
    page.pausedUids = new Set(['rule-2']);

    expect(factOf(drawHome(), INTERCEPTOR)).toBe('3 rules · 1 applies on this tab');
  });

  it('says "apply" for more than one, and for none', () => {
    expect(factOf(drawHome(), INTERCEPTOR)).toBe('3 rules · 2 apply on this tab');
    cleanup();
    page.tabRules = [];
    expect(factOf(drawHome(), INTERCEPTOR)).toBe('3 rules · 0 apply on this tab');
  });

  it("says the rules alone on a browser's own page, where none can apply", () => {
    page.tabUrl = 'chrome://extensions/';

    expect(factOf(drawHome(), INTERCEPTOR)).toBe('3 rules');
  });

  it('says one rule in the singular', () => {
    page.rules = [{ uid: 'rule-1' }];
    page.tabUrl = undefined;

    expect(factOf(drawHome(), INTERCEPTOR)).toBe('1 rule');
  });

  it('says there are no rules yet, whatever the tab', () => {
    page.rules = [];

    expect(factOf(drawHome(), INTERCEPTOR)).toBe('No rules yet');
  });

  it('says nothing of the rules until both the rules and the tab are known', () => {
    page.rulesLoaded = false;
    expect(factOf(drawHome(), INTERCEPTOR)).toBe(BLANK);
    cleanup();

    page.rulesLoaded = true;
    page.tabRules = null;
    expect(factOf(drawHome(), INTERCEPTOR)).toBe(BLANK);
  });

  it('says the requests of every collection, and the collections', () => {
    expect(factOf(drawHome(), API_REQUESTS)).toBe('3 requests · 2 collections');
  });

  it('says one request and one collection in the singular', () => {
    page.collectionTrees = [{ tree: [request('request-1')] }];

    expect(factOf(drawHome(), API_REQUESTS)).toBe('1 request · 1 collection');
  });

  it('says there are no requests yet where the collections are empty', () => {
    page.collectionTrees = [{ tree: [] }];

    expect(factOf(drawHome(), API_REQUESTS)).toBe('No requests yet');
  });

  it('says nothing of the requests until they are read', () => {
    page.requestsReady = false;

    expect(factOf(drawHome(), API_REQUESTS)).toBe(BLANK);
  });

  it('says the workflows, one in the singular, none as none yet, and nothing until they are read', () => {
    expect(factOf(drawHome(), WORKFLOWS)).toBe('2 workflows');
    cleanup();
    page.workflows = [{ uid: 'workflow-1' }];
    expect(factOf(drawHome(), WORKFLOWS)).toBe('1 workflow');
    cleanup();
    page.workflows = [];
    expect(factOf(drawHome(), WORKFLOWS)).toBe('No workflows yet');
    cleanup();
    page.workflowsReady = false;
    expect(factOf(drawHome(), WORKFLOWS)).toBe(BLANK);
  });

  it('says what the DevTools panel shows', () => {
    expect(factOf(drawHome(), DEVTOOLS)).toBe('Every request of this tab, live');
  });
});

describe('what the interceptor says of the site’s service worker', () => {
  const PROFILE = 'https://app.openheaders.io/api/profile';
  const ORDERS = 'https://app.openheaders.io/api/orders?page=2';
  const ACT = `${INTERCEPTOR} .oh-home-act`;
  const HELD = `${INTERCEPTOR} .oh-home-fact-held`;

  it('says nothing of it and offers no act while the worker did nothing', () => {
    const container = drawHome();

    expect(factOf(container, INTERCEPTOR)).toBe('3 rules · 2 apply on this tab');
    expect(container.querySelector('.oh-home-act')).toBeNull();
    expect(container.querySelector('.oh-home-fact-held')).toBeNull();
  });

  it('says an answer the worker made itself after the count, in the ring’s colour', () => {
    siteWorker.state = { handling: 'made', addresses: [PROFILE], count: 1 };
    const container = drawHome();

    expect(factOf(container, INTERCEPTOR)).toBe('3 rules · 2 apply on this tab · 1 answered by a service worker');
    expect(one<HTMLElement>(container, HELD).textContent).toBe('1 answered by a service worker');
  });

  it('offers the reload without the worker beside New rule, and a press reloads and opens nothing', () => {
    siteWorker.state = { handling: 'made', addresses: [PROFILE], count: 1 };
    const container = drawHome();
    const act = one<HTMLElement>(container, ACT);

    expect(act.textContent).toBe('Reload without it');
    expect(act.parentElement?.classList.contains('oh-home-card-foot')).toBe(true);
    expect(act.previousElementSibling?.classList.contains('oh-home-create')).toBe(true);
    fireEvent.click(act);

    expect(siteWorker.reloadPastWorker).toHaveBeenCalledTimes(1);
    expect(siteWorker.reload).not.toHaveBeenCalled();
    expect(siteWorker.setStopped).not.toHaveBeenCalled();
    expect(mockOpenWorkspace).not.toHaveBeenCalled();
  });

  it('counts every answer the worker made, past the addresses it names', () => {
    siteWorker.state = { handling: 'made', addresses: [PROFILE, ORDERS], count: 60 };

    expect(one<HTMLElement>(drawHome(), HELD).textContent).toBe('60 answered by a service worker');
  });

  it('says the copies cleared, one as one, and reloads the tab', () => {
    siteWorker.state = { handling: 'cleared', addresses: [PROFILE], count: 3 };
    const container = drawHome();

    expect(one<HTMLElement>(container, HELD).textContent).toBe('3 service worker copies cleared');
    fireEvent.click(one<HTMLElement>(container, ACT));
    expect(one<HTMLElement>(container, ACT).textContent).toBe('Reload tab');
    expect(siteWorker.reload).toHaveBeenCalledTimes(1);
    expect(siteWorker.reloadPastWorker).not.toHaveBeenCalled();
    cleanup();

    siteWorker.state = { handling: 'cleared', addresses: [PROFILE], count: 1 };
    expect(one<HTMLElement>(drawHome(), HELD).textContent).toBe('1 service worker copy cleared');
  });

  it('says the copies kept on a site turned off, one as one, and clears them', () => {
    siteWorker.state = { handling: 'kept', addresses: [PROFILE], count: 3, off: true };
    const container = drawHome();

    expect(one<HTMLElement>(container, HELD).textContent).toBe('3 service worker copies kept');
    expect(one<HTMLElement>(container, ACT).textContent).toBe('Clear');
    fireEvent.click(one<HTMLElement>(container, ACT));
    expect(siteWorker.clearCopies).toHaveBeenCalledTimes(1);
    expect(siteWorker.reload).not.toHaveBeenCalled();
    cleanup();

    siteWorker.state = { handling: 'kept', addresses: [PROFILE], count: 1, off: true };
    expect(one<HTMLElement>(drawHome(), HELD).textContent).toBe('1 service worker copy kept');
  });

  it('says what a stopped bypass holds back, by its addresses, and goes past the worker again', () => {
    siteWorker.state = { handling: 'held', addresses: [PROFILE, ORDERS] };
    const container = drawHome();

    expect(one<HTMLElement>(container, HELD).textContent).toBe('2 answered by a service worker');
    expect(one<HTMLElement>(container, ACT).textContent).toBe('Bypass on this tab');
    fireEvent.click(one<HTMLElement>(container, ACT));
    expect(siteWorker.setStopped).toHaveBeenCalledExactlyOnceWith(false);
  });

  it('says a bypassed worker in the line’s own colour, no rule being held back, and stops the bypass', () => {
    siteWorker.state = { handling: 'bypassed', addresses: [PROFILE] };
    const container = drawHome();

    expect(factOf(container, INTERCEPTOR)).toBe('3 rules · 2 apply on this tab · service worker bypassed');
    expect(container.querySelector('.oh-home-fact-held')).toBeNull();
    expect(one<HTMLElement>(container, ACT).textContent).toBe('Stop bypassing');
    fireEvent.click(one<HTMLElement>(container, ACT));
    expect(siteWorker.setStopped).toHaveBeenCalledExactlyOnceWith(true);
  });

  it('says nothing of it until the tab’s count is known, nor where no rule can apply', () => {
    siteWorker.state = { handling: 'made', addresses: [PROFILE], count: 1 };
    page.tabRules = null;
    expect(drawHome().querySelector('.oh-home-act')).toBeNull();
    cleanup();

    page.tabRules = [];
    page.tabUrl = 'chrome://extensions/';
    const ownPage = drawHome();
    expect(factOf(ownPage, INTERCEPTOR)).toBe('3 rules');
    expect(ownPage.querySelector('.oh-home-act')).toBeNull();
    cleanup();

    page.tabUrl = 'https://app.openheaders.io/dashboard';
    page.rules = [];
    const noRules = drawHome();
    expect(factOf(noRules, INTERCEPTOR)).toBe('No rules yet');
    expect(noRules.querySelector('.oh-home-act')).toBeNull();
  });

  it('in a row leaves the count’s line as it is and says it on a line of its own under the row, the act at its end', () => {
    siteWorker.state = { handling: 'made', addresses: [PROFILE], count: 1 };
    const container = drawHome('sidepanel');
    const face = one<HTMLElement>(container, INTERCEPTOR);
    const say = one<HTMLElement>(face, ':scope > .oh-home-card-say');

    expect(one<HTMLElement>(face, '.oh-home-text .oh-home-fact').textContent).toBe('3 rules · 2 apply on this tab');
    expect(face.lastElementChild).toBe(say);
    expect(one<HTMLElement>(say, '.oh-home-fact-held').textContent).toBe('1 answered by a service worker');
    expect(say.lastElementChild).toBe(one<HTMLElement>(say, '.oh-home-act'));
    fireEvent.click(one<HTMLElement>(say, '.oh-home-act'));
    expect(siteWorker.reloadPastWorker).toHaveBeenCalledTimes(1);
    expect(mockOpenWorkspace).not.toHaveBeenCalled();
  });

  it('adds no line to a row while there is nothing to say, and nothing to API Requests either way', () => {
    expect(drawHome('sidepanel').querySelector('.oh-home-card-say')).toBeNull();
    cleanup();

    siteWorker.state = { handling: 'made', addresses: [PROFILE], count: 1 };
    for (const mode of ['popup', 'sidepanel'] as const) {
      const container = drawHome(mode);
      const apiRequests = one<HTMLElement>(container, API_REQUESTS);
      expect(apiRequests.querySelector('.oh-home-act, .oh-home-card-say, .oh-home-fact-held')).toBeNull();
      cleanup();
    }
  });
});

describe('what a press of the home sends', () => {
  it('Open workspace opens the workspace', () => {
    press(drawHome(), '.oh-home-open-workspace');

    expect(mockOpenWorkspace.mock.calls).toEqual([[{ kind: 'open-workspace' }, 'popup']]);
  });

  it("a press on a pillar's face opens its area", () => {
    const container = drawHome();

    press(container, `${INTERCEPTOR} > .oh-home-press`);
    press(container, `${API_REQUESTS} > .oh-home-press`);

    expect(mockOpenWorkspace.mock.calls).toEqual([
      [{ kind: 'open-tool-window', window: 'http-rules' }, 'popup'],
      [{ kind: 'open-tool-window', window: 'api-requests' }, 'popup'],
    ]);
  });

  it('names each way in by its area, for a reader', () => {
    const container = drawHome();

    expect(one<HTMLElement>(container, `${INTERCEPTOR} > .oh-home-press`).getAttribute('aria-label')).toBe(
      'Browser Interceptor',
    );
    expect(one<HTMLElement>(container, `${API_REQUESTS} > .oh-home-press`).getAttribute('aria-label')).toBe(
      'API Requests',
    );
    expect(one<HTMLElement>(container, `${WORKFLOWS} > .oh-home-press`).getAttribute('aria-label')).toBe('Workflows');
  });

  it('a press on the Workflows row opens Workflows', () => {
    press(drawHome(), `${WORKFLOWS} > .oh-home-press`);

    expect(mockOpenWorkspace.mock.calls).toEqual([[{ kind: 'open-tool-window', window: 'workflows' }, 'popup']]);
  });

  it('Add request asks for a new request, and does not also open API Requests', () => {
    press(drawHome(), `${API_REQUESTS} .oh-home-create`);

    expect(mockOpenWorkspace.mock.calls).toEqual([[{ kind: 'create-api-request' }, 'popup']]);
  });

  it('the Workflows plus asks for a new workflow, and does not also open Workflows', () => {
    press(drawHome(), `${WORKFLOWS} .oh-home-create`);

    expect(mockOpenWorkspace.mock.calls).toEqual([[{ kind: 'create-live-workflow' }, 'popup']]);
  });

  it('New rule opens the palette and sends nothing until a rule is picked; a pick asks for that rule', async () => {
    const container = drawHome();

    press(container, `${INTERCEPTOR} .oh-home-create`);
    await waitFor(() => expect(screen.getByPlaceholderText('Search rule types and templates…')).toBeTruthy());
    expect(mockOpenWorkspace).not.toHaveBeenCalled();

    fireEvent.click(one<HTMLElement>(document, '[data-palette-index="0"]'));
    expect(mockOpenWorkspace).toHaveBeenCalledTimes(1);
    const [intent, surface] = mockOpenWorkspace.mock.calls[0];
    expect(intent.kind).toBe('create-rule');
    expect(intent.ruleType).toBeTypeOf('string');
    expect(surface).toBe('popup');
  });

  it('where the host opens no window, Inspect this tab opens the card that says how to reach the panel', async () => {
    const container = drawHome();
    expect(container.querySelector(`${DEVTOOLS} > .oh-home-press`)).toBeNull();

    press(container, '.oh-home-inspect');

    await waitFor(() => expect(screen.getByText('Debug Network')).toBeTruthy());
    expect(mockOpenWorkspace).not.toHaveBeenCalled();
  });

  describe('where the host can open the panel in a window of its own', () => {
    const openWindow = vi.fn<(tabId: number) => Promise<{ ok: boolean }>>();

    function installActiveTab(id: number | null): void {
      const nav: HostNavigation = {
        switchViewMode: () => Promise.resolve({ opened: false }),
        currentWindowId: () => Promise.resolve(undefined),
        activeTabUrl: () => Promise.resolve(undefined),
        openUrl: () => {},
        openShortcutSettings: () => {},
        getActiveTab: () => Promise.resolve(id === null ? null : { id, url: page.tabUrl }),
        observeActiveTabContext: () => () => {},
        inspectedTabId: () => null,
        reloadInspectedTab: () => {},
        getInspectedHar: () => Promise.resolve(null),
        openResource: () => {},
      };
      setHostNavigation(nav);
    }

    beforeEach(() => {
      openWindow.mockReset();
      openWindow.mockResolvedValue({ ok: true });
      registerCapability('inspectorWindow', openWindow);
      // Debug mode's settings are read under the browser's debugging capability.
      registerCapability('cdpInspection', () => true);
      installActiveTab(7);
    });

    afterEach(() => {
      unregisterCapability('inspectorWindow');
      unregisterCapability('cdpInspection');
    });

    const wayOut = async (name: string): Promise<HTMLElement> =>
      within(await findAskCard()).getByRole('button', { name });
    const tick = async (): Promise<void> => {
      fireEvent.click(within(await findAskCard()).getByRole('checkbox', { name: "Don't show again" }));
    };
    const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

    it('with Debug mode on, Inspect this tab opens the window on the tab the person is on, and asks nothing', async () => {
      storeSet('inspection.cdpEnabled', true);
      press(drawHome(), '.oh-home-inspect');

      await waitFor(() => expect(openWindow).toHaveBeenCalledWith(7));
      expect(openWindow).toHaveBeenCalledTimes(1);
      expect(askCardShown()).toBe(false);
      expect(screen.queryByText('Debug Network')).toBeNull();
      expect(mockOpenWorkspace).not.toHaveBeenCalled();
    });

    it('with Debug mode off the press asks first: the window drawn by the banner, and no window opened', async () => {
      press(drawHome(), '.oh-home-inspect');

      const card = await findAskCard();
      expect(card.textContent).toContain('Inspect this tab');
      expect(card.textContent).toContain(
        'With Debug mode on, the window also shows response bodies and the Console, ' +
          'and the browser shows this banner on every tab.',
      );
      expect(card.textContent).not.toContain('Turn on Debug mode?');
      const drawing = within(card).getByTestId('debugging-bar-glyph');
      expect(drawing.textContent).toContain('“Open Headers” started debugging this browser');
      expect(within(drawing).getAllByTestId('debugging-bar-glyph-row')).toHaveLength(3);
      await settle();
      expect(openWindow).not.toHaveBeenCalled();
      expect(storeGet('inspection.cdpEnabled')).toBe(false);
      expect(screen.queryByText('Debug Network')).toBeNull();
    });

    it('Turn on and inspect turns Debug mode on, then opens the window on the tab', async () => {
      const debugModeAtTheOpen: boolean[] = [];
      openWindow.mockImplementation(() => {
        debugModeAtTheOpen.push(storeGet('inspection.cdpEnabled'));
        return Promise.resolve({ ok: true });
      });
      press(drawHome(), '.oh-home-inspect');
      fireEvent.click(await wayOut('Turn on and inspect'));

      await waitFor(() => expect(openWindow).toHaveBeenCalledWith(7));
      expect(openWindow).toHaveBeenCalledTimes(1);
      expect(debugModeAtTheOpen).toEqual([true]);
      expect(storeGet('inspection.cdpAskBeforeEnable')).toBe(true);
      await waitFor(() => expect(askCardShown()).toBe(false));
    });

    it('Inspect without it opens the window and leaves Debug mode off, and its tick is not kept', async () => {
      press(drawHome(), '.oh-home-inspect');
      await tick();
      fireEvent.click(await wayOut('Inspect without it'));

      await waitFor(() => expect(openWindow).toHaveBeenCalledWith(7));
      expect(openWindow).toHaveBeenCalledTimes(1);
      expect(storeGet('inspection.cdpEnabled')).toBe(false);
      expect(storeGet('inspection.cdpAskBeforeEnable')).toBe(true);
      await waitFor(() => expect(askCardShown()).toBe(false));
    });

    it('Cancel opens nothing and leaves Debug mode off', async () => {
      press(drawHome(), '.oh-home-inspect');
      fireEvent.click(await wayOut('Cancel'));

      await waitFor(() => expect(askCardShown()).toBe(false));
      await settle();
      expect(openWindow).not.toHaveBeenCalled();
      expect(storeGet('inspection.cdpEnabled')).toBe(false);
    });

    it('a second press takes the card back and opens nothing', async () => {
      const container = drawHome();
      press(container, '.oh-home-inspect');
      await findAskCard();
      press(container, '.oh-home-inspect');

      await waitFor(() => expect(askCardShown()).toBe(false));
      await settle();
      expect(openWindow).not.toHaveBeenCalled();
    });

    it('the tick with Turn on and inspect stops the question', async () => {
      press(drawHome(), '.oh-home-inspect');
      await tick();
      fireEvent.click(await wayOut('Turn on and inspect'));

      await waitFor(() => expect(openWindow).toHaveBeenCalledTimes(1));
      expect(storeGet('inspection.cdpEnabled')).toBe(true);
      expect(storeGet('inspection.cdpAskBeforeEnable')).toBe(false);
    });

    it('where the question is stopped, the press opens the window and leaves Debug mode off', async () => {
      storeSet('inspection.cdpAskBeforeEnable', false);
      press(drawHome(), '.oh-home-inspect');

      await waitFor(() => expect(openWindow).toHaveBeenCalledWith(7));
      expect(askCardShown()).toBe(false);
      expect(storeGet('inspection.cdpEnabled')).toBe(false);
    });

    it('asks from the side panel’s Inspect too', async () => {
      press(drawHome('sidepanel'), '.oh-home-inspect');

      expect((await findAskCard()).textContent).toContain('Turn on and inspect');
      await settle();
      expect(openWindow).not.toHaveBeenCalled();
    });

    it('the row’s own press opens the card that says how to reach the panel, and no window', async () => {
      press(drawHome(), `${DEVTOOLS} > .oh-home-press`);

      await waitFor(() => expect(screen.getByText('Debug Network')).toBeTruthy());
      expect(openWindow).not.toHaveBeenCalled();
    });

    it('stands beside Open workspace as the home’s second action, on both surfaces', () => {
      for (const mode of ['popup', 'sidepanel'] as const) {
        const container = drawHome(mode);
        const actions = one<HTMLElement>(container, '.oh-home > .oh-home-actions');
        const names = [...actions.querySelectorAll('.oh-home-action-name')].map((name) => name.textContent);

        expect(names).toEqual(['Open workspace', 'Inspect this tab']);
        expect(actions.lastElementChild?.classList.contains('oh-home-inspect')).toBe(true);
        cleanup();
      }
    });

    it('leaves the DevTools panel row no button of its own, and the row says the panel is inside DevTools', () => {
      const container = drawHome();

      expect(container.querySelector(`${DEVTOOLS} .ant-btn`)).toBeNull();
      expect(factOf(container, DEVTOOLS)).toBe('Rules and requests, inside the browser’s DevTools');
    });

    it('on a page that cannot be inspected the action is disabled and its line says why', async () => {
      page.tabUrl = 'chrome://extensions/';
      const button = one<HTMLButtonElement>(drawHome(), '.oh-home-inspect');
      expect(button.disabled).toBe(true);
      expect(one<HTMLElement>(button, '.oh-home-action-hint').textContent).toBe('This page cannot be inspected.');

      fireEvent.click(button);
      await settle();
      expect(openWindow).not.toHaveBeenCalled();
      expect(askCardShown()).toBe(false);
    });

    it('on a page that can be inspected its line says what the window shows', () => {
      const button = one<HTMLButtonElement>(drawHome(), '.oh-home-inspect');

      expect(button.disabled).toBe(false);
      expect(one<HTMLElement>(button, '.oh-home-action-name').textContent).toBe('Inspect this tab');
      expect(one<HTMLElement>(button, '.oh-home-action-hint').textContent).toBe('Every request of this tab, live');
    });

    it('until the tab is known the action stands as it does on a page it can open', () => {
      page.tabUrl = undefined;
      page.tabRules = null;
      const button = one<HTMLButtonElement>(drawHome(), '.oh-home-inspect');

      expect(button.disabled).toBe(false);
      expect(one<HTMLElement>(button, '.oh-home-action-hint').textContent).toBe('Every request of this tab, live');
    });

    it('with no tab to read, a press opens nothing', async () => {
      installActiveTab(null);
      storeSet('inspection.cdpEnabled', true);
      press(drawHome(), '.oh-home-inspect');

      await new Promise((resolve) => setTimeout(resolve, 0));
      expect(openWindow).not.toHaveBeenCalled();
    });
  });

  it('sends as the side panel where it is drawn there', () => {
    const container = drawHome('sidepanel');

    press(container, '.oh-home-open-workspace');
    press(container, `${INTERCEPTOR} > .oh-home-press`);

    expect(mockOpenWorkspace.mock.calls.map(([, surface]) => surface)).toEqual(['sidepanel', 'sidepanel']);
  });
});

describe('the Active switch on the interceptor', () => {
  const theSwitch = (container: HTMLElement): HTMLButtonElement =>
    one<HTMLButtonElement>(container, `${INTERCEPTOR} .oh-home-switch button.ant-switch`);

  it('shows rules running, and a press pauses them all in the setting', () => {
    const container = drawHome();

    expect(theSwitch(container).getAttribute('aria-checked')).toBe('true');
    expect(theSwitch(container).textContent).toContain('Active');
    fireEvent.click(theSwitch(container));

    expect(storeGet('rulesEngine.paused')).toBe(true);
    expect(theSwitch(container).getAttribute('aria-checked')).toBe('false');
    expect(theSwitch(container).textContent).toContain('Paused');
  });

  it('a second press runs them again', () => {
    const container = drawHome();

    fireEvent.click(theSwitch(container));
    fireEvent.click(theSwitch(container));

    expect(storeGet('rulesEngine.paused')).toBe(false);
  });

  it('opens nothing: a press on it is not a press on the card', () => {
    const container = drawHome();

    fireEvent.click(theSwitch(container));

    expect(mockOpenWorkspace).not.toHaveBeenCalled();
  });

  it('is the small one with no words in a row', () => {
    const container = drawHome('sidepanel');

    expect(theSwitch(container).className).toContain('ant-switch-small');
    expect(theSwitch(container).textContent).toBe('');
    expect(theSwitch(container).getAttribute('aria-label')).toBe(
      'Pause all rules (preserves individual rule settings)',
    );
  });
});

describe('the keys of the home', () => {
  it('W opens the workspace, 1 Browser Interceptor, 2 API Requests', () => {
    drawHome();

    key({ key: 'w', code: 'KeyW' });
    key({ key: '1', code: 'Digit1' });
    key({ key: '2', code: 'Digit2' });

    expect(mockOpenWorkspace.mock.calls).toEqual([
      [{ kind: 'open-workspace' }, 'popup'],
      [{ kind: 'open-tool-window', window: 'http-rules' }, 'popup'],
      [{ kind: 'open-tool-window', window: 'api-requests' }, 'popup'],
    ]);
  });

  it('A opens the palette for a new rule', async () => {
    drawHome();

    key({ key: 'a', code: 'KeyA' });

    await waitFor(() => expect(screen.getByPlaceholderText('Search rule types and templates…')).toBeTruthy());
  });

  it('Shift+P pauses every rule, and again runs them', () => {
    drawHome();

    key({ key: 'P', code: 'KeyP', shiftKey: true });
    expect(storeGet('rulesEngine.paused')).toBe(true);
    key({ key: 'P', code: 'KeyP', shiftKey: true });
    expect(storeGet('rulesEngine.paused')).toBe(false);
  });

  it('a bare P pauses nothing', () => {
    drawHome();

    key({ key: 'p', code: 'KeyP' });

    expect(storeGet('rulesEngine.paused')).toBe(false);
  });

  it('is quiet while a field has the focus, and with a modifier held', () => {
    drawHome();
    const field = document.createElement('input');
    document.body.appendChild(field);
    field.focus();

    key({ key: 'w', code: 'KeyW' });
    field.remove();
    key({ key: 'w', code: 'KeyW', metaKey: true });
    key({ key: '1', code: 'Digit1', ctrlKey: true });

    expect(mockOpenWorkspace).not.toHaveBeenCalled();
  });

  it('leaves Tab to the browser, so it moves between the buttons', () => {
    drawHome();

    const notPrevented = fireEvent.keyDown(document, { key: 'Tab', code: 'Tab' });

    expect(notPrevented).toBe(true);
  });

  it('hands the keys back when the home is gone, the keys still listening', () => {
    const shell = (shown: boolean): React.ReactElement => (
      <App>
        <SurfaceProvider mode="popup">
          <KeyboardNavProvider>{shown ? <Home /> : null}</KeyboardNavProvider>
        </SurfaceProvider>
      </App>
    );
    const { rerender } = render(shell(true));
    key({ key: 'w', code: 'KeyW' });
    expect(mockOpenWorkspace).toHaveBeenCalledTimes(1);

    rerender(shell(false));
    key({ key: 'w', code: 'KeyW' });
    key({ key: '1', code: 'Digit1' });

    expect(mockOpenWorkspace).toHaveBeenCalledTimes(1);
  });
});
