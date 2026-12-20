/**
 * RuleContainerEditor — one tab per rule collection / rule folder,
 * opened as the request container is. Pins:
 *   - a collection: the header with its name, Overview · Variables in
 *     that order, one Save that is clean until a variable is edited;
 *   - Variables is a section, not a button: the Overview's bar offers
 *     Add Rule alone;
 *   - an asked-for section is honored, a section a rule collection does
 *     not have lands on the Overview, a user switch is reported;
 *   - an edited variable lights Save and dots the Variables section, in
 *     either section, and Save replaces the collection's set;
 *   - Pause / Resume is the header's: set on the container shown, in
 *     every section, a paused one offering Resume;
 *   - for who may not pause the header holds no button, on a collection
 *     and on a folder, and a paused container's rows still say paused;
 *   - a folder: the header alone over its Overview — no row of
 *     sections, no Save, its own Pause;
 *   - a container that is gone says so.
 */

import type { Collection, CollectionTree, HeaderRule, Variable } from '@openheaders/core/types';
import { RuleContext, type RuleContextValue } from '@openheaders/ui/context';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { App } from 'antd';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { InAShownWorkspace, seatAPersonWhoMaySave, unseatThePerson } from '../../helpers/save-seating';

// The Variables section's merge dialog brings Monaco, which asks the
// document, `CSS.escape` and the clipboard for things jsdom has none of
// — at module load, so the stand-ins exist before the editor's import.
if (typeof document.queryCommandSupported !== 'function') {
  document.queryCommandSupported = (() => false) as typeof document.queryCommandSupported;
}
const cssScope = window as unknown as { CSS?: { escape(value: string): string } };
if (typeof cssScope.CSS === 'undefined' || typeof cssScope.CSS.escape !== 'function') {
  cssScope.CSS = { ...cssScope.CSS, escape: (value: string) => value.replace(/[^a-zA-Z0-9_-]/g, (ch) => `\\${ch}`) };
}
Object.defineProperty(navigator, 'clipboard', {
  configurable: true,
  value: { write: async () => undefined, writeText: async () => undefined, readText: async () => '' },
});
(globalThis as unknown as { ClipboardItem?: unknown }).ClipboardItem = class ClipboardItemStub {
  constructor(items: Record<string, unknown>) {
    for (const value of Object.values(items)) {
      if (value instanceof Promise) value.catch(() => undefined);
    }
  }
};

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

// EditorHeader reads `keyboard.save` via useShortcutLabel; the registry
// is populated by importing the schema barrel for its side effects.
import '@openheaders/ui/workbench/settings/schema';

// The Overview's list reads its own height through a ResizeObserver; jsdom has none, and lays nothing out.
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

const replaceCollectionVariables = vi.fn(async () => ({ ok: true as const }));
vi.mock('@openheaders/ui/shared/hooks/mutators/useVariableMutator', () => ({
  useVariableMutator: () => ({ replaceCollectionVariables, replaceTemplateCollectionVariables: vi.fn() }),
}));

const { default: RuleContainerEditor } = await import(
  '@openheaders/ui/workbench/components/rule-container/RuleContainerEditor'
);
const { AwarenessIdentityProvider } = await import('@openheaders/ui/shared/awareness');
const { resolveWorkbenchIdentity } = await import('@/host/surface-identity-resolvers');
const testIdentity = resolveWorkbenchIdentity();

beforeEach(seatAPersonWhoMaySave);

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  unseatThePerson();
});

const HOST: Variable = { uid: 'var00001', name: 'HOST', value: 'api.openheaders.io', type: 'default' };
const TENANT: Variable = { uid: 'var00002', name: 'TENANT', value: 'acme', type: 'default' };

const COLLECTION: Collection = {
  schemaVersion: 5,
  uid: 'col00001',
  path: 'rules/staging-col00001',
  name: 'Staging overrides',
  variables: [HOST, TENANT],
  pinnedEnvironmentIds: [],
  defaultEnvironmentId: null,
};

const TOKEN_RULE: HeaderRule = {
  schemaVersion: 5,
  uid: 'rultoken',
  path: 'rules/staging-col00001/rultoken',
  name: 'Bearer token',
  type: 'header',
  enabled: true,
  published: true,
  conditions: [{ uid: 'cnd00001', type: 'request-domains', values: ['api.openheaders.io'] }],
  action: {
    requestHeaders: [{ uid: 'hmd00001', operation: 'override', headerName: 'X-Tenant', value: 'acme' }],
    responseHeaders: [],
  },
};

