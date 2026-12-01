/**
 * The shared example, end to end (the Permissions plan, section 2): a
 * read-only member's host connects to a team's server and is told what
 * they may do; they are promoted and the host is told what differs; a
 * change that moves nobody's acts tells nothing.
 *
 * On the role gate matrix's rig — one server, one workspace, one person
 * — with a real bound socket server, the teller attached the way the
 * daemon spine attaches it, and a real client holding a token bound to
 * the person. The promotion is the grants' own writer, which is what
 * every way of changing a role ends on.
 *
 * Runs under Electron's Node ABI via this package's test script, like
 * the other real-server suites.
 */

import { createServer } from 'node:net';
import {
  actsFactOf,
  createDaemonUser,
  grantWorkspaceRole,
  type KeptActs,
  keptActsAfter,
  mintDaemonAuthToken,
  resolveDaemonPeerIdentitySnapshot,
  wholeActsMessage,
  workspaceActsHeld,
} from '@openheaders/core/identity';
import {
  PROTOCOL_VERSION,
  SYNC_ACTS_TYPE,
  SYNC_HELLO_TYPE,
  SYNC_WELCOME_TYPE,
  type SyncActsMessage,
  SyncActsMessageSchema,
} from '@openheaders/core/protocol';
import { hostStorage, OH } from '@openheaders/core/storage';
import { listWorkspaces } from '@openheaders/oracle/workspace/extension-workspace-store';
import * as v from 'valibot';
import { describe, expect, it } from 'vitest';
import { WebSocket } from 'ws';
import { createActsTeller } from '../../src/daemon/acts-teller';
import { type OracleWsServer, startOracleWsServer } from '../../src/host-runtime/ws-server';
import { type Rig, withRig } from './role-gate-matrix/rig';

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

function typeOf(frame: unknown): unknown {
  return typeof frame === 'object' && frame !== null && 'type' in frame ? frame.type : undefined;
}

/** A host's end of the wire: its WELCOME, and every acts message after it, in order. */
interface HostEnd {
  readonly welcome: Record<string, unknown>;
  readonly acts: SyncActsMessage[];
  /** A frame the server answers — everything it sent before the answer has arrived. */
  roundTrip(): Promise<void>;
  close(): void;
}

async function connectAs(port: number, rig: Rig): Promise<HostEnd> {
  const token = await mintDaemonAuthToken({ label: "John Doe's browser", userId: rig.userId });
  const client = new WebSocket(`ws://127.0.0.1:${port}`);
  await new Promise<void>((resolve, reject) => {
    client.once('open', () => resolve());
    client.once('error', reject);
  });
  const acts: SyncActsMessage[] = [];
  const pongs: Array<() => void> = [];
  const welcomed = new Promise<Record<string, unknown>>((resolve) => {
    client.on('message', (raw) => {
      const frame: Record<string, unknown> = JSON.parse(raw.toString());
      const type = typeOf(frame);
      if (type === SYNC_WELCOME_TYPE) resolve(frame);
      else if (type === SYNC_ACTS_TYPE) acts.push(v.parse(SyncActsMessageSchema, frame));
      else if (type === 'pong') pongs.shift()?.();
    });
  });
  client.send(
    JSON.stringify({
      type: SYNC_HELLO_TYPE,
      protocolVersion: PROTOCOL_VERSION,
      role: 'extension',
      nodeId: 'john-does-browser',
      workspaceId: rig.workspaceId,
      agent: '@openheaders/extension@test',
      authToken: token.secret,
    }),
  );
  const welcome = await welcomed;
  expect(welcome.accepted).toBe(true);
  return {
    welcome,
    acts,
    roundTrip: () =>
      new Promise<void>((resolve) => {
        pongs.push(resolve);
        client.send(JSON.stringify({ type: 'ping', t: Date.now() }));
      }),
    close: () => client.close(),
  };
}

