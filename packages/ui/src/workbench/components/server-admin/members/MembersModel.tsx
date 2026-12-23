/**
 * The Members page's model, held above Administration's pages so it
 * outlives a move from one page to another: the shown workspace's
 * members as its server lists them, the draft of what the reader wants
 * changed, and that draft's save. Nothing is read from the server until
 * the Members page is first shown; each time it is shown again the list
 * is read again, and the draft settles against it. A draft is the
 * workspace's it was made on: another workspace shown starts with none.
 */

import type { WorkspaceMemberCandidate } from '@openheaders/core/capabilities';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { useWorkbenchEditingScopeWorkspaceId } from '../../../hooks/EditingScopeWorkspaceContext';
import { type DraftSaveOutcome, type HeldDraft, NOTHING_SENT } from '../tab-save/held-draft';
import type { AssignableRole } from './member-facts';
import {
  addableCandidates,
  type DraftedMember,
  draftedMembers,
  isMembersDraftDirty,
  type MembersDraft,
  membersDraftChanges,
  NO_MEMBERS_DRAFT,
  pruneMembersDraft,
  unwantMember,
  wantMemberRole,
} from './members-draft';
import { useWorkspaceMembers, type WorkspaceMembersRead } from './use-workspace-members';

export interface MembersModel extends HeldDraft, Pick<WorkspaceMembersRead, 'failed' | 'error'> {
  /** The list as the draft leaves it; null until the server answers. */
  readonly lines: readonly DraftedMember[] | null;
  /** The server's people who can still be added. */
  readonly addable: readonly WorkspaceMemberCandidate[];
  /** Want a role for a member, or for one of the server's people who is not one yet. */
  wantRole(userId: string, role: AssignableRole): void;
  /** Want a member off the workspace; an added person's line goes at once, for nothing was written. */
  wantRemoved(userId: string): void;
  /** Take back what the draft wants of one person. */
  unwant(userId: string): void;
}

interface HeldWants {
  readonly workspaceId: string | null;
  readonly wants: MembersDraft;
}

const MembersModelContext = createContext<MembersModel | null>(null);

export function useMembersModel(): MembersModel {
  const model = useContext(MembersModelContext);
  if (model === null) throw new Error('useMembersModel must be used under a MembersModelProvider');
  return model;
}

export const MembersModelProvider: React.FC<{ shown: boolean; children: React.ReactNode }> = ({ shown, children }) => {
  const t = useT();
  const workspaceId = useWorkbenchEditingScopeWorkspaceId();
  // Once shown, the model stays read: a draft made on the page must still save from another one.
  const [everShown, setEverShown] = useState(shown);
  if (shown && !everShown) setEverShown(true);
  const { members, candidates, failed, error, refresh, grant, revoke } = useWorkspaceMembers(
    everShown ? workspaceId : null,
  );
  // The page shown again reads the list again: what was done elsewhere meanwhile is on it. Its first showing is the
  // reader's own first read.
  const page = useRef({ shown, seen: shown });
  useEffect(() => {
    if (shown && !page.current.shown && page.current.seen) void refresh();
    page.current = { shown, seen: page.current.seen || shown };
  }, [shown, refresh]);
  const [held, setHeld] = useState<HeldWants>({ workspaceId, wants: NO_MEMBERS_DRAFT });
  const [saving, setSaving] = useState(false);
  const wants = held.workspaceId === workspaceId ? held.wants : NO_MEMBERS_DRAFT;

  const change = useCallback(
    (next: (wants: MembersDraft) => MembersDraft): void =>
      setHeld((before) => ({
        workspaceId,
        wants: next(before.workspaceId === workspaceId ? before.wants : NO_MEMBERS_DRAFT),
      })),
    [workspaceId],
  );

  // A list read again settles the draft: what landed, or was done elsewhere, is no longer wanted.
  useEffect(() => {
    if (members !== null) change((before) => pruneMembersDraft(before, members, candidates));
  }, [members, candidates, change]);

  const save = useCallback(async (): Promise<DraftSaveOutcome> => {
    if (members === null || saving) return NOTHING_SENT;
    const changes = membersDraftChanges(wants, members);
    if (changes.length === 0) return NOTHING_SENT;
    setSaving(true);
    try {
      let firstFailure: string | null = null;
      for (const each of changes) {
        const written = each.kind === 'revoke' ? await revoke(each.userId) : await grant(each.userId, each.role);
        if (!written.ok) firstFailure ??= written.error ?? t('workbench.workspace.members.updateFailed');
      }
      await refresh();
      return { sent: changes.length, firstFailure };
    } finally {
      setSaving(false);
    }
  }, [members, saving, wants, revoke, grant, refresh, t]);

  const model = useMemo<MembersModel>(
    () => ({
      lines: members === null ? null : draftedMembers(wants, members, candidates),
      addable: addableCandidates(wants, candidates),
      failed,
      error,
      isDirty: isMembersDraftDirty(wants),
      saving,
      save,
      wantRole: (userId, role) => change((before) => wantMemberRole(before, members ?? [], userId, role)),
      wantRemoved: (userId) => change((before) => wantMemberRole(before, members ?? [], userId, null)),
      unwant: (userId) => change((before) => unwantMember(before, userId)),
    }),
    [members, candidates, wants, failed, error, saving, save, change],
  );

  return <MembersModelContext.Provider value={model}>{children}</MembersModelContext.Provider>;
};
