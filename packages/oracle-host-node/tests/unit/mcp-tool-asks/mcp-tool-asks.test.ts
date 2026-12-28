/**
 * What each writing tool asks, held to the batches it really sends.
 *
 * Every tool that names a write's acts is called through its own handler
 * against a real engine. What a call stands on is made first by who
 * holds every act; the call itself is made as the server makes it — the
 * gate, then the handler — by who holds what the pin says.
 *
 * Pins, a tool:
 *   - what core's mapping says its batches ask is its list, no act more
 *     and none fewer;
 *   - the gate and the door take its calls from who holds exactly its
 *     list and the read;
 *   - who lacks one act of its list is refused at the gate, and nothing
 *     is sent.
 *
 * A tool that names an act and sends no batch — a Stop, a send — has no
 * batch to be held to: it is answered for who holds exactly its list and
 * the read, with nothing sent, and refused at the gate as the others are.
 *
 * A list is a call's: a tool whose arguments name what it does is read
 * for each call, and is a row wherever a call of its goes. The caller
 * here is on their own device, so an ask that names what stands in its
 * place there names no act of the list — a send's own suite holds who is
 * asked its act (`a-send-from-a-persons-own-device`).
 *
 * No tool is left on a write that names no act; the last pin holds it.
 * A workspace made through an agent asks the server's own act, and is
 * held where the workspace list is (`mcp-runtime-tools`).
 */

import { WORKSPACE_ACTS, type WorkspaceAct } from '@openheaders/core/identity';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { McpPermissionDeniedError } from '../../../src/mcp/policy';
import type { McpToolDefinition } from '../../../src/mcp/registry';
import { asksOfCall, type McpToolAsk } from '../../../src/mcp/tool-asks';
import { CALLS, CALLS_THAT_SEND_NOTHING, type ToolCall } from './calls';
import { bootToolAsksRig, type ToolAsksRig, theWritingAndRunningTools } from './rig';

const TOOLS = new Map(theWritingAndRunningTools().map((tool) => [tool.name, tool]));
const READ: WorkspaceAct = 'workspace:read';

function namesAWritesAct(ask: McpToolAsk): ask is McpToolAsk & { act: WorkspaceAct } {
  return ask.capability === 'workspace.write' && ask.act !== undefined;
}

/** A tool that names the acts of a write — in its list, or by a reading of its arguments. */
function namesTheActsOfAWrite(tool: McpToolDefinition): boolean {
  return typeof tool.asks === 'function' || tool.asks.some(namesAWritesAct);
}

const NAMING_TOOLS = [...TOOLS.values()].filter(namesTheActsOfAWrite).map((tool) => tool.name);
const TOOLS_THAT_SEND = Object.keys(CALLS);
const TOOLS_THAT_SEND_NOTHING = Object.keys(CALLS_THAT_SEND_NOTHING);

/** The acts a call names for its writes, as this rig's caller is asked them. */
function listOf(tool: string, args: Record<string, unknown>): WorkspaceAct[] {
  const defined = TOOLS.get(tool);
  if (!defined) throw new Error(`the server defines no writing tool named ${tool}`);
  return asksOfCall(defined.asks, args).flatMap((ask) =>
    namesAWritesAct(ask) && ask.onTheirOwnDevice === undefined ? [ask.act] : [],
  );
}

let rig: ToolAsksRig;
let workspaces = 0;

beforeEach(async () => {
  workspaces += 1;
  rig = await bootToolAsksRig(`ws-tool-asks-${workspaces}`);
});

afterEach(() => {
  rig.shutDown();
});

/** Make each of the calls, as who holds what `seated` answers for the call's list; the acts those lists hold. */
async function callAs(
  tool: string,
  calls: readonly ToolCall[],
  seated: (list: readonly WorkspaceAct[]) => readonly WorkspaceAct[],
): Promise<WorkspaceAct[]> {
  const listed = new Set<WorkspaceAct>();
  for (const standOn of calls) {
    const args = await standOn(rig);
    const list = listOf(tool, args);
    rig.seat(seated(list));
    await rig.call(tool, args);
    for (const act of list) listed.add(act);
  }
  return [...listed].sort();
}

