/** The recent log, read when it is asked for, and one file's own history beside it. */

import type { WorkspaceTreeLogEntryWire } from '@openheaders/core/bridge';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { App as AntApp } from 'antd';
import { useState } from 'react';
import type { GitSeat } from './seat';

/** How many commits a read of the log asks for. */
const HISTORY_LIMIT = 20;

export interface FileHistory {
  path: string;
  entries: WorkspaceTreeLogEntryWire[];
}

export interface HistoryGesture {
  open: boolean;
  loading: boolean;
  entries: WorkspaceTreeLogEntryWire[];
  error: string | null;
  /** Reads the log and shows it, or hides it where it is shown. */
  toggle: () => Promise<void>;
  fileHistory: FileHistory | null;
  setFileHistory: (history: FileHistory | null) => void;
  /** The path whose history is being read, if one is. */
  fileHistoryLoading: string | null;
  openFileHistory: (filePath: string) => Promise<void>;
}

export function useHistory({ call, workspaceId }: GitSeat): HistoryGesture {
  const t = useT();
  const { message } = AntApp.useApp();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [entries, setEntries] = useState<WorkspaceTreeLogEntryWire[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [fileHistory, setFileHistory] = useState<FileHistory | null>(null);
  const [fileHistoryLoading, setFileHistoryLoading] = useState<string | null>(null);

  const toggle = async (): Promise<void> => {
    if (open) {
      setOpen(false);
      return;
    }
    if (workspaceId === null) return;
    setLoading(true);
    setError(null);
    try {
      const result = await call('oh.workspaceTree.log', { workspaceId, limit: HISTORY_LIMIT });
      if (result.ok) {
        setEntries(result.entries);
        setOpen(true);
      } else {
        setError(t('workbench.settings.gitPane.git.history.loadFailed', { detail: result.detail ?? result.reason }));
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const openFileHistory = async (filePath: string): Promise<void> => {
    if (workspaceId === null) return;
    setFileHistoryLoading(filePath);
    try {
      const result = await call('oh.workspaceTree.fileLog', { workspaceId, path: filePath, limit: HISTORY_LIMIT });
      if (result.ok) {
        setFileHistory({ path: filePath, entries: result.entries });
      } else {
        message.error(
          t('workbench.settings.gitPane.git.history.loadFailed', { detail: result.detail ?? result.reason }),
        );
      }
    } catch (err) {
      message.error((err as Error).message);
    } finally {
      setFileHistoryLoading(null);
    }
  };

  return { open, loading, entries, error, toggle, fileHistory, setFileHistory, fileHistoryLoading, openFileHistory };
}
