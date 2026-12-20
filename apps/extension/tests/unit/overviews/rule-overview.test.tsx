/**
 * RuleOverview — the Overview of a rule collection and of a rule
 * folder, the list under the container editor's header (Pause and the
 * collection's Variables are that editor's — `rule-container-editor`).
 * Pins:
 *   - the list is the container's own level: a folder with the rules
 *     inside it, a rule with the sidebar's mark, its match and — when it
 *     does not run — the sidebar's word for why;
 *   - a rule's state is the effective one: a paused folder's rules read
 *     paused, an unresolved rule reads unresolved;
 *   - a search reads names and matches at any depth and a row says which
 *     folder it lives in; a status and a type narrow together; Clear
 *     brings the level back;
 *   - a paused container's rules all read paused;
 *   - the bar's one action is Add Rule, only where a create is handed
 *     in: without one the bar draws no Add Rule and the list reads on;
 *   - a container that holds nothing has no head and no list: it says
 *     so and offers a rule where a create is handed in and a folder
 *     where one may be made, which is made and opened for its name; with
 *     nothing offered it draws no row;
 *   - the search reads what a rule holds too: those rows stand after the
 *     name hits and say in which field of the editor they matched, a
 *     password by its field alone; a state narrows them with the name
 *     hits; "nothing matches" is said once the content was read.
 */

import type { AuthRule, BlockRule, CollectionTree, HeaderRule, Rule } from '@openheaders/core/types';
import { RuleContext, type RuleContextValue } from '@openheaders/ui/context';
import RuleOverview from '@openheaders/ui/workbench/components/overviews/RuleOverview';
import '@openheaders/ui/workbench/settings/schema';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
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