/** Run `scene` against a team's server on the rig, with or without the teller's word on its WELCOME. */
async function onATeamsServer(
  rig: Rig,
  tellsActs: boolean,
  scene: (connect: () => Promise<HostEnd>) => Promise<void>,
): Promise<void> {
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
    await scene(async () => {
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

async function principalIdOf(userId: string): Promise<string> {
  const record = ((await hostStorage.get(OH.daemonUsers)) ?? []).find((candidate) => candidate.user.id === userId);
  if (!record) throw new Error('the rig seeded no such person');
  return record.principal.id;
}

function heldOn(message: SyncActsMessage | KeptActs, workspaceId: string): readonly string[] | undefined {
  return workspaceId in message.workspaces ? message.lists[message.workspaces[workspaceId]] : undefined;
}

async function until(condition: () => boolean): Promise<void> {
  for (let i = 0; i < 400; i++) {
    if (condition()) return;
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
  throw new Error('until: condition never became true');
}

describe("a read-only member's host on a team's server", () => {
  it('is told what they may do right after the greeting, then what differs when they are promoted', async () => {
    await withRig('viewer', async (rig) => {
      await onATeamsServer(rig, true, async (connect) => {
        const host = await connect();
        expect(host.welcome.tellsActs).toBe(true);

        await until(() => host.acts.length === 1);
        const [whole] = host.acts;
        const asAViewer = workspaceActsHeld(await resolveDaemonPeerIdentitySnapshot(rig.userId), rig.workspaceId);
        expect(whole.whole).toBe(true);
        expect(whole.server).toEqual([]);
        expect(Object.keys(whole.workspaces)).toEqual([rig.workspaceId]);
        expect(heldOn(whole, rig.workspaceId)).toEqual(asAViewer);
        expect(asAViewer).toContain('workspace:read');
        expect(asAViewer).not.toContain('rule:update');

        // A change that moves nobody's acts: someone else is admitted and granted.
        const someoneElse = await createDaemonUser({ displayName: 'Jane Doe' });
        if (!someoneElse.ok) throw new Error('the directory refused Jane Doe');
        await grantWorkspaceRole({
          principalId: someoneElse.record.principal.id,
          workspaceId: rig.workspaceId,
          role: 'owner',
        });
        await host.roundTrip();
        expect(host.acts).toHaveLength(1);

        await grantWorkspaceRole({
          principalId: await principalIdOf(rig.userId),
          workspaceId: rig.workspaceId,
          role: 'editor',
        });
        await until(() => host.acts.length === 2);
        const [, change] = host.acts;
        const promoted = await resolveDaemonPeerIdentitySnapshot(rig.userId);
        expect(change.whole).toBe(false);
        expect('server' in change).toBe(false);
        expect(Object.keys(change.workspaces)).toEqual([rig.workspaceId]);
        expect(heldOn(change, rig.workspaceId)).toEqual(workspaceActsHeld(promoted, rig.workspaceId));
        expect(heldOn(change, rig.workspaceId)).toContain('rule:update');

        // What the host keeps is what a host connecting now would be told.
        const kept = keptActsAfter(keptActsAfter(null, whole), change);
        const toldNow = keptActsAfter(null, wholeActsMessage(actsFactOf(promoted, [rig.workspaceId])));
        expect(kept?.server).toEqual(toldNow?.server);
        expect(kept?.known).toEqual(toldNow?.known);
        expect(kept && heldOn(kept, rig.workspaceId)).toEqual(toldNow && heldOn(toldNow, rig.workspaceId));
      });
    });
  });

  it('is told the whole again at each greeting', async () => {
    await withRig('viewer', async (rig) => {
      await onATeamsServer(rig, true, async (connect) => {
        const first = await connect();
        await until(() => first.acts.length === 1);
        first.close();

        const again = await connect();
        await until(() => again.acts.length === 1);

        expect(again.acts[0]).toEqual(first.acts[0]);
      });
    });
  });

  it('hears nothing of acts from a server that does not tell them', async () => {
    await withRig('viewer', async (rig) => {
      await onATeamsServer(rig, false, async (connect) => {
        const host = await connect();

        expect('tellsActs' in host.welcome).toBe(false);
        await host.roundTrip();
        expect(host.acts).toEqual([]);
      });
    });
  });
});
