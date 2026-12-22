/**
 * The public link of a workspace, as its server says it stands: whether
 * the server serves public links at all, when a snapshot was shared, and
 * where it is read — the server's path on the address this host reaches
 * the server by, said by the host. The server is the one truth: the state is read again
 * after a share and after a stop. It is asked only while the workspace
 * is public — a workspace that is not has no link to ask about.
 */

import type { WorkspacePublicShareApi } from '@openheaders/core/capabilities';
import { useCallback, useEffect, useRef, useState } from 'react';

export interface PublicLinkState {
  /** False until the server answers. */
  readonly read: boolean;
  readonly failed: boolean;
  /** The server's words when it would not say. */
  readonly error: string | null;
  /** The server serves public links. */
  readonly served: boolean;
  /** When the standing snapshot was shared; null while none is. */
  readonly sharedAt: string | null;
  /** Where the snapshot is read, as the host says it; null where the host has no address to say. */
  readonly address: string | null;
}

export interface PublicLink extends PublicLinkState {
  readonly stopping: boolean;
  reread(): Promise<void>;
  /** Takes the link down. Resolves with the server's words when it refused. */
  stop(): Promise<{ ok: boolean; error?: string }>;
}

const NOT_READ: PublicLinkState = {
  read: false,
  failed: false,
  error: null,
  served: false,
  sharedAt: null,
  address: null,
};

export function usePublicLink(api: WorkspacePublicShareApi, workspaceId: string, asked: boolean): PublicLink {
  const [state, setState] = useState<PublicLinkState>(NOT_READ);
  const [stopping, setStopping] = useState(false);
  const wanted = useRef(0);

  const reread = useCallback(async (): Promise<void> => {
    wanted.current += 1;
    const mine = wanted.current;
    const result = await api.status(workspaceId).catch(() => null);
    if (mine !== wanted.current) return;
    setState(
      result?.ok
        ? {
            read: true,
            failed: false,
            error: null,
            served: result.enabled === true,
            sharedAt: result.publishedAt ?? null,
            address: result.address ?? null,
          }
        : { ...NOT_READ, read: true, failed: true, error: result?.error ?? null },
    );
  }, [api, workspaceId]);

  useEffect(() => {
    setState(NOT_READ);
    if (asked) void reread();
    else wanted.current += 1;
  }, [asked, reread]);

  const stop = useCallback(async (): Promise<{ ok: boolean; error?: string }> => {
    setStopping(true);
    try {
      const result = (await api.unpublish(workspaceId).catch(() => null)) ?? { ok: false };
      if (result.ok) await reread();
      return result;
    } finally {
      setStopping(false);
    }
  }, [api, workspaceId, reread]);

  return { ...state, stopping, reread, stop };
}
