/**
 * RuleOverview — the Overview of a rule collection and of a rule
 * folder. Pins:
 *   - the list is the container's own level: a folder with the rules
 *     inside it, a rule with the sidebar's mark, its match and — when it
 *     does not run — the sidebar's word for why;
 *   - a rule's state is the effective one: a paused folder's rules read
 *     paused, an unresolved rule reads unresolved;
 *   - a search reads names and matches at any depth and a row says which
 *     folder it lives in; a status and a type narrow together; Clear
 *     brings the level back;
 *   - Pause is set on the container shown, and a paused one offers
 *     Resume;
 *   - a collection offers its Variables, a folder does not.
 */

import type { BlockRule, CollectionTree, HeaderRule, Rule } from '@openheaders/core/types';
import { RuleContext, type RuleContextValue } from '@openheaders/ui/context';
import RuleOverview from '@openheaders/ui/workbench/components/overviews/RuleOverview';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

window.matchMedia = ((query: string) => ({
  matches: false,
  media: query,
  onchange: null,
  addListener: () => undefined,
  removeListener: () => undefined,
  addEventListener: () => undefined,
  removeEventListener: () => undefined,
  dispatchEvent: () => false,
})) as typeof window.matchMedia;

// The list reads its own height through a ResizeObserver; jsdom has none, and lays nothing out.
beforeAll(() => {
  class ResizeObserverStub implements ResizeObserver {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
  }
  const scope = globalThis as unknown as { ResizeObserver?: typeof ResizeObserver };
  if (typeof scope.ResizeObserver === 'undefined') {
    scope.ResizeObserver = ResizeObserverStub as unknown as typeof ResizeObserver;
  }
});

afterEach(cleanup);

function headerRule(uid: string, name: string, domain: string, overrides: Partial<HeaderRule> = {}): HeaderRule {
  return {
    schemaVersion: 5,
    uid,
    path: `rules/staging-col00001/${uid}`,
    name,
    type: 'header',
    enabled: true,
    published: true,
    conditions: [{ uid: 'cnd00001', type: 'request-domains', values: [domain] }],
    action: {
      requestHeaders: [{ uid: 'hmd00001', operation: 'override', headerName: 'X-Tenant', value: 'acme' }],
      responseHeaders: [],
    },
    ...overrides,
  };
}

function blockRule(uid: string, name: string, domain: string): BlockRule {
  return {
    schemaVersion: 5,
    uid,
    path: `rules/staging-col00001/${uid}`,
    name,
    type: 'block',
    enabled: true,
    published: true,
    conditions: [
      { uid: 'cnd00001', type: 'request-domains', values: [domain] },
      { uid: 'cnd00002', type: 'resource-types', values: ['font'] },
    ],
    action: {},
  };
}

const RULES: Rule[] = [
  headerRule('rultoken', 'Bearer token', 'api.openheaders.io'),
  headerRule('rultenan', 'Tenant header', 'api.openheaders.io'),
  headerRule('rulcooki', 'Strip the cookie', 'www.openheaders.io', { enabled: false }),
  blockRule('rulfonts', 'Block the font CDN', 'fonts.openheaders.io'),
  headerRule('rullagg1', 'Lag on search', 'search.openheaders.io'),
];

const COLLECTION_TREE: CollectionTree = {
  schemaVersion: 5,
  uid: 'col00001',
  path: 'rules/staging-col00001',
  name: 'Staging overrides',
  description: 'What the team runs against staging.',
  variables: [],
  pinnedEnvironmentIds: [],
  defaultEnvironmentId: null,
  tree: [
    {
      type: 'folder',
      uid: 'fldchaos',
      name: 'Chaos',
      path: 'rules/staging-col00001/chaos',
      children: [
        {
          type: 'rule',
          uid: 'rulfonts',
          name: 'Block the font CDN',
          path: 'rules/staging-col00001/chaos/rulfonts',
          ruleType: 'block',
          enabled: true,
        },
        {
          type: 'rule',
          uid: 'rullagg1',
          name: 'Lag on search',
          path: 'rules/staging-col00001/chaos/rullagg1',
          ruleType: 'header',
          enabled: true,
        },
      ],
    },
    {
      type: 'rule',
      uid: 'rultoken',
      name: 'Bearer token',
      path: 'rules/staging-col00001/rultoken',
      ruleType: 'header',
      enabled: true,
    },
    {
      type: 'rule',
      uid: 'rultenan',
      name: 'Tenant header',
      path: 'rules/staging-col00001/rultenan',
      ruleType: 'header',
      enabled: true,
    },
    {
      type: 'rule',
      uid: 'rulcooki',
      name: 'Strip the cookie',
      path: 'rules/staging-col00001/rulcooki',
      ruleType: 'header',
      enabled: false,
    },
  ],
};

