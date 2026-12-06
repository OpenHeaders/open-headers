/**
 * The popup and the side panel, by what the person may write to the
 * active workspace — the three tables, the workspace pill and the tour.
 *
 * Pins:
 *   - drawn under no provider, every control is there and works;
 *   - for a read-only member a rule's switch and a group's switch stay
 *     and cannot be moved, the bin, "Add Rule", the pill's Import and
 *     the tour's migrate are absent, and Edit stays;
 *   - each control follows its own answer;
 *   - a key is quiet where its control is not offered.
 */

import '../helpers/resize-observer';
import '@openheaders/ui/workbench/settings/schema/keyboard-popup';
import '@openheaders/ui/workbench/settings/schema/rules-engine';
import type { ActionDetail } from '@openheaders/core/utils';
import CollectionManager from '@openheaders/ui/popup/components/CollectionManager';
import type { CollectionTreeRecord } from '@openheaders/ui/popup/components/collection-tree-records';
import OnboardingTour from '@openheaders/ui/popup/components/OnboardingTour';
import RulesTable from '@openheaders/ui/popup/components/RulesTable';
import type { TableRecord as RuleRow } from '@openheaders/ui/popup/components/rules-table-records';
import ThisPageRules from '@openheaders/ui/popup/components/ThisPageRules';
import type { TableRecord as ThisPageRow } from '@openheaders/ui/popup/components/this-page-rules/types';
import WorkspacePill from '@openheaders/ui/popup/components/WorkspacePill';
import { PopupOffersProvider } from '@openheaders/ui/popup/offers/PopupOffersContext';
import type { PopupOffers } from '@openheaders/ui/popup/offers/popup-offers';
import { SurfaceProvider } from '@openheaders/ui/shared/surface';
import type { RowActions } from '@openheaders/ui/shared/table-shared';
import type { DictStorage, SettingScope } from '@openheaders/ui/workbench/settings/storage/adapter';
import {
  __resetStoreForTests,
  configureSettingsStorage,
  initSettingsStore,
} from '@openheaders/ui/workbench/settings/store';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { App } from 'antd';
import type React from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const { mockToggleRule, mockDeleteRule, mockTogglePause, mockOpenWorkspace, pillBody } = vi.hoisted(() => {
  /** What the pill last handed its list for Import; `null` until the list is drawn. */
  const pillBody: { onImport: (() => void) | null | undefined } = { onImport: null };
  return {
    mockToggleRule: vi.fn(),
    mockDeleteRule: vi.fn(),
    mockTogglePause: vi.fn(),
    mockOpenWorkspace: vi.fn(),
    pillBody,
  };
});

const ACTION: ActionDetail = {
  ruleType: 'header',
  direction: 'request',
  operation: 'override',
  label: 'X-Team',
  value: 'docs',
  tooltip: 'X-Team: docs',
};

const RULE_ROWS: RuleRow[] = [
  {
    key: 'rule-1',
    id: 'rule-1',
    name: 'Team header',
    path: 'Team/rule-1',
    ruleType: 'header',
    actionDetail: ACTION,
    domains: [],
    conditions: [],
    isEnabled: true,
    isComplete: true,
    isDraft: false,
    isPaused: false,
    statusRank: 0,
  },
];

const TREE_ROWS: CollectionTreeRecord[] = [
  {
    key: 'collection-1',
    uid: 'collection-1',
    path: 'Team',
    name: 'Team',
    nodeType: 'collection',
    ruleCount: 1,
    enabledCount: 1,
    effectivelyPaused: false,
    hasOwnMarker: false,
    children: [
      {
        key: 'rule-1',
        uid: 'rule-1',
        path: 'Team/rule-1',
        name: 'Team header',
        nodeType: 'rule',
        ruleType: 'header',
        actionDetail: ACTION,
        conditions: [],
        isEnabled: true,
        isComplete: true,
        isDraft: false,
        effectivelyPaused: false,
        hasOwnMarker: false,
      },
    ],
  },
];

