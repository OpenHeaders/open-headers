/**
 * A team's server on the role gate matrix's rig: a real bound socket
 * server with the teller attached the way the daemon spine attaches it.
 */

import { createServer } from 'node:net';
import { grantWorkspaceRole } from '@openheaders/core/identity';
import { hostStorage, OH } from '@openheaders/core/storage';
import type { WorkspaceRoleAssignment } from '@openheaders/core/types';
import { listWorkspaces } from '@openheaders/oracle/workspace/extension-workspace-store';
import { createActsTeller } from '../../../src/daemon/acts-teller';
import { type OracleWsServer, startOracleWsServer } from '../../../src/host-runtime/ws-server';
import type { Rig } from '../role-gate-matrix/rig';
import { connectAs, type HostEnd } from './host-end';

const IDENTITY = { role: 'daemon' as const, nodeId: 'team-server-node', agent: '@openheaders/daemon@test' };

async function freePort(): Promise<number> {
  return new Promise<number>((resolve, reject) => {
    const probe = createServer();
    probe.once('error', reject);
    probe.listen(0, '127.0.0.1', () => {
      const addr = probe.address();
      const port = typeof addr === 'object' && addr ? addr.port : 0;
      probe.close(() => resolve(port));
    });
  });
}

/** Run `scene` against a team's server on the rig, with or without the teller's word on its WELCOME. */
export async function onATeamsServer<T>(
  rig: Rig,
  tellsActs: boolean,
  scene: (connect: () => Promise<HostEnd>) => Promise<T>,
): Promise<T> {
  const teller = createActsTeller({ listWorkspaceIds: () => listWorkspaces().map((ws) => ws.id) });
  let server: OracleWsServer | null = null;
  const hosts: HostEnd[] = [];
  try {
    const port = await freePort();
    server = await startOracleWsServer({
      host: '127.0.0.1',
      port,
      handshakeIdentity: IDENTITY,
      ...(tellsActs ? { tellsActs: true } : {}),
    });
    if (tellsActs) teller.setWsServer(server);
    return await scene(async () => {
      const host = await connectAs(port, rig);
      hosts.push(host);
      return host;
    });
  } finally {
    for (const host of hosts) host.close();
    teller.dispose();
    await server?.close();
  }
}

/**
 * Give the rig's person a role on its workspace through the grants' own
 * writer — where every way of changing a role ends.
 */
export async function grantThePersonARole(rig: Rig, role: WorkspaceRoleAssignment['role']): Promise<void> {
  const record = ((await hostStorage.get(OH.daemonUsers)) ?? []).find((candidate) => candidate.user.id === rig.userId);
  if (!record) throw new Error('the rig seeded no such person');
  await grantWorkspaceRole({ principalId: record.principal.id, workspaceId: rig.workspaceId, role });
}
