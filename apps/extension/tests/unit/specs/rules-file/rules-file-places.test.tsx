// @vitest-environment jsdom
/**
 * The Rules file tab's places in the shell.
 *
 * Pins:
 *   - its opener opens one tab under the kind's own word, and switches to
 *     the one already open;
 *   - the tab reads "Spec rules" in the person's language whatever its
 *     stored label says, and sits under Specs in the footer;
 *   - the tab strip and the command palette draw the rules file's own
 *     mark;
 *   - the command palette lists "Open Spec Rules" with the workspace's
 *     other pages, and not where no workspace is shown;
 *   - to the shell, the tab in front is the workspace's rules file.
 */

import '@openheaders/ui/workbench/settings/schema/general';
import '@openheaders/ui/workbench/settings/schema/keyboard';
import { type HostBridge, setHostBridge } from '@openheaders/core/bridge';
import { SPEC_RULES_ENTITY_TYPE, SPEC_RULES_ID } from '@openheaders/core/sync';
import { DEFAULT_LOCALE, getTranslator, loadCatalog } from '@openheaders/i18n';
import { computeBreadcrumbs } from '@openheaders/ui/workbench/breadcrumbs';
import { tabIcon } from '@openheaders/ui/workbench/components/tabbar/tab-format';
import { makeLeaf } from '@openheaders/ui/workbench/editor-groups';
import { useWorkspaceOpeners } from '@openheaders/ui/workbench/hooks/tab-openers/workspace-openers';
import { useCommandPaletteData } from '@openheaders/ui/workbench/hooks/useCommandPaletteData';
import { useWorkbenchActiveTab } from '@openheaders/ui/workbench/hooks/useWorkbenchActiveTab';
import { createOffersOf } from '@openheaders/ui/workbench/offers/create-offers';
import { type TabDisplayLookups, tabDisplayLabel } from '@openheaders/ui/workbench/tab-display';
import type { WorkbenchTab } from '@openheaders/ui/workbench/types';
import { cleanup, render, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { A_PERSON_WHO_HOLDS_EVERYTHING } from '../../../helpers/held-acts';

const noop = (): void => {};
const t = getTranslator(DEFAULT_LOCALE);

/** The tab as a stored session holds it: its label is whatever language opened it. */
const RULES_FILE_TAB: WorkbenchTab = {
  id: 'rules-file',
  label: 'Fichier de règles',
  ruleType: '',
  dirty: false,
  mode: 'rules-file',
};

const NOTHING_LOADED: TabDisplayLookups = {
  rules: [],
  templates: [],
  environments: [],
  requests: [],
  grpcRequests: [],
  websocketRequests: [],
  mqttRequests: [],
  graphqlRequests: [],
  localCollectionTrees: [],
  requestCollectionTrees: [],
  templateCollectionTrees: [],
  liveVariables: [],
  liveWorkflows: [],
  responseExamples: [],
  grpcResponseExamples: [],
  wsResponseExamples: [],
  mqttResponseExamples: [],
  specs: [],
  mocks: [],
};

/** The rules' glyph, where a list is led by glyphs. */
const drawsTheRulesFileGlyph = (icon: ReactNode): boolean =>
  render(icon).container.querySelector('.anticon-file-done') !== null;
/** The rules' word, where a spec wears its format's. */
const drawsTheRulesFileMark = (icon: ReactNode): boolean =>
  render(icon).container.querySelector('[data-testid="rules-file-mark"]')?.textContent === 'LINT';

afterEach(cleanup);

describe("the Rules file tab's opener", () => {
  function openersOver(allTabs: WorkbenchTab[]) {
    const addTab = vi.fn<(tab: WorkbenchTab) => void>();
    const switchTab = vi.fn<(tabId: string) => void>();
    const { result } = renderHook(() =>
      useWorkspaceOpeners({ allTabs, addTab, switchTab, updateTab: noop, setPendingRenameTabId: noop }),
    );
    return { openRulesFile: result.current.openRulesFile, addTab, switchTab };
  }

  it("opens one tab under the kind's own word, named Rules file", () => {
    const { openRulesFile, addTab, switchTab } = openersOver([]);
    openRulesFile();
    expect(addTab.mock.calls).toEqual([
      [{ id: 'rules-file', label: 'Spec rules', ruleType: '', dirty: false, mode: 'rules-file' }],
    ]);
    expect(switchTab).not.toHaveBeenCalled();
  });

  it('switches to the tab already open and opens no second one', () => {
    const { openRulesFile, addTab, switchTab } = openersOver([RULES_FILE_TAB]);
    openRulesFile();
    expect(switchTab.mock.calls).toEqual([['rules-file']]);
    expect(addTab).not.toHaveBeenCalled();
  });
});

describe("the Rules file tab's name", () => {
  it('reads "Spec rules" whatever the stored label says', () => {
    expect(tabDisplayLabel(RULES_FILE_TAB, NOTHING_LOADED, t)).toBe('Spec rules');
  });

  it("follows the person's language", async () => {
    await loadCatalog('de');
    expect(tabDisplayLabel(RULES_FILE_TAB, NOTHING_LOADED, getTranslator('de'))).toBe('Spezifikationsregeln');
  });

  it('sits under Specs in the footer', () => {
    const label = tabDisplayLabel(RULES_FILE_TAB, NOTHING_LOADED, t);
    expect(computeBreadcrumbs(RULES_FILE_TAB, label, [], [], [], [], [], t)).toEqual(['Specs', 'Spec rules']);
  });
});

describe("the rules file's mark", () => {
  it('is drawn on its tab', () => {
    expect(drawsTheRulesFileMark(tabIcon(RULES_FILE_TAB, [], [], new Set<string>()))).toBe(true);
  });

  it("is not drawn on a spec's tab", () => {
    const specTab: WorkbenchTab = { ...RULES_FILE_TAB, id: 'spec-s1', mode: 'spec-edit', specUid: 's1' };
    expect(drawsTheRulesFileMark(tabIcon(specTab, [], [], new Set<string>()))).toBe(false);
  });
});

describe('the command palette', () => {
  function paletteWith(openRulesFile: () => void, zeroWorkspaces: boolean) {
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
        openRulesFile,
        openLiveVariables: noop,
        onOpenCreateMenu: noop,
        onTogglePanel: noop,
        onToggleActivityFeed: noop,
        onOpenActivityMonitor: noop,
        onShowShortcuts: noop,
        onOpenSettings: noop,
        zeroWorkspaces,
        createOffers: createOffersOf(A_PERSON_WHO_HOLDS_EVERYTHING),
      }),
    ).result.current;
  }

  const entryOf = (palette: ReturnType<typeof paletteWith>) =>
    palette.sections.flatMap((section) => section.items).find((item) => item.id === 'cmd-open-rules-file');

  it("lists Open Spec Rules with the workspace's other pages, under the rules file's glyph", () => {
    const openRulesFile = vi.fn();
    const palette = paletteWith(openRulesFile, false);
    const pages = palette.sections.find((section) => section.id === 'variables')?.items.map((item) => item.id);
    expect(pages).toContain('cmd-open-rules-file');

    const entry = entryOf(palette);
    expect(entry?.label).toBe('Open Spec Rules');
    expect(drawsTheRulesFileGlyph(entry?.icon)).toBe(true);
    entry?.onSelect();
    expect(openRulesFile).toHaveBeenCalledTimes(1);
  });

  it('lists none where no workspace is shown', () => {
    expect(entryOf(paletteWith(noop, true))).toBeUndefined();
  });
});

describe('the tab in front', () => {
  it("is the workspace's rules file to the shell", () => {
    // The shell's title composer asks its host which window this is.
    setHostBridge({
      call: vi.fn(async () => ({ ordinal: 1, count: 1 })),
      subscribe: vi.fn(() => noop),
    } as unknown as HostBridge);

    const { result } = renderHook(() =>
      useWorkbenchActiveTab({
        focusedLeaf: makeLeaf('root', [RULES_FILE_TAB], RULES_FILE_TAB.id),
        ...NOTHING_LOADED,
        rules: [],
        templates: [],
        environments: [],
        requests: [],
        localCollections: [],
        requestCollections: [],
        templateCollections: [],
        localCollectionTrees: [],
        requestCollectionTrees: [],
        templateCollectionTrees: [],
        liveVariables: [],
        liveWorkflows: [],
        workspaces: [],
        editingScopeWorkspaceId: null,
        updateTab: noop,
      }),
    );

    expect(result.current.activeTabEntity).toEqual({ entityType: SPEC_RULES_ENTITY_TYPE, entityId: SPEC_RULES_ID });
    expect(result.current.activeBreadcrumbSegments).toEqual(['Specs', 'Spec rules']);
  });
});
