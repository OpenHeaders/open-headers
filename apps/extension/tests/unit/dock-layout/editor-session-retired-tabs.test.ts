/**
 * A saved editor session read back. A rule collection's variables once
 * had a tab to themselves (`coll-vars-<uid>`); they are a section of the
 * collection's own tab now, so a layout saved with the old tab open
 * opens the collection's tab at Variables — once, wherever the two
 * stood.
 */

import type { PersistedTabSession } from '@openheaders/core/storage';
import { allTabs, findLeaf } from '@openheaders/ui/workbench/editor-groups';
import { stateFromTabSession } from '@openheaders/ui/workbench/hooks/editor-groups-shared';
import type { WorkbenchTab } from '@openheaders/ui/workbench/types';
import { describe, expect, it } from 'vitest';

const ROOT = 'leaf-root';

const SETTINGS: WorkbenchTab = { id: 'settings', label: 'Settings', ruleType: '', dirty: false, mode: 'settings' };
const RULE: WorkbenchTab = {
  id: 'edit-rultoken',
  label: 'Bearer token',
  ruleType: 'header',
  dirty: false,
  mode: 'edit',
  ruleUid: 'rultoken',
};
const COLLECTION: WorkbenchTab = {
  id: 'col-col00001',
  label: 'Staging overrides',
  ruleType: '',
  dirty: false,
  mode: 'collection-overview',
  entityId: 'col00001',
};
const TEMPLATE_VARIABLES: WorkbenchTab = {
  id: 'tpl-coll-vars-tcl00001',
  label: 'Starters · Variables',
  ruleType: '',
  dirty: false,
  mode: 'template-collection-vars',
  collectionUid: 'tcl00001',
};

// As an older build wrote it — a tab mode today's union no longer has, so it is read from the stored JSON.
const RETIRED_VARIABLES =
  '{"id":"coll-vars-col00001","label":"Staging overrides · Variables","ruleType":"","dirty":false,' +
  '"mode":"collection-vars","collectionUid":"col00001"}';

function saved(tabs: readonly (WorkbenchTab | string)[], activeTabId: string): PersistedTabSession<WorkbenchTab> {
  const stored = `{"tabs":[${tabs.map((tab) => (typeof tab === 'string' ? tab : JSON.stringify(tab))).join(',')}]}`;
  const parsed: { tabs: WorkbenchTab[] } = JSON.parse(stored);
  return { tabs: parsed.tabs, activeTabId };
}

function restored(session: PersistedTabSession<WorkbenchTab>) {
  const state = stateFromTabSession(session);
  return { tabs: allTabs(state.root), active: findLeaf(state.root, ROOT)?.activeTabId ?? null };
}

describe('a saved session with a rule collection’s old variables tab', () => {
  it('opens the collection’s tab at Variables, in the old tab’s place and active as it was', () => {
    const { tabs, active } = restored(saved([RULE, RETIRED_VARIABLES, SETTINGS], 'coll-vars-col00001'));
    expect(tabs.map((tab) => tab.id)).toEqual(['edit-rultoken', 'col-col00001', 'settings']);
    expect(tabs[1]).toEqual({
      id: 'col-col00001',
      label: 'Staging overrides · Variables',
      ruleType: '',
      dirty: false,
      mode: 'collection-overview',
      entityId: 'col00001',
      containerSection: 'variables',
    });
    expect(active).toBe('col-col00001');
  });

  it('is one tab with the collection’s own where both were open — that tab, at Variables', () => {
    const { tabs, active } = restored(saved([COLLECTION, RULE, RETIRED_VARIABLES], 'coll-vars-col00001'));
    expect(tabs.map((tab) => tab.id)).toEqual(['col-col00001', 'edit-rultoken']);
    expect(tabs[0]).toEqual({ ...COLLECTION, containerSection: 'variables' });
    expect(active).toBe('col-col00001');
  });

  it('keeps the tab that was active when it was another', () => {
    const { active } = restored(saved([RULE, RETIRED_VARIABLES], 'edit-rultoken'));
    expect(active).toBe('edit-rultoken');
  });
});

describe('a saved session with no retired tab', () => {
  it('is read as it was saved — a template collection’s variables tab included', () => {
    const session = saved([COLLECTION, TEMPLATE_VARIABLES, RULE], 'tpl-coll-vars-tcl00001');
    const { tabs, active } = restored(session);
    expect(tabs).toEqual([COLLECTION, TEMPLATE_VARIABLES, RULE]);
    expect(active).toBe('tpl-coll-vars-tcl00001');
  });
});
