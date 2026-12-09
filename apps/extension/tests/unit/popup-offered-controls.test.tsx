/**
 * The popup and the side panel, by what the person may make in the
 * active workspace — the home's cards, the workspace pill and the tour.
 *
 * Pins:
 *   - drawn under no provider, every control is there and works;
 *   - for a read-only member "New rule", "Add request", the plus beside
 *     Workflows, the pill's Import and the tour's migrate are absent;
 *     every way in stays, and so does the Active switch, which is a
 *     setting of this device and moves;
 *   - each control follows its own answer;
 *   - the key for a new rule is quiet where "New rule" is not offered.
 */

import '../helpers/resize-observer';
import '@openheaders/ui/workbench/settings/schema/keyboard-popup';
import '@openheaders/ui/workbench/settings/schema/rules-engine';
import OnboardingTour from '@openheaders/ui/popup/components/OnboardingTour';
import WorkspacePill from '@openheaders/ui/popup/components/WorkspacePill';
import Home from '@openheaders/ui/popup/home/Home';
import { PopupOffersProvider } from '@openheaders/ui/popup/offers/PopupOffersContext';
import type { PopupOffers } from '@openheaders/ui/popup/offers/popup-offers';
import { KeyboardNavProvider } from '@openheaders/ui/popup/shortcuts/KeyboardNavContext';
import { SurfaceProvider } from '@openheaders/ui/shared/surface';
import type { DictStorage, SettingScope } from '@openheaders/ui/workbench/settings/storage/adapter';
import {
  __resetStoreForTests,
  configureSettingsStorage,
  initSettingsStore,
  get as storeGet,
} from '@openheaders/ui/workbench/settings/store';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { App } from 'antd';
import type React from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const { mockOpenWorkspace, pillBody } = vi.hoisted(() => {
  /** What the pill last handed its list for Import; `null` until the list is drawn. */
  const pillBody: { onImport: (() => void) | null | undefined } = { onImport: null };
  return { mockOpenWorkspace: vi.fn(), pillBody };
});

const RULES_VALUE = { rules: [{ uid: 'rule-1' }], pausedUids: new Set<string>(), isStatusLoaded: true };
const REQUESTS_VALUE = { collectionTrees: [], isReady: true };
const WORKFLOWS_VALUE = { workflows: [], isReady: true };
const TAB_RULES = { url: 'https://docs.openheaders.io/', rules: [{ id: 'rule-1', isEnabled: true }] };
const TEAM_WORKSPACE = { id: 'workspace-team', name: 'Team', orgId: 'org-team', icon: undefined, color: undefined };
const WORKSPACES_VALUE = {
  workspaces: [TEAM_WORKSPACE],
  activeWorkspaceId: TEAM_WORKSPACE.id,
  activeWorkspace: TEAM_WORKSPACE,
  setActiveWorkspace: () => {},
};

vi.mock('@openheaders/ui/shared/hooks/readers/useRules', () => ({ useRules: () => RULES_VALUE }));
vi.mock('@openheaders/ui/shared/hooks/readers/useRequests', () => ({ useRequests: () => REQUESTS_VALUE }));
vi.mock('@openheaders/ui/shared/hooks/readers/useLiveWorkflows', () => ({ useLiveWorkflows: () => WORKFLOWS_VALUE }));
vi.mock('@openheaders/ui/popup/home/useTabRules', () => ({ useTabRules: () => TAB_RULES }));
vi.mock('@openheaders/ui/shared/hooks/readers/useWorkspaces', () => ({ useWorkspaces: () => WORKSPACES_VALUE }));
vi.mock('@openheaders/ui/shared/hooks/useIdentitySnapshot', () => ({ useIdentitySnapshot: () => null }));
vi.mock('@openheaders/ui/shared/workspace-intent', () => ({ openWorkspace: mockOpenWorkspace }));
// The pill's list is the shared one; its stand-in keeps what the pill hands it for Import.
vi.mock('@openheaders/ui/shared/workspace-dropdown/WorkspaceDropdownBody', () => ({
  WorkspaceDropdownBody: ({ onImport }: { onImport?: () => void }) => {
    pillBody.onImport = onImport;
    return null;
  },
}));

