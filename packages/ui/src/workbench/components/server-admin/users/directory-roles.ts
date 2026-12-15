/**
 * The workspace roles the Users page grants, and their labels. A role a
 * newer server says that is none of these is shown as the server said
 * it — the page never refuses a row over one.
 */

import type { MessageKey } from '@openheaders/i18n';

export type DirectoryRole = 'owner' | 'editor' | 'viewer';

export const ROLE_LABELS: Record<DirectoryRole, MessageKey> = {
  viewer: 'workbench.serverAdmin.grants.roleViewer',
  editor: 'workbench.serverAdmin.grants.roleEditor',
  owner: 'workbench.serverAdmin.grants.roleOwner',
};

export const ROLE_VALUES: readonly DirectoryRole[] = ['viewer', 'editor', 'owner'];

export function isDirectoryRole(value: string): value is DirectoryRole {
  return (ROLE_VALUES as readonly string[]).includes(value);
}
