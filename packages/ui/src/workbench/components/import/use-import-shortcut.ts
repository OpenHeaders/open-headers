/**
 * useImportShortcut — the Save chord of the import dialogs: while the
 * dialog is open, Cmd/Ctrl+S triggers the import. Declared as a layer
 * of the page's keymap, so the press is the dialog's and never the
 * workbench's own Save. Returns the platform shortcut label for
 * tooltips and hint bars.
 */

import { useFixedSaveKey } from '@openheaders/ui/shared/hooks/dom/useFixedSaveKey';
import { useShortcutLabel } from '../../hooks/useWorkspaceShortcuts';

export function useImportShortcut(open: boolean, canImport: boolean, onImport: () => void): string {
  const saveLabel = useShortcutLabel('save');
  useFixedSaveKey(() => {
    if (canImport) onImport();
  }, open);
  return saveLabel;
}
