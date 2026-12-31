/**
 * A folder the host would not bind, as the bind form's one sentence —
 * the same under the path field before the press (the probe's answer)
 * and after it (the bind's, the open as a workspace's).
 */

import type { WorkspaceTreeFolderRefusalWire } from '@openheaders/core/bridge';
import type { Translate } from '@openheaders/ui/context/LocaleContext';

export function folderRefusalText(t: Translate, refusal: WorkspaceTreeFolderRefusalWire): string {
  if (refusal.why === 'outside-root') {
    return t('workbench.settings.gitPane.refusal.folderOutsideRoot', { root: refusal.root });
  }
  if (refusal.why === 'no-root') return t('workbench.settings.gitPane.refusal.folderNoRoot');
  if (refusal.why === 'overlaps-binding') return t('workbench.settings.gitPane.refusal.folderOverlapsBinding');
  return t('workbench.settings.gitPane.refusal.folderReservedName');
}
