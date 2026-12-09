/**
 * A row's seed, with who its fields are by: the batches a late joiner
 * applies for one row of a snapshot. The row's own seed goes under the
 * person behind most of its fields; a field another person wrote — or
 * nobody — is written once more after it, the same value, under theirs.
 * The law at the end is the reason for it: a store seeded this way names
 * the same authors the row came with.
 */

import * as v from 'valibot';
import { describe, expect, it } from 'vitest';
import { LiveWorkflowSchema } from '../../src/schemas';
import {
  InMemoryDocumentStore,
  LIVE_WORKFLOW_ENTITY_TYPE,
  type MaterializedEntity,
  type MutationBatch,
  type MutatorContext,
  type RowAuthors,
  rowAuthorsOf,
  setLiveWorkflowField,
} from '../../src/sync';
import { authoredSeedBatches } from '../../src/sync-builders/authored-seed';
import { projectLiveWorkflow, seedLiveWorkflow } from '../../src/sync-builders/projections/live-workflow-projection';
import type { LiveWorkflow } from '../../src/types';

const JOHN = 'user-john-doe';
const JANE = 'user-jane-doe';
const ZOE = 'user-zoe-doe';
const PAUSED_AT = 1_733_133_600_000;

const workflow: LiveWorkflow = v.parse(LiveWorkflowSchema, {
  schemaVersion: 5,
  uid: 'wforders',
  path: 'live-workflows/orders-wforders',
  name: 'Orders',
  steps: [{ uid: 'stpcall0', id: 'list', requestUid: 'httpreq1', captures: [] }],
  refresh: { kind: 'interval', seconds: 300 },
  enabled: true,
  published: true,
});

let clock = 1_000;
const context = (userId?: string): MutatorContext => ({
  workspaceId: 'ws-1',
  orgId: 'org-test',
  hlc: { physicalMs: clock++, logical: 0, nodeId: 'node-x' },
  surfaceId: 'workbench',
  deviceId: 'device-a',
  ...(userId !== undefined ? { userId } : {}),
});

const build = (ctx: MutatorContext): MutationBatch => seedLiveWorkflow(workflow, ctx);
const namedBy = (batch: MutationBatch): Array<string | undefined> => [
  ...new Set(batch.mutations.map((envelope) => envelope.origin.userId)),
];

function held(store: InMemoryDocumentStore): MaterializedEntity {
  const materialized = store.materializeOne(LIVE_WORKFLOW_ENTITY_TYPE, workflow.uid);
  if (materialized === null) throw new Error('the workflow does not show');
  return materialized;
}

function seeded(batches: readonly MutationBatch[]): MaterializedEntity {
  const store = new InMemoryDocumentStore();
  for (const batch of batches) for (const envelope of batch.mutations) store.apply(envelope, 'inbound');
  return held(store);
}

describe('authoredSeedBatches', () => {
  it('seeds a row that carries no authors as its builder alone would: one batch, under the context handed', () => {
    const batches = authoredSeedBatches(undefined, build, () => context(JOHN));

    expect(batches).toHaveLength(1);
    expect(namedBy(batches[0])).toEqual([JOHN]);
    expect(batches[0].mutations.map((envelope) => envelope.body)).toStrictEqual(
      build(context()).mutations.map((envelope) => envelope.body),
    );
  });

  it('seeds a row one person wrote under them, whoever the context names', () => {
    const batches = authoredSeedBatches({ by: JANE }, build, () => context(JOHN));

    expect(batches).toHaveLength(1);
    expect(namedBy(batches[0])).toEqual([JANE]);
  });

  it('seeds a row most of which names nobody under nobody, whoever the context names', () => {
    const batches = authoredSeedBatches({ except: { name: JANE } }, build, () => context(JOHN));

    expect(batches).toHaveLength(2);
    expect(namedBy(batches[0])).toEqual([undefined]);
    expect(namedBy(batches[1])).toEqual([JANE]);
  });

  it('writes each field another person wrote once more, the same value, one batch an author', () => {
    const batches = authoredSeedBatches(
      { by: JOHN, except: { steps: JANE, name: JANE, enabled: null, refresh: ZOE } },
      build,
      () => context(),
    );

    expect(batches.map(namedBy)).toEqual([[JOHN], [undefined], [JANE], [ZOE]]);
    const field = { kind: 'setField', type: LIVE_WORKFLOW_ENTITY_TYPE, id: workflow.uid };
    expect(batches.slice(1).map((batch) => batch.mutations.map((envelope) => envelope.body))).toStrictEqual([
      [{ ...field, path: 'enabled', value: true }],
      [
        { ...field, path: 'name', value: 'Orders' },
        { ...field, path: 'steps', value: workflow.steps },
      ],
      [{ ...field, path: 'refresh', value: workflow.refresh }],
    ]);
  });

  it('leaves out a field the seed itself does not write', () => {
    const batches = authoredSeedBatches(
      { by: JOHN, except: { 'steps.0.uid': JANE, schedulePausedAt: JANE, toString: JANE } },
      build,
      () => context(),
    );

    expect(batches).toHaveLength(1);
    expect(namedBy(batches[0])).toEqual([JOHN]);
  });

  it('asks for a context once a batch, so each is later than the last', () => {
    let asked = 0;
    const batches = authoredSeedBatches({ by: JOHN, except: { name: JANE, enabled: null } }, build, () => {
      asked += 1;
      return context();
    });

    expect(asked).toBe(3);
    const firstOf = batches.map((batch) => batch.mutations[0].hlc.physicalMs);
    expect(firstOf).toEqual([...firstOf].sort((a, b) => a - b));
    expect(new Set(firstOf).size).toBe(3);
  });
});

