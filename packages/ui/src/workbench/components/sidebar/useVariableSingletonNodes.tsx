import { CodeSandboxOutlined } from '@ant-design/icons';
import { useMemo } from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { useSteadyActions } from '@openheaders/ui/shared/steady-inputs';
import { scopeBadge } from '../shared/scope-colors';
import type { TreeNode } from './types';

interface UseVariableSingletonNodesParams {
  onOpenVault?: () => void;
  onOpenWorkspaceVariables?: () => void;
  onOpenLiveVariables?: () => void;
  onOpenScriptPackages?: () => void;
}

/**
 * Vault / Workspace Variables / Live Variables / Package Library —
 * single-row openers for the full editors. Clicking opens the
 * corresponding editor tab.
 */
export function useVariableSingletonNodes(actions: UseVariableSingletonNodesParams) {
  const t = useT();
  const act = useSteadyActions(actions);
  const vaultNode = useMemo(
    (): TreeNode => ({
      id: 'vault-row',
      kind: 'leaf',
      label: t('workbench.sidebar.singleton.vault'),
      depth: 0,
      expandable: false,
      icon: scopeBadge('vault'),
      canRename: false,
      canDelete: false,
      canAddChild: false,
      onOpen: () => act.onOpenVault?.(),
    }),
    [act, t],
  );

  const workspaceVarsNode = useMemo(
    (): TreeNode => ({
      id: 'workspace-vars-row',
      kind: 'leaf',
      label: t('workbench.sidebar.singleton.workspaceVariables'),
      depth: 0,
      expandable: false,
      icon: scopeBadge('workspace'),
      canRename: false,
      canDelete: false,
      canAddChild: false,
      onOpen: () => act.onOpenWorkspaceVariables?.(),
    }),
    [act, t],
  );

  const liveVarsNode = useMemo(
    (): TreeNode => ({
      id: 'live-vars-row',
      kind: 'leaf',
      label: t('workbench.sidebar.singleton.liveVariables'),
      depth: 0,
      expandable: false,
      icon: scopeBadge('live'),
      canRename: false,
      canDelete: false,
      canAddChild: false,
      onOpen: () => act.onOpenLiveVariables?.(),
    }),
    [act, t],
  );

  const scriptPackagesNode = useMemo(
    (): TreeNode => ({
      id: 'script-packages-row',
      kind: 'leaf',
      label: t('workbench.sidebar.singleton.packageLibrary'),
      depth: 0,
      expandable: false,
      icon: <CodeSandboxOutlined />,
      canRename: false,
      canDelete: false,
      canAddChild: false,
      onOpen: () => act.onOpenScriptPackages?.(),
    }),
    [act, t],
  );

  return { vaultNode, workspaceVarsNode, liveVarsNode, scriptPackagesNode };
}
