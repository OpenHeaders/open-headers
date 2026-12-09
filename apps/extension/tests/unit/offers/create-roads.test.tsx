/**
 * The roads to a create that name no place: the tab strip's "+", a
 * tab's Duplicate, the empty editor and the command palette.
 *
 * Pins, for a person who only reads against one who holds every act:
 *   - the "+" holds the HTTP request alone, and no rules;
 *   - a rule tab's menu has no Duplicate Tab, a request tab's keeps it;
 *   - the empty editor draws no rule row, no workflow row, no Import
 *     and no Migrate; its request menu holds the HTTP request and no
 *     sample collection, its variable menu the two entries that open a
 *     page;
 *   - the palette lists no command that makes a rule and no system
 *     template.
 */

import '@openheaders/ui/workbench/settings/schema/general';
import '@openheaders/ui/workbench/settings/schema/keyboard';
import { type Translate, useT } from '@openheaders/ui/context/LocaleContext';
import type { HeldActs } from '@openheaders/ui/shared/permissions/held-acts';
import EmptyState from '@openheaders/ui/workbench/components/shell/EmptyState';
import { buildCreateMenuItems } from '@openheaders/ui/workbench/components/tabbar/build-create-menu';
import { buildTabContextMenu } from '@openheaders/ui/workbench/components/tabbar/build-tab-context-menu';
import { useCommandPaletteData } from '@openheaders/ui/workbench/hooks/useCommandPaletteData';
import { createOffersOf, offersRequestWithNoPlace } from '@openheaders/ui/workbench/offers/create-offers';
import type { RequestKind } from '@openheaders/ui/workbench/request-kind-menu';
import type { WorkbenchTab } from '@openheaders/ui/workbench/types';
import { cleanup, fireEvent, render, renderHook, screen } from '@testing-library/react';
import type { ItemType } from 'antd/es/menu/interface';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { A_PERSON_WHO_HOLDS_EVERYTHING, A_PERSON_WHO_ONLY_READS } from '../../helpers/held-acts';

const noop = (): void => {};

beforeAll(() => {
  // jsdom ships no observer for an open menu to size itself with.
  class ResizeObserverStub implements ResizeObserver {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
  }
  vi.stubGlobal('ResizeObserver', ResizeObserverStub);
});

afterEach(cleanup);

function translate(): Translate {
  return renderHook(() => useT()).result.current;
}

/** The roads' two facts for a person, in a workspace with no request collection. */
function factsFor(held: HeldActs) {
  const createOffers = createOffersOf(held);
  const offersRequestKind = (kind: RequestKind): boolean => offersRequestWithNoPlace(createOffers, kind, false);
  return { createOffers, offersRequestKind };
}

function keysOf(items: readonly ItemType[]): string[] {
  return items.flatMap((item) => (item && item.key != null ? [String(item.key)] : []));
}

function childKeysOf(items: readonly ItemType[], key: string): string[] {
  const parent = items.find((item) => item?.key === key);
  return parent && 'children' in parent && parent.children ? keysOf(parent.children) : [];
}

const EVERY_REQUEST_KIND = ['http', 'grpc', 'websocket', 'socketio', 'mqtt', 'graphql'];

describe('the tab strip\'s "+"', () => {
  const plusFor = (held: HeldActs): ItemType[] =>
    buildCreateMenuItems({ onCreateRule: noop, onCreateRequest: noop, ...factsFor(held) }, translate());

  it('holds the HTTP request alone, and no rules, for a person who only reads', () => {
    const items = plusFor(A_PERSON_WHO_ONLY_READS);

    expect(keysOf(items)).toEqual(['api-request']);
    expect(childKeysOf(items, 'api-request')).toEqual(['http']);
  });

  it('holds every request kind and the rules for a person who holds every act', () => {
    const items = plusFor(A_PERSON_WHO_HOLDS_EVERYTHING);

    expect(keysOf(items)).toEqual(['api-request', 'rule']);
    expect(childKeysOf(items, 'api-request')).toEqual(EVERY_REQUEST_KIND);
    expect(childKeysOf(items, 'rule').length).toBeGreaterThan(0);
  });
});

describe("a tab's Duplicate Tab", () => {
  const tabOf = (mode: WorkbenchTab['mode']): WorkbenchTab => ({
    id: `tab-${mode}`,
    label: 'Staging header',
    ruleType: 'header',
    dirty: false,
    mode,
  });

  const menuKeys = (mode: WorkbenchTab['mode'], held: HeldActs): string[] =>
    keysOf(
      buildTabContextMenu(
        {
          tab: tabOf(mode),
          tabIndex: 0,
          tabCount: 1,
          onDuplicate: noop,
          mayDuplicateRule: factsFor(held).createOffers.rule,
          onClose: noop,
          onCloseOther: noop,
          onCloseAll: noop,
          onCloseUnmodified: noop,
          onCloseToLeft: noop,
          onCloseToRight: noop,
        },
        translate(),
      ).items,
    );

  it.each(['edit', 'rule-create'] as const)('is absent on a rule tab (%s) for a person who only reads', (mode) => {
    expect(menuKeys(mode, A_PERSON_WHO_ONLY_READS)).not.toContain('duplicate');
  });

  it.each(['request-edit', 'request-create'] as const)(
    'stays on a request tab (%s) for a person who only reads',
    (mode) => {
      expect(menuKeys(mode, A_PERSON_WHO_ONLY_READS)).toContain('duplicate');
    },
  );

  it.each(['edit', 'rule-create', 'request-edit', 'request-create'] as const)(
    'is there on a %s tab for a person who holds every act',
    (mode) => {
      expect(menuKeys(mode, A_PERSON_WHO_HOLDS_EVERYTHING)).toContain('duplicate');
    },
  );
});

