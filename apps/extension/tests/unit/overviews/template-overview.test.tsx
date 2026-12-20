/**
 * TemplateOverview — the Overview of a template collection and of a
 * template folder, the list under the container editor's header (the
 * collection's Variables are that editor's —
 * `template-container-editor`). Pins:
 *   - the list is the container's own level: a folder with the
 *     templates inside it, a template with its own icon, its
 *     description and the code of its rule type;
 *   - a template has no state: no status chips, no word at a row's end;
 *   - a search reads names and descriptions at any depth and a row says
 *     which folder it lives in; a type narrows; Clear brings the level
 *     back;
 *   - the bar offers no action: a template is made from a rule;
 *   - a container that holds nothing says where a template comes from;
 *   - the search reads what a template holds too — the rest of its
 *     description, the actions and the conditions it carries: those rows
 *     stand after the name hits and say where they matched; what a
 *     template does not carry is not read.
 */

import type { CollectionTree, RuleType, Template } from '@openheaders/core/types';
import { RuleContext, type RuleContextValue } from '@openheaders/ui/context';
import TemplateOverview from '@openheaders/ui/workbench/components/overviews/TemplateOverview';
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

function makeTemplate(uid: string, name: string, ruleType: RuleType, overrides: Partial<Template> = {}): Template {
  return {
    schemaVersion: 5,
    uid,
    path: `templates/team-tcl00001/${uid}`,
    name,
    ruleType,
    icon: 'ApiTwoTone',
    description: '',
    includes: { conditions: true, formValues: true },
    conditions: [],
    formValues: {},
    createdAt: '2026-11-29T09:00:00.000Z',
    updatedAt: '2026-11-29T09:00:00.000Z',
    ...overrides,
  };
}

const TEMPLATES: Template[] = [
  makeTemplate('tpltoken', 'Bearer token', 'header', {
    icon: 'RightCircleTwoTone',
    description: 'Sends the staging token on every call.\nRotated weekly.',
  }),
  makeTemplate('tpltrace', 'Trace header', 'header', { icon: 'no-such-icon' }),
  makeTemplate('tplbundl', 'App bundle from the dev server', 'redirect', { icon: 'RocketTwoTone' }),
  makeTemplate('tpllimit', 'Rate limited', 'response', { description: '429 with a Retry-After of thirty seconds.' }),
  makeTemplate('tplaccts', 'Accounts, two tenants', 'response'),
];

/** The same five, holding something: actions, conditions, and one whose actions its switch leaves out. */
const HOLDING: Template[] = TEMPLATES.map((template): Template => {
  switch (template.uid) {
    case 'tpltrace':
      return {
        ...template,
        formValues: {
          requestHeaders: [
            { uid: 'hmd00001', operation: 'override', headerName: 'X-Trace-Token', value: '{{traceToken}}' },
          ],
          responseHeaders: [],
        },
      };
    case 'tplbundl':
      return {
        ...template,
        conditions: [{ uid: 'cnd00001', type: 'url-filter', values: ['*://cdn.openheaders.io/app.js'] }],
        formValues: { redirectTo: 'http://localhost:5173/src/main.tsx' },
      };
    case 'tpllimit':
      return {
        ...template,
        includes: { conditions: true, formValues: false },
        formValues: { responseBodyType: 'static', responseStaticBody: '{ "error": "quota-exceeded" }' },
      };
    default:
      return template;
  }
});

const node = (uid: string, folderPath = ''): CollectionTree['tree'][number] => {
  const template = TEMPLATES.find((each) => each.uid === uid);
  if (template === undefined) throw new Error(`no template ${uid}`);
  return {
    type: 'template',
    uid,
    name: template.name,
    path: `templates/team-tcl00001/${folderPath}${uid}`,
    ruleType: template.ruleType,
    icon: template.icon,
  };
};

const COLLECTION_TREE: CollectionTree = {
  schemaVersion: 5,
  uid: 'tcl00001',
  path: 'templates/team-tcl00001',
  name: 'Team templates',
  description: 'The team’s starting points for staging.',
  variables: [],
  pinnedEnvironmentIds: [],
  defaultEnvironmentId: null,
  tree: [
    {
      type: 'folder',
      uid: 'fldmocks',
      name: 'Mock answers',
      path: 'templates/team-tcl00001/mocks',
      children: [node('tpllimit', 'mocks/'), node('tplaccts', 'mocks/')],
    },
    node('tpltoken'),
    node('tpltrace'),
    node('tplbundl'),
  ],
};

