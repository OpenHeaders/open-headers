/**
 * A workflow's wait between calls on a build that does not know it (the
 * workflow runs plan, Decisions log, S48 — fork 4). The field reaches
 * such a host by sync: it reads the workflow, its own save passes its
 * gate, and the wait stays as it came.
 *
 * The older build is the stable release's shape: the workflow's top
 * level is a plain object of today's keys without the wait, and its
 * editor's save names five fields.
 */

import { LiveWorkflowSchema, MAX_WAIT_BETWEEN_CALLS_MS } from '@openheaders/core/schemas';
import { LIVE_WORKFLOW_ENTITY_TYPE, type MutatorContext } from '@openheaders/core/sync';
import { buildUpdateLiveWorkflowBatch } from '@openheaders/core/sync-builders/mutations/live-workflow-mutations';
import { seedLiveWorkflow } from '@openheaders/core/sync-builders/projections/live-workflow-projection';
import type { LiveWorkflow } from '@openheaders/core/types';
import * as v from 'valibot';
import { describe, expect, it } from 'vitest';
import { InMemoryBroadcast } from '../../src/sync/broadcast';
import { buildLocalWriteValidator, buildSchemaRegistry, WORKSPACE_REGISTRY } from '../../src/sync/entity-registry';
import { InMemoryMutationLog } from '../../src/sync/mutation-log';
import { EntityOracle } from '../../src/sync/oracle';
import { InMemoryPendingIntents } from '../../src/sync/pending-intents';

const OlderLiveWorkflowSchema = v.omit(LiveWorkflowSchema, ['waitBetweenCallsMs']);

type LocalWriteGate = (type: string, data: unknown) => string | null;

const olderGate: LocalWriteGate = (type, data) =>
  type === LIVE_WORKFLOW_ENTITY_TYPE && !v.is(OlderLiveWorkflowSchema, data) ? 'not a workflow' : null;

const CALL = { uid: 'stpcall0', id: 'list', requestUid: 'httpreq1', captures: [] };

const workflow: LiveWorkflow = v.parse(LiveWorkflowSchema, {
  schemaVersion: 5,
  uid: 'wforders',
  path: 'live-workflows/orders-wforders',
  name: 'Orders',
  steps: [CALL],
  refresh: { kind: 'manual' },
  enabled: true,
  published: true,
  waitBetweenCallsMs: 2_000,
});

let clock = 1_000;
const ctx = (): MutatorContext => ({
  workspaceId: 'ws-1',
  orgId: 'org-test',
  hlc: { physicalMs: clock++, logical: 0, nodeId: 'node-x' },
  surfaceId: 'workbench',
  deviceId: 'device-a',
});

function makeEngine(validateLocalWrite: LocalWriteGate): EntityOracle {
  return new EntityOracle({
    workspaceId: 'ws-1',
    lock: async (_ws, _type, _id, fn) => fn(),
    log: new InMemoryMutationLog(),
    intents: new InMemoryPendingIntents(),
    broadcast: new InMemoryBroadcast(),
    schemas: buildSchemaRegistry(WORKSPACE_REGISTRY),
    validateLocalWrite,
  });
}

const held = (oracle: EntityOracle): LiveWorkflow | null => {
  const materialized = oracle.materializeOne(LIVE_WORKFLOW_ENTITY_TYPE, workflow.uid);
  return materialized === null ? null : (materialized.data as LiveWorkflow);
};

describe('a workflow that waits between calls, on a build that does not know the wait', () => {
  it('is read whole but for the wait, which its copy drops', () => {
    const read = v.parse(OlderLiveWorkflowSchema, workflow);

    expect(read).toMatchObject({ name: 'Orders', steps: [CALL], enabled: true });
    expect(read).not.toHaveProperty('waitBetweenCallsMs');
  });

  it('is saved through that build’s gate by the five fields its editor names, the wait as it came', async () => {
    const oracle = makeEngine(olderGate);
    await oracle.apply(seedLiveWorkflow(workflow, ctx()), 'inbound');

    const saved = await oracle.apply(
      buildUpdateLiveWorkflowBatch(
        workflow.uid,
        {
          name: 'Orders, nightly',
          description: 'Reads the orders of the day.',
          steps: workflow.steps,
          refresh: { kind: 'interval', seconds: 60 },
          enabled: false,
        },
        ctx(),
      ).batch,
      'person',
    );

    expect(saved.failure).toBeUndefined();
    expect(held(oracle)).toMatchObject({
      name: 'Orders, nightly',
      refresh: { kind: 'interval', seconds: 60 },
      enabled: false,
      waitBetweenCallsMs: 2_000,
    });
  });
});

describe('a workflow’s wait between calls, at this build’s gate', () => {
  it('takes a wait up to a minute, and zero for none', async () => {
    const oracle = makeEngine(buildLocalWriteValidator(WORKSPACE_REGISTRY));
    await oracle.apply(seedLiveWorkflow(workflow, ctx()), 'inbound');

    const longest = await oracle.apply(
      buildUpdateLiveWorkflowBatch(workflow.uid, { waitBetweenCallsMs: MAX_WAIT_BETWEEN_CALLS_MS }, ctx()).batch,
      'person',
    );
    expect(longest.failure).toBeUndefined();
    expect(held(oracle)?.waitBetweenCallsMs).toBe(60_000);

    const none = await oracle.apply(
      buildUpdateLiveWorkflowBatch(workflow.uid, { waitBetweenCallsMs: 0 }, ctx()).batch,
      'person',
    );
    expect(none.failure).toBeUndefined();
    expect(held(oracle)?.waitBetweenCallsMs).toBe(0);
  });

  it('rolls back a wait past a minute', async () => {
    const oracle = makeEngine(buildLocalWriteValidator(WORKSPACE_REGISTRY));
    await oracle.apply(seedLiveWorkflow(workflow, ctx()), 'inbound');

    const result = await oracle.apply(
      buildUpdateLiveWorkflowBatch(workflow.uid, { waitBetweenCallsMs: MAX_WAIT_BETWEEN_CALLS_MS + 1 }, ctx()).batch,
      'person',
    );

    expect(result.failure?.status).toBe('schema-rejected');
    expect(result.failure?.detail).toMatch(/waitBetweenCallsMs/);
    expect(held(oracle)?.waitBetweenCallsMs).toBe(2_000);
  });
});
