/**
 * Whether this host offers Administration to this person. Where the
 * host has a server-admin plane it is a per-person fact: the shared
 * admin-status probe must answer `admin` — a non-admin has nothing to
 * be led toward. A host with no plane always offers it: its one row
 * leads to the desktop app.
 */

import { useSyncExternalStore } from 'react';
import { serverAdministrationGated } from './administration-nav';
import { getServerAdminStatus, subscribeServerAdminStatus } from './use-server-admin-status';

export function administrationOffered(): boolean {
  return serverAdministrationGated() || getServerAdminStatus() === 'admin';
}

export function useAdministrationOffered(): boolean {
  return useSyncExternalStore(subscribeServerAdminStatus, administrationOffered, administrationOffered);
}
