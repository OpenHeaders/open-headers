/**
 * What the Members list's heads narrow it by: people or service
 * accounts under Member, and the roles under Role — the known three,
 * then any a newer server says, in its own word.
 */

import type { WorkspaceMemberRow } from '@openheaders/core/capabilities';
import type { Translate } from '@openheaders/ui/context/LocaleContext';
import type { FilterValue, ListFilters } from '../list-filter';
import { isDirectoryRole, ROLE_LABELS } from '../users/directory-roles';
import { isServiceAccount } from './member-facts';

const ROLES_OFFERED = ['owner', 'editor', 'viewer'] as const;

function rolesOffered(members: readonly WorkspaceMemberRow[], t: Translate): FilterValue[] {
  const newer = new Set(members.map((member) => member.role).filter((role) => !isDirectoryRole(role)));
  return [
    ...ROLES_OFFERED.map((role) => ({ value: role, label: t(ROLE_LABELS[role]) })),
    ...[...newer].map((role) => ({ value: role, label: role })),
  ];
}

export function memberFilters(members: readonly WorkspaceMemberRow[], t: Translate): ListFilters<WorkspaceMemberRow> {
  return {
    member: {
      values: [
        { value: 'people', label: t('workbench.serverAdmin.users.shownPeople') },
        { value: 'services', label: t('workbench.serverAdmin.users.shownServices') },
      ],
      has: (member, value) => (value === 'services') === isServiceAccount(member),
    },
    role: { values: rolesOffered(members, t), has: (member, value) => member.role === value },
  };
}
