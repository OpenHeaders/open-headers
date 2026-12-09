/**
 * Write-act tripwire — every kind this engine syncs must have a row in
 * core's table a kind (the Permissions plan, section 5).
 *
 * The mapping from a write to its act answers for any kind: one it has
 * no row for is judged as a plain write to its workspace. So a kind
 * added to the registry without a row would be judged that way in
 * silence — never as the thing it is, and never as state the table
 * does not judge. This test fails until the row exists.
 */

import { kindsWithAWriteRow } from '@openheaders/core/identity';
import { describe, expect, it } from 'vitest';

import { GLOBAL_REGISTRY, WORKSPACE_REGISTRY } from '../../src/sync/entity-registry';

describe('the mapping from a write to its act', () => {
  const withARow = new Set(kindsWithAWriteRow());
  const registered = [...WORKSPACE_REGISTRY, ...GLOBAL_REGISTRY].flatMap((registration) => [
    registration.entityType,
    ...(registration.companionEntityTypes ?? []),
  ]);

  it('holds a row for every kind the registry syncs, companions included', () => {
    expect(registered.length).toBeGreaterThanOrEqual(WORKSPACE_REGISTRY.length + GLOBAL_REGISTRY.length);
    for (const kind of registered) {
      expect(withARow.has(kind), `entityType "${kind}" has no row in the table a kind`).toBe(true);
    }
  });
});