class NoopDictStorage implements DictStorage {
  async load(_scope: SettingScope): Promise<Record<string, unknown>> {
    return {};
  }
  async save(): Promise<void> {}
  subscribe(): () => void {
    return () => {};
  }
}

const NOTHING: PopupOffers = { newRule: false, newRequest: false, newWorkflow: false, importDoor: false };
const NEW_RULE_ALONE: PopupOffers = { ...NOTHING, newRule: true };
const NEW_REQUEST_ALONE: PopupOffers = { ...NOTHING, newRequest: true };
const NEW_WORKFLOW_ALONE: PopupOffers = { ...NOTHING, newWorkflow: true };
const IMPORT_ALONE: PopupOffers = { ...NOTHING, importDoor: true };

/** Draw a part of the popup as the surface draws it, under the answers handed, or under none. */
function draw(part: React.ReactNode, offers?: PopupOffers): HTMLElement {
  const { container } = render(
    <App>
      <SurfaceProvider mode="popup">
        <KeyboardNavProvider>
          {offers ? <PopupOffersProvider offers={offers}>{part}</PopupOffersProvider> : part}
        </KeyboardNavProvider>
      </SurfaceProvider>
    </App>,
  );
  return container;
}

const home = (offers?: PopupOffers): HTMLElement => draw(<Home />, offers);

const INTERCEPTOR = '[data-pillar="interceptor"] .oh-home-card-face';
const API_REQUESTS = '[data-pillar="api-requests"] .oh-home-card-face';
const WORKFLOWS = '[data-companion="workflows"]';

const count = (container: HTMLElement, selector: string): number => container.querySelectorAll(selector).length;
const newRule = (container: HTMLElement): number => count(container, `${INTERCEPTOR} .oh-home-create`);
const newRequest = (container: HTMLElement): number => count(container, `${API_REQUESTS} .oh-home-create`);
const newWorkflow = (container: HTMLElement): number => count(container, `${WORKFLOWS} .oh-home-create`);
const palette = (): HTMLElement | null => screen.queryByPlaceholderText('Search rule types and templates…');

function the(container: HTMLElement, selector: string): HTMLElement {
  const found = container.querySelectorAll<HTMLElement>(selector);
  if (found.length !== 1) throw new Error(`${found.length} × ${selector}, not one`);
  return found[0];
}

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
  mockOpenWorkspace.mockReset();
  mockOpenWorkspace.mockResolvedValue({ ok: true, tabId: 1, path: '' });
  pillBody.onImport = null;
  __resetStoreForTests();
  configureSettingsStorage(new NoopDictStorage());
  await initSettingsStore();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  __resetStoreForTests();
});

