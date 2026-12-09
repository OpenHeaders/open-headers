/**
 * Resolver construction — builds the `VariableResolver` with every
 * scope fed (vault / env / workspace vars / TOTP registry / live
 * registry / step captures / collection vars / file registry), reading
 * either the Active-workspace mirrors or the per-workspace caches.
 */

import { generateTotp } from '@openheaders/core/totp';
import type { Collection, Environment, Vault, VaultSecretTotp, WorkspaceVariables } from '@openheaders/core/types';
import { type TotpRegistry, VariableResolver } from '@openheaders/core/variables';
import {
  getActiveEnvironmentId,
  getActiveEnvironmentIdForWorkspace,
  getDefaultEnvironmentId,
  getDefaultEnvironmentIdForWorkspace,
  getEnvironments,
  getEnvironmentsForWorkspace,
  getVault,
  getVaultForWorkspace,
  getWorkspaceVariables,
  getWorkspaceVariablesForWorkspace,
} from '@openheaders/oracle/entity/environment-store';
import { listFiles } from '@openheaders/oracle/entity/files-store';
import { getRequestCollections, getRequestCollectionsForWorkspace } from '@openheaders/oracle/entity/request-store';
import {
  getCollections as getRuleCollections,
  getCollectionsForWorkspace as getRuleCollectionsForWorkspace,
} from '@openheaders/oracle/entity/rule-store';
import { getTemplateCollections, getTemplateCollectionsForWorkspace } from '@openheaders/oracle/entity/template-store';
import {
  buildSecretManagerRegistry,
  NO_SECRET_NAMES,
  NO_VAULT,
} from '@openheaders/oracle/live/request-exec/resolver-scope';
import {
  getLiveRegistrySnapshot,
  getLiveRegistrySnapshotForWorkspace,
} from '@openheaders/oracle/rule-engine/variables-resolver';
import { feedCollectionVariablesToResolver } from '@openheaders/ui/shared/variables';
import { logger } from '@utils/logger';

export interface ResolverContext {
  workspaceId: string | null;
  environmentId: string | null;
  vault: Vault;
}

/**
 * Build the resolver and capture the per-execution scope used for
 * {{ref}} resolution. Returns the vault snapshot alongside so the
 * caller can index TOTP entries by name without re-reading a store
 * that may have rotated between calls.
 *
 * When `workspaceId` is supplied, every store read routes through the
 * per-workspace cache for that workspace — required when the dispatch
 * is keyed on a non-runtime-Active workspace (live-refresh chain
 * executor for a per-tab MWPT workspace, MWPT-FULL session #19).
 * Otherwise the resolver pulls from the Active-bound module mirrors,
 * the Send-from-workbench path the user-initiated executor has always
 * used.
 *
 * `secretNames` is the set of vault entry names the send's templates
 * reference: only those `kind: 'secret-manager'` entries resolve
 * through this worker's broker (the desktop app on this device over
 * loopback), so an unreferenced entry never prompts. Absent = none.
 *
 * `environmentId` is the environment the dispatch names — a string pins
 * one, `null` means none, absent defers to the scope's active pointer.
 * The live scope of a pinned workspace reads that same environment's
 * runs, so `{{live.X}}` and `{{env.X}}` never answer from two.
 *
 * `held` is a send this device holds back (the oracle's `leaf-hold.ts`)
 * — the oracle builder's twin: no TOTP code is minted and no secret
 * manager is asked, a vault entry stands as "there, not read", and the
 * context's vault is empty.
 */