const EMPTY_TREE: CollectionTree = { ...COLLECTION_TREE, uid: 'col00002', name: 'Empty', tree: [] };

function makeRulesValue(overrides: Partial<RuleContextValue> = {}): RuleContextValue {
  return {
    rules: RULES,
    activeWorkspaceId: 'ws000001',
    isConnected: false,
    isStatusLoaded: true,
    uiState: { tableState: { searchText: '', sortMode: 'status', filteredInfo: {}, sortedInfo: {} } },
    pauseMarkers: new Map([['fldchaos', 'paused']]),
    // The folder's own pause, resolved over the tree: the folder and the rules under it.
    pausedUids: new Set(['fldchaos', 'rulfonts', 'rullagg1']),
    togglePause: vi.fn(),
    clearPauseOverride: vi.fn(),
    clearNestedPauseOverrides: vi.fn(),
    refreshRules: vi.fn(),
    updateUiState: vi.fn(),
    localCollections: [],
    localCollectionTrees: [COLLECTION_TREE, EMPTY_TREE],
    updateLocalRule: vi.fn(async () => false),
    deleteLocalRule: vi.fn(async () => false),
    createLocalCollection: vi.fn(async () => null),
    renameLocalCollection: vi.fn(async () => false),
    deleteLocalCollection: vi.fn(async () => false),
    createLocalFolder: vi.fn(async () => null),
    renameLocalFolder: vi.fn(async () => false),
    deleteLocalFolder: vi.fn(async () => false),
    templates: [],
    templateCollections: [],
    templateCollectionTrees: [],
    createTemplate: vi.fn(async () => null),
    updateTemplate: vi.fn(async () => false),
    deleteTemplate: vi.fn(async () => false),
    createTemplateCollection: vi.fn(async () => null),
    renameTemplateCollection: vi.fn(async () => false),
    deleteTemplateCollection: vi.fn(async () => false),
    createTemplateFolder: vi.fn(async () => null),
    renameTemplateFolder: vi.fn(async () => false),
    deleteTemplateFolder: vi.fn(async () => false),
    ...overrides,
  };
}

function renderOverview(kind: 'collection' | 'folder', uid: string, overrides: Partial<RuleContextValue> = {}) {
  const value = makeRulesValue(overrides);
  const opened = {
    onSelectRule: vi.fn(),
    onCreateRule: vi.fn(),
    onOpenFolderOverview: vi.fn(),
    onOpenCollectionVariables: vi.fn(),
    togglePause: value.togglePause,
  };
  render(
    <RuleContext.Provider value={value}>
      <RuleOverview
        kind={kind}
        uid={uid}
        unresolvableRuleUids={new Set(['rultenan'])}
        onSelectRule={opened.onSelectRule}
        onCreateRule={opened.onCreateRule}
        onOpenFolderOverview={opened.onOpenFolderOverview}
        onOpenCollectionVariables={opened.onOpenCollectionVariables}
      />
    </RuleContext.Provider>,
  );
  return opened;
}

const options = (): HTMLElement[] => within(screen.getByTestId('oh-overview-list')).getAllByRole('option');
const rowNames = (): string[] => options().map((row) => row.querySelector('.oh-overview-name')?.textContent ?? '');
const search = (): HTMLElement => screen.getByTestId('oh-overview-search');
const count = (): string => screen.getByTestId('oh-overview-count').textContent ?? '';
const chip = (id: string): HTMLElement => screen.getByTestId(`oh-overview-${id}`);

