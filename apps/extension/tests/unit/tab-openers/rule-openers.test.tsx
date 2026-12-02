/**
 * The rule family's openers.
 *
 * A new rule: every road to one — a "+", a shortcut, the palette,
 * another surface's ask, Duplicate Tab — ends in these openers, so for a
 * person who may not make a rule they go quiet here: no write, no tab.
 *
 * A collection's variables. They are a
 * section of the collection's ONE tab, so the opener (the sidebar's
 * Edit Variables, the environment selector's Collection footer, the
 * `#/collection-vars/<uid>` link) lands on that tab at Variables: it
 * opens the tab there, or re-points and shows the one already open.
 */

import type { Collection, Rule } from '@openheaders/core/types';
import type { TabOpenerContext } from '@openheaders/ui/workbench/hooks/tab-openers/shared';
import type { WorkbenchTab } from '@openheaders/ui/workbench/types';
import { renderHook } from '@testing-library/react';
import { App } from 'antd';
import type React from 'react';
import { describe, expect, it, vi } from 'vitest';

const applyRuleCreate = vi.hoisted(() => vi.fn());
vi.mock('@openheaders/ui/shared/sync/rule-write-client', () => ({ applyRuleCreate }));

const { useRuleOpeners } = await import('@openheaders/ui/workbench/hooks/tab-openers/rule-openers');

const COLLECTION_TAB: WorkbenchTab = {
  id: 'col-col00001',
  label: 'Staging overrides',
  ruleType: '',
  dirty: false,
  mode: 'collection-overview',
  entityId: 'col00001',
  containerSection: 'overview',
};

const COLLECTION: Collection = {
  schemaVersion: 5,
  uid: 'col00001',
  name: 'Staging overrides',
  path: 'rules/staging-col00001',
  variables: [],
  pinnedEnvironmentIds: [],
  defaultEnvironmentId: null,
};

function openersOver(allTabs: WorkbenchTab[], mayCreateRule = true) {
  const context: TabOpenerContext = {
    allTabs,
    addTab: vi.fn(),
    switchTab: vi.fn(),
    updateTab: vi.fn(),
    setPendingRenameTabId: vi.fn(),
  };
  const wrapper = ({ children }: { children: React.ReactNode }) => <App>{children}</App>;
  const { result } = renderHook(
    () =>
      useRuleOpeners(
        { rules: [], localCollections: [COLLECTION], workspaceId: 'ws000001', surfaceId: 'workbench', mayCreateRule },
        context,
      ),
    { wrapper },
  );
  return { context, openers: result.current };
}

describe('a new rule', () => {
  it('opens a new tab, nothing written, for a person who may make a rule', () => {
    const { context, openers } = openersOver([]);
    openers.openCreateTab('header');
    expect(context.addTab).toHaveBeenCalledWith(expect.objectContaining({ mode: 'rule-create', ruleType: 'header' }));
    expect(applyRuleCreate).not.toHaveBeenCalled();
  });

  it('goes quiet for a person who may not — no tab, and nothing written inside a collection', () => {
    const { context, openers } = openersOver([], false);
    openers.openCreateTab('header');
    openers.openCreateTab('header', { collectionId: COLLECTION.uid });
    expect(context.addTab).not.toHaveBeenCalled();
    expect(applyRuleCreate).not.toHaveBeenCalled();
  });

  it('opens no copy of a rule’s tab for a person who may not make a rule', () => {
    const content: Omit<Rule, 'uid' | 'path'> = {
      schemaVersion: 5,
      name: 'Bearer token',
      type: 'header',
      enabled: true,
      published: true,
      conditions: [],
      action: { requestHeaders: [], responseHeaders: [] },
    };
    const quiet = openersOver([], false);
    quiet.openers.openDuplicateRuleScratch(content);
    expect(quiet.context.addTab).not.toHaveBeenCalled();

    const offered = openersOver([]);
    offered.openers.openDuplicateRuleScratch(content);
    expect(offered.context.addTab).toHaveBeenCalledWith(expect.objectContaining({ mode: 'rule-create' }));
  });
});

describe('openCollectionVariables', () => {
  it('opens the collection’s tab at its Variables section', () => {
    const { context, openers } = openersOver([]);
    openers.openCollectionVariables('col00001', 'Staging overrides');
    expect(context.addTab).toHaveBeenCalledWith({
      id: 'col-col00001',
      label: 'Staging overrides',
      ruleType: '',
      dirty: false,
      mode: 'collection-overview',
      entityId: 'col00001',
      containerSection: 'variables',
    });
    expect(context.switchTab).not.toHaveBeenCalled();
  });

  it('re-points the tab already open and shows it — never a second tab', () => {
    const { context, openers } = openersOver([COLLECTION_TAB]);
    openers.openCollectionVariables('col00001', 'Staging overrides');
    expect(context.updateTab).toHaveBeenCalledWith('col-col00001', { containerSection: 'variables' });
    expect(context.switchTab).toHaveBeenCalledWith('col-col00001');
    expect(context.addTab).not.toHaveBeenCalled();
  });

  it('the Overview’s opener leaves an open tab where the user left it', () => {
    const { context, openers } = openersOver([{ ...COLLECTION_TAB, containerSection: 'variables' }]);
    openers.openCollectionOverview('col00001', 'Staging overrides');
    expect(context.switchTab).toHaveBeenCalledWith('col-col00001');
    expect(context.updateTab).not.toHaveBeenCalled();
  });
});
