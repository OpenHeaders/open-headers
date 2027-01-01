/**
 * The tools a caller is listed — every tool of a family the host has on,
 * less a tool the caller can never call whatever workspace a call names.
 * Listed from the server's real definitions, to each of the people a
 * server judges (the matrix's): the host's own person, who administers
 * it, who may make a workspace, and everyone a role, a visibility or
 * nothing stands for.
 *
 * A listing offers and judges nobody: a tool that names a workspace
 * stays for a person the gate would refuse, and a call of a tool the
 * listing left out is still the gate's to refuse. A person the directory
 * no longer admits is refused at the door, before any listing.
 */

import { setDaemonUserDaemonAdmin } from '@openheaders/core/identity';
import { describe, expect, it } from 'vitest';
import { gateMcpToolCall, McpPermissionDeniedError, type McpPolicy } from '../../src/mcp/policy';
import type { McpToolCallContext, McpToolDefinition, McpToolTier } from '../../src/mcp/registry';
import { listMcpToolsFor } from '../../src/mcp/tool-list';
import { createDiffToolDefinitions } from '../../src/mcp/tools/diff-tools';
import { createReadToolDefinitions } from '../../src/mcp/tools/read-tools';
import { createSecretToolDefinitions } from '../../src/mcp/tools/secret-tools';
import { createSessionToolDefinitions } from '../../src/mcp/tools/session-tools';
import type { TrafficSessionQuery } from '../../src/traffic';
import { theWritingAndRunningTools } from './mcp-tool-asks/rig';
import type { Person } from './role-gate-matrix/people';
import { type Rig, withRig } from './role-gate-matrix/rig';

/** The archive's read plane, never reached: a listing reads what a definition says. */
const SESSIONS_NEVER_READ: TrafficSessionQuery = {
  list: () => Promise.reject(new Error('nothing is read here')),
  records: () => Promise.reject(new Error('nothing is read here')),
  getRecord: () => Promise.reject(new Error('nothing is read here')),
};

/** Every tool a host registers, as the server defines it. */
const TOOLS: readonly McpToolDefinition[] = [
  ...createReadToolDefinitions(),
  ...createDiffToolDefinitions(),
  ...createSecretToolDefinitions(),
  ...createSessionToolDefinitions({ sessions: SESSIONS_NEVER_READ }),
  ...theWritingAndRunningTools(),
];
const EVERY_TOOL = TOOLS.map((tool) => tool.name);

/** The host's own person's alone: its active workspace, its active environment, its vault. */
const THE_HOSTS_OWN_PERSONS = ['workspaces_switch', 'environments_switch', 'variables_reveal_secret'];

/** The host's traffic, read by who administers it: the family that observes, and the write made from an exchange. */
const readsTheTraffic = (name: string): boolean => name.startsWith('traffic_');

/** The server's own act, held through the directory and never through a workspace's role: a new workspace. */
const MAKES_A_WORKSPACE = 'workspaces_create';

/**
 * Everyone who neither is the host's own person nor administers it nor
 * may make a workspace, whatever stands for them on the workspace.
 */
const MEMBERS = [
  'owner',
  'editor',
  'viewer',
  'unknownRole',
  'internalReader',
  'guest',
  'serviceAccount',
] as const satisfies readonly Person[];

/** A host with these families on, that sends for no other device. */
function policyOf(...tiers: McpToolTier[]): McpPolicy {
  return { enabledTiers: new Set(tiers), sendsForOtherDevices: false };
}

const EVERY_FAMILY_ON = policyOf('read', 'observe', 'write', 'execute', 'secrets');

/** The person's token, calling from the host's own device. */
function tokenOf(rig: Rig): McpToolCallContext {
  return { tokenId: 'token-tool-list', userId: rig.userId, offDevice: false };
}

async function listedTo(
  rig: Rig,
  policy: McpPolicy = EVERY_FAMILY_ON,
  caller: McpToolCallContext = tokenOf(rig),
): Promise<string[]> {
  return (await listMcpToolsFor(TOOLS, policy, caller)).map((tool) => tool.name);
}

function theTool(name: string): McpToolDefinition {
  const tool = TOOLS.find((candidate) => candidate.name === name);
  if (!tool) throw new Error(`the server defines no tool named ${name}`);
  return tool;
}

