/**
 * Test fixture — one record of a server's user directory, as the Users
 * page reads it: a person admitted at a fixed moment, never seen, with
 * no password, no organization role and no workspace.
 */

import type { DirectoryUser } from '@openheaders/ui/workbench/components/server-admin/use-server-directory';

export function makeDirectoryUser(overrides: Partial<DirectoryUser> = {}): DirectoryUser {
  return {
    userId: 'u-john',
    displayName: 'John Doe',
    email: 'john.doe@openheaders.io',
    gitEmail: null,
    createdAt: 1_756_000_000_000,
    deactivatedAt: null,
    lastSeenAt: null,
    hasPassword: false,
    mayCreateWorkspaces: false,
    isDaemonAdmin: false,
    grants: [],
    ...overrides,
  };
}