export async function buildResolver(
  workspaceId: string | undefined,
  stepCaptures?: ReadonlyMap<string, ReadonlyMap<string, string>>,
  secretNames: ReadonlySet<string> = NO_SECRET_NAMES,
  environmentId?: string | null,
  held = false,
): Promise<{ resolver: VariableResolver; context: ResolverContext }> {
  const resolver = new VariableResolver();
  const scope = workspaceId ? await readPerWorkspaceScope(workspaceId) : readActiveScope();
  resolver.setVault(scope.vault);
  resolver.setEnvironments(scope.environments);
  resolver.setActiveEnvironmentId(scope.activeEnvironmentId);
  resolver.setDefaultEnvironmentId(scope.defaultEnvironmentId);
  resolver.setWorkspaceVariables(scope.workspaceVariables);
  if (held) {
    resolver.setDeferredVaultMode('defer');
  } else {
    // TOTP scope — precompute the current code for every kind:'totp'
    // vault entry so the resolver's `vault` arm can return them
    // synchronously. Codes have ~30s lifetime; we compute fresh on every
    // request execution so the user never sees a stale code. The DNR
    // compile pipeline does NOT precompute (no TotpRegistry installed
    // there) — TOTP-kind entries surface as unresolved at compile time
    // and the rule is dropped, which is the architectural gate keeping
    // 30s-codes out of static rule values.
    resolver.setTotpRegistry(await buildTotpRegistry(scope.vault));
    // Secret-manager scope — the REFERENCED entries batch-resolved through
    // the installed broker (the desktop app over loopback on this host);
    // values live only in this per-send registry (L1).
    const secretManager = await buildSecretManagerRegistry(scope.vault, secretNames);
    resolver.setSecretManagerRegistry(secretManager.registry, secretManager.failures);
  }
  // Live scope — for an Active-workspace dispatch we read the snapshot
  // that backs the DNR compile pipeline (same mirror the rule engine
  // uses). For a per-workspace dispatch we read the workspace's own
  // mirror keyed on the environment the dispatch resolves in.
  resolver.setLiveRegistry(
    workspaceId
      ? getLiveRegistrySnapshotForWorkspace(
          workspaceId,
          environmentId === undefined ? scope.activeEnvironmentId : environmentId,
        )
      : getLiveRegistrySnapshot(),
  );
  if (stepCaptures) {
    // Step-capture context — only present during Live Workflow chain
    // runs. Installed here so `{{step.<id>.<name>}}` references in a
    // step's templates see prior steps' extracted values.
    resolver.setStepCaptures(stepCaptures);
  }
  // Feed variables from EVERY collection family — rule, request, AND
  // template. Uids are minted from one pool and never collide, so the
  // resolver's single Map keyed by uid carries them all. The shared
  // helper centralizes this so renderer surfaces and the SW agree on
  // the merged scope.
  feedCollectionVariablesToResolver(resolver, scope.collections);
  // File registry — powers `{{file.X}}` (ARCHITECTURE §6). Loading
  // the full workspace file list once per request is cheap (metadata
  // only, no blob bytes), and matches how other scopes are fed.
  try {
    const files = await listFiles(workspaceId);
    resolver.setFileRegistry(files);
  } catch {
    // If IDB is briefly unavailable (SW restart race) we proceed
    // without a registry; `{{file.X}}` surfaces `unset-in-scope` on
    // the error channel rather than breaking the request entirely.
  }
  return {
    resolver,
    context: {
      workspaceId: workspaceId ?? null,
      environmentId: null,
      vault: held ? NO_VAULT : scope.vault,
    },
  };
}

interface ExecutionScope {
  vault: Vault;
  environments: Environment[];
  activeEnvironmentId: string | null;
  defaultEnvironmentId: string | null;
  workspaceVariables: WorkspaceVariables;
  collections: {
    ruleCollections: Collection[];
    requestCollections: Collection[];
    templateCollections: Collection[];
  };
}

function readActiveScope(): ExecutionScope {
  return {
    vault: getVault(),
    environments: getEnvironments(),
    activeEnvironmentId: getActiveEnvironmentId(),
    defaultEnvironmentId: getDefaultEnvironmentId(),
    workspaceVariables: getWorkspaceVariables(),
    collections: {
      ruleCollections: getRuleCollections(),
      requestCollections: getRequestCollections(),
      templateCollections: getTemplateCollections(),
    },
  };
}

async function readPerWorkspaceScope(workspaceId: string): Promise<ExecutionScope> {
  // The two environment pointers are the only scope values no entity
  // cache tracks (singleton scalars); read them via storage. The active
  // one is the pinned workspace's own — what a send that names no
  // environment resolves against; a dispatch that names one (a chain)
  // overrides it. Other scopes route through their workspace caches.
  const [activeEnvironmentId, defaultEnvironmentId] = await Promise.all([
    getActiveEnvironmentIdForWorkspace(workspaceId),
    getDefaultEnvironmentIdForWorkspace(workspaceId),
  ]);
  return {
    vault: getVaultForWorkspace(workspaceId),
    environments: getEnvironmentsForWorkspace(workspaceId),
    activeEnvironmentId,
    defaultEnvironmentId,
    workspaceVariables: getWorkspaceVariablesForWorkspace(workspaceId),
    collections: {
      ruleCollections: getRuleCollectionsForWorkspace(workspaceId),
      requestCollections: getRequestCollectionsForWorkspace(workspaceId),
      templateCollections: getTemplateCollectionsForWorkspace(workspaceId),
    },
  };
}

/**
 * Build the precomputed TOTP code map for every kind:'totp' vault entry.
 * Awaited concurrently so a vault with N TOTP entries pays one
 * `Promise.all` round-trip rather than N serial waits. Entries whose
 * seed fails to decode (malformed base32) are skipped; the resolver
 * surfaces them as `unset-in-scope` and the request gate rejects the
 * send with a structured error.
 */
async function buildTotpRegistry(vault: Vault): Promise<TotpRegistry> {
  const totpEntries = vault.secrets.filter((s): s is VaultSecretTotp => s.kind === 'totp');
  if (totpEntries.length === 0) return new Map();
  const codes = await Promise.all(
    totpEntries.map(async (e) => {
      try {
        const code = await generateTotp({
          seed: e.seed,
          algorithm: e.algorithm,
          digits: e.digits,
          period: e.period,
        });
        return [e.name, code] as const;
      } catch (err) {
        logger.info('RequestExecutor', `TOTP code generation failed for '${e.name}': ${(err as Error).message}`);
        return null;
      }
    }),
  );
  const out = new Map<string, string>();
  for (const entry of codes) {
    if (entry) out.set(entry[0], entry[1]);
  }
  return out;
}
