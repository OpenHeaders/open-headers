/**
 * Workspace › Access: who can see the shown workspace besides its
 * members, and its public link. Every member reads the fact; the
 * choices are drawn for a reader who may change who sees it, the public
 * link's card for one who may share it (`workspaceMembersOffers`), and
 * the server re-gates every call. Public is a choice only on a host with
 * the public-link plane, and cannot be chosen where the server's
 * operator has public links off.
 *
 * A choice changes the page's draft (`AccessModel`) and waits for Save,
 * as a user's roles do on the Users page. The public link's card speaks
 * of the stored choice — a link is of a workspace that is public, not of
 * one wanted so — and each of its acts, behind a review or a confirm of
 * its own, is written at once.
 */

import { getCapability } from '@openheaders/core/capabilities';
import { useMemo } from 'react';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { useHeldActs } from '@openheaders/ui/shared/permissions/useHeldActs';
import { useOrgServesPublicCopies } from '@openheaders/ui/shared/workspace-org/use-org-public-copies';
import { workspaceMembersOffers } from '@openheaders/ui/workbench/offers/workspace-offers';
import { useWorkbenchEditingScopeWorkspaceId } from '../../hooks/EditingScopeWorkspaceContext';
import { useAccessModel } from './access/AccessModel';
import PublicLinkCard from './access/PublicLinkCard';
import VisibilityCard, { type VisibilityChoice } from './access/VisibilityCard';
import { knownVisibility, visibilityChoices } from './access/visibility';
import { useAdministrationSave } from './tab-save/AdministrationSave';
import WorkspacePage from './WorkspacePage';

const ACCESS_WIDTH = 720;

const WorkspaceAccessSection: React.FC = () => {
  const t = useT();
  const { workspace, wanted, saving, wantVisibility } = useAccessModel();
  const save = useAdministrationSave();
  const held = useHeldActs(useWorkbenchEditingScopeWorkspaceId());
  const offers = workspaceMembersOffers(held);
  const publicShare = useMemo(() => getCapability('workspacePublicShare')?.(), []);
  const linksOff = useOrgServesPublicCopies(workspace?.orgId ?? null) === false;

  const stored = knownVisibility(workspace?.visibility, publicShare !== undefined);
  const choices: VisibilityChoice[] = visibilityChoices(publicShare !== undefined).map((value) => ({
    value,
    refused: value === 'public' && linksOff ? t('workbench.serverAdmin.access.publicLinksOff') : undefined,
  }));

  return (
    <WorkspacePage
      section="access"
      save={offers.visibility ? save : undefined}
      alsoSays={held.known && !offers.visibility ? t('workbench.serverAdmin.access.readOnlyHint') : undefined}
    >
      {workspace !== null && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, maxWidth: ACCESS_WIDTH }}>
          <VisibilityCard
            stored={workspace.visibility}
            chosen={stored === null ? null : (wanted ?? stored)}
            unsaved={wanted}
            choices={choices}
            canChange={offers.visibility}
            locked={saving}
            onChoose={wantVisibility}
          />
          {publicShare !== undefined && offers.publicLink && !linksOff && (
            <PublicLinkCard
              api={publicShare}
              workspaceId={workspace.id}
              workspaceName={workspace.name}
              isPublic={stored === 'public'}
            />
          )}
        </div>
      )}
    </WorkspacePage>
  );
};

export default WorkspaceAccessSection;