const THIS_PAGE_ROWS: ThisPageRow[] = [
  {
    key: 'rule-1',
    id: 'rule-1',
    name: 'Team header',
    ruleType: 'header',
    summary: 'X-Team: docs',
    isEnabled: true,
    verdict: 'page',
    statusRank: 0,
    verdictRank: 0,
    fireCount: 0,
    records: [],
    dominantEvidence: 'none',
    shadowedCount: 0,
  },
];

const RULES_VALUE = {
  rules: [],
  activeWorkspaceId: 'workspace-team',
  uiState: {},
  updateUiState: () => {},
  pausedUids: new Set<string>(),
  localCollectionTrees: [],
  pauseMarkers: {},
  togglePause: mockTogglePause,
};
const MUTATOR = { toggleRule: mockToggleRule, deleteRule: mockDeleteRule };
const KEYBOARD_NAV = {
  setFocusedRowIndex: () => {},
  expandedRowKey: null,
  nestedFocusIndex: -1,
  setNestedRowCount: () => {},
  toggleExpandedRow: () => {},
  setNestedFocusIndex: () => {},
  setIsTourOpen: () => {},
};
const THIS_PAGE_DATA = {
  currentTab: { id: 1, url: 'https://docs.openheaders.io/', domain: 'docs.openheaders.io', title: 'Docs' },
  activeRules: [],
  setActiveRules: () => {},
  loading: false,
  snapshot: null,
};
const THIS_PAGE_BUILT = {
  recordsByRuleId: new Map(),
  recordsFor: () => [],
  uniqueRequestCount: 0,
  urlMatchCountMap: new Map(),
  sortedFilteredRules: [],
  dataSource: THIS_PAGE_ROWS,
  activeCount: 1,
  verdictCounts: {},
};
const TEAM_WORKSPACE = { id: 'workspace-team', name: 'Team', orgId: 'org-team', icon: undefined, color: undefined };
const WORKSPACES_VALUE = {
  workspaces: [TEAM_WORKSPACE],
  activeWorkspaceId: TEAM_WORKSPACE.id,
  activeWorkspace: TEAM_WORKSPACE,
  setActiveWorkspace: () => {},
};

vi.mock('@openheaders/ui/shared/hooks/readers/useRules', () => ({ useRules: () => RULES_VALUE }));
vi.mock('@openheaders/ui/shared/hooks/mutators/useRuleMutator', () => ({ useRuleMutator: () => MUTATOR }));
vi.mock('@openheaders/ui/shared/hooks/variables/useVariableResolver', () => ({ useVariableResolver: () => null }));
vi.mock('@openheaders/ui/shared/hooks/readers/useWorkspaces', () => ({ useWorkspaces: () => WORKSPACES_VALUE }));
vi.mock('@openheaders/ui/shared/hooks/useIdentitySnapshot', () => ({ useIdentitySnapshot: () => null }));
vi.mock('@openheaders/ui/shared/workspace-intent', () => ({ openWorkspace: mockOpenWorkspace }));
vi.mock('@openheaders/ui/popup/shortcuts/KeyboardNavContext', () => ({ useKeyboardNav: () => KEYBOARD_NAV }));
vi.mock('@openheaders/ui/popup/components/rules-table-records', () => ({ rulesToRecords: () => RULE_ROWS }));
vi.mock('@openheaders/ui/popup/components/collection-tree-records', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@openheaders/ui/popup/components/collection-tree-records')>()),
  collectionTreesToRecords: () => TREE_ROWS,
}));
vi.mock('@openheaders/ui/popup/components/this-page-rules/useThisPageRulesData', () => ({
  useThisPageRulesData: () => THIS_PAGE_DATA,
}));
vi.mock('@openheaders/ui/popup/components/this-page-rules/rows', () => ({ buildThisPageRows: () => THIS_PAGE_BUILT }));
vi.mock('@openheaders/ui/popup/components/this-page-rules/ThisPageToolbar', () => ({ default: () => null }));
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

