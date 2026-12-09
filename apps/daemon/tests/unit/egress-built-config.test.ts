/**
 * A server's egress rule on the BUILT server (`dist/main.js`), by what
 * its administrator set.
 *
 * With a list in each of its three places: the start names the ranges
 * of the highest place that said one (flag over variable over file);
 * an address only a lower place listed is refused; a listed address is
 * dialed, the rule silent; this machine is refused though its range be
 * listed. A listed address REACHED is not held here: on one machine
 * every address a rig can listen on is the server's own.
 *
 * And a list or a switch that cannot be read stops the start, in the
 * reader's own sentence.
 *
 * Skips when the server has not been built
 * (`pnpm --filter @openheaders/daemon build`).
 */

import { existsSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  closeRigs,
  notAllowed,
  OWN,
  ownMachine,
  refusedDials,
  START_TIMEOUT_MS,
  type Stand,
  seen,
  send,
  standRigs,
  startLine,
  TEST_TIMEOUT_MS,
} from '../built-server/egress-legs';
import {
  BUILT_SERVER,
  type BuiltServer,
  type BuiltServerOptions,
  refusedStartOutput,
  startBuiltServer,
} from '../built-server/start';

const BUILT = existsSync(BUILT_SERVER);

describe.skipIf(!BUILT)("a built server's egress rule, with a list", () => {
  /** The flag's list: a range nothing here lives in, and this machine's own range where it has one. */
  const LISTED = [...new Set(['172.16.0.0/12', ...(OWN === null ? [] : [OWN.range])])];
  /** In the flag's first range, and no address of this machine. */
  const LISTED_ADDRESS = OWN?.address === '172.16.5.5' ? '172.16.5.6' : '172.16.5.5';

  let stand: Stand;
  let server: BuiltServer;

  beforeAll(async () => {
    stand = await standRigs();
    server = await startBuiltServer({
      configFile: { egress: { allowPrivate: ['fc00::/7'] } },
      env: { OH_DAEMON_EGRESS_ALLOW_PRIVATE: '100.64.0.0/10' },
      args: LISTED.flatMap((range) => ['--egress-allow-private', range]),
    });
  }, START_TIMEOUT_MS);

  afterAll(async () => {
    await server.stop();
    await closeRigs(stand);
  });

  it("names at its start the flag's ranges alone, over the variable's and the file's", () => {
    expect(startLine(server).endsWith(`, private addresses allowed: ${LISTED.join(' ')}`)).toBe(true);
  });

  const lower: Array<[place: string, url: string, says: string]> = [
    ['the variable', 'http://100.64.9.9:9/', notAllowed('100.64.9.9')],
    ['the file', 'http://[fd12:3456::1]:9/', notAllowed('fd12:3456::1')],
  ];

  for (const [place, url, says] of lower) {
    it(
      `refuses an address only ${place} listed`,
      async () => {
        expect(await send(server, { url })).toMatchObject({ sent: false, error: says });
      },
      TEST_TIMEOUT_MS,
    );
  }

  it(
    'dials a listed address, the rule silent: no sentence of its own, no line of its log',
    async () => {
      const answer = await send(server, { url: `http://${LISTED_ADDRESS}:9/`, timeoutMs: 1000 });
      expect(answer.error ?? '').not.toContain('This server does not send');
      // A refused dial after it: once its line is in the log, a line of the listed address would be too.
      await send(server, { url: 'http://169.254.30.30/' });
      await expect.poll(() => refusedDials(server).some((line) => line.includes('169.254.30.30'))).toBe(true);
      expect(refusedDials(server).filter((line) => line.includes(LISTED_ADDRESS))).toEqual([]);
    },
    TEST_TIMEOUT_MS,
  );

  it(
    'refuses this machine as before, whatever is listed',
    async () => {
      const before = seen(stand);
      expect(await send(server, { url: `http://127.0.0.1:${stand.web.port}/` })).toMatchObject({
        sent: false,
        error: ownMachine('127.0.0.1'),
      });
      expect(seen(stand)).toEqual(before);
    },
    TEST_TIMEOUT_MS,
  );

  it.skipIf(OWN === null)(
    "refuses this machine's private address though its range is listed",
    async () => {
      const before = seen(stand);
      expect(await send(server, { url: `http://${OWN?.address}:${stand.own?.port}/` })).toMatchObject({
        sent: false,
        error: ownMachine(OWN?.address ?? ''),
      });
      expect(seen(stand)).toEqual(before);
    },
    TEST_TIMEOUT_MS,
  );
});

describe.skipIf(!BUILT)("a built server's egress rule, with a setting that cannot be read", () => {
  const settings: Array<[what: string, options: BuiltServerOptions, says: string]> = [
    [
      "this machine's own address on the file's list",
      { configFile: { egress: { allowPrivate: ['10.0.0.0/8', '127.0.0.1'] } } },
      "egress allow private: '127.0.0.1' is this machine's own address, which a server never sends to",
    ],
    [
      "a name on the variable's list",
      { env: { OH_DAEMON_EGRESS_ALLOW_PRIVATE: 'intranet.openheaders.io' } },
      "egress allow private: 'intranet.openheaders.io' is not an IP address or a range such as 10.0.0.0/8 — " +
        'names are not listed',
    ],
    [
      "a range with bits past its prefix on the flag's list",
      { args: ['--egress-allow-private', '10.0.0.1/8'] },
      "egress allow private: '10.0.0.1/8' is not a range — did you mean 10.0.0.0/8?",
    ],
    [
      'a list in the file that is no list',
      { configFile: { egress: { allowPrivate: '10.0.0.0/8' } } },
      'egress.allowPrivate must be an array of strings',
    ],
    [
      'a switch in the file that is no yes or no',
      { configFile: { egress: { allowOwnMachine: 'yes' } } },
      'egress.allowOwnMachine must be a boolean',
    ],
  ];

  for (const [what, options, says] of settings) {
    it(
      `does not start with ${what}`,
      async () => {
        const output = await refusedStartOutput(options);
        expect(output).not.toBeNull();
        expect(output).toContain('boot failed');
        expect(output).toContain(says);
      },
      START_TIMEOUT_MS,
    );
  }
});
