/** How a branch stands against its remote branch, in a word or two. */

import type { WorkspaceTreeGitStatusWire } from '@openheaders/core/bridge';
import type { Translate } from '@openheaders/ui/context/LocaleContext';
import { remoteStateOf } from './git-row';

export function remoteWord(status: WorkspaceTreeGitStatusWire, t: Translate): string {
  const state = remoteStateOf(status);
  if (state === 'none') return t('workbench.serverAdmin.git.noRemote');
  if (state === 'sync') return t('workbench.serverAdmin.git.inSync');
  const ahead = t('workbench.serverAdmin.git.ahead', { count: status.ahead ?? 0 });
  const behind = t('workbench.serverAdmin.git.behind', { count: status.behind ?? 0 });
  return state === 'diverged' ? `${ahead}, ${behind}` : state === 'ahead' ? ahead : behind;
}
