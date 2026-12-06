/**
 * PanelEnvironmentSelector — the DevTools panel's environment list: the
 * workbench's own selector, compact, beside the workspace list.
 *
 * The panel shows and does not edit. A pick is the device's own; every
 * other entry opens its page in the workbench. "Create new environment"
 * is handed in only where the person may make one.
 */

import type { Environment } from '@openheaders/core/types';
import { openWorkspace } from '@openheaders/ui/shared/workspace-intent';
import EnvironmentSelector from '@openheaders/ui/workbench/components/shell/EnvironmentSelector';
import type React from 'react';
import { usePanelOffers } from '../offers/PanelOffersContext';

const NO_PINNED_ENVIRONMENTS: string[] = [];
const keepNoPins = (): Promise<boolean> => Promise.resolve(true);
const openNoCollectionVariables = (): void => {};

export interface PanelEnvironmentSelectorProps {
  environments: Environment[];
  activeEnvironmentId: string | null;
  onSwitch: (uid: string | null) => void;
}

export const PanelEnvironmentSelector: React.FC<PanelEnvironmentSelectorProps> = ({
  environments,
  activeEnvironmentId,
  onSwitch,
}) => {
  const { createEnvironment: mayCreateEnvironment } = usePanelOffers();
  return (
    <EnvironmentSelector
      compact
      environments={environments}
      activeEnvironmentId={activeEnvironmentId}
      onSwitch={onSwitch}
      // The panel has no collection in view: the selector's pinned and
      // default-collection entries have nothing to act on, and it hides
      // "Collection variables" where no collection is named.
      activeCollectionId={null}
      activeCollectionPinnedEnvIds={NO_PINNED_ENVIRONMENTS}
      activeCollectionDefaultEnvId={null}
      onSetCollectionPinnedEnvs={keepNoPins}
      onOpenCollectionVariables={openNoCollectionVariables}
      onCreateEnvironment={
        mayCreateEnvironment
          ? () => {
              void openWorkspace({ kind: 'create-environment' }, 'devpanel');
            }
          : undefined
      }
      onOpenEnvironment={(uid) => {
        void openWorkspace({ kind: 'edit-environment', uid }, 'devpanel');
      }}
      onOpenWorkspaceVariables={() => {
        void openWorkspace({ kind: 'open-workspace-vars' }, 'devpanel');
      }}
      onOpenVault={() => {
        void openWorkspace({ kind: 'open-vault' }, 'devpanel');
      }}
      onOpenLiveVariables={() => {
        void openWorkspace({ kind: 'open-live-variables' }, 'devpanel');
      }}
    />
  );
};
