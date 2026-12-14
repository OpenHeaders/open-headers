/**
 * A saved editor session read back. Administration once had a tab for
 * each domain (`server-admin` for Users, `server-admin-<domain>` for the
 * rest); it is one tab now, so a layout saved with several of them open
 * opens the one tab — on the domain the first of them showed, wherever
 * they stood.
 */

import type { PersistedTabSession } from '@openheaders/core/storage';
import { allTabs, findLeaf } from '@openheaders/ui/workbench/editor-groups';
import { stateFromTabSession } from '@openheaders/ui/workbench/hooks/editor-groups-shared';
import type { ServerAdminSection, WorkbenchTab } from '@openheaders/ui/workbench/types';
import { describe, expect, it } from 'vitest';

const ROOT = 'leaf-root';

const SETTINGS: WorkbenchTab = { id: 'settings', label: 'Settings', ruleType: '', dirty: false, mode: 'settings' };

function domainTab(id: string, label: string, section?: ServerAdminSection): WorkbenchTab {
  return { id, label, ruleType: '', dirty: false, mode: 'server-admin', serverAdminSection: section };
}

const USERS = domainTab('server-admin', 'Users', 'users');
const DEVICES = domainTab('server-admin-devices', 'Paired devices', 'devices');
const AUDIT = domainTab('server-admin-audit', 'Audit', 'audit');

function restored(session: PersistedTabSession<WorkbenchTab>) {
  const state = stateFromTabSession(session);
  return { tabs: allTabs(state.root), active: findLeaf(state.root, ROOT)?.activeTabId ?? null };
}

describe('a saved session with the tabs Administration once had', () => {
  it('several domain tabs become the one tab, on the first one’s domain, where it stood', () => {
    const { tabs, active } = restored({ tabs: [DEVICES, SETTINGS, USERS, AUDIT], activeTabId: 'settings' });
    expect(tabs.map((tab) => tab.id)).toEqual(['server-admin', 'settings']);
    expect(tabs[0].serverAdminSection).toBe('devices');
    expect(active).toBe('settings');
  });

  it('an active domain tab that was folded away leaves the one tab active', () => {
    const { tabs, active } = restored({ tabs: [SETTINGS, USERS, AUDIT], activeTabId: 'server-admin-audit' });
    expect(tabs.map((tab) => tab.id)).toEqual(['settings', 'server-admin']);
    expect(tabs[1].serverAdminSection).toBe('users');
    expect(active).toBe('server-admin');
  });

  it('a lone domain tab under its old id becomes the one tab and stays active', () => {
    const { tabs, active } = restored({ tabs: [AUDIT], activeTabId: 'server-admin-audit' });
    expect(tabs.map((tab) => tab.id)).toEqual(['server-admin']);
    expect(tabs[0].serverAdminSection).toBe('audit');
    expect(active).toBe('server-admin');
  });

  it('the one tab alone is read as it is', () => {
    const session = { tabs: [SETTINGS, USERS], activeTabId: 'server-admin' };
    const { tabs, active } = restored(session);
    expect(tabs.map((tab) => tab.id)).toEqual(['settings', 'server-admin']);
    expect(active).toBe('server-admin');
  });

  it('a session with no Administration tab is not touched', () => {
    const { tabs, active } = restored({ tabs: [SETTINGS], activeTabId: 'settings' });
    expect(tabs.map((tab) => tab.id)).toEqual(['settings']);
    expect(active).toBe('settings');
  });
});
