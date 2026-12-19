/**
 * useEnvironmentsSection — the one section every view shows: the
 * environments' tree and the create behind the section's `+`. Each view
 * mounts it for itself; nothing of it is shared between open sidebars.
 */

import { useEnvironments } from '@openheaders/ui/shared/hooks/readers/useEnvironments';
import { useEnvSwitcher } from '../../../services/env-switcher';
import type { FrameState } from '../frame/use-frame-state';
import type { SidebarTree } from '../rows/tree-row';
import { useEnvironmentTree } from '../trees/environments/use-environment-tree';
import type { SidebarOffers } from '../useSidebarOffers';
import { useNewEnvironment } from '../writes/use-creates';
import type { SidebarActions } from './view-props';

interface EnvironmentsSection {
  environments: SidebarTree;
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

  const environmentTree = useEnvironmentTree(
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

  return { environments: environmentTree, createNewEnvironment };
}