describe('RuleOverview — a collection', () => {
  it('lists its own level: a folder with the rules inside it, a rule with its mark, its match and its state', () => {
    renderOverview('collection', 'col00001');
    expect(rowNames()).toEqual(['Chaos', 'Bearer token', 'Tenant header', 'Strip the cookie']);
    expect(count()).toBe('5 rules · 1 folder');
    expect(screen.getByText('What the team runs against staging.')).toBeTruthy();

    const [folder, token, tenant, cookie] = options();
    expect(folder.querySelector('.oh-overview-meta')?.textContent).toBe('paused2 rules');
    expect(token.querySelector('.oh-overview-mark')?.textContent).toBe('HEAD');
    expect(token.querySelector('.oh-overview-address')?.textContent).toBe('api.openheaders.io');
    expect(token.getAttribute('data-state')).toBe('active');
    expect(token.querySelector('.oh-overview-state')).toBeNull();
    expect(tenant.querySelector('.oh-overview-state')?.textContent).toBe('unresolved');
    expect(cookie.querySelector('.oh-overview-state')?.textContent).toBe('off');
  });

  it('opens a rule in its editor and a folder in its overview', () => {
    const opened = renderOverview('collection', 'col00001');
    fireEvent.click(screen.getByText('Bearer token'));
    expect(opened.onSelectRule).toHaveBeenCalledWith('rultoken');
    fireEvent.click(screen.getByText('Chaos'));
    expect(opened.onOpenFolderOverview).toHaveBeenCalledWith('fldchaos', 'Chaos');
  });

  it('counts the states and the types over everything inside, a paused folder’s rules as paused', () => {
    renderOverview('collection', 'col00001');
    expect(chip('kind-all').textContent).toBe('All5');
    expect(chip('state-active').textContent).toBe('active1');
    expect(chip('state-paused').textContent).toBe('paused2');
    expect(chip('state-unresolved').textContent).toBe('unresolved1');
    expect(chip('state-off').textContent).toBe('off1');
    expect(chip('type-header').textContent).toBe('HEAD4');
    expect(chip('type-block').textContent).toBe('BLOCK1');
  });

  it('a search reads names and matches at any depth, and a row says which folder it lives in', () => {
    renderOverview('collection', 'col00001');
    fireEvent.change(search(), { target: { value: 'fonts.' } });
    expect(rowNames()).toEqual(['Block the font CDN']);
    expect(count()).toContain('1 of 5 rules');
    const [fonts] = options();
    expect(fonts.querySelector('.oh-overview-address')?.textContent).toBe('fonts.openheaders.io · font');
    expect(fonts.querySelector('.oh-overview-crumb')?.textContent).toBe('Chaos');
    expect(fonts.querySelector('.oh-overview-state')?.textContent).toBe('paused');
    expect(fonts.querySelectorAll('.rules-sidebar-search-hit')).toHaveLength(1);

    fireEvent.change(search(), { target: { value: 'tenant' } });
    expect(rowNames()).toEqual(['Tenant header']);
  });

  it('a status and a type narrow together, All frees both, and Clear brings the level back', () => {
    renderOverview('collection', 'col00001');
    fireEvent.click(chip('state-paused'));
    expect(rowNames()).toEqual(['Block the font CDN', 'Lag on search']);
    expect(chip('state-paused').getAttribute('aria-pressed')).toBe('true');
    expect(chip('kind-all').getAttribute('aria-pressed')).toBe('false');

    fireEvent.click(chip('type-header'));
    expect(rowNames()).toEqual(['Lag on search']);
    expect(count()).toContain('1 of 5 rules');

    fireEvent.click(chip('kind-all'));
    expect(rowNames()).toEqual(['Chaos', 'Bearer token', 'Tenant header', 'Strip the cookie']);

    fireEvent.click(chip('state-off'));
    fireEvent.click(chip('state-unresolved'));
    expect(rowNames()).toEqual(['Tenant header', 'Strip the cookie']);
    fireEvent.click(screen.getByRole('button', { name: 'Clear' }));
    expect(count()).toBe('5 rules · 1 folder');
  });

  it('the arrows walk the rows from the search field, Enter opens the one they stand on, Esc empties the search', () => {
    const opened = renderOverview('collection', 'col00001');
    fireEvent.change(search(), { target: { value: 'the' } });
    expect(rowNames()).toEqual(['Block the font CDN', 'Strip the cookie']);
    fireEvent.keyDown(search(), { key: 'ArrowDown' });
    fireEvent.keyDown(search(), { key: 'ArrowDown' });
    expect(options().map((row) => row.getAttribute('aria-selected'))).toEqual(['false', 'true']);
    fireEvent.keyDown(search(), { key: 'Enter' });
    expect(opened.onSelectRule).toHaveBeenCalledWith('rulcooki');

    fireEvent.keyDown(search(), { key: 'Escape' });
    expect(rowNames()).toEqual(['Chaos', 'Bearer token', 'Tenant header', 'Strip the cookie']);
  });

  it('pauses the collection it shows, and a paused one offers Resume with every rule paused', () => {
    const opened = renderOverview('collection', 'col00001');
    const pause = screen.getByTestId('oh-overview-pause');
    expect(pause.textContent).toBe('Pause');
    fireEvent.click(pause);
    expect(opened.togglePause).toHaveBeenCalledWith({
      type: 'collection',
      uid: 'col00001',
      path: 'rules/staging-col00001',
    });
    cleanup();

    renderOverview('collection', 'col00001', {
      pausedUids: new Set(['col00001', 'fldchaos', 'rulfonts', 'rullagg1', 'rultoken', 'rultenan', 'rulcooki']),
    });
    expect(screen.getByTestId('oh-overview-pause').textContent).toBe('Resume');
    expect(chip('state-paused').textContent).toBe('paused5');
    expect(screen.queryByTestId('oh-overview-state-active')).toBeNull();
  });

  it('offers the collection’s Variables', () => {
    const opened = renderOverview('collection', 'col00001');
    fireEvent.click(screen.getByRole('button', { name: /Variables/ }));
    expect(opened.onOpenCollectionVariables).toHaveBeenCalledWith('col00001', 'Staging overrides');
  });

  it('a collection that holds nothing keeps its head: Add Rule, Pause, Variables, and no search', () => {
    renderOverview('collection', 'col00002');
    expect(screen.getByText('No items yet')).toBeTruthy();
    expect(count()).toBe('0 rules');
    expect(screen.getByRole('button', { name: /Add Rule/ })).toBeTruthy();
    expect(screen.getByTestId('oh-overview-pause')).toBeTruthy();
    expect(screen.queryByTestId('oh-overview-search')).toBeNull();
    expect(screen.queryByTestId('oh-overview-list')).toBeNull();
  });
});

describe('RuleOverview — a folder', () => {
  it('lists the folder’s own rules in their effective state, and pauses the folder', () => {
    const opened = renderOverview('folder', 'fldchaos');
    expect(rowNames()).toEqual(['Block the font CDN', 'Lag on search']);
    expect(count()).toBe('2 rules');
    expect(options().map((row) => row.getAttribute('data-state'))).toEqual(['paused', 'paused']);
    expect(screen.getByTestId('oh-overview-pause').textContent).toBe('Resume');
    fireEvent.click(screen.getByTestId('oh-overview-pause'));
    expect(opened.togglePause).toHaveBeenCalledWith({
      type: 'folder',
      uid: 'fldchaos',
      path: 'rules/staging-col00001/chaos',
    });
    expect(screen.queryByRole('button', { name: /Variables/ })).toBeNull();
  });

  it('a folder that is gone says so', () => {
    renderOverview('folder', 'fldgone1');
    expect(screen.getByText('Folder not found')).toBeTruthy();
  });
});
