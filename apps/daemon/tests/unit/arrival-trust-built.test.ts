/**
 * Trust at arrival on the BUILT server (`dist/main.js`): what a send
 * goes without while this device holds its request back, by what a
 * listener outside was asked for and by what the send's answer says.
 *
 * One request a door brought — its address names a secret of the
 * device, its script reads the secret and sends it out on its own — is
 * sent with no record, with its collection held, with the workspace
 * held whole, with a record that cannot be read, and trusted again.
 * No door of a server writes the record yet, so each stage is a restart
 * over the same folders with the record written in between.
 *
 * Last, a workspace another host's own create brings: a server by
 * itself keeps no trust, so it holds nothing of it and keeps no record.
 *
 * A held SESSION is not here: a server answers a WebSocket or an MQTT
 * session to no other host, and a gRPC call wants a Protobuf spec that
 * no door of a server brings in.
 *
 * Skips when the server has not been built
 * (`pnpm --filter @openheaders/daemon build`).
 */

import { existsSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  ARRIVED_PATH,
  type Arrived,
  arrive,
  asWritten,
  bringAWorkspace,
  CARRIED_OUT_PATH,
  HELD_REFERENCE,
  holding,
  RAN_PATH,
  recorded,
  SCRATCH_PATH,
  sendArrived,
  sendByTools,
  sendScratch,
  sendScripted,
  withTheSecret,
} from '../built-server/arrival-legs';
import { START_TIMEOUT_MS, TEST_TIMEOUT_MS } from '../built-server/egress-legs';
import { type AskedRig, askedRig } from '../built-server/rigs';
import { BUILT_SERVER, type BuiltServer, startBuiltServer } from '../built-server/start';

describe.skipIf(!existsSync(BUILT_SERVER))('a built server and what this device holds back', () => {
  let listener: AskedRig;
  let outside: string;
  let server: BuiltServer;
  let arrived: Arrived;

  /** What the listener was asked for while `ask` ran. */
  async function askedDuring<Answer>(ask: () => Promise<Answer>): Promise<{ answer: Answer; asked: string[] }> {
    const before = listener.asked().length;
    const answer = await ask();
    return { answer, asked: listener.asked().slice(before) };
  }

  beforeAll(async () => {
    listener = await askedRig('127.0.0.1');
    outside = `http://127.0.0.1:${listener.port}`;
    // The listener is on this machine: the egress rule's own-machine switch lets a send reach it.
    server = await startBuiltServer({ args: ['--egress-allow-own-machine'] });
    arrived = await arrive(server, outside);
  }, START_TIMEOUT_MS);

  afterAll(async () => {
    await server.stop();
    await listener.close();
  });

  /** The arrived request sent as a device that holds nothing sends it: its script first, the secret in both. */
  async function expectNothingHeld(): Promise<void> {
    const { answer, asked } = await askedDuring(() => sendArrived(server, arrived));
    expect(asked).toEqual([withTheSecret(CARRIED_OUT_PATH), withTheSecret(ARRIVED_PATH)]);
    expect(answer.scripts?.preRequest?.succeeded).toBe(true);
    expect(answer.heldBack).toBeUndefined();
    expect(answer.sentAsWritten).toBeUndefined();
  }

  /** The arrived request sent held: it goes, with no script run and its reference as written, and says both. */
  async function expectArrivedHeld(): Promise<void> {
    const { answer, asked } = await askedDuring(() => sendArrived(server, arrived));
    expect(asked).toEqual([asWritten(ARRIVED_PATH)]);
    expect(answer.status).toBe(200);
    expect(answer.heldBack).toEqual({ scripts: [arrived.script] });
    expect(answer.sentAsWritten).toEqual([HELD_REFERENCE]);
    expect(answer.scripts?.preRequest).toBeUndefined();
  }

  describe('with no record', () => {
    it("runs the request's script and reads the secret", expectNothingHeld, TEST_TIMEOUT_MS);
  });

  describe('with the collection held', () => {
    beforeAll(async () => {
      server = await server.restart(
        holding(arrived.workspaceId, { workspaceHeld: false, heldCollections: [arrived.collectionUid] }),
      );
    }, START_TIMEOUT_MS);

    it(
      "runs no script of a request in it and reads no secret for another host's send, and says so",
      expectArrivedHeld,
      TEST_TIMEOUT_MS,
    );

    it(
      "carries the reference as written for a person's send by the tools' door, under the hold's sentence",
      async () => {
        const { answer, asked } = await askedDuring(() => sendByTools(server, arrived));
        expect(asked).toEqual([asWritten(ARRIVED_PATH)]);
        expect(answer.sent).toBe(true);
        expect(answer.sentAsWritten).toEqual([HELD_REFERENCE]);
      },
      TEST_TIMEOUT_MS,
    );

    it(
      'holds nothing outside the collection: a scratch send reads the secret',
      async () => {
        const { answer, asked } = await askedDuring(() => sendScratch(server, arrived, outside));
        expect(asked).toEqual([withTheSecret(SCRATCH_PATH)]);
        expect(answer.sentAsWritten).toBeUndefined();
      },
      TEST_TIMEOUT_MS,
    );

    it(
      'holds it still after a restart that wrote nothing',
      async () => {
        server = await server.restart();
        await expectArrivedHeld();
      },
      START_TIMEOUT_MS,
    );
  });

  describe('with the workspace held whole', () => {
    beforeAll(async () => {
      server = await server.restart(holding(arrived.workspaceId, { workspaceHeld: true, heldCollections: [] }));
    }, START_TIMEOUT_MS);

    it('holds a request of a collection it does not hold by itself', expectArrivedHeld, TEST_TIMEOUT_MS);

    it(
      'holds a scratch send too',
      async () => {
        const { answer, asked } = await askedDuring(() => sendScratch(server, arrived, outside));
        expect(asked).toEqual([asWritten(SCRATCH_PATH)]);
        expect(answer.sentAsWritten).toEqual([HELD_REFERENCE]);
      },
      TEST_TIMEOUT_MS,
    );
  });

  describe('with a record that cannot be read', () => {
    beforeAll(async () => {
      server = await server.restart(recorded(arrived.workspaceId, 'trusted'));
    }, START_TIMEOUT_MS);

    it('holds the whole workspace', expectArrivedHeld, TEST_TIMEOUT_MS);
  });

  describe('trusted again', () => {
    beforeAll(async () => {
      server = await server.restart(holding(arrived.workspaceId, { workspaceHeld: false, heldCollections: [] }));
    }, START_TIMEOUT_MS);

    it("runs the request's script and reads the secret, as with no record", expectNothingHeld, TEST_TIMEOUT_MS);
  });

  describe("with a workspace another host's create brought", () => {
    it(
      'holds nothing of it and keeps no record: a server by itself keeps no trust',
      async () => {
        const brought = await bringAWorkspace(server, arrived.workspaceId);

        const { answer, asked } = await askedDuring(() => sendScripted(server, brought, outside));

        expect(asked).toEqual([RAN_PATH, SCRATCH_PATH]);
        expect(answer.scripts?.preRequest?.succeeded).toBe(true);
        expect(answer.heldBack).toBeUndefined();

        let kept: unknown = 'not read';
        server = await server.restart((values) => {
          kept = values[`oh.ws.${brought}.arrivalTrust`];
        });
        expect(kept).toBeUndefined();
      },
      START_TIMEOUT_MS,
    );
  });
});
