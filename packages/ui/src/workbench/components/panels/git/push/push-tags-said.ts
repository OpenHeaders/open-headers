/**
 * push-tags-said — what a push that was asked for tags says of them,
 * off the host's answer: how many the remote took, and a line of its
 * own for the tags the remote holds at another commit and for a push
 * of tags that failed. Pure: each surface shows the lines its own way,
 * beside its own word that the branch went.
 */

import type { WorkspaceTreePushedTagsWire } from '@openheaders/core/bridge';
import type { Translate } from '@openheaders/ui/context/LocaleContext';

export interface PushTagsSaid {
  /** How many tags the remote took. */
  sent: string;
  /** What did not go, a line a cause. */
  problems: string[];
}

export function pushTagsSaid(tags: WorkspaceTreePushedTagsWire, t: Translate): PushTagsSaid {
  const problems: string[] = [];
  if (tags.exists.length > 0) problems.push(t('workbench.gitPush.tags.exists', { names: tags.exists.join(', ') }));
  if (tags.failed !== undefined) problems.push(t('workbench.gitPush.tags.failed', { detail: tags.failed }));
  return { sent: t('workbench.gitPush.tags.sent', { count: tags.sent.length }), problems };
}