const NOTHING: PopupOffers = {
  rule: { add: false, switchOnOff: false, remove: false },
  pauseRuleTree: false,
  importDoor: false,
};
const SWITCH_ALONE: PopupOffers = { ...NOTHING, rule: { ...NOTHING.rule, switchOnOff: true } };
const REMOVE_ALONE: PopupOffers = { ...NOTHING, rule: { ...NOTHING.rule, remove: true } };
const ADD_ALONE: PopupOffers = { ...NOTHING, rule: { ...NOTHING.rule, add: true } };
const PAUSE_ALONE: PopupOffers = { ...NOTHING, pauseRuleTree: true };
const IMPORT_ALONE: PopupOffers = { ...NOTHING, importDoor: true };

interface Drawn {
  container: HTMLElement;
  /** What the table handed the keys, as it last stood. */
  keys: () => RowActions;
}

function draw(
  table: (onRowActionsChange: (actions: RowActions) => void) => React.ReactNode,
  offers?: PopupOffers,
): Drawn {
  let handed: RowActions = {};
  const drawn = table((actions) => {
    handed = actions;
  });
  const { container } = render(
    <App>
      <SurfaceProvider mode="popup">
        {offers ? <PopupOffersProvider offers={offers}>{drawn}</PopupOffersProvider> : drawn}
      </SurfaceProvider>
    </App>,
  );
  return { container, keys: () => handed };
}

const allRules = (offers?: PopupOffers): Drawn =>
  draw((onRowActionsChange) => <RulesTable onRowActionsChange={onRowActionsChange} />, offers);
const thisPage = (offers?: PopupOffers): Drawn =>
  draw((onRowActionsChange) => <ThisPageRules onRowActionsChange={onRowActionsChange} />, offers);
const collections = (offers?: PopupOffers): Drawn =>
  draw((onRowActionsChange) => <CollectionManager onRowActionsChange={onRowActionsChange} />, offers);

// Each read by its class or its text: a lookup by role costs seconds here.
function switches(container: HTMLElement): HTMLButtonElement[] {
  return [...container.querySelectorAll<HTMLButtonElement>('button.ant-switch')];
}
const bins = (container: HTMLElement): number => container.querySelectorAll('.anticon-delete').length;
const pencils = (container: HTMLElement): number => container.querySelectorAll('.anticon-edit').length;
const addRule = (): HTMLElement | null => screen.queryByText('Add Rule');

function theOneSwitch(container: HTMLElement): HTMLButtonElement {
  const found = switches(container);
  if (found.length !== 1) throw new Error(`${found.length} switches are drawn, not one`);
  return found[0];
}

// The tables read the width's breakpoints, which jsdom does not answer.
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
  mockToggleRule.mockReset();
  mockToggleRule.mockResolvedValue({ ok: true });
  mockDeleteRule.mockReset();
  mockDeleteRule.mockResolvedValue({ ok: true });
  mockTogglePause.mockReset();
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

