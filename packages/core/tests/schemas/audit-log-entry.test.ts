/**
 * An audit row's `act`: optional, and open text — a row a newer build
 * wrote under an act this build has no name for is read as written.
 */

import * as v from 'valibot';
import { describe, expect, it } from 'vitest';
import { AuditLogEntrySchema } from '../../src/schemas';

const ORG = '0193a8ff-c000-7000-8000-00000000000a';

const ROW = {
  id: `${ORG}:1`,
  orgId: ORG,
  seq: 1,
  actorUserId: 'user-1',
  capability: 'workspace.write',
  decision: { allow: true },
  occurredAt: '2026-12-01T00:00:00.000Z',
};

describe('AuditLogEntrySchema — act', () => {
  it('a row with no act parses, and carries none', () => {
    const parsed = v.parse(AuditLogEntrySchema, ROW);
    expect(parsed).toEqual(ROW);
    expect('act' in parsed).toBe(false);
  });

  it('keeps the act judged', () => {
    expect(v.parse(AuditLogEntrySchema, { ...ROW, act: 'request:run' }).act).toBe('request:run');
  });

  it('reads an act this build has no name for as written', () => {
    expect(v.parse(AuditLogEntrySchema, { ...ROW, act: 'dataset:export' }).act).toBe('dataset:export');
  });

  it('refuses an empty act', () => {
    expect(v.safeParse(AuditLogEntrySchema, { ...ROW, act: '' }).success).toBe(false);
  });
});
