/**
 * The door for mocks a host is composed with (the mocks plan — one
 * runner, two ways in). The desktop app hands its rule for who may call
 * and answers a port a mock on this computer. A server hands `served`:
 * every mock at one address of its own, a path a mock — and with no
 * address stated it has no door, takes no mock, and its WELCOME says
 * so. A host that hands neither runs no mocks.
 *
 * The eight letters a served mock's path ends in are worked out under a
 * secret of the server's, made once and kept in host storage: an
 * address is the same after a restart and rides the server's backup.
 */

import { randomBytes } from 'node:crypto';
import type { IncomingMessage } from 'node:http';
import { hostLogger } from '@openheaders/core/logger';
import { hostStorage, OH } from '@openheaders/core/storage';
import type { MockWayOut } from '@openheaders/oracle/live/mock-route/host';
import {
  createMockDoor,
  createMockPathLetters,
  createServedMockListener,
  createServerMockPolicy,
  type MockDoor,
  type MockDoorOptions,
  type MockPlacePolicy,
} from '../mock';
import { APPROVER_COOKIE } from './oauth/approver-proof';
import { BINDING_COOKIE_INSECURE, BINDING_COOKIE_SECURE } from './oidc/oidc-http';

const SCOPE = 'MockDoor';

const PATH_SECRET_BYTES = 32;

export interface ServedMocksConfig {
  /**
   * The address callers write — scheme and host, a port where it has
   * one. `null` = none is stated.
   */
  address: string | null;
  /**
   * Whether the server's config states that address. False where the
   * host worked it out — a server that answers this computer alone —
   * and where there is none.
   */
  stated: boolean;
  /** Where the door listens — a port of its own, never the app's. */
  host: string;
  port: number;
}

export type MocksConfig =
  | {
      /** Which Host names this place, and which origins may call a mock that does not name them. */
      policy: MockPlacePolicy;
      /**
       * The door of another place, by the backend id a call names —
       * handed by a host that joins backends and hands them its mocks.
       * Absent, a call that names a place is answered as one this host
       * cannot reach.
       */
      wayOut?: MockWayOut;
    }
  | { served: ServedMocksConfig };

/** The way out a host handed for a call that names another place; `null` where it handed none. */
export function mockWayOutOf(mocks: MocksConfig | undefined): MockWayOut | null {
  return mocks !== undefined && 'policy' in mocks ? (mocks.wayOut ?? null) : null;
}

export interface MockDoorComposition extends Pick<MockDoorOptions, 'onChanged' | 'onCalls'> {
  /** Who a call to a server's door came from — the proxy's word where one is trusted. */
  peerOf: (req: IncomingMessage) => string;
}

/** What a server says of its mocks on its WELCOME; `undefined` for every other host. */
export function servedMocksWord(mocks: MocksConfig | undefined): { address: string | null } | undefined {
  return mocks !== undefined && 'served' in mocks ? { address: mocks.served.address } : undefined;
}

async function pathSecret(): Promise<Buffer> {
  const kept = await hostStorage.get(OH.mockPathSecret);
  if (typeof kept === 'string' && kept !== '') return Buffer.from(kept, 'base64');
  const made = randomBytes(PATH_SECRET_BYTES);
  await hostStorage.set(OH.mockPathSecret, made.toString('base64'));
  return made;
}

export async function composeMockDoor(
  mocks: MocksConfig | undefined,
  composition: MockDoorComposition,
): Promise<MockDoor | null> {
  if (mocks === undefined) return null;
  const { onChanged, onCalls } = composition;
  if ('policy' in mocks) return createMockDoor({ policy: mocks.policy, onChanged, onCalls });
  const { address, host, port } = mocks.served;
  if (address === null) return null;
  const lettersOf = createMockPathLetters(await pathSecret());
  return createMockDoor({
    policy: createServerMockPolicy(address),
    listen: (runner) => {
      const listener = createServedMockListener({
        runner,
        address,
        host,
        port,
        lettersOf,
        peerOf: composition.peerOf,
        // The sign-in's cookies know no port: on a plain-http address they reach this door too.
        withheldCookies: [
          BINDING_COOKIE_SECURE,
          BINDING_COOKIE_INSECURE,
          APPROVER_COOKIE.secure,
          APPROVER_COOKIE.insecure,
        ],
      });
      void listener.open().then((bound) => {
        if (bound !== null) hostLogger.info(SCOPE, `mocks answer at ${address} — the door listens on ${host}:${bound}`);
      });
      return listener;
    },
    onChanged,
    onCalls,
  });
}