describe('the empty editor', () => {
  function emptyEditorFor(held: HeldActs): void {
    render(
      <EmptyState
        {...factsFor(held)}
        onCreateRule={noop}
        onCreateRuleFromTemplate={noop}
        onBrowseTemplates={noop}
        onCreateRequest={noop}
        onAddSampleCollection={noop}
        onCreateWorkflow={noop}
        onCreateVariable={noop}
        onImport={noop}
        onMigrate={noop}
      />,
    );
  }

  async function menuOf(row: string): Promise<string[]> {
    fireEvent.click(screen.getByText(row));
    const entries = await screen.findAllByRole('menuitem');
    return entries.map((entry) => entry.getAttribute('data-menu-id')?.split('-').pop() ?? '');
  }

  it('draws no rule row, no workflow row, no Import and no Migrate for a person who only reads', () => {
    emptyEditorFor(A_PERSON_WHO_ONLY_READS);

    expect(screen.queryByText('Create rule')).toBeNull();
    expect(screen.queryByText('Create workflow')).toBeNull();
    expect(screen.queryByText('Create API request')).not.toBeNull();
    expect(screen.queryByText('Create variable')).not.toBeNull();
    expect(screen.queryByText(translate()('workbench.shell.empty.import'))).toBeNull();
    expect(screen.queryByText(translate()('workbench.shell.empty.migrate'))).toBeNull();
  });

  it('offers a person who only reads the HTTP request and no sample collection', async () => {
    emptyEditorFor(A_PERSON_WHO_ONLY_READS);

    expect(await menuOf('Create API request')).toEqual(['http']);
    expect(screen.queryByTestId('empty-add-sample-collection')).toBeNull();
  });

  it('offers a person who only reads the two variable entries that open a page', async () => {
    emptyEditorFor(A_PERSON_WHO_ONLY_READS);

    expect(await menuOf('Create variable')).toEqual(['workspace', 'vault', 'collection']);
  });

  it('draws every row for a person who holds every act', () => {
    emptyEditorFor(A_PERSON_WHO_HOLDS_EVERYTHING);

    expect(screen.queryByText('Create rule')).not.toBeNull();
    expect(screen.queryByText('Create workflow')).not.toBeNull();
    expect(screen.queryByText(translate()('workbench.shell.empty.import'))).not.toBeNull();
    expect(screen.queryByText(translate()('workbench.shell.empty.migrate'))).not.toBeNull();
  });

  it('offers a person who holds every act each request kind and the sample collection', async () => {
    emptyEditorFor(A_PERSON_WHO_HOLDS_EVERYTHING);

    expect(await menuOf('Create API request')).toEqual(EVERY_REQUEST_KIND);
    expect(screen.queryByTestId('empty-add-sample-collection')).not.toBeNull();
  });

  it('offers a person who holds every act each variable entry', async () => {
    emptyEditorFor(A_PERSON_WHO_HOLDS_EVERYTHING);

    expect(await menuOf('Create variable')).toEqual(['environment', 'workspace', 'live', 'vault', 'collection']);
  });
});

describe('the command palette', () => {
  function paletteFor(held: HeldActs) {
    return renderHook(() =>
      useCommandPaletteData({
        rules: [],
        templates: [],
        localCollectionTrees: [],
        templateCollectionTrees: [],
        requestCollectionTrees: [],
        pausedUids: new Set<string>(),
        environments: [],
        openEditTab: noop,
        openCreateTab: noop,
        openTemplateEditTab: noop,
        openRequestEditTab: noop,
        openEnvironmentEdit: noop,
        openWorkspaceVariables: noop,
        openVault: noop,
        openScriptPackages: noop,
        openRulesFile: noop,
        openLiveVariables: noop,
        onOpenCreateMenu: noop,
        onTogglePanel: noop,
        onToggleActivityFeed: noop,
        onOpenActivityMonitor: noop,
        onShowShortcuts: noop,
        onOpenSettings: noop,
        createOffers: factsFor(held).createOffers,
      }),
    ).result.current;
  }

  const createCommands = (held: HeldActs): string[] =>
    paletteFor(held)
      .sections.find((section) => section.id === 'create')
      ?.items.map((item) => item.id) ?? [];

  const groupIds = (held: HeldActs): string[] => paletteFor(held).groups.map((group) => group.id);

  it('lists the create menu alone, and no system template, for a person who only reads', () => {
    expect(createCommands(A_PERSON_WHO_ONLY_READS)).toEqual(['cmd-create-rule']);
    expect(groupIds(A_PERSON_WHO_ONLY_READS)).not.toContain('sys-templates');
  });

  it('lists a command a rule type and the system templates for a person who holds every act', () => {
    expect(createCommands(A_PERSON_WHO_HOLDS_EVERYTHING)).toContain('cmd-new-header');
    expect(groupIds(A_PERSON_WHO_HOLDS_EVERYTHING)).toContain('sys-templates');
  });
});
