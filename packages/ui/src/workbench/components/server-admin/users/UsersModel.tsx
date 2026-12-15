/**
 * The Users page's model, held above Administration's pages so it
 * outlives a move from one page to another: the directory, the draft of
 * what the reader wants changed, and Save and Discard over it.
 *
 * The draft is the tab's unsaved work, as an editor's is, and it is
 * wired as an editor's is: through the editor shell (`usePageShell`),
 * which tells the tab whether it holds unsaved work and hands it the
 * save, and whose header wiring the page mounts the editors' own header
 * with. Nothing is read from the server until the Users page is first
 * shown.
 */

import { App as AntApp } from 'antd';
import { createContext, type EffectCallback, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { type EditorShellHeaderWiring, usePageShell } from '@openheaders/ui/shared/editor-shell';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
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

export interface UsersModel extends UseServerDirectoryApi {
  actions: UserActions;
  draft: UsersDraft;
  isDirty: boolean;
  saving: boolean;
  wantRole: (user: DirectoryUser, workspaceId: string, role: DirectoryRole | null) => void;
  unwantRole: (user: DirectoryUser, workspaceId: string) => void;
  wantFlag: (user: DirectoryUser, flag: OrganizationFlag, allowed: boolean) => void;
  /** The editor header's wiring: Save, as every editor's header has it. */
  header: EditorShellHeaderWiring;
}

/** What a tab body is handed by the shell to gate its unsaved work. */
export interface TabSaveGate {
  onDirtyChange?: (dirty: boolean) => void;
  registerSaveRef?: (save: () => void) => ReturnType<EffectCallback>;
}

const UsersModelContext = createContext<UsersModel | null>(null);

export function useUsersModel(): UsersModel {
  const model = useContext(UsersModelContext);
  if (model === null) throw new Error('useUsersModel must be used under a UsersModelProvider');
  return model;
}

export const UsersModelProvider: React.FC<
  TabSaveGate & {
    shown: boolean;
    /** Whether the server's administration admits the reader: it is what a Save here asks. */
    admitted: boolean;
    children: React.ReactNode;
  }
> = ({
  shown,
  admitted,
  onDirtyChange,
  registerSaveRef,
  children,
}) => {
  const t = useT();
  const { message } = AntApp.useApp();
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

  const save = useCallback(async (): Promise<void> => {
    if (users === null || saving) return;
    const changes = draftChanges(draft, users);
    if (changes.length === 0) return;
    setSaving(true);
    try {
      const outcome = await saveUsersDraft(changes, users, t('workbench.serverAdmin.roles.lastAdmin'));
      await refresh();
      if (outcome.firstFailure === null) message.success(t('workbench.serverAdmin.users.saved'));
      else message.error(t('workbench.serverAdmin.users.saveFailed', { message: outcome.firstFailure }));
    } finally {
      setSaving(false);
    }
  }, [users, saving, draft, refresh, message, t]);

  // One save for the header, the keyboard and the close prompt, that always runs the latest.
  const latestSave = useRef(save);
  latestSave.current = save;
  const saveNow = useCallback(() => void latestSave.current(), []);
  const shell = usePageShell({
    isDirty,
    onSave: saveNow,
    saveStanding: admitted ? 'held' : 'unknown',
    onDirtyChange,
    registerSaveRef,
  });

  const model: UsersModel = {
    ...directory,
    actions,
    draft,
    isDirty,
    saving,
    wantRole: (user, workspaceId, role) => setDraft((held) => draftRole(held, user, workspaceId, role)),
    unwantRole: (user, workspaceId) => setDraft((held) => undraftRole(held, user, workspaceId)),
    wantFlag: (user, flag, allowed) => setDraft((held) => draftFlag(held, user, flag, allowed)),
    header: shell.headerProps,
  };

  return <UsersModelContext.Provider value={model}>{children}</UsersModelContext.Provider>;
};
