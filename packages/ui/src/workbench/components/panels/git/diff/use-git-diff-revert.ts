/**
 * useGitDiffRevert — one change of the pair a diff shows, given up: the
 * working file takes the text the pair makes without the change, if the
 * file still reads as the diff showed it
 * (`oh.workspaceTree.replaceFileText`). Nothing asks first and nothing
 * says it was done: the diff reads its pair again and shows the file
 * without the change. A host's status frame does not move for an edit of
 * a file already changed, so the surface is told to read after every
 * answer. A write that did not land is said. Offered for the pair a diff
 * acts on change by change (`working-text-pair`).
 */

import { hostBridge, type WorkspaceTreeFileDiffPairWire } from '@openheaders/core/bridge';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { App as AntApp } from 'antd';
import { useMemo } from 'react';
import type { GitDiffSource } from '../../../../types';
import { useGitWork } from '../use-git-work';
import { workingTextPair } from './working-text-pair';

export interface GitDiffRevert {
  /** `text` is the working file's without the change. */
  onRevert: (text: string) => void;
}

export function useGitDiffRevert(
  source: GitDiffSource | null | undefined,
  diff: WorkspaceTreeFileDiffPairWire | null,
  /** The host answered a write of the file: the pair on show is read again. */
  onAnswered: () => void,
): GitDiffRevert | undefined {
  const t = useT();
  const { notification } = AntApp.useApp();
  const { atHost } = useGitWork();
  return useMemo(() => {
    const pair = workingTextPair(source, diff);
    if (pair === null) return undefined;
    const { workspaceId, path, newText } = pair;
    const failed = (detail: string): void => {
      notification.error({ title: t('workbench.gitDiff.revert.failed', { detail }) });
    };
    const revert = async (text: string): Promise<void> => {
      try {
        const result = await atHost(t('workbench.gitLog.working.revertChange'), () =>
          hostBridge.call('oh.workspaceTree.replaceFileText', { workspaceId, path, was: newText, text }),
        );
        onAnswered();
        if (result.ok) return;
        if (result.reason === 'changed') notification.warning({ title: t('workbench.gitDiff.revert.changed') });
        else if (result.reason === 'index-locked') notification.error({ title: t('workbench.gitLog.indexLocked') });
        else failed(result.detail ?? result.reason);
      } catch (err) {
        failed(err instanceof Error ? err.message : String(err));
      }
    };
    return { onRevert: (text) => void revert(text) };
  }, [source, diff, onAnswered, notification, atHost, t]);
}
