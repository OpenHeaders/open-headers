/**
 * The shown workspace's members, read from the server that speaks for
 * it, and the two calls an owner's Save makes there. The server is the
 * one truth: a refusal comes back in its own words, and the list is read
 * again by whoever wrote.
 */

import type { WorkspaceMemberCandidate, WorkspaceMemberRow } from '@openheaders/core/capabilities';
import { getCapability } from '@openheaders/core/capabilities';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { AssignableRole } from './member-facts';

export interface MemberChange {
  readonly ok: boolean;
  /** The server's words when it refused. */
  readonly error?: string;
}

export interface WorkspaceMembersRead {
  /** Null until the server answers. */
  readonly members: readonly WorkspaceMemberRow[] | null;
  /** The server's people who are not members yet; told to an owner alone. */
  readonly candidates: readonly WorkspaceMemberCandidate[];
  /** The list could not be read. */
  readonly failed: boolean;
  /** The server's words for why, where it gave any. */
  readonly error: string | null;
}

export interface WorkspaceMembersPlane extends WorkspaceMembersRead {
  /** Reads the list again. */
  refresh(): Promise<void>;
  grant(userId: string, role: AssignableRole): Promise<MemberChange>;
  revoke(userId: string): Promise<MemberChange>;
}

const NOT_READ: WorkspaceMembersRead = { members: null, candidates: [], failed: false, error: null };
const NOT_WRITTEN: MemberChange = { ok: false };

/** Nothing is read while `workspaceId` is null. */
export function useWorkspaceMembers(workspaceId: string | null): WorkspaceMembersPlane {
  const api = useMemo(() => getCapability('workspaceMembers')?.(), []);
  const [listed, setListed] = useState<WorkspaceMembersRead>(NOT_READ);
  // The read whose answer is still wanted: a later read, or another workspace, outdates it.
  const wanted = useRef(0);

  const refresh = useCallback(async (): Promise<void> => {
    if (api === undefined || workspaceId === null) return;
    wanted.current += 1;
    const mine = wanted.current;
    const result = await api.list(workspaceId).catch(() => null);
    if (mine !== wanted.current) return;
    setListed(
      result?.ok
        ? { members: result.members ?? [], candidates: result.candidates ?? [], failed: false, error: null }
        : { members: null, candidates: [], failed: true, error: result?.error ?? null },
    );
  }, [api, workspaceId]);

  useEffect(() => {
    setListed(NOT_READ);
    void refresh();
  }, [refresh]);

  const grant = useCallback(
    async (userId: string, role: AssignableRole): Promise<MemberChange> =>
      api && workspaceId ? api.grant(workspaceId, userId, role).catch(() => NOT_WRITTEN) : NOT_WRITTEN,
    [api, workspaceId],
  );
  const revoke = useCallback(
    async (userId: string): Promise<MemberChange> =>
      api && workspaceId ? api.revoke(workspaceId, userId).catch(() => NOT_WRITTEN) : NOT_WRITTEN,
    [api, workspaceId],
  );

  return { ...listed, refresh, grant, revoke };
}
