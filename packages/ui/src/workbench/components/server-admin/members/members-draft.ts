/**
 * The Members page's unsaved work: the role an owner wants each person
 * to hold on the shown workspace, held until Save, as a user's roles are
 * on the Users page. The draft keeps only what differs from the server's
 * list — a change put back by hand is no change — so whether anything is
 * unsaved is read off it, never tracked beside it.
 */

import type { WorkspaceMemberCandidate, WorkspaceMemberRow } from '@openheaders/core/capabilities';
import { type AssignableRole, isTouchable } from './member-facts';

/** User id → the role wanted on the workspace; `null` is off it. A person with nothing wanted has no entry. */
export type MembersDraft = Readonly<Record<string, AssignableRole | null>>;

export const NO_MEMBERS_DRAFT: MembersDraft = {};

export type DraftedMemberState = 'kept' | 'changed' | 'added' | 'removed';

/** One line of the list as the draft leaves it, and what the draft did to it. */
export interface DraftedMember {
  readonly member: WorkspaceMemberRow;
  readonly state: DraftedMemberState;
}

/** One call a Save makes. */
export type MemberDraftChange =
  | { readonly kind: 'revoke'; readonly userId: string }
  | { readonly kind: 'grant'; readonly userId: string; readonly role: AssignableRole };

function heldRole(members: readonly WorkspaceMemberRow[], userId: string): string | null {
  return members.find((member) => member.userId === userId)?.role ?? null;
}

function without(draft: MembersDraft, userId: string): MembersDraft {
  if (!(userId in draft)) return draft;
  const { [userId]: _wanted, ...others } = draft;
  return others;
}

/** Want a role for the person on the workspace, or `null` to take them off it. */
export function wantMemberRole(
  draft: MembersDraft,
  members: readonly WorkspaceMemberRow[],
  userId: string,
  role: AssignableRole | null,
): MembersDraft {
  return role === heldRole(members, userId) ? without(draft, userId) : { ...draft, [userId]: role };
}

/** Take back whatever the draft wants of one person: the line reads as the server has it. */
export function unwantMember(draft: MembersDraft, userId: string): MembersDraft {
  return without(draft, userId);
}

export function isMembersDraftDirty(draft: MembersDraft): boolean {
  return Object.keys(draft).length > 0;
}

/** The list as the draft leaves it: the server's own lines in their order, then the people added. */
export function draftedMembers(
  draft: MembersDraft,
  members: readonly WorkspaceMemberRow[],
  candidates: readonly WorkspaceMemberCandidate[],
): DraftedMember[] {
  const lines: DraftedMember[] = members.map((member) => {
    const wanted = draft[member.userId];
    if (wanted === undefined || wanted === member.role) return { member, state: 'kept' };
    if (wanted === null) return { member, state: 'removed' };
    return { member: { ...member, role: wanted }, state: 'changed' };
  });
  for (const candidate of candidates) {
    const wanted = draft[candidate.userId];
    if (wanted === undefined || wanted === null || heldRole(members, candidate.userId) !== null) continue;
    lines.push({ member: { ...candidate, role: wanted }, state: 'added' });
  }
  return lines;
}

/** The server's people who can still be added: those the draft does not add already. */
export function addableCandidates(
  draft: MembersDraft,
  candidates: readonly WorkspaceMemberCandidate[],
): readonly WorkspaceMemberCandidate[] {
  return candidates.filter((candidate) => draft[candidate.userId] === undefined);
}

/**
 * The draft against a list read again: what has landed, or was done
 * elsewhere meanwhile, is no longer wanted, and nothing is wanted of a
 * line the page does not change or of someone who can no longer be
 * added. The same draft is handed back when nothing fell out.
 */
export function pruneMembersDraft(
  draft: MembersDraft,
  members: readonly WorkspaceMemberRow[],
  candidates: readonly WorkspaceMemberCandidate[],
): MembersDraft {
  let pruned = draft;
  for (const [userId, wanted] of Object.entries(draft)) {
    const member = members.find((candidate) => candidate.userId === userId);
    const stands =
      member === undefined
        ? wanted !== null && candidates.some((candidate) => candidate.userId === userId)
        : isTouchable(member) && wanted !== member.role;
    if (!stands) pruned = without(pruned, userId);
  }
  return pruned;
}

/** The calls a Save makes: what is taken away first, then what is given. */
export function membersDraftChanges(draft: MembersDraft, members: readonly WorkspaceMemberRow[]): MemberDraftChange[] {
  const changes: MemberDraftChange[] = [];
  const wants = Object.entries(draft);
  for (const [userId, wanted] of wants) {
    if (wanted === null && heldRole(members, userId) !== null) changes.push({ kind: 'revoke', userId });
  }
  for (const [userId, wanted] of wants) {
    if (wanted !== null && wanted !== heldRole(members, userId)) changes.push({ kind: 'grant', userId, role: wanted });
  }
  return changes;
}
