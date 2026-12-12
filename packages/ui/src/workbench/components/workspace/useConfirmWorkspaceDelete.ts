/**
 * useConfirmWorkspaceDelete — the question a delete of a workspace asks,
 * wherever it is pressed: the Workspace Manager's Delete, and Apply
 * again on a removal the server did not accept.
 */

import { useT } from '@openheaders/ui/context/LocaleContext';
import { App as AntApp } from 'antd';
import { useCallback } from 'react';

/** Asks whether to delete the workspace named `name`, and runs `onDelete` on a yes. */
export type ConfirmWorkspaceDelete = (name: string, onDelete: () => Promise<void>) => void;

export function useConfirmWorkspaceDelete(): ConfirmWorkspaceDelete {
  const t = useT();
  const { modal } = AntApp.useApp();

  return useCallback<ConfirmWorkspaceDelete>(
    (name, onDelete) => {
      modal.confirm({
        title: t('workbench.workspace.deleteTitle', { name }),
        content: t('workbench.workspace.deleteBody'),
        okText: t('workbench.workspace.deleteOk'),
        okButtonProps: { danger: true },
        onOk: onDelete,
      });
    },
    [modal, t],
  );
}
