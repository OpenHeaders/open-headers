/**
 * The shown workspace's members, read from the server that speaks for
 * it, and the two changes an owner makes there. The server is the one
 * truth: the list is read again after every change, and a refusal comes
 * back in the server's own words.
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

export interface WorkspaceMembersModel {
  /** Null until the server answers. */
  readonly members: readonly WorkspaceMemberRow[] | null;
  /** The server's people who are not members yet; told to an owner alone. */
  readonly candidates: readonly WorkspaceMemberCandidate[];
  /** The list could not be read. */
  readonly failed: boolean;
  /** The server's words for why, where it gave any. */
  readonly error: string | null;
  /** A change is being written. */
  readonly writing: boolean;
  grant(userId: string, role: AssignableRole): Promise<MemberChange>;
  revoke(userId: string): Promise<MemberChange>;
}

interface Listed {
  readonly members: readonly WorkspaceMemberRow[] | null;
  readonly candidates: readonly WorkspaceMemberCandidate[];
  readonly failed: boolean;
  readonly error: string | null;
}

const NOT_READ: Listed = { members: null, candidates: [], failed: false, error: null };
const NOT_WRITTEN: MemberChange = { ok: false };

export function useWorkspaceMembers(workspaceId: string | null): WorkspaceMembersModel {
  const api = useMemo(() => getCapability('workspaceMembers')?.(), []);
  const [listed, setListed] = useState<Listed>(NOT_READ);
  const [writing, setWriting] = useState(false);
  // The read whose answer is still wanted: a later read, or another workspace, outdates it.
  const wanted = useRef(0);

  const read = useCallback(async (): Promise<void> => {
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
    void read();
  }, [read]);

  const change = useCallback(
    async (write: () => Promise<MemberChange>): Promise<MemberChange> => {
      setWriting(true);
      try {
        const result = await write().catch(() => NOT_WRITTEN);
        if (result.ok) await read();
        return result;
      } finally {
        setWriting(false);
      }
    },
    [read],
  );

  return {
    ...listed,
    writing,
    grant: (userId, role) =>
      change(async () => (api && workspaceId ? api.grant(workspaceId, userId, role) : NOT_WRITTEN)),
    revoke: (userId) => change(async () => (api && workspaceId ? api.revoke(workspaceId, userId) : NOT_WRITTEN)),
  };
}
