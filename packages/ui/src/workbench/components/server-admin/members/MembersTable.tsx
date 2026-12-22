/**
 * The workspace's members in the Administration table (`AdminTable`),
 * one line a member: who it is, and the role held. An owner changes a
 * role from a box on the line and removes a member from the line's end;
 * both are written at once. A line the page does not change — an
 * owner's, a managed one, the server operator's — says its role as a
 * word and offers no removal, and so does every line for a reader who
 * may not change members. A line does not open: it has no more to say.
 */

import type { WorkspaceMemberRow } from '@openheaders/core/capabilities';
import { Select, theme } from 'antd';
import type React from 'react';
import { useLocale } from '@openheaders/ui/context/LocaleContext';
import AdminTable, { type AdminRowAttributes } from '../AdminTable';
import type { AdminColumn } from '../admin-columns';
import { compareNames } from '../compare-names';
import type { ColumnFilter } from '../list-filter';
import { isDirectoryRole, ROLE_LABELS } from '../users/directory-roles';
import MemberCell from './MemberCell';
import { ASSIGNABLE_ROLES, type AssignableRole, isAssignableRole, isTouchable } from './member-facts';
import { compareRoles } from './members-view';
import RemoveMember from './RemoveMember';

const ROLE_BOX_WIDTH = 104;
/** A select's own inset: a role said as a word starts where a role in a box does. */
const ROLE_BOX_INSET = 8;

const memberKey = (member: WorkspaceMemberRow): string => member.userId;
const rowProps = (member: WorkspaceMemberRow): AdminRowAttributes => ({
  className: 'oh-admin-row',
  'data-testid': `workspace-members-row-${member.userId}`,
});
const opensNothing = (): React.ReactNode => null;

const MembersTable: React.FC<{
  members: readonly WorkspaceMemberRow[];
  selfEmail: string | null;
  /** The reader may change members: the boxes and the removals are drawn. */
  canChange: boolean;
  writing: boolean;
  onRole: (member: WorkspaceMemberRow, role: AssignableRole) => void;
  onRemove: (member: WorkspaceMemberRow) => void;
  filterOf: (column: string) => ColumnFilter | undefined;
  /** What the list says when a search or a filter leaves it no member. */
  empty: React.ReactNode;
}> = ({ members, selfEmail, canChange, writing, onRole, onRemove, filterOf, empty }) => {
  const { t, locale } = useLocale();
  const { token } = theme.useToken();
  const roleOptions = ASSIGNABLE_ROLES.map((role) => ({ value: role, label: t(ROLE_LABELS[role]) }));

  const columns: AdminColumn<WorkspaceMemberRow>[] = [
    {
      key: 'member',
      title: t('workbench.serverAdmin.members.columnMember'),
      sorter: (a, b) => compareNames(a.displayName, b.displayName, locale),
      filter: filterOf('member'),
      render: (member) => <MemberCell member={member} isSelf={selfEmail !== null && member.email === selfEmail} />,
    },
    {
      key: 'role',
      title: t('workbench.serverAdmin.members.columnRole'),
      width: 150,
      sorter: compareRoles,
      filter: filterOf('role'),
      render: (member) =>
        canChange && isTouchable(member) && isAssignableRole(member.role) ? (
          <Select<AssignableRole>
            size="small"
            style={{ width: ROLE_BOX_WIDTH }}
            value={member.role}
            options={roleOptions}
            disabled={writing}
            onChange={(next) => onRole(member, next)}
            data-testid={`workspace-members-role-${member.userId}`}
          />
        ) : (
          <span
            style={{ paddingLeft: canChange ? ROLE_BOX_INSET : 0, color: token.colorText }}
            data-testid={`workspace-members-role-word-${member.userId}`}
          >
            {/* A role a newer server says stands as it said it — never a refusal. */}
            {isDirectoryRole(member.role) ? t(ROLE_LABELS[member.role]) : member.role}
          </span>
        ),
    },
  ];
  if (canChange) {
    columns.push({
      key: 'remove',
      title: '',
      width: 44,
      align: 'right',
      render: (member) =>
        isTouchable(member) ? <RemoveMember member={member} disabled={writing} onRemove={onRemove} /> : null,
    });
  }

  return (
    <AdminTable<WorkspaceMemberRow>
      rows={members}
      rowKey={memberKey}
      columns={columns}
      onRow={rowProps}
      openKey={null}
      renderOpen={opensNothing}
      empty={empty}
    />
  );
};

export default MembersTable;
