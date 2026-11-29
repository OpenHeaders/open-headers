/**
 * The template family's openers — a collection's variables. They are a
 * section of the collection's ONE tab, so the opener (the sidebar's
 * Edit Variables, the environment selector's Collection footer, the
 * `#/template-collection-vars/<uid>` link) lands on that tab at
 * Variables: it opens the tab there, or re-points and shows the one
 * already open.
 */

import type { TabOpenerContext } from '@openheaders/ui/workbench/hooks/tab-openers/shared';
import { useTemplateOpeners } from '@openheaders/ui/workbench/hooks/tab-openers/template-openers';
import type { WorkbenchTab } from '@openheaders/ui/workbench/types';
import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

const COLLECTION_TAB: WorkbenchTab = {
  id: 'tpl-col-tcl00001',
  label: 'Team templates',
  ruleType: '',
  dirty: false,
  mode: 'collection-overview',
  entityId: 'tcl00001',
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
  const { result } = renderHook(() => useTemplateOpeners({ templates: [] }, context));
  return { context, openers: result.current };
}

describe('openTemplateCollectionVariables', () => {
  it('opens the collection’s tab at its Variables section', () => {
    const { context, openers } = openersOver([]);
    openers.openTemplateCollectionVariables('tcl00001', 'Team templates');
    expect(context.addTab).toHaveBeenCalledWith({
      id: 'tpl-col-tcl00001',
      label: 'Team templates',
      ruleType: '',
      dirty: false,
      mode: 'collection-overview',
      entityId: 'tcl00001',
      containerSection: 'variables',
    });
    expect(context.switchTab).not.toHaveBeenCalled();
  });

  it('re-points the tab already open and shows it — never a second tab', () => {
    const { context, openers } = openersOver([COLLECTION_TAB]);
    openers.openTemplateCollectionVariables('tcl00001', 'Team templates');
    expect(context.updateTab).toHaveBeenCalledWith('tpl-col-tcl00001', { containerSection: 'variables' });
    expect(context.switchTab).toHaveBeenCalledWith('tpl-col-tcl00001');
    expect(context.addTab).not.toHaveBeenCalled();
  });

  it('the Overview’s opener leaves an open tab where the user left it', () => {
    const { context, openers } = openersOver([{ ...COLLECTION_TAB, containerSection: 'variables' }]);
    openers.openTemplateCollectionOverview('tcl00001', 'Team templates');
    expect(context.switchTab).toHaveBeenCalledWith('tpl-col-tcl00001');
    expect(context.updateTab).not.toHaveBeenCalled();
  });
});