describe('the tools a caller is listed', () => {
  it('names tools the server defines', () => {
    expect(EVERY_TOOL).toEqual(expect.arrayContaining([...THE_HOSTS_OWN_PERSONS, MAKES_A_WORKSPACE]));
    expect(EVERY_TOOL.some(readsTheTraffic)).toBe(true);
  });

  it.each(['operator', 'operatorUngranted'] as const)("lists the host's own person every tool (%s)", async (person) => {
    await withRig(person, async (rig) => {
      expect(await listedTo(rig)).toEqual(EVERY_TOOL);
    });
  });

  it("lists who administers the server every tool but the host's own person's and the one that makes a workspace", async () => {
    await withRig('serverAdmin', async (rig) => {
      expect(await listedTo(rig)).toEqual(
        EVERY_TOOL.filter((name) => !THE_HOSTS_OWN_PERSONS.includes(name) && name !== MAKES_A_WORKSPACE),
      );
    });
  });

  it.each(MEMBERS)(
    "lists %s neither the host's own person's tools nor the traffic's nor the one that makes a workspace",
    async (person) => {
      await withRig(person, async (rig) => {
        expect(await listedTo(rig)).toEqual(
          EVERY_TOOL.filter(
            (name) => !THE_HOSTS_OWN_PERSONS.includes(name) && !readsTheTraffic(name) && name !== MAKES_A_WORKSPACE,
          ),
        );
      });
    },
  );

  it('lists who may make a workspace what a member is listed, and the tool that makes one', async () => {
    await withRig('creator', async (rig) => {
      expect(await listedTo(rig)).toEqual(
        EVERY_TOOL.filter((name) => !THE_HOSTS_OWN_PERSONS.includes(name) && !readsTheTraffic(name)),
      );
    });
  });

  it('keeps a tool for an ask of some calls alone: who may make a workspace is listed it, though never to activate', async () => {
    await withRig('creator', async (rig) => {
      expect(await listedTo(rig)).toContain(MAKES_A_WORKSPACE);

      const called = gateMcpToolCall(theTool(MAKES_A_WORKSPACE), { activate: true }, EVERY_FAMILY_ON, tokenOf(rig));
      await expect(called).rejects.toThrow('permission denied: daemon.operator (not-daemon-operator)');
    });
  });

  it('keeps a tool that names a workspace for a person the gate would refuse: a viewer is listed a write', async () => {
    await withRig('viewer', async (rig) => {
      expect(await listedTo(rig)).toContain('rules_create');

      const called = gateMcpToolCall(
        theTool('rules_create'),
        { workspaceId: rig.workspaceId },
        EVERY_FAMILY_ON,
        tokenOf(rig),
      );
      await expect(called).rejects.toBeInstanceOf(McpPermissionDeniedError);
    });
  });

  it('keeps a tool whose asks are a reading of a call: it has no list before one', async () => {
    expect(typeof theTool('runs_execute').asks).toBe('function');
    await withRig('viewer', async (rig) => {
      expect(await listedTo(rig)).toContain('runs_execute');
    });
  });

  it('drops a tool for one ask that reads no workspace, beside acts its caller holds', async () => {
    await withRig('owner', async (rig) => {
      const listed = await listedTo(rig);

      expect(listed).toContain('rules_create');
      expect(listed).not.toContain('traffic_to_rule');
    });
  });

  it('lists a family the host has off to nobody, its own person included', async () => {
    await withRig('operator', async (rig) => {
      expect(await listedTo(rig, policyOf('read'))).toEqual(
        TOOLS.filter((tool) => tool.tier === 'read').map((tool) => tool.name),
      );
    });
  });

  it('lists the family the host sends by to a caller on another device only where the host sends for other devices', async () => {
    const theHostSendsBy = TOOLS.filter((tool) => tool.tier === 'execute').map((tool) => tool.name);
    expect(theHostSendsBy).toEqual(expect.arrayContaining(['requests_send', 'runs_execute', 'mocks_start']));

    await withRig('operator', async (rig) => {
      const fromAnotherDevice = { ...tokenOf(rig), offDevice: true };

      expect(await listedTo(rig, EVERY_FAMILY_ON, fromAnotherDevice)).toEqual(
        EVERY_TOOL.filter((name) => !theHostSendsBy.includes(name)),
      );
      expect(await listedTo(rig, { ...EVERY_FAMILY_ON, sendsForOtherDevices: true }, fromAnotherDevice)).toEqual(
        EVERY_TOOL,
      );
      expect(await listedTo(rig)).toEqual(EVERY_TOOL);
    });
  });

  it('judges nobody: a listing writes no audit row, and a call of a tool it left out is the gate’s to refuse', async () => {
    await withRig('viewer', async (rig) => {
      expect(await rig.judged(() => listedTo(rig))).toEqual([]);

      const refused = await rig.judged(() =>
        gateMcpToolCall(
          theTool('environments_switch'),
          { workspaceId: rig.workspaceId },
          EVERY_FAMILY_ON,
          tokenOf(rig),
        ),
      );
      expect(refused.map((row) => [row.capability, row.decision.allow])).toEqual([['daemon.operator', false]]);
    });
  });

  it('follows a grant at the next listing', async () => {
    await withRig('viewer', async (rig) => {
      expect((await listedTo(rig)).some(readsTheTraffic)).toBe(false);

      await setDaemonUserDaemonAdmin(rig.userId, true);

      expect((await listedTo(rig)).filter(readsTheTraffic)).toEqual(EVERY_TOOL.filter(readsTheTraffic));
    });
  });
});