const COLLECTION_TREE: CollectionTree = {
  ...COLLECTION,
  tree: [
    { type: 'folder', uid: 'fldchaos', name: 'Chaos', path: 'rules/staging-col00001/chaos', children: [] },
    {
      type: 'rule',
      uid: 'rultoken',
      name: 'Bearer token',
      path: 'rules/staging-col00001/rultoken',
      ruleType: 'header',
      enabled: true,
    },
  ],
};

function makeRulesValue(overrides: Partial<RuleContextValue> = {}): RuleContextValue {
  return {
    rules: [TOKEN_RULE],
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
    localCollections: [COLLECTION],
    localCollectionTrees: [COLLECTION_TREE],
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

const overview = { onSelectRule: vi.fn(), onCreateRule: vi.fn(), onOpenFolderOverview: vi.fn() };
const NO_UNRESOLVED: ReadonlySet<string> = new Set();

function renderEditor(
  props: Partial<React.ComponentProps<typeof RuleContainerEditor>> = {},
  rules: Partial<RuleContextValue> = {},
) {
  const value = makeRulesValue(rules);
  render(
    <App>
      <AwarenessIdentityProvider value={testIdentity}>
        <RuleContext.Provider value={value}>
          <InAShownWorkspace>
            <RuleContainerEditor
              kind="collection"
              entityUid="col00001"
              unresolvableRuleUids={NO_UNRESOLVED}
              overview={overview}
              mayPause
              {...props}
            />
          </InAShownWorkspace>
        </RuleContext.Provider>
      </AwarenessIdentityProvider>
    </App>,
  );
  return value;
}

/** The header's Save by its label — "Saved" (clean, disabled) or "Save" (dirty). */
function saveButton(label: 'Save' | 'Saved'): HTMLButtonElement | undefined {
  return screen.getAllByRole('button').find((each): each is HTMLButtonElement => each.textContent === label);
}

const sectionTabs = (): string[] => screen.queryAllByRole('tab').map((tab) => tab.textContent ?? '');
const variablesTab = (): HTMLElement => screen.getByRole('tab', { name: /Variables/ });
const pause = (): HTMLElement => screen.getByTestId('oh-container-pause');

describe('RuleContainerEditor — a collection', () => {
  it('opens as the request collection does: its name in the header, Overview · Variables, a clean Save', () => {
    renderEditor();
    expect(screen.getByText('Staging overrides')).toBeTruthy();
    expect(sectionTabs()).toEqual(['Overview', 'Variables2']);
    expect(screen.getByRole('tab', { name: 'Overview' }).getAttribute('aria-selected')).toBe('true');
    expect(saveButton('Saved')?.disabled).toBe(true);
    expect(screen.getByTestId('oh-overview-list')).toBeTruthy();
  });

  it('Variables is a section, not a button: the Overview’s bar offers Add Rule alone', () => {
    renderEditor();
    const bar = screen.getByTestId('oh-overview-count').parentElement;
    if (bar === null) throw new Error('no overview bar');
    expect(within(bar).getByRole('button', { name: /Add Rule/ })).toBeTruthy();
    expect(within(bar).queryByRole('button', { name: /Variables/ })).toBeNull();
    expect(within(bar).queryByRole('button', { name: /Pause|Resume/ })).toBeNull();
  });

  it('honors an asked-for Variables, lands a section it does not have on the Overview, and reports a switch', () => {
    const onSectionChange = vi.fn();
    renderEditor({ section: 'variables', onSectionChange });
    expect(variablesTab().getAttribute('aria-selected')).toBe('true');
    expect(screen.getByDisplayValue('HOST')).toBeTruthy();
    expect(screen.queryByTestId('oh-overview-list')).toBeNull();

    fireEvent.click(screen.getByRole('tab', { name: 'Overview' }));
    expect(onSectionChange).toHaveBeenCalledWith('overview');
    expect(screen.getByTestId('oh-overview-list')).toBeTruthy();
    cleanup();

    renderEditor({ section: 'scripts' });
    expect(screen.getByRole('tab', { name: 'Overview' }).getAttribute('aria-selected')).toBe('true');
  });

  it('an edited variable lights Save and dots Variables in either section; Save replaces the collection’s set', async () => {
    const onDirtyChange = vi.fn();
    renderEditor({ section: 'variables', onDirtyChange });
    expect(within(variablesTab()).queryByTestId('oh-section-unsaved')).toBeNull();

    fireEvent.change(screen.getByDisplayValue('HOST'), { target: { value: 'API_HOST' } });
    await waitFor(() => expect(saveButton('Save')).toBeTruthy());
    expect(within(variablesTab()).getByTestId('oh-section-unsaved')).toBeTruthy();
    await waitFor(() => expect(onDirtyChange).toHaveBeenLastCalledWith(true));

    fireEvent.click(screen.getByRole('tab', { name: 'Overview' }));
    expect(saveButton('Save')).toBeTruthy();
    expect(within(variablesTab()).getByTestId('oh-section-unsaved')).toBeTruthy();

    fireEvent.click(saveButton('Save') as HTMLButtonElement);
    await waitFor(() => expect(replaceCollectionVariables).toHaveBeenCalledTimes(1));
    expect(replaceCollectionVariables).toHaveBeenCalledWith('col00001', [{ ...HOST, name: 'API_HOST' }, TENANT]);
  });

  it('Pause is the header’s: set on the collection in every section, and a paused one offers Resume', () => {
    const rules = renderEditor({ section: 'variables' });
    expect(pause().textContent).toBe('Pause');
    expect(pause().classList.contains('is-paused')).toBe(false);
    fireEvent.click(pause());
    expect(rules.togglePause).toHaveBeenCalledWith({
      type: 'collection',
      uid: 'col00001',
      path: 'rules/staging-col00001',
    });
    cleanup();

    renderEditor({}, { pausedUids: new Set(['col00001', 'fldchaos', 'rultoken']) });
    expect(pause().textContent).toBe('Resume');
    expect(pause().classList.contains('is-paused')).toBe(true);
    expect(screen.getByTestId('oh-overview-state-paused').textContent).toBe('paused1');
  });

  it('holds no Pause for who may not pause, and a paused collection’s rows still say paused', () => {
    renderEditor({ mayPause: false });
    expect(screen.getByText('Staging overrides')).toBeTruthy();
    expect(screen.queryByTestId('oh-container-pause')).toBeNull();
    cleanup();

    renderEditor({ mayPause: false }, { pausedUids: new Set(['col00001', 'fldchaos', 'rultoken']) });
    expect(screen.queryByTestId('oh-container-pause')).toBeNull();
    expect(screen.getByTestId('oh-overview-state-paused').textContent).toBe('paused1');
  });

  it('a collection that is gone says so', () => {
    renderEditor({ entityUid: 'colgone1' });
    expect(screen.getByText('Collection not found')).toBeTruthy();
    expect(screen.queryByRole('tab')).toBeNull();
  });
});

describe('RuleContainerEditor — a folder', () => {
  it('is the header alone over its Overview: no row of sections, no Save, its own Pause', () => {
    const rules = renderEditor({ kind: 'folder', entityUid: 'fldchaos' });
    expect(screen.getByText('Chaos')).toBeTruthy();
    expect(sectionTabs()).toEqual([]);
    expect(saveButton('Saved')).toBeUndefined();
    expect(saveButton('Save')).toBeUndefined();
    expect(screen.getByText('Folder is empty')).toBeTruthy();

    fireEvent.click(pause());
    expect(rules.togglePause).toHaveBeenCalledWith({
      type: 'folder',
      uid: 'fldchaos',
      path: 'rules/staging-col00001/chaos',
    });
  });

  it('holds no Pause for who may not pause', () => {
    renderEditor({ kind: 'folder', entityUid: 'fldchaos', mayPause: false });
    expect(screen.getByText('Chaos')).toBeTruthy();
    expect(screen.queryByTestId('oh-container-pause')).toBeNull();
  });

  it('a folder that is gone says so', () => {
    renderEditor({ kind: 'folder', entityUid: 'fldgone1' });
    expect(screen.getByText('Folder not found')).toBeTruthy();
  });
});
