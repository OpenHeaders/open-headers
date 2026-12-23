/**
 * A send through an agent — one request, or the requests of a collection
 * or a folder — is the host's own work: no batch asks for it at the
 * door, and the gate is its one judge.
 *
 * Where the host is the caller's own device for the workspace — its own
 * person, a back end speaking for the workspace — the gate asks the read
 * alone: who only reads the workspace sends from their own device, as
 * their page's Send lets them. Whoever else the host sends for — a
 * member's token — is asked `request:run`, the act a server judges a
 * page's send by.
 *
 * Each call here goes through its tool's own gate and handler, on the
 * rig's engine; the rows are what the gate wrote to the audit.
 */

import { type ResolvedAuditEntry, resetAuditSink, setAuditSink } from '@openheaders/core/identity';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { McpPermissionDeniedError } from '../../../src/mcp/policy';
import { McpToolInputError } from '../../../src/mcp/registry';
import { SENDS } from './calls';
import { bootToolAsksRig, type ToolAsksRig } from './rig';

const SENDING_CALLS = Object.entries(SENDS).flatMap(([tool, calls]) => calls.map((standOn) => ({ tool, standOn })));

let rig: ToolAsksRig;
let audits: ResolvedAuditEntry[] = [];
let workspaces = 0;

beforeEach(async () => {
  workspaces += 1;
  audits = [];
  setAuditSink((entry) => {
    audits.push(entry);
  });
  rig = await bootToolAsksRig(`ws-own-device-${workspaces}`);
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

describe("a send from a person's own device", () => {
  it.each(SENDING_CALLS)('$tool is answered for who only reads the workspace, and sends no batch', async (send) => {
    const args = await send.standOn(rig);
    rig.seat(['workspace:read']);

    await expect(rig.call(send.tool, args)).resolves.toBeDefined();
    expect(rig.sent).toEqual([]);
  });

  it.each(SENDING_CALLS)('$tool asks them the read alone', async (send) => {
    const args = await send.standOn(rig);
    rig.seat(['workspace:read']);

    expect(await askedDuring(() => rig.call(send.tool, args))).toEqual([['workspace.read', 'workspace:read', true]]);
  });

  it.each(SENDING_CALLS)('$tool is refused to who does not read the workspace, in the read’s name', async (send) => {
    const args = await send.standOn(rig);
    rig.seat([]);

    await expect(rig.call(send.tool, args)).rejects.toThrow(
      `permission denied: workspace.read on ${rig.workspaceId} (insufficient-workspace-role)`,
    );
  });
});

describe('a send the host makes for someone else', () => {
  it.each(SENDING_CALLS)('$tool is refused a viewer’s token at the gate, by the act of a send', async (send) => {
    const args = await send.standOn(rig);
    const viewer = await rig.aMember('viewer');

    const refusal = rig.call(send.tool, args, viewer);
    await expect(refusal).rejects.toBeInstanceOf(McpPermissionDeniedError);
    await expect(refusal).rejects.toThrow(
      `permission denied: workspace.write on ${rig.workspaceId} (insufficient-workspace-role)`,
    );
    expect(rig.sent).toEqual([]);
  });

  it.each(SENDING_CALLS)('$tool asks an editor’s token the act, and answers', async (send) => {
    const args = await send.standOn(rig);
    const editor = await rig.aMember('editor');

    expect(await askedDuring(() => rig.call(send.tool, args, editor))).toEqual([
      ['workspace.write', 'request:run', true],
    ]);
    await expect(rig.call(send.tool, args, editor)).resolves.toBeDefined();
    expect(rig.sent).toEqual([]);
  });

  it.each(SENDING_CALLS)('$tool asks a viewer’s token the act whatever the host’s own person holds', async (send) => {
    const args = await send.standOn(rig);
    const viewer = await rig.aMember('viewer');
    rig.seat(['workspace:read', 'request:run']);

    expect(await askedDuring(() => rig.call(send.tool, args, viewer))).toEqual([
      ['workspace.write', 'request:run', false],
    ]);
  });
});

describe("a folder's run is asked as a collection's", () => {
  const A_FOLDER_NOBODY_MADE = { kind: 'folder', ref: 'no such folder' };

  it('who only reads on their own device passes the gate: the handler then says there is no such folder', async () => {
    rig.seat(['workspace:read']);

    await expect(rig.call('runs_execute', A_FOLDER_NOBODY_MADE)).rejects.toBeInstanceOf(McpToolInputError);
  });

  it('a viewer’s token is refused at the gate', async () => {
    const viewer = await rig.aMember('viewer');

    await expect(rig.call('runs_execute', A_FOLDER_NOBODY_MADE, viewer)).rejects.toBeInstanceOf(
      McpPermissionDeniedError,
    );
  });
});

describe('a run names what it runs', () => {
  it('a kind that is none of the three is refused as a bad argument, before anyone is judged', async () => {
    const viewer = await rig.aMember('viewer');

    expect(await askedDuring(() => rig.call('runs_execute', { kind: 'everything', ref: 'x' }, viewer))).toEqual([]);
    await expect(rig.call('runs_execute', { kind: 'everything', ref: 'x' }, viewer)).rejects.toBeInstanceOf(
      McpToolInputError,
    );
  });
});
