/**
 * What the Users columns filter by: the kind of record, the roles a
 * user has on their workspaces as the page's draft leaves them, and
 * when they were last seen. The keys are the table's columns'.
 */

import type { MessageKey } from '@openheaders/i18n';
import type { Translate } from '@openheaders/ui/context/LocaleContext';
import type { FilterValue, ListFilters } from '../list-filter';
import { momentFilter } from '../moment-filter';
import type { DirectoryUser } from '../use-server-directory';
import { type DirectoryRole, isDirectoryRole, ROLE_LABELS } from './directory-roles';
import { isDeactivated, isServiceAccount } from './user-facts';
import type { UsersDraft } from './users-draft';
import { rolesOf } from './users-view';

type UserKind = 'people' | 'services' | 'deactivated';

const KINDS: ReadonlyArray<{ kind: UserKind; label: MessageKey }> = [
  { kind: 'people', label: 'workbench.serverAdmin.users.shownPeople' },
  { kind: 'services', label: 'workbench.serverAdmin.users.shownServices' },
  { kind: 'deactivated', label: 'workbench.serverAdmin.users.shownDeactivated' },
];

/** People are the active human records; a service account is one deactivated or not. */
function isOfKind(user: DirectoryUser, kind: string): boolean {
  if (kind === 'people') return !isServiceAccount(user) && !isDeactivated(user);
  return kind === 'services' ? isServiceAccount(user) : kind === 'deactivated' && isDeactivated(user);
}

const ROLES_OFFERED: readonly DirectoryRole[] = ['owner', 'editor', 'viewer'];
/** No role is spelled so: a server's role is a word. */
const NO_ACCESS = 'oh:none';

/** The known roles, then any a newer server says, in its own word, then no access at all. */
function rolesOffered(users: readonly DirectoryUser[], draft: UsersDraft, t: Translate): FilterValue[] {
  const newer = new Set(users.flatMap((user) => rolesOf(user, draft)).filter((role) => !isDirectoryRole(role)));
  return [
    ...ROLES_OFFERED.map((role) => ({ value: role, label: t(ROLE_LABELS[role]) })),
    ...[...newer].map((role) => ({ value: role, label: role })),
    { value: NO_ACCESS, label: t('workbench.serverAdmin.list.noAccess') },
  ];
}

export function userFilters(
  users: readonly DirectoryUser[],
  draft: UsersDraft,
  now: number,
  t: Translate,
): ListFilters<DirectoryUser> {
  return {
    user: { values: KINDS.map(({ kind, label }) => ({ value: kind, label: t(label) })), has: isOfKind },
    access: {
      values: rolesOffered(users, draft, t),
      has: (user, value) => {
        const roles = rolesOf(user, draft);
        return value === NO_ACCESS ? roles.length === 0 : roles.includes(value);
      },
    },
    lastSeen: momentFilter((user) => user.lastSeenAt, now, t),
  };
}