describe('the home, by what may be made', () => {
  it('drawn under no provider has "New rule", "Add request" and the plus beside Workflows, and the key for a rule', async () => {
    const container = home();

    expect(newRule(container)).toBe(1);
    expect(newRequest(container)).toBe(1);
    expect(newWorkflow(container)).toBe(1);

    fireEvent.keyDown(document, { key: 'a', code: 'KeyA' });
    await waitFor(() => expect(palette()).toBeTruthy());
  });

  it('a read-only member has no "New rule", no "Add request" and no plus beside Workflows', () => {
    const container = home(NOTHING);

    expect(newRule(container)).toBe(0);
    expect(newRequest(container)).toBe(0);
    expect(newWorkflow(container)).toBe(0);
    expect(count(container, '.oh-home-create')).toBe(0);
  });

  it('a read-only member keeps every way in: the workspace, both pillars, Workflows and Inspect', () => {
    const container = home(NOTHING);

    fireEvent.click(the(container, '.oh-home-open-workspace'));
    fireEvent.click(the(container, `${INTERCEPTOR} > .oh-home-press`));
    fireEvent.click(the(container, `${API_REQUESTS} > .oh-home-press`));
    fireEvent.click(the(container, `${WORKFLOWS} > .oh-home-press`));

    expect(mockOpenWorkspace.mock.calls.map(([intent]) => intent)).toEqual([
      { kind: 'open-workspace' },
      { kind: 'open-tool-window', window: 'http-rules' },
      { kind: 'open-tool-window', window: 'api-requests' },
      { kind: 'open-tool-window', window: 'workflows' },
    ]);
    expect(the(container, '.oh-home-inspect').textContent).toBe('Inspect this tab');
  });

  it('a read-only member keeps the Active switch, which moves: it is a setting of this device', () => {
    const container = home(NOTHING);
    const active = the(container, '.oh-home-switch button.ant-switch');

    expect(active.hasAttribute('disabled')).toBe(false);
    fireEvent.click(active);

    expect(storeGet('rulesEngine.paused')).toBe(true);
  });

  it('for a read-only member the key for a new rule is quiet — not taken at all — and the keys that open still open', () => {
    home(NOTHING);

    const leftAlone = fireEvent.keyDown(document, { key: 'a', code: 'KeyA' });
    const taken = !fireEvent.keyDown(document, { key: 'w', code: 'KeyW' });

    expect(leftAlone).toBe(true);
    expect(taken).toBe(true);
    expect(palette()).toBeNull();
    expect(mockOpenWorkspace.mock.calls).toEqual([[{ kind: 'open-workspace' }, 'popup']]);
  });

  it('who may only make a rule has "New rule" and its key, and neither other side action', async () => {
    const container = home(NEW_RULE_ALONE);

    expect(newRule(container)).toBe(1);
    expect(newRequest(container)).toBe(0);
    expect(newWorkflow(container)).toBe(0);

    fireEvent.keyDown(document, { key: 'a', code: 'KeyA' });
    await waitFor(() => expect(palette()).toBeTruthy());
  });

  it('who may only make a request has "Add request" alone, and no key for a rule', () => {
    const container = home(NEW_REQUEST_ALONE);

    expect(newRule(container)).toBe(0);
    expect(newRequest(container)).toBe(1);
    expect(newWorkflow(container)).toBe(0);

    expect(fireEvent.keyDown(document, { key: 'a', code: 'KeyA' })).toBe(true);
    expect(palette()).toBeNull();
  });

  it('who may only make a workflow has the plus beside Workflows alone', () => {
    const container = home(NEW_WORKFLOW_ALONE);

    expect(newRule(container)).toBe(0);
    expect(newRequest(container)).toBe(0);
    expect(newWorkflow(container)).toBe(1);
  });

  it('who may only import is offered nothing on the home', () => {
    expect(count(home(IMPORT_ALONE), '.oh-home-create')).toBe(0);
  });
});

describe("the workspace pill's list, by whether an import is offered", () => {
  async function openList(offers?: PopupOffers): Promise<void> {
    draw(<WorkspacePill />, offers);
    fireEvent.click(screen.getByText('Team'));
    await waitFor(() => expect(pillBody.onImport).not.toBeNull());
  }

  it('drawn under no provider hands the list its Import, which opens the import of the workbench', async () => {
    await openList();

    expect(pillBody.onImport).toBeTypeOf('function');
    pillBody.onImport?.();
    expect(mockOpenWorkspace).toHaveBeenCalledWith({ kind: 'open-import-modal' }, 'popup');
  });

  it('for a read-only member the list is handed no Import', async () => {
    await openList(NOTHING);

    expect(pillBody.onImport).toBeUndefined();
  });

  it('who may import is handed it, whatever else they may not do', async () => {
    await openList(IMPORT_ALONE);

    expect(pillBody.onImport).toBeTypeOf('function');
  });
});

describe("the tour's welcome step, by whether an import is offered", () => {
  function openTour(offers?: PopupOffers): void {
    draw(<OnboardingTour open onClose={() => {}} />, offers);
    expect(screen.getByText('Welcome to Open Headers')).toBeTruthy();
  }
  const migrate = (): HTMLElement | null => screen.queryByText('Migrate from another tool');

  it('drawn under no provider invites to migrate, and the button opens Migrate in the workbench', () => {
    openTour();

    const button = migrate();
    if (!button) throw new Error('the migrate button is not drawn');
    fireEvent.click(button);
    expect(mockOpenWorkspace).toHaveBeenCalledWith({ kind: 'open-migrate-modal' }, 'popup');
  });

  it('for a read-only member the step has no invitation to migrate', () => {
    openTour(NOTHING);

    expect(migrate()).toBeNull();
    expect(screen.queryByText(/Switching from/)).toBeNull();
  });

  it('who may import is invited', () => {
    openTour(IMPORT_ALONE);

    expect(migrate()).toBeTruthy();
  });
});
