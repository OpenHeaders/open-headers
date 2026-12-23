/**
 * A tool's batch the door refuses — the gate was passed, and the person
 * no longer holds what the batch asks where it is applied. The refusal
 * is raised as the gate raises one, in the door's own sentence, so a
 * caller reads one sentence whichever place refuses. A batch the engine
 * turns away for any other cause keeps "mutation rejected".
 */

import { WORKSPACE_ACTS } from '@openheaders/core/identity';
import { mintBatch, RULE_ENTITY_TYPE } from '@openheaders/core/sync';
import { buildToggleBatch } from '@openheaders/core/sync-builders/mutations/rule-mutations';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { McpPermissionDeniedError } from '../../../src/mcp/policy';
import { McpToolInputError } from '../../../src/mcp/registry';
import { applyMcpMutation, mintMcpContext } from '../../../src/mcp/tools/common';
import { aRule } from './calls';
import { bootToolAsksRig, type ToolAsksRig } from './rig';

let rig: ToolAsksRig;
let workspaces = 0;

beforeEach(async () => {
  workspaces += 1;
  rig = await bootToolAsksRig(`ws-doors-refusal-${workspaces}`);
});

afterEach(() => {
  rig.shutDown();
});

/** The pause of a rule, sent as a tool sends a batch. */
function pause(uid: string): Promise<void> {
  return applyMcpMutation(buildToggleBatch(uid, false, mintMcpContext(rig.workspaceId, rig.caller)), rig.caller);
}

describe("a tool's batch the door refuses", () => {
  it("is raised as the gate raises a refusal, in the door's sentence", async () => {
    const uid = await aRule(rig);
    rig.seat(['workspace:read']);

    const refused = pause(uid);

    await expect(refused).rejects.toBeInstanceOf(McpPermissionDeniedError);
    await expect(refused).rejects.toMatchObject({
      message: `permission denied: rule:pause on ${rig.workspaceId} (insufficient-workspace-role)`,
    });
  });

  it('is told by the status the door answers with, not by its words', async () => {
    const uid = await aRule(rig);
    rig.seat(['workspace:read']);

    await expect(pause(uid)).rejects.toMatchObject({ reason: 'permission-denied' });
  });
});

describe("a tool's batch the engine turns away for another cause", () => {
  it('keeps "mutation rejected"', async () => {
    const uid = await aRule(rig);
    rig.seat(WORKSPACE_ACTS);

    // A switch that is no switch: the rule it would leave is not one the schema takes.
    const batch = mintBatch(mintMcpContext(rig.workspaceId, rig.caller), [
      { kind: 'setField', type: RULE_ENTITY_TYPE, id: uid, path: 'enabled', value: 'paused' },
    ]);
    const rejected = applyMcpMutation({ batch }, rig.caller);

    await expect(rejected).rejects.toBeInstanceOf(McpToolInputError);
    await expect(rejected).rejects.toThrow(/^mutation rejected: /);
  });
});
