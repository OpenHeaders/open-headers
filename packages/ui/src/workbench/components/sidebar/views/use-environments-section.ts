/**
 * useEnvironmentsSection — the one section every view shows: the
 * environments' rows and the create behind the section's `+`. Each view
 * mounts it for itself; nothing of it is shared between open sidebars.
 */

import { useEnvironments } from '@openheaders/ui/shared/hooks/readers/useEnvironments';
import { useEnvSwitcher } from '../../../services/env-switcher';
import type { FrameState } from '../frame/use-frame-state';
import type { TreeNode } from '../types';
import { useEnvironmentNodes } from '../useEnvironmentNodes';
import type { SidebarOffers } from '../useSidebarOffers';
import { useNewEnvironment } from '../writes/use-creates';
import type { SidebarActions } from './view-props';

interface EnvironmentsSection {
  environmentNodes: TreeNode[];
  createNewEnvironment: (() => Promise<void>) | undefined;
}

export function useEnvironmentsSection(
  offers: SidebarOffers,
  frame: FrameState,
  sectionOpen: boolean,
  actions: SidebarActions,
): EnvironmentsSection {
  const {
    environments,
    activeEnvironmentId,
    defaultEnvironmentId,
    createEnvironment,
    renameEnvironment,
    deleteEnvironment,
    setDefaultEnvironment,
  } = useEnvironments();
  const { pickActiveEnvironment } = useEnvSwitcher();

  const environmentNodes = useEnvironmentNodes(
    {
      offers: offers.rows.environments,
      sectionOpen,
      environments,
      activeEnvironmentId,
      defaultEnvironmentId,
      filterText: frame.filterText,
    },
    {
      setRenamingId: frame.setRenamingId,
      confirmDelete: frame.confirmDelete,
      renameEnvironment,
      deleteEnvironment,
      pickActiveEnvironment,
      setDefaultEnvironment,
      onSelectEnvironment: actions.onSelectEnvironment,
      onExportEntity: actions.onExportEntity,
    },
  );

  const createNewEnvironment = useNewEnvironment({
    offered: offers.creates.environment,
    environments,
    createEnvironment,
    setSectionsExpanded: actions.setSectionsExpanded,
    onSelectEnvironment: actions.onSelectEnvironment,
  });

  return { environmentNodes, createNewEnvironment };
}
