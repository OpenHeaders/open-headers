/**
 * The order a flush sends a backend's queued writes in: the workspace
 * list's first, then every workspace's, each group as the queue drained
 * it.
 */

import { EXTENSION_WORKSPACE_GLOBAL_SCOPE, type MutationEnvelope, RULE_ENTITY_TYPE } from '@openheaders/core/sync';
import { describe, expect, it } from 'vitest';
import { listWritesFirst } from '../../../src/sync/client/flush-order';

const A_WORKSPACE = '01900000-aaaa-7000-8000-000000000001';
const ANOTHER_WORKSPACE = '01900000-aaaa-7000-8000-000000000002';

const write = (mutationId: string, workspaceId: string): MutationEnvelope => ({
  mutationId,
  hlc: { physicalMs: 1_000, logical: 0, nodeId: 'node-page' },
  origin: { surfaceId: 'workbench', deviceId: 'device-page' },
  workspaceId,
  orgId: 'org-test',
  mutatorVersion: 1,
  body: { kind: 'setField', type: RULE_ENTITY_TYPE, id: 'rule0001', path: 'name', value: mutationId },
});

const idsOf = (envelopes: readonly MutationEnvelope[]): string[] => envelopes.map((env) => env.mutationId);

describe("the order a flush sends a backend's queued writes in", () => {
  it("puts the workspace list's writes ahead of a workspace's the queue drained first", () => {
    const drained = [write('inside', A_WORKSPACE), write('makes-it', EXTENSION_WORKSPACE_GLOBAL_SCOPE)];

    expect(idsOf(listWritesFirst(drained))).toEqual(['makes-it', 'inside']);
  });

  it('keeps each group as the queue drained it', () => {
    const drained = [
      write('a-1', A_WORKSPACE),
      write('list-1', EXTENSION_WORKSPACE_GLOBAL_SCOPE),
      write('b-1', ANOTHER_WORKSPACE),
      write('list-2', EXTENSION_WORKSPACE_GLOBAL_SCOPE),
      write('a-2', A_WORKSPACE),
    ];

    expect(idsOf(listWritesFirst(drained))).toEqual(['list-1', 'list-2', 'a-1', 'b-1', 'a-2']);
  });

  it('leaves a drain with no write of the list as it came', () => {
    const drained = [write('b-1', ANOTHER_WORKSPACE), write('a-1', A_WORKSPACE)];

    expect(idsOf(listWritesFirst(drained))).toEqual(['b-1', 'a-1']);
  });

  it('gives nothing for an empty drain', () => {
    expect(listWritesFirst([])).toEqual([]);
  });
});