describe('the All Rules table, by what may be written', () => {
  it('drawn under no provider has "Add Rule", a switch that moves, Edit and the bin, and every key', () => {
    const { container, keys } = allRules();

    expect(addRule()).toBeTruthy();
    expect(theOneSwitch(container).disabled).toBe(false);
    expect(pencils(container)).toBe(1);
    expect(bins(container)).toBe(1);
    expect(keys().onToggleRow).toBeTypeOf('function');
    expect(keys().onDeleteRow).toBeTypeOf('function');
    expect(keys().onAddRule).toBeTypeOf('function');
  });

  it('a read-only member keeps the switch, which shows the rule on and cannot be moved, and Edit', () => {
    const { container, keys } = allRules(NOTHING);
    const ruleSwitch = theOneSwitch(container);

    expect(ruleSwitch.disabled).toBe(true);
    expect(ruleSwitch.getAttribute('aria-checked')).toBe('true');
    expect(pencils(container)).toBe(1);
    expect(keys().onEditRow).toBeTypeOf('function');
    expect(keys().onCopyRow).toBeTypeOf('function');

    fireEvent.click(ruleSwitch);
    expect(mockToggleRule).not.toHaveBeenCalled();
  });

  it('a read-only member has no "Add Rule", no bin, and no key for the switch, the bin or a new rule', () => {
    const { container, keys } = allRules(NOTHING);

    expect(addRule()).toBeNull();
    expect(bins(container)).toBe(0);
    expect(keys().onToggleRow).toBeUndefined();
    expect(keys().onDeleteRow).toBeUndefined();
    expect(keys().onAddRule).toBeUndefined();
  });

  it('who may only switch a rule moves the switch, by press and by key, and has nothing else', async () => {
    const { container, keys } = allRules(SWITCH_ALONE);

    fireEvent.click(theOneSwitch(container));
    await waitFor(() => expect(mockToggleRule).toHaveBeenCalledWith('rule-1', false));
    expect(keys().onToggleRow).toBeTypeOf('function');
    expect(bins(container)).toBe(0);
    expect(keys().onDeleteRow).toBeUndefined();
    expect(addRule()).toBeNull();
    expect(keys().onAddRule).toBeUndefined();
  });

  it('who may only remove a rule has the bin and its key, a switch that cannot be moved, no "Add Rule"', () => {
    const { container, keys } = allRules(REMOVE_ALONE);

    expect(bins(container)).toBe(1);
    expect(keys().onDeleteRow).toBeTypeOf('function');
    expect(theOneSwitch(container).disabled).toBe(true);
    expect(keys().onToggleRow).toBeUndefined();
    expect(addRule()).toBeNull();
  });

  it('who may only make a rule has "Add Rule" and its key, no bin, a switch that cannot be moved', () => {
    const { container, keys } = allRules(ADD_ALONE);

    expect(addRule()).toBeTruthy();
    expect(keys().onAddRule).toBeTypeOf('function');
    expect(bins(container)).toBe(0);
    expect(theOneSwitch(container).disabled).toBe(true);
  });
});

describe('the This Page table, by what may be written', () => {
  it('drawn under no provider has a switch that moves, Edit and the bin, and both keys', async () => {
    const { container, keys } = thisPage();

    expect(pencils(container)).toBe(1);
    expect(bins(container)).toBe(1);
    expect(keys().onToggleRow).toBeTypeOf('function');
    expect(keys().onDeleteRow).toBeTypeOf('function');

    fireEvent.click(theOneSwitch(container));
    await waitFor(() => expect(mockToggleRule).toHaveBeenCalledWith('rule-1', false));
  });

  it('a read-only member keeps the switch, which cannot be moved, and Edit; no bin, no key for either', () => {
    const { container, keys } = thisPage(NOTHING);
    const ruleSwitch = theOneSwitch(container);

    expect(ruleSwitch.disabled).toBe(true);
    expect(ruleSwitch.getAttribute('aria-checked')).toBe('true');
    expect(pencils(container)).toBe(1);
    expect(bins(container)).toBe(0);
    expect(keys().onToggleRow).toBeUndefined();
    expect(keys().onDeleteRow).toBeUndefined();
    expect(keys().onEditRow).toBeTypeOf('function');

    fireEvent.click(ruleSwitch);
    expect(mockToggleRule).not.toHaveBeenCalled();
  });

  it('the switch and the bin each follow their own answer', () => {
    const switching = thisPage(SWITCH_ALONE);
    expect(theOneSwitch(switching.container).disabled).toBe(false);
    expect(bins(switching.container)).toBe(0);
    expect(switching.keys().onToggleRow).toBeTypeOf('function');
    expect(switching.keys().onDeleteRow).toBeUndefined();
    cleanup();

    const removing = thisPage(REMOVE_ALONE);
    expect(theOneSwitch(removing.container).disabled).toBe(true);
    expect(bins(removing.container)).toBe(1);
    expect(removing.keys().onToggleRow).toBeUndefined();
    expect(removing.keys().onDeleteRow).toBeTypeOf('function');
  });
});

