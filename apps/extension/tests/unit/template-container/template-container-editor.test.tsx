/**
 * TemplateContainerEditor — one tab per template collection / template
 * folder, opened as the request and the rule containers are. Pins:
 *   - a collection: the header with its name, Overview · Variables in
 *     that order, one Save that is clean until a variable is edited;
 *   - Variables is a section, not a button: the Overview's bar offers
 *     no action at all;
 *   - an asked-for section is honored, a section a template collection
 *     does not have lands on the Overview, a user switch is reported;
 *   - an edited variable lights Save and dots the Variables section, in
 *     either section, and Save replaces the TEMPLATE collection's set;
 *   - nothing pauses a template container;
 *   - a folder: the header alone over its Overview — no row of
 *     sections, no Save;
 *   - a container that is gone says so.
 */

import type { Collection, CollectionTree, Template, Variable } from '@openheaders/core/types';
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
const replaceTemplateCollectionVariables = vi.fn(async () => ({ ok: true as const }));
vi.mock('@openheaders/ui/shared/hooks/mutators/useVariableMutator', () => ({
  useVariableMutator: () => ({ replaceCollectionVariables, replaceTemplateCollectionVariables }),
}));

const { default: TemplateContainerEditor } = await import(
  '@openheaders/ui/workbench/components/template-container/TemplateContainerEditor'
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
  uid: 'tcl00001',
  path: 'templates/team-tcl00001',
  name: 'Team templates',
  variables: [HOST, TENANT],
  pinnedEnvironmentIds: [],
  defaultEnvironmentId: null,
};

const TOKEN_TEMPLATE: Template = {
  schemaVersion: 5,
  uid: 'tpltoken',
  path: 'templates/team-tcl00001/tpltoken',
  name: 'Bearer token',
  ruleType: 'header',
  icon: 'RightCircleTwoTone',
  description: 'Sends the staging token on every call.',
  includes: { conditions: true, formValues: true },
  conditions: [],
  formValues: {},
  createdAt: '2026-11-29T09:00:00.000Z',
  updatedAt: '2026-11-29T09:00:00.000Z',
};

