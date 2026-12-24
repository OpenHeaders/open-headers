/**
 * Who may do what on the BUILT server (`dist/main.js`), asked as a
 * person at a terminal asks it: through the BUILT command line
 * (`apps/cli/dist/cli.js`) wherever `oh` has the command, by the tools'
 * door where it has none.
 *
 * Seven callers on the server's one workspace, every family of tools on:
 * the operator's seeded token, an owner, an editor, a viewer, a service
 * account that edits, a viewer who may make workspaces and a viewer who
 * administers the server. Each is put the same eight asks — `oh status`,
 * the tools they are listed, the switch of the active environment, a
 * send, a workflow's run and its Stop, a rule's pause, a variable's
 * write — then a workspace's making, plain and with `activate: true`,
 * and last the audit is read for what it kept of them.
 *
 * A refusal is held whole: `oh`'s exit code 4 and the server's sentence.
 * An allowed ask by its exit code and the part of its line that names
 * what was done; a send and a run by what a listener outside was asked
 * for too.
 *
 * The cases run in order: each caller is asked of the workspace as the
 * operator put it back, and the audit is read after everyone was asked.
 *
 * NOT held: what who made a workspace is answered when they go on to
 * read it.
 *
 * Skips when the server or the command line has not been built
 * (`pnpm --filter @openheaders/daemon build`,
 * `pnpm --filter @openheaders/cli build`).
 */

import { existsSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { BUILT_OH, type BuiltOh, builtOh, type OhRun } from '../built-server/built-oh';
import {
  auditedKinds,
  CALLERS,
  type Caller,
  type CallerName,
  ENVIRONMENT,
  EVERY_FAMILY_ON,
  holdsNoWrite,
  listedTo,
  MAY_MAKE_NO_WORKSPACE,
  NOT_EVERYONES,
  notTheHostsOwnPerson,
  ohSays,
  PEOPLE_NAMES,
  type PersonName,
  PING_PATH,
  putBack,
  REQUEST,
  refusedKinds,
  roleOn,
  SAID,
  type Stand,
  standCallers,
  THE_FIVE_WRITES,
  WORKFLOW,
  workspacesOf,
  writes,
} from '../built-server/caller-legs';
import { START_TIMEOUT_MS, TEST_TIMEOUT_MS } from '../built-server/egress-legs';
import { type AskedRig, askedRig } from '../built-server/rigs';
import { BUILT_SERVER, type BuiltServer, startBuiltServer } from '../built-server/start';

/** What a caller is told: an allowed ask by the part of its first line that names what was done, a refusal whole. */
type Told = { done: string } | { refused: string };

function expectTold(run: OhRun, told: Told): void {
  if ('refused' in told) {
    expect(run).toEqual({ exit: 4, lines: [ohSays(told.refused)] });
    return;
  }
  expect(run.exit).toBe(0);
  expect(run.lines[0]).toContain(told.done);
}

/** Everyone who may not make a workspace: a role on one is no word on the server's own act. */
const MAKE_NONE: readonly PersonName[] = ['owner', 'editor', 'viewer', 'serviceAccount', 'administrator'];

const said = <Name extends CallerName>(names: readonly Name[]): Array<[string, Name]> =>
  names.map((name) => [SAID[name], name]);

describe.skipIf(!existsSync(BUILT_SERVER) || !existsSync(BUILT_OH))('a built server and who calls it', () => {
  let target: AskedRig;
  let outside: string;
  let server: BuiltServer;
  let origin: string;
  let oh: BuiltOh;
  let stand: Stand;
  /** Every tool the server lists its operator. */
  let everyTool: string[];

  const the = (caller: CallerName): Caller => stand.callers[caller];
  const ask = (caller: CallerName, ...command: string[]): Promise<OhRun> =>
    oh.run(origin, the(caller).token, ...command);

  /** What the listener outside was asked for while `ask` ran. */
  async function askedDuring<Answer>(asking: () => Promise<Answer>): Promise<{ answer: Answer; asked: string[] }> {
    const before = target.asked().length;
    const answer = await asking();
    return { answer, asked: target.asked().slice(before) };
  }

  /** The write `caller` is told of: done, or refused for a role that writes nothing. */
  const aWrite = (caller: CallerName, done: string): Told =>
    writes(caller) ? { done } : { refused: holdsNoWrite(stand.workspaceId) };

  beforeAll(async () => {
    target = await askedRig('127.0.0.1');
    outside = `http://127.0.0.1:${target.port}`;
    // The listener is on this machine: the egress rule's own-machine switch lets a send reach it.
    server = await startBuiltServer({ args: ['--egress-allow-own-machine'], settings: EVERY_FAMILY_ON });
    origin = `http://127.0.0.1:${server.port}`;
    oh = builtOh();
    stand = await standCallers(server, outside);
    everyTool = await the('operator').door.listedTools();
  }, START_TIMEOUT_MS);

  afterAll(async () => {
    oh.remove();
    await server.stop();
    await target.close();
  });

  describe.each(said(CALLERS))('asked by %s', (_said, caller) => {
    afterAll(() => putBack(server, stand));

    it(
      'oh status counts the tools they are listed, and names the secrets tier to the operator alone',
      async () => {
        const { exit, lines } = await ask(caller, 'status');

        expect(exit).toBe(0);
        const tools = lines.find((line) => line.includes(' tools · tiers: '));
        expect(tools).toContain(`${listedTo(caller, everyTool).length} tools · tiers: `);
        expect(tools?.includes('secrets')).toBe(caller === 'operator');
      },
      TEST_TIMEOUT_MS,
    );

    it(
      "is listed every tool but the ones that are not theirs: the host's own person's, the traffic's, a workspace's making",
      async () => {
        expect(everyTool).toEqual(expect.arrayContaining(NOT_EVERYONES));
        expect(await the(caller).door.listedTools()).toEqual(listedTo(caller, everyTool));
      },
      TEST_TIMEOUT_MS,
    );

    it(
      "oh env switch moves the server's active environment for its operator alone",
      async () => {
        const run = await ask(caller, 'env', 'switch', ENVIRONMENT);

        expectTold(
          run,
          caller === 'operator'
            ? { done: `active environment: ${ENVIRONMENT}` }
            : { refused: notTheHostsOwnPerson(stand.workspaceId) },
        );
      },
      TEST_TIMEOUT_MS,
    );

    it(
      'oh request send reaches the listener for who writes, and is refused before the wire for who does not',
      async () => {
        const { answer, asked } = await askedDuring(() =>
          ask(caller, 'request', 'send', REQUEST, '--env', ENVIRONMENT),
        );

        expectTold(answer, aWrite(caller, `GET ${outside}${PING_PATH} → 200 OK`));
        expect(asked).toEqual(writes(caller) ? [PING_PATH] : []);
      },
      TEST_TIMEOUT_MS,
    );

    it(
      'oh workflow run runs its step for who writes, and is refused before the wire for who does not',
      async () => {
        const { answer, asked } = await askedDuring(() =>
          ask(caller, 'workflow', 'run', WORKFLOW, '--env', ENVIRONMENT),
        );

        expectTold(answer, aWrite(caller, `workflow ${stand.workflowUid} ran ok`));
        expect(asked).toEqual(writes(caller) ? [PING_PATH] : []);
      },
      TEST_TIMEOUT_MS,
    );

    it(
      'oh workflow stop is answered for who writes: nobody without a Run has a Stop',
      async () => {
        const run = await ask(caller, 'workflow', 'stop', WORKFLOW);

        expectTold(run, aWrite(caller, `no run of workflow ${WORKFLOW} (${stand.workflowUid}) is going`));
      },
      TEST_TIMEOUT_MS,
    );

    it(
      'oh rules toggle pauses the rule for who writes',
      async () => {
        const run = await ask(caller, 'rules', 'toggle', stand.ruleUid, 'off');

        expectTold(run, aWrite(caller, `rule ${stand.ruleUid} → off`));
      },
      TEST_TIMEOUT_MS,
    );

    it(
      'oh vars set writes a variable for who writes',
      async () => {
        const variable = `${caller}Wrote`;

        const run = await ask(caller, 'vars', 'set', variable, '1');

        expectTold(run, aWrite(caller, `added ${variable} in workspace scope`));
      },
      TEST_TIMEOUT_MS,
    );
  });

  describe('a workspace made through an agent', () => {
    const making = (caller: CallerName, extra: Record<string, unknown> = {}) =>
      the(caller).door.askTool<{ workspace: { id: string } }>('workspaces_create', {
        name: `Made by ${SAID[caller]}`,
        ...extra,
      });

    it(
      'is made for the operator',
      async () => {
        expect(await making('operator')).toEqual({ answer: expect.objectContaining({ workspace: expect.anything() }) });
      },
      TEST_TIMEOUT_MS,
    );

    it(
      'is made for who may make workspaces, who owns what they made',
      async () => {
        const made = await making('creator');

        if (!('answer' in made)) throw new Error(`the workspace was not made: ${made.refusal}`);
        expect(await roleOn(server, stand.callers.creator.userId, made.answer.workspace.id)).toBe('owner');
      },
      TEST_TIMEOUT_MS,
    );

    it.each(said(MAKE_NONE))(
      'is refused %s, whatever they hold on a workspace',
      async (_said, caller) => {
        expect(await making(caller)).toEqual({ refusal: MAY_MAKE_NO_WORKSPACE });
      },
      TEST_TIMEOUT_MS,
    );

    it.each(said(MAKE_NONE))(
      'that would also become the active one is refused %s the same, and nothing moves',
      async (_said, caller) => {
        const before = await workspacesOf(server);

        expect(await making(caller, { activate: true })).toEqual({ refusal: MAY_MAKE_NO_WORKSPACE });
        expect(await workspacesOf(server)).toEqual(before);
        expect(before.active).toBe(stand.workspaceId);
      },
      TEST_TIMEOUT_MS,
    );

    it(
      "that would also become the active one is refused who may make workspaces: the active workspace is the host's own person's, and nothing is made",
      async () => {
        const before = await workspacesOf(server);

        expect(await making('creator', { activate: true })).toEqual({ refusal: notTheHostsOwnPerson() });
        expect(await workspacesOf(server)).toEqual(before);
        expect(before.active).toBe(stand.workspaceId);
      },
      TEST_TIMEOUT_MS,
    );
  });

  describe('the audit of the asks', () => {
    it.each(said(PEOPLE_NAMES))(
      'kept what %s was refused, each row by what refused it and the act where it has one',
      async (_said, person) => {
        expect(await auditedKinds(server, stand.callers[person].userId, false)).toEqual(refusedKinds(person));
      },
      TEST_TIMEOUT_MS,
    );

    it(
      "names the act of an allowed ask too: each of an owner's five writes",
      async () => {
        expect(await auditedKinds(server, stand.callers.owner.userId, true)).toEqual(
          expect.arrayContaining(THE_FIVE_WRITES),
        );
      },
      TEST_TIMEOUT_MS,
    );
  });
});
