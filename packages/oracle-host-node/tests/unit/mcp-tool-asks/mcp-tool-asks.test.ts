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
 * A tool that names an act and sends no batch — a Stop — has no batch to
 * be held to: it is answered for who holds exactly its list and the read,
 * with nothing sent, and refused at the gate as the others are.
 *
 * A tool whose act a later piece of the Permissions plan names still
 * asks the plain write; the last pin holds which ones.
 */

import { WORKSPACE_ACTS, type WorkspaceAct } from '@openheaders/core/identity';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { McpPermissionDeniedError } from '../../../src/mcp/policy';
import type { McpToolDefinition } from '../../../src/mcp/registry';
import { A_PLAIN_WRITE } from '../../../src/mcp/tool-asks';
import { CALLS, CALLS_THAT_SEND_NOTHING, type ToolCall } from './calls';
import { bootToolAsksRig, type ToolAsksRig, theWritingAndRunningTools } from './rig';

const TOOLS = theWritingAndRunningTools();
const READ: WorkspaceAct = 'workspace:read';

/** The acts a tool names for its writes. */
function actsOf(tool: McpToolDefinition): WorkspaceAct[] {
  return tool.asks.flatMap((ask) => (ask.capability === 'workspace.write' && ask.act !== undefined ? [ask.act] : []));
}

const LIST_BY_TOOL = new Map(TOOLS.filter((tool) => actsOf(tool).length > 0).map((tool) => [tool.name, actsOf(tool)]));
const NAMING_TOOLS = [...LIST_BY_TOOL.keys()];
const TOOLS_THAT_SEND = Object.keys(CALLS);
const TOOLS_THAT_SEND_NOTHING = Object.keys(CALLS_THAT_SEND_NOTHING);

function callsOf(tool: string): readonly ToolCall[] {
  return CALLS[tool] ?? CALLS_THAT_SEND_NOTHING[tool] ?? [];
}

function listOf(tool: string): readonly WorkspaceAct[] {
  const list = LIST_BY_TOOL.get(tool);
  if (!list) throw new Error(`${tool} names no act`);
  return list;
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

/** Make every call of the tool, each as who holds `acts`. */
async function callAs(tool: string, acts: readonly WorkspaceAct[]): Promise<void> {
  for (const standOn of callsOf(tool)) {
    const args = await standOn(rig);
    rig.seat(acts);
    await rig.call(tool, args);
  }
}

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
  it('a tool a row of the calls that send or of the ones that send nothing, no tool more and none fewer', () => {
    expect([...TOOLS_THAT_SEND, ...TOOLS_THAT_SEND_NOTHING].sort()).toEqual([...NAMING_TOOLS].sort());
  });
});

describe('what the batches of a tool ask is its list, no act more and none fewer', () => {
  it.each(TOOLS_THAT_SEND)('%s', async (tool) => {
    await callAs(tool, WORKSPACE_ACTS);

    expect(askedOfWhatWasSent()).toEqual([...listOf(tool)].sort());
  });
});

describe("the gate and the door take a tool's calls from who holds exactly its list", () => {
  it.each(TOOLS_THAT_SEND)('%s', async (tool) => {
    await callAs(tool, [READ, ...listOf(tool)]);

    expect(rig.sent.length).toBeGreaterThan(0);
    expect(rig.sent.filter((sent) => !sent.applied)).toEqual([]);
  });
});

describe('a tool that names an act and sends no batch is answered for who holds exactly its list', () => {
  it.each(TOOLS_THAT_SEND_NOTHING)('%s, and nothing is sent', async (tool) => {
    await callAs(tool, [READ, ...listOf(tool)]);

    expect(rig.sent).toEqual([]);
  });
});

describe('who lacks one act of a list is refused at the gate, and nothing is sent', () => {
  const LACKS = NAMING_TOOLS.flatMap((tool) => listOf(tool).map((act) => ({ tool, act })));

  it.each(LACKS)('$tool without $act', async ({ tool, act }) => {
    const [standOn] = callsOf(tool);
    if (!standOn) throw new Error(`${tool} has no call`);
    const args = await standOn(rig);
    rig.seat([READ, ...listOf(tool).filter((held) => held !== act)]);

    await expect(rig.call(tool, args)).rejects.toBeInstanceOf(McpPermissionDeniedError);
    expect(rig.sent).toEqual([]);
  });
});

describe('the tools still on the plain write', () => {
  it('are the ones whose act a later piece names: the four that run, and the two the host keeps', () => {
    const plain = TOOLS.filter((tool) => tool.asks === A_PLAIN_WRITE).map((tool) => tool.name);

    expect(plain.sort()).toEqual([
      'environments_switch',
      'requests_authorize',
      'requests_send',
      'runs_execute',
      'workflows_run',
      'workspaces_create',
    ]);
  });
});
