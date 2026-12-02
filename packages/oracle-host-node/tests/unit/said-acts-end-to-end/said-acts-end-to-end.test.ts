/**
 * The shared example, end to end, on the member's own host (the
 * Permissions plan, section 2: one record a workspace). A team's server
 * tells John Doe's host what he may do — read-only, then an editor — and
 * his own host, which he operates, judges his saves by that word: the
 * hosts hand the registry their live list, the acts store refreshes the
 * mirror, and the host's own grants stand only where no back end speaks.
 *
 * Two halves in one process, joined by the frames the server really
 * sent (see `told.ts` for why). The half left out is the client's own
 * socket and router, which `backend-acts-wire` runs in the engine.
 *
 * Runs under Electron's Node ABI via this package's test script, like
 * the other real-server suites.
 */

import {
  EXTENSION_WORKSPACE_ENTITY_TYPE,
  EXTENSION_WORKSPACE_GLOBAL_SCOPE,
  EXTENSION_WORKSPACE_ID,
  EXTENSION_WORKSPACES_SET_PATH,
  type MutationBody,
  RULE_ENTITY_TYPE,
} from '@openheaders/core/sync';
import { PermissionDeniedError } from '@openheaders/oracle/rpc';
import { listWorkspaces } from '@openheaders/oracle/workspace/extension-workspace-store';
import { beforeAll, describe, expect, it } from 'vitest';
import { type MembersHost, withAMembersHost } from './members-host';
import { greetedByAServerThatTellsNoActs, type ToldByATeamsServer, toldToAReadOnlyMemberThenPromoted } from './told';

const A_RULE_WRITE: MutationBody = {
  kind: 'setField',
  type: RULE_ENTITY_TYPE,
  id: 'rule0001',
  path: 'name',
  value: 'Renamed by John Doe',
};

function theDeleteOf(workspaceId: string): MutationBody {
  return {
    kind: 'removeFromSet',
    type: EXTENSION_WORKSPACE_ENTITY_TYPE,
    id: EXTENSION_WORKSPACE_ID,
    path: EXTENSION_WORKSPACES_SET_PATH,
    itemId: workspaceId,
  };
}

const savesARule = (host: MembersHost, workspaceId: string) => host.saves(workspaceId, A_RULE_WRITE);
const deletes = (host: MembersHost, workspaceId: string) =>
  host.saves(EXTENSION_WORKSPACE_GLOBAL_SCOPE, theDeleteOf(workspaceId));

async function refusalOf(save: Promise<unknown>): Promise<PermissionDeniedError> {
  try {
    await save;
  } catch (err) {
    if (err instanceof PermissionDeniedError) return err;
    throw err;
  }
  throw new Error('the host refused nothing');
}

const TAKEN = { ok: true };

describe("a member's own host, told by the team's server", () => {
  let told: ToldByATeamsServer;
  let asReadOnly: ToldByATeamsServer['acts'][number];
  let promoted: ToldByATeamsServer['acts'][number];

  beforeAll(async () => {
    told = await toldToAReadOnlyMemberThenPromoted();
    [asReadOnly, promoted] = told.acts;
  });

  it('was told the whole after the greeting, then what differed at the promotion', () => {
    expect(told.tellsActs).toBe(true);
    expect(told.acts.map((message) => message.whole)).toEqual([true, false]);
  });

  it("holds an owner's grant on its own workspace and none on the team's", async () => {
    await withAMembersHost(told, async (host) => {
      expect(await host.ownedWorkspaceIds()).toEqual([host.ownWorkspaceId]);
    });
  });

  it("refuses a read-only member's save with the act named, and takes one on their own workspace", async () => {
    await withAMembersHost(told, async (host) => {
      await host.hears(asReadOnly);

      const refusal = await refusalOf(savesARule(host, host.teamsWorkspaceId));

      expect(refusal.message).toBe(
        `permission denied: rule:update on ${host.teamsWorkspaceId} (insufficient-workspace-role)`,
      );
      expect(await savesARule(host, host.ownWorkspaceId)).toMatchObject(TAKEN);
    });
  });

  it("takes an editor's save once promoted, and refuses their Delete of the team's workspace", async () => {
    await withAMembersHost(told, async (host) => {
      await host.hears(asReadOnly);
      await host.hears(promoted);

      expect(await savesARule(host, host.teamsWorkspaceId)).toMatchObject(TAKEN);
      const refusal = await refusalOf(deletes(host, host.teamsWorkspaceId));

      expect(refusal.message).toBe(
        `permission denied: workspace:delete on ${host.teamsWorkspaceId} (insufficient-workspace-role)`,
      );
      expect(listWorkspaces().map((ws) => ws.id)).toContain(host.teamsWorkspaceId);
    });
  });

  it('keeps the first writes of a workspace made on the host, in its own Org and in the team’s', async () => {
    await withAMembersHost(told, async (host) => {
      await host.hears(asReadOnly);

      const scratch = await host.makesAWorkspace('Scratch');
      const proposal = await host.makesAWorkspace('Proposal', host.teamsOrgId);

      // Its own Org: an owner's grant. The team's: no grant — the server has not named it, and its silence is every act.
      expect(await host.ownedWorkspaceIds()).toEqual([host.ownWorkspaceId, scratch]);
      expect(await savesARule(host, scratch)).toMatchObject(TAKEN);
      expect(await savesARule(host, proposal)).toMatchObject(TAKEN);
      await refusalOf(savesARule(host, host.teamsWorkspaceId));
    });
  });
});

describe("a member's own host whose server tells no acts", () => {
  it('saves and deletes as before any server told acts', async () => {
    const told = await greetedByAServerThatTellsNoActs();
    expect(told.tellsActs).toBe(false);
    expect(told.acts).toEqual([]);

    await withAMembersHost(told, async (host) => {
      expect(await host.ownedWorkspaceIds()).toEqual([host.ownWorkspaceId]);
      expect(await savesARule(host, host.teamsWorkspaceId)).toMatchObject(TAKEN);
      expect(await deletes(host, host.teamsWorkspaceId)).toMatchObject(TAKEN);
      expect(listWorkspaces().map((ws) => ws.id)).toEqual([host.ownWorkspaceId]);
    });
  });
});
