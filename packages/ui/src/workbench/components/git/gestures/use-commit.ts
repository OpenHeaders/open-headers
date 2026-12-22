/** The explicit Commit gesture: its message, and what the host said of the commit. */

import { useT } from '@openheaders/ui/context/LocaleContext';
import { App as AntApp } from 'antd';
import { useState } from 'react';
import { refusalDetail } from '../../panels/git/kept-local';
import { shortSha } from '../../panels/git/short-sha';
import type { GitSeat } from './seat';

export interface CommitGesture {
  message: string;
  /** A new message lets the last refusal go. */
  setMessage: (message: string) => void;
  committing: boolean;
  error: string | null;
  commit: () => Promise<void>;
}

export function useCommit({ call, workspaceId, refreshGitStatus }: GitSeat): CommitGesture {
  const t = useT();
  const { message: toast } = AntApp.useApp();
  const [message, setDraft] = useState('');
  const [committing, setCommitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const commit = async (): Promise<void> => {
    if (workspaceId === null) return;
    setCommitting(true);
    setError(null);
    try {
      const trimmed = message.trim();
      const result = await call('oh.workspaceTree.commit', {
        workspaceId,
        ...(trimmed !== '' ? { message: trimmed } : {}),
      });
      if (result.ok && result.committed) {
        setDraft('');
        toast.success(t('workbench.settings.gitPane.git.committed', { sha: shortSha(result.sha ?? '') }));
      } else if (result.ok) {
        toast.info(t('workbench.settings.gitPane.git.nothingToCommit'));
      } else {
        setError(t('workbench.settings.gitPane.git.commitFailed', { detail: refusalDetail(result, t) }));
      }
      await refreshGitStatus();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setCommitting(false);
    }
  };

  return {
    message,
    setMessage: (next) => {
      setDraft(next);
      setError(null);
    },
    committing,
    error,
    commit,
  };
}
