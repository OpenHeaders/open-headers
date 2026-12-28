/**
 * The order of a drain, asked of the compare itself: the one pair no
 * queue hands it, since each refuses a second write of a mutation id.
 */

import { type MutationEnvelope, RULE_ENTITY_TYPE } from '@openheaders/core/sync';
import { describe, expect, it } from 'vitest';
import { comparePendingOutOrder } from '../../src/sync/pending-out-queue';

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

describe('the order of a drain', () => {
  it('calls two writes of one HLC and one mutation id equal, whichever is handed first', () => {
    const one = write('m-same', A_WORKSPACE);
    const other = write('m-same', ANOTHER_WORKSPACE);

    expect(comparePendingOutOrder(one, other)).toBe(0);
    expect(comparePendingOutOrder(other, one)).toBe(0);
  });
});
