/**
 * The workspace's members in the Administration table (`AdminTable`),
 * one line a member: who it is, and the role held. An owner changes a
 * role from a box on the line and removes a member from the line's end;
 * both change the page's draft and wait for Save. A line the draft
 * removes stays, with the way to take the removal back where its bin
 * stood. A line the page does not change — an owner's, a managed one,
 * the server operator's — says its role as a word and offers no removal,
 * and so does every line for a reader who may not change members. A
 * line does not open: it has no more to say.
 */

import type { WorkspaceMemberRow } from '@openheaders/core/capabilities';
import { Button, Select, theme } from 'antd';
import type React from 'react';
import { useLocale } from '@openheaders/ui/context/LocaleContext';
import AdminTable, { type AdminRowAttributes } from '../AdminTable';
import type { AdminColumn } from '../admin-columns';
import { compareNames } from '../compare-names';
import type { ColumnFilter } from '../list-filter';
import RowActions from '../RowActions';
import { isDirectoryRole, ROLE_LABELS } from '../users/directory-roles';
import MemberCell from './MemberCell';
import { ASSIGNABLE_ROLES, type AssignableRole, isAssignableRole, isTouchable } from './member-facts';
import type { DraftedMemberState } from './members-draft';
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
  /** What the page's draft did to a member's line. */
  stateOf: (member: WorkspaceMemberRow) => DraftedMemberState;
  /** The reader may change members: the boxes and the removals are drawn. */
  canChange: boolean;
  /** A Save is being written: the draft is not changed under it. */
  locked: boolean;
  onRole: (member: WorkspaceMemberRow, role: AssignableRole) => void;
  onRemove: (member: WorkspaceMemberRow) => void;
  onUndo: (member: WorkspaceMemberRow) => void;
  filterOf: (column: string) => ColumnFilter | undefined;
  /** What the list says when a search or a filter leaves it no member. */
  empty: React.ReactNode;
}> = ({ members, stateOf, canChange, locked, onRole, onRemove, onUndo, filterOf, empty }) => {
  const { t, locale } = useLocale();
  const { token } = theme.useToken();
  const roleOptions = ASSIGNABLE_ROLES.map((role) => ({ value: role, label: t(ROLE_LABELS[role]) }));

  const columns: AdminColumn<WorkspaceMemberRow>[] = [
    {
      key: 'member',
      title: t('workbench.serverAdmin.members.columnMember'),
      sorter: (a, b) => compareNames(a.displayName, b.displayName, locale),
      filter: filterOf('member'),
      render: (member) => <MemberCell member={member} state={stateOf(member)} />,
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
            disabled={locked || stateOf(member) === 'removed'}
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
      width: 64,
      align: 'right',
      render: (member) => {
        if (!isTouchable(member)) return null;
        return stateOf(member) === 'removed' ? (
          <RowActions held>
            <Button
              type="text"
              size="small"
              disabled={locked}
              onClick={() => onUndo(member)}
              data-testid={`workspace-members-undo-${member.userId}`}
            >
              {t('workbench.serverAdmin.grants.undo')}
            </Button>
          </RowActions>
        ) : (
          <RemoveMember member={member} disabled={locked} onRemove={onRemove} />
        );
      },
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