describe('a store seeded from a row and its authors', () => {
  const histories: Array<[string, (store: InMemoryDocumentStore) => void]> = [
    ['one person wrote the whole row', () => {}],
    [
      'another person paused it',
      (store) => {
        const pause = setLiveWorkflowField(context(JANE), {
          workflowUid: workflow.uid,
          path: 'schedulePausedAt',
          value: PAUSED_AT,
        });
        store.apply(pause.batch.mutations[0], 'inbound');
      },
    ],
    [
      'another person replaced its steps, a third its refresh, and a write that names nobody renamed it',
      (store) => {
        const writes = [
          setLiveWorkflowField(context(JANE), { workflowUid: workflow.uid, path: 'steps', value: [] }),
          setLiveWorkflowField(context(ZOE), { workflowUid: workflow.uid, path: 'refresh', value: { kind: 'manual' } }),
          setLiveWorkflowField(context(), { workflowUid: workflow.uid, path: 'name', value: 'Orders, nightly' }),
        ];
        for (const write of writes) store.apply(write.batch.mutations[0], 'local');
      },
    ],
  ];

  it.each(histories)('names the authors the row came with, and holds the same row: %s', (_label, write) => {
    const sender = new InMemoryDocumentStore();
    for (const envelope of seedLiveWorkflow(workflow, context(JOHN)).mutations) sender.apply(envelope, 'local');
    write(sender);
    const sent = held(sender);
    const authors: RowAuthors | undefined = rowAuthorsOf(sent);
    const row = projectLiveWorkflow(sent);
    if (row === null) throw new Error('the workflow does not project');

    const joined = seeded(
      authoredSeedBatches(
        authors,
        (ctx) => seedLiveWorkflow(row, ctx),
        () => context(),
      ),
    );

    expect(authors).toBeDefined();
    expect(rowAuthorsOf(joined)).toStrictEqual(authors);
    expect(joined.data).toStrictEqual(sent.data);
  });

  it('names nobody where the row came with no authors', () => {
    const sender = new InMemoryDocumentStore();
    for (const envelope of seedLiveWorkflow(workflow, context()).mutations) sender.apply(envelope, 'local');
    const sent = held(sender);

    const joined = seeded(authoredSeedBatches(rowAuthorsOf(sent), build, () => context()));

    expect(rowAuthorsOf(joined)).toBeUndefined();
    expect(joined.data).toStrictEqual(sent.data);
  });

  it('names a majority of nobody as nobody, and the one field a person wrote as theirs', () => {
    const sender = new InMemoryDocumentStore();
    for (const envelope of seedLiveWorkflow(workflow, context()).mutations) sender.apply(envelope, 'local');
    const pause = setLiveWorkflowField(context(JANE), {
      workflowUid: workflow.uid,
      path: 'schedulePausedAt',
      value: PAUSED_AT,
    });
    sender.apply(pause.batch.mutations[0], 'inbound');
    const sent = held(sender);
    const authors = rowAuthorsOf(sent);
    const row = projectLiveWorkflow(sent);
    if (row === null) throw new Error('the workflow does not project');

    const joined = seeded(
      authoredSeedBatches(
        authors,
        (ctx) => seedLiveWorkflow(row, ctx),
        () => context(JOHN),
      ),
    );

    expect(authors).toStrictEqual({ except: { schedulePausedAt: JANE } });
    expect(rowAuthorsOf(joined)).toStrictEqual(authors);
  });
});
