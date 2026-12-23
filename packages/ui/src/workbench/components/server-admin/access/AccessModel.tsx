/**
 * The Access page's model, held above Administration's pages so it
 * outlives a move from one page to another: the shown workspace, the
 * choice of who can see it that the reader wants and has not saved, and
 * that choice's save. A choice put back to the stored one is no change,
 * and a draft is the workspace's it was made on.
 */

import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { type UseWorkspacesApi, useWorkspaces } from '@openheaders/ui/shared/hooks/readers/useWorkspaces';
import { useWorkbenchEditingScopeWorkspaceId } from '../../../hooks/EditingScopeWorkspaceContext';
import { type DraftSaveOutcome, type HeldDraft, NOTHING_SENT } from '../tab-save/held-draft';
import type { Visibility } from './visibility';

export interface AccessModel extends HeldDraft {
  /** The shown workspace; null while none is. */
  readonly workspace: UseWorkspacesApi['workspaces'][number] | null;
  /** The choice wanted and not saved; null where the stored one stands. */
  readonly wanted: Visibility | null;
  wantVisibility(next: Visibility): void;
}

interface HeldChoice {
  readonly workspaceId: string | null;
  readonly wanted: Visibility | null;
}

const AccessModelContext = createContext<AccessModel | null>(null);

export function useAccessModel(): AccessModel {
  const model = useContext(AccessModelContext);
  if (model === null) throw new Error('useAccessModel must be used under an AccessModelProvider');
  return model;
}

export const AccessModelProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const t = useT();
  const workspaceId = useWorkbenchEditingScopeWorkspaceId();
  const { workspaces, updateWorkspace } = useWorkspaces();
  const workspace = workspaces.find((candidate) => candidate.id === workspaceId) ?? null;
  const [held, setHeld] = useState<HeldChoice>({ workspaceId, wanted: null });
  const [saving, setSaving] = useState(false);
  // A workspace that stores no word is private.
  const stored = workspace?.visibility ?? 'private';
  const wanted = held.workspaceId === workspaceId && held.wanted !== stored ? held.wanted : null;

  const save = useCallback(async (): Promise<DraftSaveOutcome> => {
    if (workspace === null || wanted === null || saving) return NOTHING_SENT;
    setSaving(true);
    try {
      const result = await updateWorkspace(workspace.id, { visibility: wanted });
      if (!result.success) return { sent: 1, firstFailure: t('workbench.workspace.members.updateFailed') };
      // What landed is no longer wanted: a later change of the stored word is not this draft's.
      setHeld({ workspaceId: workspace.id, wanted: null });
      return { sent: 1, firstFailure: null };
    } finally {
      setSaving(false);
    }
  }, [workspace, wanted, saving, updateWorkspace, t]);

  const model = useMemo<AccessModel>(
    () => ({
      workspace,
      wanted,
      isDirty: wanted !== null,
      saving,
      save,
      wantVisibility: (next) => setHeld({ workspaceId, wanted: next }),
    }),
    [workspace, wanted, saving, save, workspaceId],
  );

  return <AccessModelContext.Provider value={model}>{children}</AccessModelContext.Provider>;
};