const holdingEveryAct = (): readonly WorkspaceAct[] => WORKSPACE_ACTS;
const holdingExactlyTheList = (list: readonly WorkspaceAct[]): readonly WorkspaceAct[] => [READ, ...list];

/** The acts core's mapping says the batches just sent ask, each once, in order. */
function askedOfWhatWasSent(): string[] {
  expect(rig.sent.length).toBeGreaterThan(0);
  for (const { asks } of rig.sent) {
    expect(asks.operatorAlone).toBe(false);
    expect(asks.serverAlone).toBe(false);
  }
  return [...new Set(rig.sent.flatMap((sent) => sent.asks.asked.map((ask) => ask.act)))].sort();
}

describe('every tool that names the acts of a write has its calls', () => {
  it('a tool a row of the calls that send, of the ones that send nothing, or of both — no tool more and none fewer', () => {
    expect([...new Set([...TOOLS_THAT_SEND, ...TOOLS_THAT_SEND_NOTHING])].sort()).toEqual([...NAMING_TOOLS].sort());
  });
});

describe('what the batches of a tool ask is its list, no act more and none fewer', () => {
  it.each(TOOLS_THAT_SEND)('%s', async (tool) => {
    const list = await callAs(tool, CALLS[tool] ?? [], holdingEveryAct);

    expect(askedOfWhatWasSent()).toEqual(list);
  });
});

describe("the gate and the door take a tool's calls from who holds exactly its list", () => {
  it.each(TOOLS_THAT_SEND)('%s', async (tool) => {
    await callAs(tool, CALLS[tool] ?? [], holdingExactlyTheList);

    expect(rig.sent.length).toBeGreaterThan(0);
    expect(rig.sent.filter((sent) => !sent.applied)).toEqual([]);
  });
});

describe('a tool that names an act and sends no batch is answered for who holds exactly its list', () => {
  it.each(TOOLS_THAT_SEND_NOTHING)('%s, and nothing is sent', async (tool) => {
    await callAs(tool, CALLS_THAT_SEND_NOTHING[tool] ?? [], holdingExactlyTheList);

    expect(rig.sent).toEqual([]);
  });
});

describe('who lacks one act of a list is refused at the gate, and nothing is sent', () => {
  const CALLS_OF = NAMING_TOOLS.map((tool) => ({
    tool,
    calls: [...(CALLS[tool] ?? []), ...(CALLS_THAT_SEND_NOTHING[tool] ?? [])],
  }));

  /** A send's one act, and a mock's run and its opened call, have a stand-in on the caller's own device: here they have no act to lack. */
  const NO_ACT_TO_LACK_HERE = ['requests_send', 'mocks_start', 'mocks_stop', 'mocks_call_get'];

  it.each(CALLS_OF)('$tool, without each act of its list in turn', async ({ tool, calls }) => {
    let refused = 0;
    for (const standOn of calls) {
      const args = await standOn(rig);
      const list = listOf(tool, args);
      for (const act of list) {
        rig.seat([READ, ...list.filter((held) => held !== act)]);

        await expect(rig.call(tool, args), `without ${act}`).rejects.toBeInstanceOf(McpPermissionDeniedError);
        refused += 1;
      }
    }

    expect(rig.sent).toEqual([]);
    expect(refused === 0).toBe(NO_ACT_TO_LACK_HERE.includes(tool));
  });
});

describe('no tool is left on a write that names no act', () => {
  it('holds for every list of the tools that write and run', () => {
    const plain = [...TOOLS.values()]
      .filter(
        (tool) =>
          typeof tool.asks !== 'function' &&
          tool.asks.some((ask) => ask.capability === 'workspace.write' && ask.act === undefined),
      )
      .map((tool) => tool.name);

    expect(plain).toEqual([]);
  });

  it('a workspace made through an agent asks the server’s own act, of every call', () => {
    const asked = asksOfCall(TOOLS.get('workspaces_create')?.asks ?? [], {});

    expect(asked.map((ask) => [ask.capability, ask.act])).toEqual([['workspace.create', 'workspace:create']]);
  });
});