const EMPTY_TREE: CollectionTree = { ...COLLECTION_TREE, uid: 'tcl00002', name: 'Empty', tree: [] };
const EMPTY_FOLDER_TREE: CollectionTree = {
  ...COLLECTION_TREE,
  uid: 'tcl00003',
  name: 'Sorted',
  tree: [{ type: 'folder', uid: 'fldempty', name: 'Later', path: 'templates/sorted-tcl00003/later', children: [] }],
};

function makeRulesValue(overrides: Partial<RuleContextValue> = {}): RuleContextValue {
  return {
    rules: [],
    activeWorkspaceId: 'ws000001',
    isConnected: false,
    isStatusLoaded: true,
    uiState: { tableState: { searchText: '', sortMode: 'status', filteredInfo: {}, sortedInfo: {} } },
    pauseMarkers: new Map(),
    pausedUids: new Set(),
    togglePause: vi.fn(),
    clearPauseOverride: vi.fn(),
    clearNestedPauseOverrides: vi.fn(),
    refreshRules: vi.fn(),
    updateUiState: vi.fn(),
    localCollections: [],
    localCollectionTrees: [],
    updateLocalRule: vi.fn(async () => false),
    deleteLocalRule: vi.fn(async () => false),
    createLocalCollection: vi.fn(async () => null),
    renameLocalCollection: vi.fn(async () => false),
    deleteLocalCollection: vi.fn(async () => false),
    createLocalFolder: vi.fn(async () => null),
    renameLocalFolder: vi.fn(async () => false),
    deleteLocalFolder: vi.fn(async () => false),
    templates: TEMPLATES,
    templateCollections: [],
    templateCollectionTrees: [COLLECTION_TREE, EMPTY_TREE, EMPTY_FOLDER_TREE],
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
  const opened = { onSelectTemplate: vi.fn(), onOpenFolderOverview: vi.fn() };
  render(
    <RuleContext.Provider value={makeRulesValue(overrides)}>
      <TemplateOverview
        kind={kind}
        uid={uid}
        onSelectTemplate={opened.onSelectTemplate}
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

describe('TemplateOverview — a collection', () => {
  it('lists its own level: a folder with the templates inside it, a template with its icon, description and type', () => {
    renderOverview('collection', 'tcl00001');
    expect(rowNames()).toEqual(['Mock answers', 'Bearer token', 'Trace header', 'App bundle from the dev server']);
    expect(count()).toBe('5 templates · 1 folder');
    expect(screen.getByText('The team’s starting points for staging.')).toBeTruthy();

    const [folder, token, trace, bundle] = options();
    expect(folder.querySelector('.oh-overview-meta')?.textContent).toBe('2 templates');
    expect(token.querySelector('.oh-overview-mark .anticon-right-circle')).toBeTruthy();
    expect(token.querySelector('.oh-overview-note')?.textContent).toBe('Sends the staging token on every call.');
    expect(token.querySelector('.oh-overview-code')?.textContent).toBe('HEAD');
    expect(bundle.querySelector('.oh-overview-mark .anticon-rocket')).toBeTruthy();
    expect(bundle.querySelector('.oh-overview-note')?.textContent).toBe('');
    expect(bundle.querySelector('.oh-overview-code')?.textContent).toBe('REDIR');
    // An icon the set no longer has falls back to the sidebar's file mark.
    expect(trace.querySelector('.oh-overview-mark .anticon-file-text')).toBeTruthy();
  });

  it('a template has no state: no status chips, no word at a row’s end', () => {
    renderOverview('collection', 'tcl00001');
    expect(document.querySelectorAll('.oh-overview-kinds')).toHaveLength(1);
    expect(document.querySelector('[data-testid^="oh-overview-state-"]')).toBeNull();
    expect(document.querySelector('.oh-overview-state')).toBeNull();
    expect(options().every((row) => row.getAttribute('data-state') === null)).toBe(true);
  });

  it('opens a template in its editor and a folder in its overview', () => {
    const opened = renderOverview('collection', 'tcl00001');
    fireEvent.click(screen.getByText('Bearer token'));
    expect(opened.onSelectTemplate).toHaveBeenCalledWith('tpltoken');
    fireEvent.click(screen.getByText('Mock answers'));
    expect(opened.onOpenFolderOverview).toHaveBeenCalledWith('fldmocks', 'Mock answers');
  });

  it('counts the types over everything inside, in the create menus’ order', () => {
    renderOverview('collection', 'tcl00001');
    expect(chip('kind-all').textContent).toBe('All5');
    expect(chip('type-header').textContent).toBe('HEAD2');
    expect(chip('type-response').textContent).toBe('RES2');
    expect(chip('type-redirect').textContent).toBe('REDIR1');
    const chips = [...document.querySelectorAll('.oh-overview-kind')].map((each) => each.getAttribute('data-testid'));
    expect(chips).toEqual([
      'oh-overview-kind-all',
      'oh-overview-type-header',
      'oh-overview-type-response',
      'oh-overview-type-redirect',
    ]);
  });

  it('a search reads names and descriptions at any depth, and a row says which folder it lives in', () => {
    renderOverview('collection', 'tcl00001');
    fireEvent.change(search(), { target: { value: 'retry-after' } });
    expect(rowNames()).toEqual(['Rate limited']);
    expect(count()).toContain('1 of 5 templates');
    const [limited] = options();
    expect(limited.querySelector('.oh-overview-crumb')?.textContent).toBe('Mock answers');
    expect(limited.querySelector('.oh-overview-code')?.textContent).toBe('RES');
    expect(limited.querySelectorAll('.rules-sidebar-search-hit')).toHaveLength(1);

    fireEvent.change(search(), { target: { value: 'trace' } });
    expect(rowNames()).toEqual(['Trace header']);
    expect(options()[0].querySelector('.oh-overview-crumb')).toBeNull();
  });

  it('a type narrows, types add up, All frees them, and Clear brings the level back', () => {
    renderOverview('collection', 'tcl00001');
    fireEvent.click(chip('type-response'));
    expect(rowNames()).toEqual(['Rate limited', 'Accounts, two tenants']);
    expect(chip('type-response').getAttribute('aria-pressed')).toBe('true');
    expect(chip('kind-all').getAttribute('aria-pressed')).toBe('false');

    fireEvent.click(chip('type-redirect'));
    expect(rowNames()).toEqual(['Rate limited', 'Accounts, two tenants', 'App bundle from the dev server']);
    expect(count()).toContain('3 of 5 templates');

    fireEvent.click(chip('kind-all'));
    expect(rowNames()).toEqual(['Mock answers', 'Bearer token', 'Trace header', 'App bundle from the dev server']);

    fireEvent.click(chip('type-header'));
    fireEvent.click(screen.getByRole('button', { name: 'Clear' }));
    expect(count()).toBe('5 templates · 1 folder');
  });

  it('the arrows walk the rows from the search field, Enter opens the one they stand on, Esc empties the search', () => {
    const opened = renderOverview('collection', 'tcl00001');
    fireEvent.change(search(), { target: { value: 'header' } });
    expect(rowNames()).toEqual(['Trace header']);
    fireEvent.keyDown(search(), { key: 'ArrowDown' });
    expect(options().map((row) => row.getAttribute('aria-selected'))).toEqual(['true']);
    fireEvent.keyDown(search(), { key: 'Enter' });
    expect(opened.onSelectTemplate).toHaveBeenCalledWith('tpltrace');

    fireEvent.keyDown(search(), { key: 'Escape' });
    expect(rowNames()).toEqual(['Mock answers', 'Bearer token', 'Trace header', 'App bundle from the dev server']);
  });

  it('reads what a template holds: those rows stand after the name hits and say where they matched', async () => {
    renderOverview('collection', 'tcl00001', { templates: HOLDING });
    fireEvent.change(search(), { target: { value: 'token' } });
    // On the keystroke: the names and the descriptions' first lines.
    expect(rowNames()).toEqual(['Bearer token']);

    await waitFor(() => expect(rowNames()).toEqual(['Bearer token', 'Trace header']));
    expect(count()).toContain('2 of 5 templates');
    const [named, trace] = options();
    // A template its name answers for keeps its description, whatever it holds.
    expect(named.querySelector('.oh-overview-note')?.textContent).toBe('Sends the staging token on every call.');
    expect(named.querySelector('.oh-overview-hit')).toBeNull();

    expect(trace.querySelector('.oh-overview-note')).toBeNull();
    expect(trace.querySelector('.oh-overview-hit-field')?.textContent).toBe('Request Headers');
    expect(trace.querySelector('.oh-overview-hit-text')?.textContent).toBe('X-Trace-Token: {{traceToken}}');
    // A content row ends as any template's row does: the code of the rule type it is for.
    expect(trace.querySelector('.oh-overview-code')?.textContent).toBe('HEAD');
  });

  it('a description past its first line, and the conditions a template carries, are content', async () => {
    renderOverview('collection', 'tcl00001', { templates: HOLDING });
    fireEvent.change(search(), { target: { value: 'rotated' } });
    await waitFor(() => expect(rowNames()).toEqual(['Bearer token']));
    const [token] = options();
    expect(token.querySelector('.oh-overview-hit-field')?.textContent).toBe('Description');
    expect(token.querySelector('.oh-overview-hit-text')?.textContent).toBe('Rotated weekly.');

    fireEvent.change(search(), { target: { value: 'cdn.openheaders' } });
    await waitFor(() => expect(rowNames()).toEqual(['App bundle from the dev server']));
    expect(options()[0].querySelector('.oh-overview-hit-field')?.textContent).toBe('Conditions');
    expect(options()[0].querySelector('.oh-overview-hit-text')?.textContent).toBe('*://cdn.openheaders.io/app.js');
  });

  it('what a template does not carry is not read: "nothing matches", once the content was read', async () => {
    renderOverview('collection', 'tcl00001', { templates: HOLDING });
    fireEvent.change(search(), { target: { value: 'quota-exceeded' } });
    expect(within(screen.getByTestId('oh-overview-list')).queryAllByRole('option')).toHaveLength(0);
    expect(screen.queryByText('Nothing here matches')).toBeNull();
    await waitFor(() => expect(screen.getByText('Nothing here matches')).toBeTruthy());
    expect(count()).toContain('0 of 5 templates');
  });

  it('the bar offers no action: a template is made from a rule, and Variables is the editor’s', () => {
    renderOverview('collection', 'tcl00001');
    const bar = screen.getByTestId('oh-overview-count').parentElement;
    if (bar === null) throw new Error('no overview bar');
    expect(within(bar).queryAllByRole('button')).toEqual([]);
  });

  it('a collection that holds nothing says where a template comes from', () => {
    renderOverview('collection', 'tcl00002');
    expect(screen.getByText('No templates yet')).toBeTruthy();
    expect(screen.getByText('Save a rule as template from the editor.')).toBeTruthy();
    expect(screen.queryByTestId('oh-overview-search')).toBeNull();
    expect(screen.queryByTestId('oh-overview-list')).toBeNull();
  });

  it('a collection of folders alone lists them, with no search and no chips to offer', () => {
    renderOverview('collection', 'tcl00003');
    expect(rowNames()).toEqual(['Later']);
    expect(count()).toBe('0 templates · 1 folder');
    expect(screen.queryByTestId('oh-overview-search')).toBeNull();
    expect(document.querySelector('.oh-overview-kinds')).toBeNull();
  });

  it('a collection that is gone says so', () => {
    renderOverview('collection', 'tclgone1');
    expect(screen.getByText('Template collection not found')).toBeTruthy();
  });
});

describe('TemplateOverview — a folder', () => {
  it('lists the folder’s own templates', () => {
    renderOverview('folder', 'fldmocks');
    expect(rowNames()).toEqual(['Rate limited', 'Accounts, two tenants']);
    expect(count()).toBe('2 templates');
    expect(chip('type-response').textContent).toBe('RES2');
  });

  it('a folder that holds nothing says where a template comes from', () => {
    renderOverview('folder', 'fldempty');
    expect(screen.getByText('Folder is empty')).toBeTruthy();
    expect(screen.getByText('Save a rule as template to populate.')).toBeTruthy();
  });

  it('a folder that is gone says so', () => {
    renderOverview('folder', 'fldgone1');
    expect(screen.getByText('Folder not found')).toBeTruthy();
  });
});
