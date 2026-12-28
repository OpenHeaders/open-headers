/**
 * A server's mocks as its administrator reads them (the mocks plan —
 * what an administrator reads): the address they answer under, every
 * mock that runs whichever workspace it belongs to, and Stop.
 *
 * The administrator plane is no way into a workspace. Whoever holds a
 * mock's address may call it and read what it answers, so a row says
 * its address only to a reader who may read the mock's workspace — the
 * reader's grants resolved for the answer, never kept, and no audit
 * row: it shapes an answer, it refuses nothing. This host's own
 * surfaces name no reader: they are the operator, and read every
 * address.
 *
 * A stop here is the plane's own act: it rides no switch for what
 * joined devices ask of this host.
 */

import type { ServerMocksWire, ServerRunningMockWire } from '@openheaders/core/bridge';
import { hasAct, resolveDaemonPeerIdentitySnapshot } from '@openheaders/core/identity';
import { hostLogger } from '@openheaders/core/logger';
import type { MockDoor } from '../mock';
import type { MocksConfig } from './mock-door';

const SCOPE = 'AdminMocks';

/** Whether a user may read a workspace, asked a workspace at a time of one resolution of that user. */
export type WorkspaceReader = (userId: string) => Promise<(workspaceId: string) => boolean>;

export const readerOfWorkspaces: WorkspaceReader = async (userId) => {
  const snapshot = await resolveDaemonPeerIdentitySnapshot(userId);
  return (workspaceId) => hasAct(snapshot, 'workspace:read', { workspaceId }).allow;
};

export interface AdminMocksOptions {
  /** The address the server's mocks answer under; `null` where it has none. */
  address: string | null;
  /** Whether the server's config states that address. */
  stated: boolean;
  /** The server's door; `null` where it has no address, and so takes no mock. */
  door: Pick<MockDoor, 'listAll' | 'handedBy' | 'callCount' | 'stop'> | null;
  readerOf: WorkspaceReader;
}

export interface AdminMocks {
  /** What the server says of its mocks to a reader; `null` is this host's own surface. */
  read(readerUserId: string | null): Promise<ServerMocksWire>;
  /** False where the mock was not running. */
  stop(workspaceId: string, mockUid: string): Promise<boolean>;
}

/** What a host hands its admin table: a server's mocks, and nothing for a host that is none. */
export function adminMocksOf(mocks: MocksConfig | undefined, door: MockDoor | null): AdminMocks | undefined {
  if (mocks === undefined || !('served' in mocks)) return undefined;
  const { address, stated } = mocks.served;
  return createAdminMocks({ address, stated, door, readerOf: readerOfWorkspaces });
}

export function createAdminMocks(options: AdminMocksOptions): AdminMocks {
  const { address, stated, door, readerOf } = options;
  return {
    async read(readerUserId) {
      const running = door?.listAll() ?? [];
      if (door === null || running.length === 0) return { address, stated, mocks: [] };
      const mayRead = readerUserId === null ? null : await readerOf(readerUserId);
      const mocks = running.map((row): ServerRunningMockWire => {
        const { workspaceId, mockUid, name, startedAt } = row;
        const by = door.handedBy(workspaceId, mockUid);
        const said = row.address !== undefined && (mayRead === null || mayRead(workspaceId));
        return {
          workspaceId,
          mockUid,
          name,
          ...(said ? { address: row.address } : {}),
          ...(by !== null ? { valuesBy: { userId: by, you: by === readerUserId } } : {}),
          startedAt,
          calls: door.callCount(workspaceId, mockUid),
        };
      });
      return { address, stated, mocks };
    },
    async stop(workspaceId, mockUid) {
      const stopped = (await door?.stop(workspaceId, mockUid)) ?? false;
      if (stopped) hostLogger.info(SCOPE, `a mock of workspace ${workspaceId} stopped by an administrator`);
      return stopped;
    },
  };
}
