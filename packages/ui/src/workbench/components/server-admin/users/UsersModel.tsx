/**
 * The Users page's model, held above Administration's pages so it
 * outlives a move from one page to another: the directory, the draft of
 * what the reader wants changed, and that draft's save.
 *
 * The draft is one of the tab's unsaved works, as an editor's is: the
 * tab's one Save (`AdministrationSave`) writes it with the others.
 * Nothing is read from the server until the Users page is first shown.
 */

import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { type DraftSaveOutcome, type HeldDraft, NOTHING_SENT } from '../tab-save/held-draft';
import { type DirectoryUser, type UseServerDirectoryApi, useServerDirectory } from '../use-server-directory';
import type { DirectoryRole } from './directory-roles';
import { saveUsersDraft } from './save-users-draft';
import { type UserActions, useUserActions } from './use-user-actions';
import {
  draftChanges,
  draftFlag,
  draftRole,
  EMPTY_DRAFT,
  isDraftDirty,
  type OrganizationFlag,
  pruneDraft,
  type UsersDraft,
  undraftRole,
} from './users-draft';

export interface UsersModel extends UseServerDirectoryApi, HeldDraft {
  actions: UserActions;
  draft: UsersDraft;
  wantRole: (user: DirectoryUser, workspaceId: string, role: DirectoryRole | null) => void;
  unwantRole: (user: DirectoryUser, workspaceId: string) => void;
  wantFlag: (user: DirectoryUser, flag: OrganizationFlag, allowed: boolean) => void;
}

const UsersModelContext = createContext<UsersModel | null>(null);

export function useUsersModel(): UsersModel {
  const model = useContext(UsersModelContext);
  if (model === null) throw new Error('useUsersModel must be used under a UsersModelProvider');
  return model;
}

export const UsersModelProvider: React.FC<{ shown: boolean; children: React.ReactNode }> = ({ shown, children }) => {
  const t = useT();
  // Once shown, the model stays read: a draft made on the page must still save from another one.
  const [everShown, setEverShown] = useState(shown);
  if (shown && !everShown) setEverShown(true);
  const directory = useServerDirectory(everShown);
  const { users, refresh } = directory;
  const actions = useUserActions(users, refresh);
  const [draft, setDraft] = useState<UsersDraft>(EMPTY_DRAFT);
  const [saving, setSaving] = useState(false);

  // A directory read again settles the draft: what landed, or was done elsewhere, is no longer wanted.
  useEffect(() => {
    if (users !== null) setDraft((held) => pruneDraft(held, users));
  }, [users]);

  const isDirty = isDraftDirty(draft);

  const save = useCallback(async (): Promise<DraftSaveOutcome> => {
    if (users === null || saving) return NOTHING_SENT;
    const changes = draftChanges(draft, users);
    if (changes.length === 0) return NOTHING_SENT;
    setSaving(true);
    try {
      const outcome = await saveUsersDraft(changes, users, t('workbench.serverAdmin.roles.lastAdmin'));
      await refresh();
      return outcome;
    } finally {
      setSaving(false);
    }
  }, [users, saving, draft, refresh, t]);

  const model: UsersModel = {
    ...directory,
    actions,
    draft,
    isDirty,
    saving,
    save,
    wantRole: (user, workspaceId, role) => setDraft((held) => draftRole(held, user, workspaceId, role)),
    unwantRole: (user, workspaceId) => setDraft((held) => undraftRole(held, user, workspaceId)),
    wantFlag: (user, flag, allowed) => setDraft((held) => draftFlag(held, user, flag, allowed)),
  };

  return <UsersModelContext.Provider value={model}>{children}</UsersModelContext.Provider>;
};
