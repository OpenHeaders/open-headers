/**
 * Test fixture — one row of a server's token ledger, as an admin
 * surface reads it: a generated token made at a fixed moment, never
 * used, bound to no user, whose client has said nothing of itself.
 */

import type { TokenRow } from '@openheaders/ui/workbench/settings/components/backend-tokens/use-token-ledger';

export function makeTokenRow(overrides: Partial<TokenRow> = {}): TokenRow {
  return {
    id: 'tok-john',
    kind: 'apiToken',
    createdAt: 1_756_000_000_000,
    lastUsedAt: null,
    revokedAt: null,
    ...overrides,
  };
}
