/**
 * A person's host's end of a wire to a team's server — a bare socket
 * holding a token bound to the person, keeping the greeting and every
 * acts message after it in the order they came.
 */

import { mintDaemonAuthToken } from '@openheaders/core/identity';
import {
  PROTOCOL_VERSION,
  SYNC_ACTS_TYPE,
  SYNC_HELLO_TYPE,
  SYNC_WELCOME_TYPE,
  type SyncActsMessage,
  SyncActsMessageSchema,
} from '@openheaders/core/protocol';
import * as v from 'valibot';
import { WebSocket } from 'ws';
import type { Rig } from '../role-gate-matrix/rig';

export interface HostEnd {
  readonly welcome: Record<string, unknown>;
  readonly acts: SyncActsMessage[];
  /** A frame the server answers — everything it sent before the answer has arrived. */
  roundTrip(): Promise<void>;
  close(): void;
}

function typeOf(frame: unknown): unknown {
  return typeof frame === 'object' && frame !== null && 'type' in frame ? frame.type : undefined;
}

export async function connectAs(port: number, rig: Rig): Promise<HostEnd> {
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
  if (welcome.accepted !== true) throw new Error('the server refused the greeting');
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

export async function until(condition: () => boolean): Promise<void> {
  for (let i = 0; i < 400; i++) {
    if (condition()) return;
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
  throw new Error('until: condition never became true');
}
