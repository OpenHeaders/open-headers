/**
 * A write's envelope as a boundary reads it. The wire's messages and an
 * entry of the "Not accepted" record read their writes with this one
 * schema: the carrier's fields are checked, the body is left to its kind.
 */

import * as v from 'valibot';
import { describe, expect, it } from 'vitest';
import { MutationEnvelopeSchema } from '../../../src/sync';

/** A write John Doe made, as a host's log holds it. */
const envelope = {
  mutationId: 'm-1',
  hlc: { physicalMs: 1_000, logical: 0, nodeId: 'node-john' },
  origin: { surfaceId: 'workbench', deviceId: 'device-john' },
  workspaceId: 'ws-1',
  orgId: 'org-test',
  mutatorVersion: 1,
  body: { kind: 'setField', type: 'request', id: 'req-login', path: 'name', value: 'Log in' },
};

const reads = (value: unknown): boolean => v.is(MutationEnvelopeSchema, value);

describe("a write's envelope, as a boundary reads it", () => {
  it('is not one with an empty id, workspace or org, no stamp, an origin or a body that does not read, or a version that is no whole number from one up', () => {
    const { hlc: _hlc, ...unstamped } = envelope;
    expect(reads(envelope)).toBe(true);
    expect(reads({ ...envelope, mutationId: '' })).toBe(false);
    expect(reads({ ...envelope, workspaceId: '' })).toBe(false);
    expect(reads({ ...envelope, orgId: '' })).toBe(false);
    expect(reads(unstamped)).toBe(false);
    expect(reads({ ...envelope, origin: { surfaceId: 'workbench' } })).toBe(false);
    expect(reads({ ...envelope, body: { type: 'request', id: 'req-login' } })).toBe(false);
    expect(reads({ ...envelope, mutatorVersion: 0 })).toBe(false);
    expect(reads({ ...envelope, mutatorVersion: 1.5 })).toBe(false);
  });
});