function renderOverview(
  kind: 'collection' | 'folder',
  uid: string,
  overrides: Partial<RuleContextValue> = {},
  create: 'handed in' | 'withheld' = 'handed in',
  folder: 'offered' | 'withheld' = 'withheld',
) {
  const value = makeRulesValue(overrides);
  const opened = {
    onSelectRule: vi.fn(),
    onCreateRule: vi.fn(),
    onOpenFolderOverview: vi.fn(),
  };
  render(
    <RuleContext.Provider value={value}>
      <RuleOverview
        kind={kind}
        uid={uid}
        unresolvableRuleUids={new Set(['rultenan'])}
        onSelectRule={opened.onSelectRule}
        onCreateRule={create === 'withheld' ? undefined : opened.onCreateRule}
        mayAddFolder={folder === 'offered'}
        onOpenFolderOverview={opened.onOpenFolderOverview}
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

  it('reads what a rule holds: those rows stand after the name hits and say where they matched', async () => {
    renderOverview('collection', 'col00001');
    fireEvent.change(search(), { target: { value: 'tenant' } });
    // On the keystroke: the names and the matches.
    expect(rowNames()).toEqual(['Tenant header']);

    await waitFor(() =>
      expect(rowNames()).toEqual(['Tenant header', 'Lag on search', 'Bearer token', 'Strip the cookie']),
    );
    expect(count()).toContain('4 of 5 rules');
    const [named, lag, token, cookie] = options();
    // A rule its name answers for keeps its match, whatever it holds.
    expect(named.querySelector('.oh-overview-address')?.textContent).toBe('api.openheaders.io');
    expect(named.querySelector('.oh-overview-hit')).toBeNull();

    expect(token.querySelector('.oh-overview-address')).toBeNull();
    expect(token.querySelector('.oh-overview-hit-field')?.textContent).toBe('Request Headers');
    expect(token.querySelector('.oh-overview-hit-text')?.textContent).toBe('X-Tenant: acme');
    expect(token.querySelector('.oh-overview-hit-text .rules-sidebar-search-hit')?.textContent).toBe('Tenant');
    // The line keeps the room of its match and of the ellipsis before it: the field's label gives way, never the match.
    expect(token.querySelector<HTMLElement>('.oh-overview-hit-text')?.style.minWidth).toBe('7ch');
    // A content row ends as any rule's row does: the folders it lives in, the word for why it does not run.
    expect(lag.querySelector('.oh-overview-crumb')?.textContent).toBe('Chaos');
    expect(lag.querySelector('.oh-overview-state')?.textContent).toBe('paused');
    expect(cookie.querySelector('.oh-overview-state')?.textContent).toBe('off');
  });

  it('a state narrows the content hits with the name hits', async () => {
    renderOverview('collection', 'col00001');
    fireEvent.change(search(), { target: { value: 'acme' } });
    await waitFor(() =>
      expect(rowNames()).toEqual(['Lag on search', 'Bearer token', 'Tenant header', 'Strip the cookie']),
    );
    fireEvent.click(chip('state-off'));
    await waitFor(() => expect(rowNames()).toEqual(['Strip the cookie']));
    fireEvent.click(chip('type-block'));
    await waitFor(() => expect(screen.getByText('Nothing here matches')).toBeTruthy());
  });

  it('a hit in a password names the field and never prints what it holds; a press opens the rule', async () => {
    const proxy: AuthRule = {
      schemaVersion: 5,
      uid: 'rulproxy',
      path: 'rules/staging-col00001/rulproxy',
      name: 'Proxy sign-in',
      type: 'auth',
      enabled: true,
      published: true,
      conditions: [{ uid: 'cnd00001', type: 'request-domains', values: ['gateway.openheaders.io'] }],
      action: { username: '{{env.GATEWAY_USER}}', password: 'live-secret-0451' },
    };
    const opened = renderOverview('collection', 'col00001', {
      rules: [...RULES, proxy],
      localCollectionTrees: [
        {
          ...COLLECTION_TREE,
          tree: [
            ...COLLECTION_TREE.tree,
            {
              type: 'rule',
              uid: 'rulproxy',
              name: 'Proxy sign-in',
              path: 'rules/staging-col00001/rulproxy',
              ruleType: 'auth',
              enabled: true,
            },
          ],
        },
      ],
    });
    fireEvent.change(search(), { target: { value: 'secret-0451' } });
    await waitFor(() => expect(rowNames()).toEqual(['Proxy sign-in']));
    const [row] = options();
    expect(row.querySelector('.oh-overview-hit')?.textContent).toBe('Password');
    expect(row.textContent).not.toContain('0451');
    fireEvent.click(row);
    expect(opened.onSelectRule).toHaveBeenCalledWith('rulproxy');

    fireEvent.change(search(), { target: { value: 'gateway_user' } });
    await waitFor(() => expect(options()[0]?.querySelector('.oh-overview-hit-field')?.textContent).toBe('Username'));
    expect(options()[0].querySelector('.oh-overview-hit-text')?.textContent).toBe('{{env.GATEWAY_USER}}');
  });

  it('says so when nothing matches — once what the rules hold was read too', async () => {
    renderOverview('collection', 'col00001');
    fireEvent.change(search(), { target: { value: 'no-rule-says-this' } });
    expect(within(screen.getByTestId('oh-overview-list')).queryAllByRole('option')).toHaveLength(0);
    expect(screen.queryByText('Nothing here matches')).toBeNull();
    await waitFor(() => expect(screen.getByText('Nothing here matches')).toBeTruthy());
    expect(count()).toContain('0 of 5 rules');
  });

  it('a paused collection’s rules all read paused', () => {
    renderOverview('collection', 'col00001', {
      pausedUids: new Set(['col00001', 'fldchaos', 'rulfonts', 'rullagg1', 'rultoken', 'rultenan', 'rulcooki']),
    });
    expect(chip('state-paused').textContent).toBe('paused5');
    expect(screen.queryByTestId('oh-overview-state-active')).toBeNull();
  });

  it('the bar’s one action is Add Rule — Pause and Variables are the editor’s', () => {
    renderOverview('collection', 'col00001');
    expect(screen.getByRole('button', { name: /Add Rule/ })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Variables/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /Pause|Resume/ })).toBeNull();
  });

  it('a collection that holds nothing says so and offers a rule: no head, no search, no list', () => {
    renderOverview('collection', 'col00002');
    expect(screen.getByText('Collection is empty')).toBeTruthy();
    expect(screen.getByTestId('oh-overview-add').textContent).toContain('Add rule');
    expect(screen.queryByTestId('oh-overview-add-folder')).toBeNull();
    expect(screen.queryByTestId('oh-overview-count')).toBeNull();
    expect(screen.queryByTestId('oh-overview-search')).toBeNull();
    expect(screen.queryByTestId('oh-overview-list')).toBeNull();
    expect(document.querySelector('.ant-empty')).toBeNull();
  });

  it('where a folder may be made, a collection that holds nothing offers one: it is made and its tab opens for its name', async () => {
    const createLocalFolder = vi.fn(async () => ({
      uid: 'fldnew01',
      path: 'rules/staging-col00001/new',
      name: 'New Folder',
    }));
    const opened = renderOverview('collection', 'col00002', { createLocalFolder }, 'handed in', 'offered');
    const row = screen.getByTestId('oh-overview-add-folder');
    expect(row.textContent).toContain('Add folder');
    expect(row.textContent).toContain('Group rules inside this collection');
    fireEvent.click(row);
    expect(createLocalFolder).toHaveBeenCalledWith('New Folder', 'rules/staging-col00001');
    await waitFor(() => expect(opened.onOpenFolderOverview).toHaveBeenCalledWith('fldnew01', 'New Folder', true));
  });

  it('with no create handed in the bar draws no Add Rule — the rows, the count and the search read on', () => {
    const opened = renderOverview('collection', 'col00001', {}, 'withheld');
    expect(screen.queryByRole('button', { name: /Add Rule/ })).toBeNull();
    expect(count()).toBe('5 rules · 1 folder');
    expect(search()).toBeTruthy();
    fireEvent.click(screen.getByText('Chaos'));
    expect(opened.onOpenFolderOverview).toHaveBeenCalledWith('fldchaos', 'Chaos');
  });

  it('a collection that holds nothing, with nothing offered, says so and draws no row', () => {
    renderOverview('collection', 'col00002', {}, 'withheld');
    expect(screen.getByText('Collection is empty')).toBeTruthy();
    expect(screen.queryByTestId('oh-overview-add')).toBeNull();
    expect(screen.queryByTestId('oh-overview-add-folder')).toBeNull();
    expect(document.querySelector('.oh-empty-actions')).toBeNull();
  });
});

describe('RuleOverview — a folder', () => {
  it('lists the folder’s own rules in their effective state', () => {
    renderOverview('folder', 'fldchaos');
    expect(rowNames()).toEqual(['Block the font CDN', 'Lag on search']);
    expect(count()).toBe('2 rules');
    expect(options().map((row) => row.getAttribute('data-state'))).toEqual(['paused', 'paused']);
  });

  it('a folder that is gone says so', () => {
    renderOverview('folder', 'fldgone1');
    expect(screen.getByText('Folder not found')).toBeTruthy();
  });
});
