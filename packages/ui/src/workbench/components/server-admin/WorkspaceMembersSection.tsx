/**
 * Workspace › Members: who is in the shown workspace and the role each
 * holds, read from the server that speaks for it. Every member reads the
 * list, their own line marked by the server; the header row's Add member, a role's box and a line's removal
 * are drawn for a reader who may change members (`workspaceMembersOffers`).
 * Each of them changes the page's draft (`MembersModel`) and waits for
 * Save, as a user's roles do on the Users page: a changed or an added
 * line carries the unsaved dot, a removed one stays, struck through,
 * with the way to take the removal back. The server re-gates every call
 * a Save makes, and its refusal is said in its own words.
 *
 * The page is laid out as the family's lists are: the search and the
 * main action in the editors' header row, the head, and a bordered list
 * whose columns sort and filter it. A members list always holds a line:
 * the reader's own, or the owner's.
 */

import { UserAddOutlined } from '@ant-design/icons';
import type { WorkspaceMemberRow } from '@openheaders/core/capabilities';
import { Button, Spin, theme } from 'antd';
import { useMemo, useState } from 'react';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { useHeldActs } from '@openheaders/ui/shared/permissions/useHeldActs';
import { workspaceMembersOffers } from '@openheaders/ui/workbench/offers/workspace-offers';
import { useWorkbenchEditingScopeWorkspaceId } from '../../hooks/EditingScopeWorkspaceContext';
import ListBox from './ListBox';
import ListSearch from './ListSearch';
import AddMemberDialog from './members/AddMemberDialog';
import { memberFilters } from './members/member-filters';
import { useMembersModel } from './members/MembersModel';
import MembersTable from './members/MembersTable';
import type { DraftedMemberState } from './members/members-draft';
import { searchMembers } from './members/members-view';
import RolesLine from './members/RolesLine';
import NoMatch from './NoMatch';
import { useAdministrationSave } from './tab-save/AdministrationSave';
import { useListFilters } from './use-list-filters';
import WorkspacePage from './WorkspacePage';

const NO_MEMBERS: readonly WorkspaceMemberRow[] = [];

const WorkspaceMembersSection: React.FC = () => {
  const t = useT();
  const { token } = theme.useToken();
  const workspaceId = useWorkbenchEditingScopeWorkspaceId();
  const { lines, addable, failed, error, saving, wantRole, wantRemoved, unwant } = useMembersModel();
  const save = useAdministrationSave();
  const held = useHeldActs(workspaceId);
  const canChange = workspaceMembersOffers(held).members;
  const [query, setQuery] = useState('');
  const [adding, setAdding] = useState(false);
  const whole = useMemo(() => lines?.map((line) => line.member) ?? NO_MEMBERS, [lines]);
  const states = useMemo(
    () => new Map<string, DraftedMemberState>(lines?.map((line) => [line.member.userId, line.state])),
    [lines],
  );
  const { shown, filterOf, clear } = useListFilters(whole, searchMembers(whole, query), memberFilters(whole, t));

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
        save={canChange ? save : undefined}
        count={lines?.length}
        shown={lines === null ? undefined : shown.length}
        alsoSays={held.known && !canChange ? t('workbench.workspace.members.readOnlyHint') : undefined}
      >
        {failed ? (
          <div role="alert" style={{ color: token.colorError }} data-testid="workspace-members-failed">
            {error ?? t('workbench.workspace.members.loadFailed')}
          </div>
        ) : lines === null ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: 24 }}>
            <Spin size="small" />
          </div>
        ) : (
          <ListBox testId="workspace-members-list">
            <MembersTable
              members={shown}
              stateOf={(member) => states.get(member.userId) ?? 'kept'}
              canChange={canChange}
              locked={saving}
              onRole={(member, role) => wantRole(member.userId, role)}
              onRemove={(member) => wantRemoved(member.userId)}
              onUndo={(member) => unwant(member.userId)}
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
          candidates={addable}
          onAdd={(candidate, role) => wantRole(candidate.userId, role)}
          onClose={() => setAdding(false)}
        />
      )}
    </>
  );
};

export default WorkspaceMembersSection;
