/**
 * RuleEditor — the controls of a rule's tab that write at once. Pins:
 *   - a saved rule's Enabled switch flips the rule;
 *   - where there is no rule to flip — a new rule's tab, a rule deleted
 *     from elsewhere — the switch stays, greyed, and a press moves
 *     nothing;
 *   - for who may not flip it the switch stays too, greyed, still
 *     reading the rule's state;
 *   - the "⋯" menu holds Save as User Template only for who may make a
 *     template, and its window closes if the answer is lost while it is
 *     open — and stays closed when the answer comes back;
 *   - a rule deleted from elsewhere says so to everyone, with Restore
 *     only for who may bring it back.
 */

import type { Collection, CollectionTree, HeaderRule } from '@openheaders/core/types';
import { RuleContext, type RuleContextValue } from '@openheaders/ui/context';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { App } from 'antd';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { InAShownWorkspace, seatAPersonWhoMaySave, unseatThePerson } from '../../helpers/save-seating';

// The conflict dialog brings Monaco, which asks the document,
// `CSS.escape` and the clipboard for things jsdom has none of — at
// module load, so the stand-ins exist before the editor's import.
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

// The split's panes read their size through a ResizeObserver; jsdom has none, and lays nothing out.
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

const toggleRule = vi.fn(async () => ({ ok: true as const }));
vi.mock('@openheaders/ui/shared/hooks/mutators/useRuleMutator', () => ({
  useRuleMutator: () => ({ toggleRule, updateRule: vi.fn() }),
}));

const { default: RuleEditor } = await import('@openheaders/ui/workbench/components/rule/RuleEditor');
const { AwarenessIdentityProvider } = await import('@openheaders/ui/shared/awareness');
const { DocsNavProvider } = await import('@openheaders/ui/shared/docs/use-docs-nav');
const { resolveWorkbenchIdentity } = await import('@/host/surface-identity-resolvers');
const testIdentity = resolveWorkbenchIdentity();

beforeEach(seatAPersonWhoMaySave);

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  unseatThePerson();
});

