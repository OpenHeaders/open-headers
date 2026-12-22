/**
 * Workspace › Access: who can see the shown workspace besides its
 * members, and its public link. Every member reads the fact; the
 * choices are drawn for a reader who may change who sees it, the public
 * link's card for one who may share it (`workspaceMembersOffers`), and
 * the server re-gates every call. Public is a choice only on a host with
 * the public-link plane, and cannot be chosen where the server's
 * operator has public links off.
 */

import { getCapability } from '@openheaders/core/capabilities';
import { App as AntApp } from 'antd';
import { useMemo, useState } from 'react';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { useWorkspaces } from '@openheaders/ui/shared/hooks/readers/useWorkspaces';
import { useHeldActs } from '@openheaders/ui/shared/permissions/useHeldActs';
import { useOrgServesPublicCopies } from '@openheaders/ui/shared/workspace-org/use-org-public-copies';
import { workspaceMembersOffers } from '@openheaders/ui/workbench/offers/workspace-offers';
import { useWorkbenchEditingScopeWorkspaceId } from '../../hooks/EditingScopeWorkspaceContext';
import PublicLinkCard from './access/PublicLinkCard';
import VisibilityCard, { type VisibilityChoice } from './access/VisibilityCard';
import { knownVisibility, type Visibility, visibilityChoices } from './access/visibility';
import WorkspacePage from './WorkspacePage';

const ACCESS_WIDTH = 720;

const WorkspaceAccessSection: React.FC = () => {
  const t = useT();
  const { message } = AntApp.useApp();
  const workspaceId = useWorkbenchEditingScopeWorkspaceId();
  const { workspaces, updateWorkspace } = useWorkspaces();
  const workspace = workspaces.find((candidate) => candidate.id === workspaceId) ?? null;
  const held = useHeldActs(workspaceId);
  const offers = workspaceMembersOffers(held);
  const publicShare = useMemo(() => getCapability('workspacePublicShare')?.(), []);
  const linksOff = useOrgServesPublicCopies(workspace?.orgId ?? null) === false;
  const [writing, setWriting] = useState(false);

  const chosen = knownVisibility(workspace?.visibility, publicShare !== undefined);
  const choices: VisibilityChoice[] = visibilityChoices(publicShare !== undefined).map((value) => ({
    value,
    refused: value === 'public' && linksOff ? t('workbench.serverAdmin.access.publicLinksOff') : undefined,
  }));

  async function choose(next: Visibility): Promise<void> {
    if (workspace === null) return;
    setWriting(true);
    try {
      const result = await updateWorkspace(workspace.id, { visibility: next });
      if (result.success) message.success(t('workbench.workspace.members.visibilityUpdatedToast'));
      else message.error(t('workbench.workspace.members.updateFailed'));
    } finally {
      setWriting(false);
    }
  }

  return (
    <WorkspacePage
      section="access"
      alsoSays={held.known && !offers.visibility ? t('workbench.serverAdmin.access.readOnlyHint') : undefined}
    >
      {workspace !== null && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, maxWidth: ACCESS_WIDTH }}>
          <VisibilityCard
            stored={workspace.visibility}
            chosen={chosen}
            choices={choices}
            canChange={offers.visibility}
            writing={writing}
            onChoose={(next) => void choose(next)}
          />
          {publicShare !== undefined && offers.publicLink && !linksOff && (
            <PublicLinkCard
              api={publicShare}
              workspaceId={workspace.id}
              workspaceName={workspace.name}
              isPublic={chosen === 'public'}
            />
          )}
        </div>
      )}
    </WorkspacePage>
  );
};

export default WorkspaceAccessSection;
