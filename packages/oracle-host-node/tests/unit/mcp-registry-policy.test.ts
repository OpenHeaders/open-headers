/**
 * Coverage for the MCP tool registry + policy gate: duplicate-name
 * rejection, tier gating (the family the host sends by asked the
 * host's switch for other devices, of a call from one), the
 * workspace-resolution contract
 * (`null` = workspace-less check, array = every id must pass,
 * `undefined` = skip), what a tool asks (an act where it names one, its
 * capability where it names none, every ask held or the call refused,
 * what stands in an ask's place on the caller's own device, a list read
 * from the call's arguments, the server's own act on no workspace, an
 * ask of some calls alone),
 * and the per-call peer-subject resolution — the gate decides as the
 * CALLING user (operator localAdmin allow-all, directory grants, unknown
 * user fail-closed, revocation biting the very next call) and audits
 * that user as the actor.
 */

import {
  clearIdentitySnapshot,
  createDaemonUser,
  ensureSyntheticIdentity,
  grantWorkspaceRole,
  installIdentitySnapshot,
  type ResolvedAuditEntry,
  refreshIdentitySnapshotFromHostStorage,
  resetAuditSink,
  revokeWorkspaceRole,
  setAuditSink,
  setDaemonUserDaemonAdmin,
  setDaemonUserWorkspaceCreate,
  type WorkspaceAct,
} from '@openheaders/core/identity';
import { REMOTE_PEER_EXECUTE_DISABLED_MESSAGE } from '@openheaders/core/protocol';
import { setHostStorage } from '@openheaders/core/storage';
import type { DaemonUserRecord, SyntheticIdentityRecord } from '@openheaders/core/types';
import { queryAuditEntries, SqliteAuditLog } from '@openheaders/oracle-host-node/sync/sqlite-audit-log';
import type Database from 'better-sqlite3';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { gateMcpToolCall, McpPermissionDeniedError, type McpPolicy } from '../../src/mcp/policy';
import {
  createMcpToolRegistry,
  type McpToolCallContext,
  type McpToolDefinition,
  McpToolInputError,
  type McpToolTier,
} from '../../src/mcp/registry';
import {
  CREATES_A_WORKSPACE,
  type McpToolAsk,
  ofCallsThat,
  READS_OBSERVED_TRAFFIC,
  READS_THE_WORKSPACE,
  READS_THE_WORKSPACE_LIST,
  RUNS_A_WORKFLOW,
  SENDS_FROM_THIS_HOST,
  THE_HOSTS_OWN_PERSON,
  writes,
} from '../../src/mcp/tool-asks';
import { openSqliteDatabase } from '../../src/sync/sqlite-database';
import { createHostStorageFake } from './_host-storage-fake';

const WS_ID = 'ws-openheaders-io';

/** A write that names no act — no tool of the server's asks one: judged as a plain write to its workspace. */
const A_PLAIN_WRITE: readonly McpToolAsk[] = [{ capability: 'workspace.write' }];

function makeTool(overrides: Partial<McpToolDefinition> = {}): McpToolDefinition {
  return {
    name: 'stub_tool',
    title: 'Stub',
    description: 'test stub',
    inputSchema: { type: 'object', properties: {} },
    tier: 'read',
    asks: READS_THE_WORKSPACE,
    resolveWorkspaceId: () => undefined,
    handler: async () => ({ ok: true }),
    ...overrides,
  };
}

function aWriteTool(overrides: Partial<McpToolDefinition> = {}): McpToolDefinition {
  return makeTool({ tier: 'write', asks: A_PLAIN_WRITE, ...overrides });
}

/** A host with these families on, that sends for no other device. */
function policyOf(...tiers: McpToolTier[]): McpPolicy {
  return { enabledTiers: new Set(tiers), sendsForOtherDevices: false };
}

/** A caller on the host's own device. */
function ctxOf(userId: string): McpToolCallContext {
  return { tokenId: 'tok-1', userId, offDevice: false };
}

/** The same person, calling from another device. */
function fromAnotherDevice(userId: string): McpToolCallContext {
  return { ...ctxOf(userId), offDevice: true };
}