const COLLECTION: Collection = {
  schemaVersion: 5,
  uid: 'col00001',
  path: 'rules/staging-col00001',
  name: 'Staging overrides',
  variables: [],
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

type EditorProps = React.ComponentProps<typeof RuleEditor>;

/** The answers of a person who may do everything a rule's tab offers. */
const EVERYTHING = { maySwitch: true, maySaveAsTemplate: true, mayRestore: true };

const SAVED_RULE: EditorProps = { mode: 'edit', ruleUid: 'rultoken', ...EVERYTHING };
const NEW_RULE: EditorProps = {
  mode: 'rule-create',
  seedRuleType: 'header',
  seedDraftName: 'New rule',
  ...EVERYTHING,
};

function tab(props: EditorProps, rules: Partial<RuleContextValue>) {
  return (
    <App>
      <AwarenessIdentityProvider value={testIdentity}>
        <DocsNavProvider>
          <RuleContext.Provider value={makeRulesValue(rules)}>
            <InAShownWorkspace>
              <RuleEditor {...props} />
            </InAShownWorkspace>
          </RuleContext.Provider>
        </DocsNavProvider>
      </AwarenessIdentityProvider>
    </App>
  );
}

/** Mount a rule's tab; the handle shows the same tab again over other rules, or to a person with other answers. */
function openTab(props: EditorProps, rules: Partial<RuleContextValue> = {}) {
  const mounted = render(tab(props, rules));
  return {
    showOver: (next: Partial<RuleContextValue>) => mounted.rerender(tab(props, next)),
    showTo: (answers: Partial<typeof EVERYTHING>) => mounted.rerender(tab({ ...props, ...answers }, rules)),
  };
}

const SAVE_AS_TEMPLATE = 'Save as User Template';

/** Open the header's "⋯" menu and resolve its entries' words. */
async function moreActions(): Promise<string[]> {
  fireEvent.click(screen.getByLabelText('More actions'));
  await waitFor(() => expect(document.querySelector('.ant-dropdown-menu')).not.toBeNull());
  return [...document.querySelectorAll('.ant-dropdown-menu-item')].map((item) => item.textContent ?? '');
}

/** Whether the Save as User Template window is shown: a closed one lingers in jsdom, marked as leaving. */
function templateWindowShown(): boolean {
  const modal = screen.queryByPlaceholderText('My template name')?.closest('.ant-modal');
  return modal != null && !/-leave/.test(modal.className);
}

/** The header's switch, by its place: a lookup by role walks the whole editor and takes a minute. */
function enabledSwitch(): HTMLButtonElement {
  const found = document.querySelector<HTMLButtonElement>('.rules-editor-header-actions button[role="switch"]');
  if (found === null) throw new Error('the header holds no switch');
  return found;
}

describe('a rule’s Enabled switch', () => {
  it('flips a saved rule at once', () => {
    openTab(SAVED_RULE);
    expect(enabledSwitch().disabled).toBe(false);
    expect(enabledSwitch().getAttribute('aria-checked')).toBe('true');

    fireEvent.click(enabledSwitch());
    expect(toggleRule).toHaveBeenCalledWith('rultoken', false);
  });

  it('stays greyed in a new rule’s tab: there is no rule to flip yet', () => {
    openTab(NEW_RULE);
    expect(enabledSwitch().disabled).toBe(true);
    expect(enabledSwitch().getAttribute('aria-checked')).toBe('true');

    fireEvent.click(enabledSwitch());
    expect(toggleRule).not.toHaveBeenCalled();
  });

  it('goes grey when the rule is deleted from elsewhere, and a press sends nothing', () => {
    const shown = openTab(SAVED_RULE);
    shown.showOver({ rules: [] });
    expect(screen.getByText('Restore')).toBeTruthy();
    expect(enabledSwitch().disabled).toBe(true);

    fireEvent.click(enabledSwitch());
    expect(toggleRule).not.toHaveBeenCalled();
  });

  it('stays for who may not flip it: greyed, reading the rule’s state, and a press sends nothing', () => {
    const shown = openTab({ ...SAVED_RULE, maySwitch: false }, { rules: [{ ...TOKEN_RULE, enabled: false }] });
    expect(enabledSwitch().disabled).toBe(true);
    expect(enabledSwitch().getAttribute('aria-checked')).toBe('false');

    fireEvent.click(enabledSwitch());
    expect(toggleRule).not.toHaveBeenCalled();

    shown.showTo({ maySwitch: true });
    expect(enabledSwitch().disabled).toBe(false);
  });
});

describe('a rule’s Save as User Template', () => {
  it('is in the "⋯" menu for who may make a template, and opens its window', async () => {
    openTab(SAVED_RULE);
    expect(await moreActions()).toContain(SAVE_AS_TEMPLATE);

    fireEvent.click(screen.getByText(SAVE_AS_TEMPLATE));
    await waitFor(() => expect(templateWindowShown()).toBe(true));
  });

  it('is not in the menu for who may not, and the menu keeps what writes nothing', async () => {
    openTab({ ...SAVED_RULE, maySaveAsTemplate: false });
    const entries = await moreActions();

    expect(entries).not.toContain(SAVE_AS_TEMPLATE);
    expect(entries.length).toBeGreaterThan(0);
  });

  it('closes its window when the answer is lost while it is open, and stays closed when it comes back', async () => {
    const shown = openTab(SAVED_RULE);
    await moreActions();
    fireEvent.click(screen.getByText(SAVE_AS_TEMPLATE));
    await waitFor(() => expect(templateWindowShown()).toBe(true));

    shown.showTo({ maySaveAsTemplate: false });
    await waitFor(() => expect(templateWindowShown()).toBe(false));

    shown.showTo({ maySaveAsTemplate: true });
    expect(templateWindowShown()).toBe(false);
  });
});

describe('a rule deleted from elsewhere', () => {
  it('offers Restore to who may bring it back', () => {
    const shown = openTab(SAVED_RULE);
    shown.showOver({ rules: [] });

    expect(screen.getByText('This rule was deleted from another surface.')).toBeTruthy();
    expect(screen.getByText('Restore')).toBeTruthy();
  });

  it('says so to who may not, with no Restore', () => {
    const shown = openTab({ ...SAVED_RULE, mayRestore: false });
    shown.showOver({ rules: [] });

    expect(screen.getByText('This rule was deleted from another surface.')).toBeTruthy();
    expect(screen.queryByText('Restore')).toBeNull();
  });
});