describe('the collection manager, by what may be written', () => {
  /** The collection's switch first, then its rule's. */
  function bothSwitches(container: HTMLElement): { group: HTMLButtonElement; rule: HTMLButtonElement } {
    const found = switches(container);
    if (found.length !== 2) throw new Error(`${found.length} switches are drawn, not two`);
    return { group: found[0], rule: found[1] };
  }

  it('drawn under no provider both switches move, by press and by key', async () => {
    const { container, keys } = collections();
    const { group, rule } = bothSwitches(container);

    expect(group.disabled).toBe(false);
    expect(rule.disabled).toBe(false);
    expect(keys().onPauseRow).toBeTypeOf('function');

    fireEvent.click(group);
    expect(mockTogglePause).toHaveBeenCalledWith({ type: 'collection', uid: 'collection-1', path: 'Team' });
    keys().onToggleRow?.(1);
    await waitFor(() => expect(mockToggleRule).toHaveBeenCalledWith('rule-1', false));
  });

  it('a read-only member keeps both switches, which show their state and cannot be moved', () => {
    const { container } = collections(NOTHING);
    const { group, rule } = bothSwitches(container);

    expect(group.disabled).toBe(true);
    expect(group.getAttribute('aria-checked')).toBe('true');
    expect(screen.getByText('Active')).toBeTruthy();
    expect(rule.disabled).toBe(true);
    expect(rule.getAttribute('aria-checked')).toBe('true');

    fireEvent.click(group);
    fireEvent.click(rule);
    expect(mockTogglePause).not.toHaveBeenCalled();
    expect(mockToggleRule).not.toHaveBeenCalled();
  });

  it('for a read-only member the toggle key is quiet on both rows and the pause key is not handed', () => {
    const { keys } = collections(NOTHING);

    keys().onToggleRow?.(0);
    keys().onToggleRow?.(1);

    expect(mockTogglePause).not.toHaveBeenCalled();
    expect(mockToggleRule).not.toHaveBeenCalled();
    expect(keys().onPauseRow).toBeUndefined();
  });

  it("who may only pause moves the collection's switch and not the rule's, by press and by key", () => {
    const { container, keys } = collections(PAUSE_ALONE);
    const { group, rule } = bothSwitches(container);

    expect(group.disabled).toBe(false);
    expect(rule.disabled).toBe(true);
    expect(keys().onPauseRow).toBeTypeOf('function');

    keys().onToggleRow?.(1);
    expect(mockToggleRule).not.toHaveBeenCalled();
    keys().onToggleRow?.(0);
    expect(mockTogglePause).toHaveBeenCalledTimes(1);
  });

  it("who may only switch a rule moves the rule's switch and not the collection's, by press and by key", async () => {
    const { container, keys } = collections(SWITCH_ALONE);
    const { group, rule } = bothSwitches(container);

    expect(group.disabled).toBe(true);
    expect(rule.disabled).toBe(false);
    expect(keys().onPauseRow).toBeUndefined();

    keys().onToggleRow?.(0);
    expect(mockTogglePause).not.toHaveBeenCalled();
    keys().onToggleRow?.(1);
    await waitFor(() => expect(mockToggleRule).toHaveBeenCalledWith('rule-1', false));
  });
});

describe("the workspace pill's list, by whether an import is offered", () => {
  async function openList(offers?: PopupOffers): Promise<void> {
    const pill = <WorkspacePill />;
    render(
      <SurfaceProvider mode="popup">
        {offers ? <PopupOffersProvider offers={offers}>{pill}</PopupOffersProvider> : pill}
      </SurfaceProvider>,
    );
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
    const tour = <OnboardingTour open onClose={() => {}} />;
    render(
      <SurfaceProvider mode="popup">
        {offers ? <PopupOffersProvider offers={offers}>{tour}</PopupOffersProvider> : tour}
      </SurfaceProvider>,
    );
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