async function reasonOf(gate: Promise<void>): Promise<string> {
  try {
    await gate;
  } catch (err) {
    expect(err).toBeInstanceOf(McpPermissionDeniedError);
    return (err as McpPermissionDeniedError).reason;
  }
  return 'allowed';
}

describe('createMcpToolRegistry', () => {
  it('lists registered tools and resolves by name', () => {
    const registry = createMcpToolRegistry([makeTool(), makeTool({ name: 'other_tool' })]);
    expect(registry.list().map((t) => t.name)).toEqual(['stub_tool', 'other_tool']);
    expect(registry.get('other_tool')?.name).toBe('other_tool');
    expect(registry.get('missing_tool')).toBeUndefined();
  });

  it('throws on duplicate tool names', () => {
    expect(() => createMcpToolRegistry([makeTool(), makeTool()])).toThrow(/duplicate MCP tool name/);
  });

  it('throws on a tool that asks nothing of its caller', () => {
    expect(() => createMcpToolRegistry([makeTool({ asks: [] })])).toThrow(/asks nothing of its caller: stub_tool/);
  });
});

describe('gateMcpToolCall', () => {
  let operator: SyntheticIdentityRecord;
  let operatorUserId = '';
  let audits: ResolvedAuditEntry[] = [];
  let auditDb: Database.Database;

  async function addUser(name: string, role: 'owner' | 'editor' | 'viewer' | null): Promise<DaemonUserRecord> {
    const created = await createDaemonUser({ displayName: name });
    if (!created.ok) throw new Error('directory create failed');
    if (role !== null) {
      await grantWorkspaceRole({ principalId: created.record.principal.id, workspaceId: WS_ID, role });
    }
    return created.record;
  }

  /** The host's own person where a back end speaks for the workspace: its word is their whole standing. */
  function seatTheOperatorAsSaid(acts: readonly WorkspaceAct[]): void {
    installIdentitySnapshot({
      record: operator,
      wras: [],
      saidActsByWorkspaceId: new Map([[WS_ID, new Set(acts)]]),
    });
  }

  beforeEach(async () => {
    audits = [];
    // Dual sink — the array for in-test assertions, the SQLite log for
    // the slice-4 "denials land as queryable rows" leg (the same sink
    // shape the boot spine installs).
    auditDb = openSqliteDatabase(':memory:');
    const sqliteAudit = new SqliteAuditLog(auditDb);
    setAuditSink((entry) => {
      audits.push(entry);
      void sqliteAudit.append(entry);
    });
    setHostStorage(createHostStorageFake());
    operator = await ensureSyntheticIdentity({ hostKind: 'daemon', now: '2026-07-10T00:00:00.000Z' });
    operatorUserId = operator.user.id;
    await refreshIdentitySnapshotFromHostStorage();
  });

  afterEach(() => {
    resetAuditSink();
    auditDb.close();
    clearIdentitySnapshot();
  });

  it('denies a tool whose tier is not enabled', async () => {
    const tool = makeTool({ tier: 'secrets' });
    expect(await reasonOf(gateMcpToolCall(tool, {}, policyOf('read'), ctxOf(operatorUserId)))).toBe('tier-disabled');
  });

  it('skips the check when no workspace context resolves', async () => {
    const tool = makeTool({ resolveWorkspaceId: () => undefined });
    await expect(gateMcpToolCall(tool, {}, policyOf('read'), ctxOf('user-unknown'))).resolves.toBeUndefined();
  });

  it('allows the operator everywhere via localAdmin', async () => {
    const tool = aWriteTool({ resolveWorkspaceId: () => 'ws-never-granted' });
    await expect(gateMcpToolCall(tool, {}, policyOf('write'), ctxOf(operatorUserId))).resolves.toBeUndefined();
    expect(audits.at(-1)).toMatchObject({ actorUserId: operatorUserId, decision: { allow: true } });
  });

  it('gates a directory user by their own grants, and audits them as the actor', async () => {
    const editor = await addUser('Editor', 'editor');
    const writeTool = aWriteTool({ resolveWorkspaceId: () => WS_ID });
    await expect(gateMcpToolCall(writeTool, {}, policyOf('write'), ctxOf(editor.user.id))).resolves.toBeUndefined();
    expect(audits.at(-1)).toMatchObject({
      actorUserId: editor.user.id,
      capability: 'workspace.write',
      workspaceId: WS_ID,
      decision: { allow: true },
    });

    const elsewhere = aWriteTool({ resolveWorkspaceId: () => 'ws-other' });
    expect(await reasonOf(gateMcpToolCall(elsewhere, {}, policyOf('write'), ctxOf(editor.user.id)))).toBe(
      'no-workspace-role-assignment',
    );
    expect(audits.at(-1)).toMatchObject({ actorUserId: editor.user.id, decision: { allow: false } });

    // Slice 4 — the denied MCP call is a QUERYABLE row in the durable
    // audit log, filtered exactly the way `ohd audit list
    // --decision deny` reads it, with the calling user as the actor.
    const deniedRows = queryAuditEntries(auditDb, { allow: false });
    expect(deniedRows).toHaveLength(1);
    expect(deniedRows[0]).toMatchObject({
      actorUserId: editor.user.id,
      capability: 'workspace.write',
      workspaceId: 'ws-other',
      decision: { allow: false, reason: 'no-workspace-role-assignment' },
    });
  });

  it('denies a viewer the write capability but allows the read', async () => {
    const viewer = await addUser('Viewer', 'viewer');
    const readTool = makeTool({ resolveWorkspaceId: () => WS_ID });
    await expect(gateMcpToolCall(readTool, {}, policyOf('read'), ctxOf(viewer.user.id))).resolves.toBeUndefined();

    const writeTool = aWriteTool({ resolveWorkspaceId: () => WS_ID });
    expect(await reasonOf(gateMcpToolCall(writeTool, {}, policyOf('write'), ctxOf(viewer.user.id)))).toBe(
      'insufficient-workspace-role',
    );
  });

  it('fails closed for an unknown user', async () => {
    const tool = makeTool({ resolveWorkspaceId: () => WS_ID });
    expect(await reasonOf(gateMcpToolCall(tool, {}, policyOf('read'), ctxOf('user-never-created')))).toBe(
      'no-current-user',
    );
  });

  it("keeps a tool of the host's own person operator-only regardless of grants", async () => {
    const owner = await addUser('Owner', 'owner');
    const opTool = aWriteTool({ asks: THE_HOSTS_OWN_PERSON, resolveWorkspaceId: () => WS_ID });
    await expect(gateMcpToolCall(opTool, {}, policyOf('write'), ctxOf(operatorUserId))).resolves.toBeUndefined();
    expect(await reasonOf(gateMcpToolCall(opTool, {}, policyOf('write'), ctxOf(owner.user.id)))).toBe(
      'not-daemon-operator',
    );
  });

  it('a daemon.admin role-holder reaches admin tools but NOT operator-only ones', async () => {
    const admin = await addUser('Admin', null);
    await setDaemonUserDaemonAdmin(admin.user.id, true);
    const adminTool = aWriteTool({ asks: READS_OBSERVED_TRAFFIC, resolveWorkspaceId: () => WS_ID });
    const opTool = aWriteTool({ asks: THE_HOSTS_OWN_PERSON, resolveWorkspaceId: () => WS_ID });
    await expect(gateMcpToolCall(adminTool, {}, policyOf('write'), ctxOf(admin.user.id))).resolves.toBeUndefined();
    expect(await reasonOf(gateMcpToolCall(opTool, {}, policyOf('write'), ctxOf(admin.user.id)))).toBe(
      'not-daemon-operator',
    );
  });

  it('requires every workspace of an array resolution to pass', async () => {
    const viewer = await addUser('Viewer', 'viewer');
    const bothGranted = makeTool({ resolveWorkspaceId: () => [WS_ID, WS_ID] });
    await expect(gateMcpToolCall(bothGranted, {}, policyOf('read'), ctxOf(viewer.user.id))).resolves.toBeUndefined();

    const oneDenied = makeTool({ resolveWorkspaceId: () => [WS_ID, 'ws-other'] });
    expect(await reasonOf(gateMcpToolCall(oneDenied, {}, policyOf('read'), ctxOf(viewer.user.id)))).toBe(
      'no-workspace-role-assignment',
    );
  });

  describe('what a tool asks', () => {
    const makesARule = aWriteTool({ asks: writes('rule:create', 'rule:update'), resolveWorkspaceId: () => WS_ID });

    it('asks a read by its act, audited under the read with the act beside it', async () => {
      const viewer = await addUser('John Doe', 'viewer');
      const readTool = makeTool({ resolveWorkspaceId: () => WS_ID });
      await expect(gateMcpToolCall(readTool, {}, policyOf('read'), ctxOf(viewer.user.id))).resolves.toBeUndefined();
      expect(audits).toHaveLength(1);
      expect(audits[0]).toMatchObject({
        actorUserId: viewer.user.id,
        capability: 'workspace.read',
        act: 'workspace:read',
        workspaceId: WS_ID,
        decision: { allow: true },
      });
    });

    it('asks every act of a write, each a row under the write with its act', async () => {
      const editor = await addUser('John Doe', 'editor');
      await expect(gateMcpToolCall(makesARule, {}, policyOf('write'), ctxOf(editor.user.id))).resolves.toBeUndefined();
      expect(audits.map((row) => [row.capability, row.act, row.workspaceId, row.decision.allow])).toEqual([
        ['workspace.write', 'rule:create', WS_ID, true],
        ['workspace.write', 'rule:update', WS_ID, true],
      ]);
    });

    it('refuses a viewer at the first act, and the row names it', async () => {
      const viewer = await addUser('John Doe', 'viewer');
      expect(await reasonOf(gateMcpToolCall(makesARule, {}, policyOf('write'), ctxOf(viewer.user.id)))).toBe(
        'insufficient-workspace-role',
      );
      expect(audits).toHaveLength(1);
      expect(audits[0]).toMatchObject({
        capability: 'workspace.write',
        act: 'rule:create',
        decision: { allow: false, reason: 'insufficient-workspace-role' },
      });
    });

    it('refuses the call whole where one act of several is not held', async () => {
      seatTheOperatorAsSaid(['workspace:read', 'rule:create']);
      expect(await reasonOf(gateMcpToolCall(makesARule, {}, policyOf('write'), ctxOf(operatorUserId)))).toBe(
        'insufficient-workspace-role',
      );
      expect(audits.map((row) => [row.act, row.decision.allow])).toEqual([
        ['rule:create', true],
        ['rule:update', false],
      ]);

      seatTheOperatorAsSaid(['workspace:read', 'rule:create', 'rule:update']);
      await expect(gateMcpToolCall(makesARule, {}, policyOf('write'), ctxOf(operatorUserId))).resolves.toBeUndefined();
    });

    it('asks a plain write as the capability, with no act on the row', async () => {
      const editor = await addUser('John Doe', 'editor');
      const plain = aWriteTool({ resolveWorkspaceId: () => WS_ID });
      await expect(gateMcpToolCall(plain, {}, policyOf('write'), ctxOf(editor.user.id))).resolves.toBeUndefined();
      expect(audits).toHaveLength(1);
      expect(audits[0]).toMatchObject({ capability: 'workspace.write', workspaceId: WS_ID });
      expect(audits[0]?.act).toBeUndefined();
    });

    it('asks every ask on every workspace the call resolves', async () => {
      const editor = await addUser('John Doe', 'editor');
      const both = aWriteTool({ asks: writes('rule:create', 'rule:update'), resolveWorkspaceId: () => [WS_ID, WS_ID] });
      await expect(gateMcpToolCall(both, {}, policyOf('write'), ctxOf(editor.user.id))).resolves.toBeUndefined();
      expect(audits.map((row) => row.act)).toEqual(['rule:create', 'rule:update', 'rule:create', 'rule:update']);
    });

    describe("what stands in an ask's place on the caller's own device", () => {
      const sends = makeTool({ tier: 'execute', asks: SENDS_FROM_THIS_HOST, resolveWorkspaceId: () => WS_ID });
      const asked = (): Array<[string, string | undefined, boolean]> =>
        audits.map((row) => [row.capability, row.act, row.decision.allow]);

      it("is asked of the host's own person where a back end speaks for the workspace", async () => {
        seatTheOperatorAsSaid(['workspace:read']);
        await expect(gateMcpToolCall(sends, {}, policyOf('execute'), ctxOf(operatorUserId))).resolves.toBeUndefined();
        expect(asked()).toEqual([['workspace.read', 'workspace:read', true]]);
      });

      it("is not asked of the host's own person on a workspace the host itself speaks for: the ask is", async () => {
        await expect(gateMcpToolCall(sends, {}, policyOf('execute'), ctxOf(operatorUserId))).resolves.toBeUndefined();
        expect(asked()).toEqual([['workspace.write', 'request:run', true]]);
      });

      it('is not asked of anyone else: a member is asked the ask, by their own grant', async () => {
        const viewer = await addUser('John Doe (viewer)', 'viewer');
        const editor = await addUser('John Doe (editor)', 'editor');
        seatTheOperatorAsSaid(['workspace:read']);

        expect(await reasonOf(gateMcpToolCall(sends, {}, policyOf('execute'), ctxOf(viewer.user.id)))).toBe(
          'insufficient-workspace-role',
        );
        await expect(gateMcpToolCall(sends, {}, policyOf('execute'), ctxOf(editor.user.id))).resolves.toBeUndefined();
        expect(asked()).toEqual([
          ['workspace.write', 'request:run', false],
          ['workspace.write', 'request:run', true],
        ]);
      });

      it('is judged as any ask is: who does not hold it is refused in its name', async () => {
        seatTheOperatorAsSaid([]);
        await expect(gateMcpToolCall(sends, {}, policyOf('execute'), ctxOf(operatorUserId))).rejects.toThrow(
          `permission denied: workspace.read on ${WS_ID} (insufficient-workspace-role)`,
        );
      });
    });

    describe('a tool whose arguments name what it does', () => {
      const runs = makeTool({
        tier: 'execute',
        asks: (args) => (args.kind === 'workflow' ? RUNS_A_WORKFLOW : SENDS_FROM_THIS_HOST),
        resolveWorkspaceId: () => WS_ID,
      });

      it('is asked the list its arguments name, call by call', async () => {
        const editor = await addUser('John Doe', 'editor');
        const call = (kind: string) => gateMcpToolCall(runs, { kind }, policyOf('execute'), ctxOf(editor.user.id));

        await expect(call('workflow')).resolves.toBeUndefined();
        await expect(call('collection')).resolves.toBeUndefined();
        expect(audits.map((row) => row.act)).toEqual(['workflow:run', 'workflow:update', 'request:run']);
      });

      it('refuses a call its reading cannot read as the reading says, with nobody judged', async () => {
        const unreadable = makeTool({
          tier: 'execute',
          asks: () => {
            throw new McpToolInputError("'kind' must be 'collection', 'folder', or 'workflow'");
          },
          resolveWorkspaceId: () => WS_ID,
        });

        await expect(
          gateMcpToolCall(unreadable, {}, policyOf('execute'), ctxOf(operatorUserId)),
        ).rejects.toBeInstanceOf(McpToolInputError);
        expect(audits).toEqual([]);
      });

      it('reads nothing where the tool’s family is off, or no workspace resolves', async () => {
        const neverRead = makeTool({
          tier: 'execute',
          asks: () => {
            throw new Error('read');
          },
        });

        expect(await reasonOf(gateMcpToolCall(neverRead, {}, policyOf('read'), ctxOf(operatorUserId)))).toBe(
          'tier-disabled',
        );
        await expect(
          gateMcpToolCall(neverRead, {}, policyOf('execute'), ctxOf(operatorUserId)),
        ).resolves.toBeUndefined();
      });

      it('throws on a reading that names no ask: a call that asks nothing would be anyone’s', async () => {
        const asksNothing = makeTool({ tier: 'execute', asks: () => [], resolveWorkspaceId: () => WS_ID });

        await expect(gateMcpToolCall(asksNothing, {}, policyOf('execute'), ctxOf('user-unknown'))).rejects.toThrow(
          /asks nothing of this call: stub_tool/,
        );
        expect(audits).toEqual([]);
      });
    });

    describe("a tool that asks the server's own act", () => {
      const makesAWorkspace = aWriteTool({ asks: CREATES_A_WORKSPACE, resolveWorkspaceId: () => null });

      it('asks it on no workspace, audited under the create with the act beside it', async () => {
        const creator = await addUser('John Doe', null);
        await setDaemonUserWorkspaceCreate(creator.user.id, true);

        await expect(
          gateMcpToolCall(makesAWorkspace, {}, policyOf('write'), ctxOf(creator.user.id)),
        ).resolves.toBeUndefined();

        expect(audits).toHaveLength(1);
        expect(audits[0]).toMatchObject({
          actorUserId: creator.user.id,
          capability: 'workspace.create',
          act: 'workspace:create',
          decision: { allow: true },
        });
        expect(audits[0]?.workspaceId).toBeUndefined();
      });

      it('refuses who owns a workspace and holds no act of the server’s, naming the create and no workspace', async () => {
        const owner = await addUser('John Doe', 'owner');

        await expect(gateMcpToolCall(makesAWorkspace, {}, policyOf('write'), ctxOf(owner.user.id))).rejects.toThrow(
          'permission denied: workspace.create (workspace-create-not-granted)',
        );
      });
    });

    describe('an ask of some calls alone', () => {
      const makesAndMayActivate = aWriteTool({
        asks: [...CREATES_A_WORKSPACE, ...ofCallsThat((args) => args.activate === true, THE_HOSTS_OWN_PERSON)],
        resolveWorkspaceId: () => null,
      });
      const asked = (): Array<[string, boolean]> => audits.map((row) => [row.capability, row.decision.allow]);

      it('is asked of a call whose arguments say so, after what every call is asked, and of no other call', async () => {
        const creator = await addUser('John Doe', null);
        await setDaemonUserWorkspaceCreate(creator.user.id, true);
        const call = (args: Record<string, unknown>) =>
          gateMcpToolCall(makesAndMayActivate, args, policyOf('write'), ctxOf(creator.user.id));

        await expect(call({})).resolves.toBeUndefined();
        await expect(call({ activate: false })).resolves.toBeUndefined();
        expect(await reasonOf(call({ activate: true }))).toBe('not-daemon-operator');

        expect(asked()).toEqual([
          ['workspace.create', true],
          ['workspace.create', true],
          ['workspace.create', true],
          ['daemon.operator', false],
        ]);
      });

      it('is held by whoever holds it: the host’s own person makes the call', async () => {
        await expect(
          gateMcpToolCall(makesAndMayActivate, { activate: true }, policyOf('write'), ctxOf(operatorUserId)),
        ).resolves.toBeUndefined();

        expect(asked()).toEqual([
          ['workspace.create', true],
          ['daemon.operator', true],
        ]);
      });
    });
  });

  describe('the family the host sends by, called from another device', () => {
    const sends = makeTool({ tier: 'execute', asks: SENDS_FROM_THIS_HOST, resolveWorkspaceId: () => WS_ID });
    const sendingForOtherDevices: McpPolicy = { ...policyOf('execute'), sendsForOtherDevices: true };

    it("is refused while the host sends for no other device, in that switch's own sentence, with nobody judged", async () => {
      const editor = await addUser('John Doe', 'editor');

      for (const userId of [editor.user.id, operatorUserId]) {
        const call = gateMcpToolCall(sends, {}, policyOf('execute'), fromAnotherDevice(userId));
        await expect(call).rejects.toThrow(REMOTE_PEER_EXECUTE_DISABLED_MESSAGE);
        expect(await reasonOf(call)).toBe('other-devices-disabled');
      }
      expect(audits).toEqual([]);
    });

    it('is judged by what its tool asks where the host sends for other devices', async () => {
      const viewer = await addUser('John Doe (viewer)', 'viewer');
      const editor = await addUser('John Doe (editor)', 'editor');

      await expect(
        gateMcpToolCall(sends, {}, sendingForOtherDevices, fromAnotherDevice(editor.user.id)),
      ).resolves.toBeUndefined();
      expect(
        await reasonOf(gateMcpToolCall(sends, {}, sendingForOtherDevices, fromAnotherDevice(viewer.user.id))),
      ).toBe('insufficient-workspace-role');
      expect(audits.map((row) => [row.act, row.decision.allow])).toEqual([
        ['request:run', true],
        ['request:run', false],
      ]);
    });

    it('is not asked the switch from the host’s own device', async () => {
      const editor = await addUser('John Doe', 'editor');

      await expect(gateMcpToolCall(sends, {}, policyOf('execute'), ctxOf(editor.user.id))).resolves.toBeUndefined();
    });

    it('says the family is off before the switch, wherever the caller sits', async () => {
      expect(await reasonOf(gateMcpToolCall(sends, {}, policyOf('read'), fromAnotherDevice(operatorUserId)))).toBe(
        'tier-disabled',
      );
    });

    it.each<McpToolTier>(['read', 'observe', 'write', 'secrets'])(
      'leaves the %s family to a caller on another device: the host sends nothing by it',
      async (tier) => {
        const tool = makeTool({ tier });

        await expect(
          gateMcpToolCall(tool, {}, policyOf(tier), fromAnotherDevice(operatorUserId)),
        ).resolves.toBeUndefined();
      },
    );
  });

  describe('observe tier (the agent-traffic plan §4 — the S2 grant model)', () => {
    const observeTool = makeTool({ tier: 'observe', asks: READS_OBSERVED_TRAFFIC, resolveWorkspaceId: () => WS_ID });

    it('is disabled by default — a read-enabled host denies observe tools outright', async () => {
      expect(await reasonOf(gateMcpToolCall(observeTool, {}, policyOf('read'), ctxOf(operatorUserId)))).toBe(
        'tier-disabled',
      );
    });

    it("asks who administers the host — no role on the workspace reads the host's traffic", async () => {
      for (const role of ['viewer', 'editor', 'owner'] as const) {
        const person = await addUser(`John Doe (${role})`, role);
        expect(await reasonOf(gateMcpToolCall(observeTool, {}, policyOf('observe'), ctxOf(person.user.id)))).toBe(
          'not-daemon-admin',
        );
        expect(audits.at(-1)).toMatchObject({
          actorUserId: person.user.id,
          capability: 'daemon.admin',
          workspaceId: WS_ID,
          decision: { allow: false },
        });
      }
    });

    it('allows a person who administers the host, with no role on the workspace, and the operator', async () => {
      const admin = await addUser('John Doe', null);
      await setDaemonUserDaemonAdmin(admin.user.id, true);
      await expect(
        gateMcpToolCall(observeTool, {}, policyOf('observe'), ctxOf(admin.user.id)),
      ).resolves.toBeUndefined();
      expect(audits.at(-1)).toMatchObject({
        actorUserId: admin.user.id,
        capability: 'daemon.admin',
        workspaceId: WS_ID,
        decision: { allow: true },
      });
      await expect(
        gateMcpToolCall(observeTool, {}, policyOf('observe'), ctxOf(operatorUserId)),
      ).resolves.toBeUndefined();
    });
  });

  it('re-resolves the snapshot per call — a revocation bites the next call', async () => {
    const editor = await addUser('Editor', 'editor');
    const tool = aWriteTool({ resolveWorkspaceId: () => WS_ID });
    await expect(gateMcpToolCall(tool, {}, policyOf('write'), ctxOf(editor.user.id))).resolves.toBeUndefined();
    await revokeWorkspaceRole(editor.principal.id, WS_ID);
    expect(await reasonOf(gateMcpToolCall(tool, {}, policyOf('write'), ctxOf(editor.user.id)))).toBe(
      'no-workspace-role-assignment',
    );
  });

  it('denies a workspace-less capability check for an unknown user', async () => {
    const tool = makeTool({ asks: READS_THE_WORKSPACE_LIST, resolveWorkspaceId: () => null });
    expect(await reasonOf(gateMcpToolCall(tool, {}, policyOf('read'), ctxOf('user-never-created')))).toBe(
      'no-current-user',
    );
  });
});
