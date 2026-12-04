/**
 * RuleEditor — the controls of a rule's tab that write at once. Pins:
 *   - a saved rule's Enabled switch flips the rule;
 *   - where there is no rule to flip — a new rule's tab, a rule deleted
 *     from elsewhere — the switch stays, greyed, and a press moves
 *     nothing.
 */

import type { Collection, CollectionTree, HeaderRule } from '@openheaders/core/types';
import { RuleContext, type RuleContextValue } from '@openheaders/ui/context';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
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

const SAVED_RULE: EditorProps = { mode: 'edit', ruleUid: 'rultoken' };
const NEW_RULE: EditorProps = { mode: 'rule-create', seedRuleType: 'header', seedDraftName: 'New rule' };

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

/** Mount a rule's tab; the handle shows the same tab again over other rules. */
function openTab(props: EditorProps, rules: Partial<RuleContextValue> = {}) {
  const mounted = render(tab(props, rules));
  return { showOver: (next: Partial<RuleContextValue>) => mounted.rerender(tab(props, next)) };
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
});
