/**
 * Workspace › Members: who is in the shown workspace and the role each
 * holds, read from the server that speaks for it. Every member reads the
 * list; the header row's Add member, a role's box and a line's removal
 * are drawn for a reader who may change members (`workspaceMembersOffers`),
 * and each is written at once — the server re-gates every call and its
 * refusal is said in its own words.
 *
 * The page is laid out as the family's lists are: the search and the
 * main action in the editors' header row, the head, and a bordered list
 * whose columns sort and filter it. A members list always holds a line:
 * the reader's own, or the owner's.
 */

import { UserAddOutlined } from '@ant-design/icons';
import type { WorkspaceMemberCandidate, WorkspaceMemberRow } from '@openheaders/core/capabilities';
import { App as AntApp, Button, Spin, theme } from 'antd';
import { useState } from 'react';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { useHeldActs } from '@openheaders/ui/shared/permissions/useHeldActs';
import { workspaceMembersOffers } from '@openheaders/ui/workbench/offers/workspace-offers';
import { useWorkbenchEditingScopeWorkspaceId } from '../../hooks/EditingScopeWorkspaceContext';
import ListBox from './ListBox';
import ListSearch from './ListSearch';
import AddMemberDialog from './members/AddMemberDialog';
import type { AssignableRole } from './members/member-facts';
import { memberFilters } from './members/member-filters';
import MembersTable from './members/MembersTable';
import { searchMembers } from './members/members-view';
import RolesLine from './members/RolesLine';
import { type MemberChange, useWorkspaceMembers } from './members/use-workspace-members';
import NoMatch from './NoMatch';
import { useListFilters } from './use-list-filters';
import { useServerAdminIdentity } from './use-server-admin-status';
import WorkspacePage from './WorkspacePage';

const NO_MEMBERS: readonly WorkspaceMemberRow[] = [];

const WorkspaceMembersSection: React.FC = () => {
  const t = useT();
  const { token } = theme.useToken();
  const { message } = AntApp.useApp();
  const workspaceId = useWorkbenchEditingScopeWorkspaceId();
  const { members, candidates, failed, error, writing, grant, revoke } = useWorkspaceMembers(workspaceId);
  const held = useHeldActs(workspaceId);
  const canChange = workspaceMembersOffers(held).members;
  // Who the server says the reader is: the line that is theirs wears "You".
  const selfEmail = useServerAdminIdentity()?.email ?? null;
  const [query, setQuery] = useState('');
  const [adding, setAdding] = useState(false);
  const whole = members ?? NO_MEMBERS;
  const { shown, filterOf, clear } = useListFilters(whole, searchMembers(whole, query), memberFilters(whole, t));

  /** Says how a change ended, in the server's own words where it refused. */
  async function written(change: Promise<MemberChange>, done: string): Promise<boolean> {
    const result = await change;
    if (result.ok) message.success(done);
    else message.error(result.error ?? t('workbench.workspace.members.updateFailed'));
    return result.ok;
  }

  const changeRole = (member: WorkspaceMemberRow, role: AssignableRole): void =>
    void written(
      grant(member.userId, role),
      t('workbench.workspace.members.updatedToast', { name: member.displayName }),
    );
  const remove = (member: WorkspaceMemberRow): void =>
    void written(revoke(member.userId), t('workbench.workspace.members.removedToast', { name: member.displayName }));
  const add = (candidate: WorkspaceMemberCandidate, role: AssignableRole): Promise<boolean> =>
    written(
      grant(candidate.userId, role),
      t('workbench.workspace.members.addedToast', { name: candidate.displayName }),
    );

  return (
    <>
      <WorkspacePage
        section="members"
        search={
          <ListSearch
            query={query}
            onQuery={setQuery}
            placeholder={t('workbench.serverAdmin.members.searchPlaceholder')}
            testId="workspace-members-search"
          />
        }
        actions={
          canChange ? (
            <Button
              size="small"
              type="primary"
              icon={<UserAddOutlined />}
              style={{ fontSize: 11 }}
              onClick={() => setAdding(true)}
              data-testid="workspace-members-add-open"
            >
              {t('workbench.serverAdmin.members.addMember')}
            </Button>
          ) : undefined
        }
        count={members?.length}
        shown={members === null ? undefined : shown.length}
        alsoSays={held.known && !canChange ? t('workbench.workspace.members.readOnlyHint') : undefined}
      >
        {failed ? (
          <div role="alert" style={{ color: token.colorError }} data-testid="workspace-members-failed">
            {error ?? t('workbench.workspace.members.loadFailed')}
          </div>
        ) : members === null ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: 24 }}>
            <Spin size="small" />
          </div>
        ) : (
          <ListBox testId="workspace-members-list">
            <MembersTable
              members={shown}
              selfEmail={selfEmail}
              canChange={canChange}
              writing={writing}
              onRole={changeRole}
              onRemove={remove}
              filterOf={filterOf}
              empty={
                <NoMatch
                  says={t('workbench.serverAdmin.members.noMatch')}
                  onClear={() => {
                    setQuery('');
                    clear();
                  }}
                />
              }
            />
          </ListBox>
        )}
        <RolesLine />
      </WorkspacePage>
      {canChange && (
        <AddMemberDialog
          open={adding}
          candidates={candidates}
          writing={writing}
          onAdd={add}
          onClose={() => setAdding(false)}
        />
      )}
    </>
  );
};

export default WorkspaceMembersSection;