const COLLECTION_TREE: CollectionTree = {
  ...COLLECTION,
  tree: [
    { type: 'folder', uid: 'fldmocks', name: 'Mock answers', path: 'templates/team-tcl00001/mocks', children: [] },
    {
      type: 'template',
      uid: 'tpltoken',
      name: 'Bearer token',
      path: 'templates/team-tcl00001/tpltoken',
      ruleType: 'header',
      icon: 'RightCircleTwoTone',
    },
  ],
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
    templates: [TOKEN_TEMPLATE],
    templateCollections: [COLLECTION],
    templateCollectionTrees: [COLLECTION_TREE],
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

const overview = { onSelectTemplate: vi.fn(), onOpenFolderOverview: vi.fn() };

function renderEditor(props: Partial<React.ComponentProps<typeof TemplateContainerEditor>> = {}) {
  render(
    <App>
      <AwarenessIdentityProvider value={testIdentity}>
        <RuleContext.Provider value={makeRulesValue()}>
          <InAShownWorkspace>
            <TemplateContainerEditor kind="collection" entityUid="tcl00001" overview={overview} {...props} />
          </InAShownWorkspace>
        </RuleContext.Provider>
      </AwarenessIdentityProvider>
    </App>,
  );
}

/** The header's Save by its label — "Saved" (clean, disabled) or "Save" (dirty). */
function saveButton(label: 'Save' | 'Saved'): HTMLButtonElement | undefined {
  return screen.getAllByRole('button').find((each): each is HTMLButtonElement => each.textContent === label);
}

const sectionTabs = (): string[] => screen.queryAllByRole('tab').map((tab) => tab.textContent ?? '');
const variablesTab = (): HTMLElement => screen.getByRole('tab', { name: /Variables/ });

describe('TemplateContainerEditor — a collection', () => {
  it('opens as the other families’ collections do: its name in the header, Overview · Variables, a clean Save', () => {
    renderEditor();
    expect(screen.getByText('Team templates')).toBeTruthy();
    expect(sectionTabs()).toEqual(['Overview', 'Variables2']);
    expect(screen.getByRole('tab', { name: 'Overview' }).getAttribute('aria-selected')).toBe('true');
    expect(saveButton('Saved')?.disabled).toBe(true);
    expect(screen.getByTestId('oh-overview-list')).toBeTruthy();
  });

  it('Variables is a section, not a button: the Overview’s bar offers no action, and nothing pauses a template', () => {
    renderEditor();
    const bar = screen.getByTestId('oh-overview-count').parentElement;
    if (bar === null) throw new Error('no overview bar');
    expect(within(bar).queryAllByRole('button')).toEqual([]);
    expect(screen.queryByTestId('oh-container-pause')).toBeNull();
  });

  it('a row of its Overview opens through the editor’s own actions', () => {
    renderEditor();
    fireEvent.click(screen.getByText('Bearer token'));
    expect(overview.onSelectTemplate).toHaveBeenCalledWith('tpltoken');
    fireEvent.click(screen.getByText('Mock answers'));
    expect(overview.onOpenFolderOverview).toHaveBeenCalledWith('fldmocks', 'Mock answers');
  });

  it('honors an asked-for Variables, lands a section it does not have on the Overview, and reports a switch', () => {
    const onSectionChange = vi.fn();
    renderEditor({ section: 'variables', onSectionChange });
    expect(variablesTab().getAttribute('aria-selected')).toBe('true');
    expect(screen.getByDisplayValue('HOST')).toBeTruthy();
    expect(screen.getByText(/Variables available to every template inside this collection/)).toBeTruthy();
    expect(screen.queryByTestId('oh-overview-list')).toBeNull();

    fireEvent.click(screen.getByRole('tab', { name: 'Overview' }));
    expect(onSectionChange).toHaveBeenCalledWith('overview');
    expect(screen.getByTestId('oh-overview-list')).toBeTruthy();
    cleanup();

    renderEditor({ section: 'scripts' });
    expect(screen.getByRole('tab', { name: 'Overview' }).getAttribute('aria-selected')).toBe('true');
  });

  it('an edited variable lights Save and dots Variables in either section; Save replaces the template collection’s set', async () => {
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
    await waitFor(() => expect(replaceTemplateCollectionVariables).toHaveBeenCalledTimes(1));
    expect(replaceTemplateCollectionVariables).toHaveBeenCalledWith('tcl00001', [
      { ...HOST, name: 'API_HOST' },
      TENANT,
    ]);
    expect(replaceCollectionVariables).not.toHaveBeenCalled();
  });

  it('a collection that is gone says so', () => {
    renderEditor({ entityUid: 'tclgone1' });
    expect(screen.getByText('Template collection not found')).toBeTruthy();
    expect(screen.queryByRole('tab')).toBeNull();
  });
});

describe('TemplateContainerEditor — a folder', () => {
  it('is the header alone over its Overview: no row of sections, no Save', () => {
    renderEditor({ kind: 'folder', entityUid: 'fldmocks' });
    expect(screen.getByText('Mock answers')).toBeTruthy();
    expect(sectionTabs()).toEqual([]);
    expect(saveButton('Saved')).toBeUndefined();
    expect(saveButton('Save')).toBeUndefined();
    expect(screen.getByRole('button', { name: 'More actions' })).toBeTruthy();
    expect(screen.getByText('Folder is empty')).toBeTruthy();
    expect(screen.getByText('Save a rule as template to populate.')).toBeTruthy();
  });

  it('a folder that is gone says so', () => {
    renderEditor({ kind: 'folder', entityUid: 'fldgone1' });
    expect(screen.getByText('Folder not found')).toBeTruthy();
  });
});
