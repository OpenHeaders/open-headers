/**
 * The Administration tab's one Save. The tab holds three drafts — a
 * user's roles, the shown workspace's members, who can see it — and they
 * are one tab's unsaved work: the tab is told once whether any of them
 * is unsaved, and Save, from a page's header, the keyboard or the close
 * prompt, writes every one that is, then says once how it ended.
 *
 * It is wired as an editor is, through the editor shell
 * (`usePageShell`), and hands out the header wiring a page mounts the
 * editors' own header with. Save is offered to a reader who may write
 * one of the drafts: one the server's administration admits, or one who
 * may change the shown workspace's members or who sees it.
 */

import { App as AntApp } from 'antd';
import { createContext, useCallback, useContext, useRef } from 'react';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { type EditorShellHeaderWiring, usePageShell } from '@openheaders/ui/shared/editor-shell';
import { useHeldActs } from '@openheaders/ui/shared/permissions/useHeldActs';
import { workspaceMembersOffers } from '@openheaders/ui/workbench/offers/workspace-offers';
import { useWorkbenchEditingScopeWorkspaceId } from '../../../hooks/EditingScopeWorkspaceContext';
import { useAccessModel } from '../access/AccessModel';
import { useMembersModel } from '../members/MembersModel';
import { useUsersModel } from '../users/UsersModel';
import type { HeldDraft, TabSaveGate } from './held-draft';

const AdministrationSaveContext = createContext<EditorShellHeaderWiring | null>(null);

/** The header wiring of the tab's Save, for a page that holds one of its drafts. */
export function useAdministrationSave(): EditorShellHeaderWiring {
  const header = useContext(AdministrationSaveContext);
  if (header === null) throw new Error('useAdministrationSave must be used under an AdministrationSaveProvider');
  return header;
}

export const AdministrationSaveProvider: React.FC<
  TabSaveGate & {
    /** Whether the server's administration admits the reader. */
    admitted: boolean;
    children: React.ReactNode;
  }
> = ({ admitted, onDirtyChange, registerSaveRef, children }) => {
  const t = useT();
  const { message } = AntApp.useApp();
  const drafts: readonly HeldDraft[] = [useUsersModel(), useMembersModel(), useAccessModel()];
  const offers = workspaceMembersOffers(useHeldActs(useWorkbenchEditingScopeWorkspaceId()));
  const isDirty = drafts.some((draft) => draft.isDirty);

  const save = useCallback(
    async (held: readonly HeldDraft[]): Promise<void> => {
      let sent = 0;
      let firstFailure: string | null = null;
      for (const draft of held) {
        if (!draft.isDirty) continue;
        const outcome = await draft.save();
        sent += outcome.sent;
        firstFailure ??= outcome.firstFailure;
      }
      if (sent === 0) return;
      if (firstFailure === null) message.success(t('workbench.serverAdmin.users.saved'));
      else message.error(t('workbench.serverAdmin.users.saveFailed', { message: firstFailure }));
    },
    [message, t],
  );

  // One save for the header, the keyboard and the close prompt, that always writes the latest drafts.
  const latest = useRef(drafts);
  latest.current = drafts;
  const saveNow = useCallback(() => void save(latest.current), [save]);
  const shell = usePageShell({
    isDirty,
    onSave: saveNow,
    saveStanding: admitted || offers.members || offers.visibility ? 'held' : 'unknown',
    onDirtyChange,
    registerSaveRef,
  });

  return <AdministrationSaveContext.Provider value={shell.headerProps}>{children}</AdministrationSaveContext.Provider>;
};
