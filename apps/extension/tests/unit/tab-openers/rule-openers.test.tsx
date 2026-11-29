/**
 * The rule family's openers — a collection's variables. They are a
 * section of the collection's ONE tab, so the opener (the sidebar's
 * Edit Variables, the environment selector's Collection footer, the
 * `#/collection-vars/<uid>` link) lands on that tab at Variables: it
 * opens the tab there, or re-points and shows the one already open.
 */

import type { TabOpenerContext } from '@openheaders/ui/workbench/hooks/tab-openers/shared';
import type { WorkbenchTab } from '@openheaders/ui/workbench/types';
import { renderHook } from '@testing-library/react';
import { App } from 'antd';
import type React from 'react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@openheaders/ui/shared/sync/rule-write-client', () => ({ applyRuleCreate: vi.fn() }));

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

function openersOver(allTabs: WorkbenchTab[]) {
  const context: TabOpenerContext = {
    allTabs,
    addTab: vi.fn(),
    switchTab: vi.fn(),
    updateTab: vi.fn(),
    setPendingRenameTabId: vi.fn(),
  };
  const wrapper = ({ children }: { children: React.ReactNode }) => <App>{children}</App>;
  const { result } = renderHook(
    () => useRuleOpeners({ rules: [], localCollections: [], workspaceId: 'ws000001', surfaceId: 'workbench' }, context),
    { wrapper },
  );
  return { context, openers: result.current };
}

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
