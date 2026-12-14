/**
 * A tab session kept before Administration became one tab can hold a
 * tab for each domain (`server-admin`, `server-admin-devices`, …).
 * Folding keeps the first of them as the one tab, on the domain it
 * showed, and drops the rest; an active tab that was folded away
 * becomes the one tab.
 */

import type { PersistedTabSession } from '@openheaders/core/storage';
import type { WorkbenchTab } from '../../types';
import { SERVER_ADMIN_TAB_ID } from './sections';

export function foldAdministrationTabs(session: PersistedTabSession<WorkbenchTab>): PersistedTabSession<WorkbenchTab> {
  const kept = session.tabs.find((tab) => tab.mode === 'server-admin');
  if (!kept) return session;
  const folded = session.tabs.filter((tab) => tab.mode === 'server-admin' && tab !== kept);
  if (folded.length === 0 && kept.id === SERVER_ADMIN_TAB_ID) return session;
  const gone = new Set([kept.id, ...folded.map((tab) => tab.id)]);
  return {
    tabs: session.tabs
      .filter((tab) => !folded.includes(tab))
      .map((tab) => (tab === kept ? { ...tab, id: SERVER_ADMIN_TAB_ID } : tab)),
    activeTabId:
      session.activeTabId !== null && gone.has(session.activeTabId) ? SERVER_ADMIN_TAB_ID : session.activeTabId,
  };
}
