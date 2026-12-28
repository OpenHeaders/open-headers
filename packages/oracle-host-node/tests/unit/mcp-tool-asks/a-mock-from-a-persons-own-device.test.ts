/**
 * A mock through an agent — started, stopped, a call of its opened as it
 * came — is the host's own work at its door: no batch asks for it, and
 * the gate is its one judge.
 *
 * Where the host is the caller's own device for the workspace, the gate
 * asks the read alone: the desktop app runs a mock for whoever sits at
 * it, as their page's Start lets them. Whoever else the host acts for —
 * a member's token — is asked the act a server judges a page by:
 * `mock:run` to start or stop, `mock:calls` to open a call as it came.
 * The list, the calls and a call opened masked ask the read of anyone.
 *
 * Each call here goes through its tool's own gate and handler, on the
 * rig's engine; the rows are what the gate wrote to the audit.
 */

import { type ResolvedAuditEntry, resetAuditSink, setAuditSink } from '@openheaders/core/identity';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { McpPermissionDeniedError } from '../../../src/mcp/policy';
import { MOCK_RUNS } from './calls';
import { A_CALL_A_MOCK_TOOK, bootToolAsksRig, type ToolAsksRig } from './rig';

const RUNNING_CALLS = Object.entries(MOCK_RUNS).flatMap(([tool, calls]) => calls.map((standOn) => ({ tool, standOn })));

const THE_READ: [string, string | undefined, boolean] = ['workspace.read', 'workspace:read', true];

/** The act a server judges each by, as an editor's token is asked it: a call opened as it came asks the read first. */
const ASKED_OF_A_MEMBER: Readonly<Record<string, Array<[string, string | undefined, boolean]>>> = {
  mocks_start: [['workspace.write', 'mock:run', true]],
  mocks_stop: [['workspace.write', 'mock:run', true]],
  mocks_call_get: [THE_READ, ['workspace.write', 'mock:calls', true]],
};

let rig: ToolAsksRig;
let audits: ResolvedAuditEntry[] = [];
let workspaces = 0;

beforeEach(async () => {
  workspaces += 1;
  audits = [];
  setAuditSink((entry) => {
    audits.push(entry);
  });
  rig = await bootToolAsksRig(`ws-own-device-mock-${workspaces}`);
});

afterEach(() => {
  rig.shutDown();
  resetAuditSink();
});

/** What the gate asked while `call` ran: each row's capability, act and answer. */
async function askedDuring(call: () => Promise<unknown>): Promise<Array<[string, string | undefined, boolean]>> {
  const from = audits.length;
  await call().catch(() => {});
  return audits.slice(from).map((row) => [row.capability, row.act, row.decision.allow]);
}

describe("a mock from a person's own device", () => {
  it.each(RUNNING_CALLS)('$tool is answered for who only reads the workspace, and sends no batch', async (run) => {
    const args = await run.standOn(rig);
    rig.seat(['workspace:read']);

    await expect(rig.call(run.tool, args)).resolves.toBeDefined();
    expect(rig.sent).toEqual([]);
  });

  it.each(RUNNING_CALLS)('$tool asks them the read and no act', async (run) => {
    const args = await run.standOn(rig);
    rig.seat(['workspace:read']);

    const asked = await askedDuring(() => rig.call(run.tool, args));

    expect(asked.length).toBeGreaterThan(0);
    expect(asked.every((row) => row.join() === THE_READ.join())).toBe(true);
  });

  it.each(RUNNING_CALLS)('$tool is refused to who does not read the workspace, in the read’s name', async (run) => {
    const args = await run.standOn(rig);
    rig.seat([]);

    await expect(rig.call(run.tool, args)).rejects.toThrow(
      `permission denied: workspace.read on ${rig.workspaceId} (insufficient-workspace-role)`,
    );
  });
});

describe('a mock the host runs for someone else', () => {
  it.each(RUNNING_CALLS)('$tool is refused a viewer’s token at the gate, by its act', async (run) => {
    const args = await run.standOn(rig);
    const viewer = await rig.aMember('viewer');

    const refusal = rig.call(run.tool, args, viewer);
    await expect(refusal).rejects.toBeInstanceOf(McpPermissionDeniedError);
    await expect(refusal).rejects.toThrow(
      `permission denied: workspace.write on ${rig.workspaceId} (insufficient-workspace-role)`,
    );
  });

  it.each(RUNNING_CALLS)('$tool asks an editor’s token its act, and answers', async (run) => {
    const args = await run.standOn(rig);
    const editor = await rig.aMember('editor');

    expect(await askedDuring(() => rig.call(run.tool, args, editor))).toEqual(ASKED_OF_A_MEMBER[run.tool]);
    await expect(rig.call(run.tool, args, editor)).resolves.toBeDefined();
    expect(rig.sent).toEqual([]);
  });

  it.each(RUNNING_CALLS)('$tool asks a viewer’s token its act whatever the host’s own person holds', async (run) => {
    const args = await run.standOn(rig);
    const viewer = await rig.aMember('viewer');
    rig.seat(['workspace:read', 'mock:run', 'mock:calls']);

    const asked = await askedDuring(() => rig.call(run.tool, args, viewer));

    expect(asked.at(-1)).toEqual([...(ASKED_OF_A_MEMBER[run.tool]?.at(-1) ?? []).slice(0, 2), false]);
  });
});

describe('what a viewer’s agent reads of a mock', () => {
  it('the list, the calls and a call opened masked ask the read alone, and answer', async () => {
    const uid = await rig.aMock();
    const viewer = await rig.aMember('viewer');

    for (const [tool, args] of [
      ['mocks_list', {}],
      ['mocks_calls', { uid }],
      ['mocks_call_get', { uid, seq: A_CALL_A_MOCK_TOOK }],
    ] as const) {
      expect(await askedDuring(() => rig.call(tool, args, viewer)), tool).toEqual([THE_READ]);
      await expect(rig.call(tool, args, viewer), tool).resolves.toBeDefined();
    }
  });

  it('a call opened masked carries no body, whoever asks', async () => {
    const uid = await rig.aMock();
    const viewer = await rig.aMember('viewer');

    const opened = await rig.call('mocks_call_get', { uid, seq: A_CALL_A_MOCK_TOOK }, viewer);

    expect(opened).toMatchObject({ projection: 'masked', bodiesUnavailable: 'a masked read carries no bodies' });
    expect(opened).not.toHaveProperty('bodies');
  });
});
