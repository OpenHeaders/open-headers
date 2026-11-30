/**
 * Vault projection — `Vault ⇄ MutationBatch / MaterializedEntity`.
 *
 * Mirrors `workspace-variables-projection.ts` for the singleton vault
 * entity. The oracle stores secrets as set members at `secrets` (set
 * member identity = `secret.uid`); persisted `Vault.secrets` is a
 * plain array of `VaultSecret` (kind: 'string' | 'totp').
 * `seedVault` strips the `secrets` array off the create payload and
 * emits one `addToSet` per secret (itemId = uid); `projectVault` is
 * the inverse.
 *
 * There is exactly one materialized record per workspace at the fixed
 * id `VAULT_ID`. The seed function takes no id — singletons don't
 * have one to thread.
 */

import {
  type MaterializedEntity,
  type MutationBatch,
  type MutationBody,
  type MutatorContext,
  mintBatch,
  orderKeyMinter,
  VAULT_ENTITY_TYPE,
  VAULT_ID,
  VAULT_PATH,
} from '@openheaders/core/sync';
import type { Vault } from '@openheaders/core/types';

/**
 * Convert a persisted `Vault` into a `MutationBatch` of one `create`
 * for the scalar shell plus one `addToSet` per secret. All-or-nothing
 * under the oracle's per-entity lock.
 */
export function seedVault(vault: Vault, ctx: MutatorContext): MutationBatch {
  const shell = stripSecrets(vault);

  const bodies: MutationBody[] = [
    {
      kind: 'create',
      type: VAULT_ENTITY_TYPE,
      id: VAULT_ID,
      payload: shell,
    },
  ];
  // Sequential orderKeys — a keyless addToSet defaults every row to the
  // same seedKey(), collapsing creation order to the uid tie-break at
  // materialize time.
  const nextKey = orderKeyMinter();
  for (const secret of vault.secrets) {
    bodies.push({
      kind: 'addToSet',
      type: VAULT_ENTITY_TYPE,
      id: VAULT_ID,
      path: VAULT_PATH,
      itemId: secret.uid,
      item: secret,
      orderKey: nextKey(),
    });
  }
  return mintBatch(ctx, bodies);
}

/**
 * Convert a `MaterializedEntity` (the oracle's snapshot of the
 * singleton) back into a `Vault`. Returns `null` when the
 * materialized data fails basic shape checks.
 *
 * The singleton exists before any `create`: a first secret saved into a
 * vault that was never seeded materializes with no scalar shell. The
 * schema version the empty vault has a priori is supplied here, so the
 * record every reader gets is one `VaultSchema` accepts.
 */
export function projectVault(materialized: MaterializedEntity): Vault | null {
  if (materialized.type !== VAULT_ENTITY_TYPE) return null;
  const data = materialized.data;
  if (!isPlainObject(data)) return null;
  const schemaVersion = typeof data.schemaVersion === 'number' ? data.schemaVersion : 5;
  return { ...data, schemaVersion } as Vault;
}

// ── internals ─────────────────────────────────────────────────────

function stripSecrets(vault: Vault): unknown {
  const shell = JSON.parse(JSON.stringify(vault)) as Record<string, unknown>;
  delete shell.secrets;
  return shell;
}

const isPlainObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
