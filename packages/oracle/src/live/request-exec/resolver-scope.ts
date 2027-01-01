/**
 * Resolver scope — builds the {@link VariableResolver} a single request
 * execution resolves `{{ref}}` templates against, plus the snapshot of
 * the per-execution scope (vault + workspace pin) the caller needs to
 * track TOTP usage and pick the owning collection.
 *
 * Host-neutral: every scope value is read from the `@openheaders/oracle`
 * entity stores (hydrated identically on the extension SW and the
 * desktop main process), so the same resolver is produced on whichever
 * host runs the chain.
 *
 * When `workspaceId` is supplied, every store read routes through the
 * per-workspace cache for that workspace — required when the dispatch is
 * keyed on a non-runtime-Active workspace (a per-tab workspace's
 * live-refresh chain firing while a different workspace is Active).
 * Otherwise the resolver pulls from the Active-bound module mirrors, the
 * Send-from-workbench path.
 */

import type { SecretManagerBroker, SecretResolveFailureReason } from '@openheaders/core/secret-providers';
import { generateTotp } from '@openheaders/core/totp';
import type {
  Collection,
  Environment,
  Vault,
  VaultSecretManager,
  VaultSecretTotp,
  WorkspaceVariables,
} from '@openheaders/core/types';
import { logger } from '@openheaders/core/utils';
import {
  type SecretManagerFailures,
  type SecretManagerRegistry,
  type TotpRegistry,
  VariableResolver,
} from '@openheaders/core/variables';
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
} from '../../entity/environment-store';
import { listFiles } from '../../entity/files-store';
import { getRequestCollections, getRequestCollectionsForWorkspace } from '../../entity/request-store';
import {
  getCollections as getRuleCollections,
  getCollectionsForWorkspace as getRuleCollectionsForWorkspace,
} from '../../entity/rule-store';
import { getTemplateCollections, getTemplateCollectionsForWorkspace } from '../../entity/template-store';
import { getLiveRegistrySnapshot, getLiveRegistrySnapshotForWorkspace } from '../../rule-engine/variables-resolver';
import { getSecretManagerBroker } from './secret-manager-broker';

/** Per-execution scope captured alongside the resolver. */
export interface ResolverContext {
  workspaceId: string | null;
  environmentId: string | null;
  vault: Vault;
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

/** The empty referenced set — a resolver that resolves no secret-manager entry (the compile-safe default). */
export const NO_SECRET_NAMES: ReadonlySet<string> = new Set();

/** The vault a held send's context carries: no entry to read. */
export const NO_VAULT: Vault = { schemaVersion: 5, secrets: [] };

/**
 * Build the resolver and capture the per-execution scope used for
 * {{ref}} resolution. Returns the vault snapshot alongside so the caller
 * can index TOTP entries by name without re-reading a store that may
 * have rotated between calls.
 *
 * `secretNames` is the set of vault entry names the operation's
 * templates reference (`collectTemplateVariableNames` over the
 * operation's strings): only those `kind: 'secret-manager'` entries are
 * resolved through their providers, so an unreferenced entry never
 * triggers a provider's prompt. Absent = none — the copy-as-command and
 * compile-adjacent paths stay prompt-free and value-free by default.
 *
 * `environmentId` is the environment the dispatch names — a string pins
 * one, `null` means none, absent defers to the scope's active pointer.
 * The live scope of a pinned workspace reads that same environment's
 * runs, so `{{live.X}}` and `{{env.X}}` never answer from two.
 *
 * `vaultUnread` is a send that reads no vault entry — one this device
 * holds back (`leaf-hold.ts`), or one asked from another device
 * (`vault-reach.ts`): no TOTP code is minted and no secret manager is
 * asked — a vault entry stands as "there, not read", which is how the
 * send's lookups know what they took — and the context's vault is
 * empty, so nothing that reads an entry off it (a client certificate,
 * a proxy credential) finds one.
 */
export async function buildResolver(
  workspaceId: string | undefined,
  stepCaptures?: ReadonlyMap<string, ReadonlyMap<string, string>>,
  secretNames: ReadonlySet<string> = NO_SECRET_NAMES,
  environmentId?: string | null,
  vaultUnread = false,
): Promise<{ resolver: VariableResolver; context: ResolverContext }> {
  const resolver = new VariableResolver();
  const scope = workspaceId ? await readPerWorkspaceScope(workspaceId) : readActiveScope();
  resolver.setVault(scope.vault);
  resolver.setEnvironments(scope.environments);
  resolver.setActiveEnvironmentId(scope.activeEnvironmentId);
  resolver.setDefaultEnvironmentId(scope.defaultEnvironmentId);
  resolver.setWorkspaceVariables(scope.workspaceVariables);
  if (vaultUnread) {
    resolver.setDeferredVaultMode('defer');
  } else {
    // TOTP scope — precompute the current code for every kind:'totp' vault
    // entry so the resolver's `vault` arm returns them synchronously.
    resolver.setTotpRegistry(await buildTotpRegistry(scope.vault));
    // Secret-manager scope — batch-resolve the REFERENCED kind:'secret-
    // manager' entries through their connections and the host's provider
    // registry (empty on hosts without providers — every entry then
    // carries a typed `unavailable` failure).
    const secretManager = await buildSecretManagerRegistry(scope.vault, secretNames);
    resolver.setSecretManagerRegistry(secretManager.registry, secretManager.failures);
  }
  // Live scope — for an Active-workspace dispatch read the snapshot that
  // backs the DNR compile pipeline; for a per-workspace dispatch read the
  // workspace's own mirror keyed on the environment the dispatch resolves in.
  resolver.setLiveRegistry(
    workspaceId
      ? getLiveRegistrySnapshotForWorkspace(
          workspaceId,
          environmentId === undefined ? scope.activeEnvironmentId : environmentId,
        )
      : getLiveRegistrySnapshot(),
  );
  if (stepCaptures) resolver.setStepCaptures(stepCaptures);
  // Feed variables from EVERY collection family — rule, request, AND
  // template. Uids are minted from one pool and never collide, so the
  // resolver's single uid-keyed map carries them all.
  for (const family of [
    scope.collections.ruleCollections,
    scope.collections.requestCollections,
    scope.collections.templateCollections,
  ]) {
    for (const c of family) resolver.setCollectionVariables(c.uid, c.variables ?? []);
  }
  // File registry — powers `{{file.X}}`. Loading the workspace file list
  // once per request is cheap (metadata only, no blob bytes).
  try {
    const files = await listFiles(workspaceId);
    resolver.setFileRegistry(files);
  } catch {
    // If storage is briefly unavailable we proceed without a registry;
    // `{{file.X}}` surfaces `unset-in-scope` rather than breaking outright.
  }
  return {
    resolver,
    context: { workspaceId: workspaceId ?? null, environmentId: null, vault: vaultUnread ? NO_VAULT : scope.vault },
  };
}

/**
 * Build the precomputed TOTP code map for every kind:'totp' vault entry.
 * Awaited concurrently. Entries whose seed fails to decode are skipped;
 * the resolver surfaces them as `unset-in-scope` and the request gate
 * rejects the send with a structured error.
 */
export async function buildTotpRegistry(vault: Vault): Promise<TotpRegistry> {
  const totpEntries = vault.secrets.filter((s): s is VaultSecretTotp => s.kind === 'totp');
  if (totpEntries.length === 0) return new Map();
  const codes = await Promise.all(
    totpEntries.map(async (e) => {
      try {
        const code = await generateTotp({ seed: e.seed, algorithm: e.algorithm, digits: e.digits, period: e.period });
        return [e.name, code] as const;
      } catch (err) {
        logger.info('RequestExec', `TOTP code generation failed for '${e.name}': ${(err as Error).message}`);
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

/** One execution's secret-manager resolution snapshot — values for the
 *  resolver's registry, typed failures for its diagnostics. */
export interface SecretManagerSnapshot {
  registry: SecretManagerRegistry;
  failures: SecretManagerFailures;
}

/**
 * Batch-resolve the referenced `kind: 'secret-manager'` vault entries
 * through the host's broker — the per-execution counterpart of
 * {@link buildTotpRegistry}. Values live only in the returned map for
 * the duration of the execution (L1: never persisted, re-resolved per
 * send). Entries not in `referencedNames` are left alone — never
 * resolved, so they can never prompt (the plan's binding rule). Every
 * failure is the broker's typed answer, keyed by entry name; an entry
 * the broker left unanswered reads `unavailable`.
 *
 * The registry never probes. A probe reports the connection's LAST
 * attempt — the standing state the chip reads — while a send is a new
 * attempt: a connection the user denied at Test prompts again on Send,
 * and the provider's resolve answers every structural gap (the SDK
 * unloadable, no credential) typed on its own. The broker is the
 * installed one — the local broker over this host's connections and
 * providers on a node host, the loopback broker toward the desktop
 * app on the browser; tests inject their own.
 */
export async function buildSecretManagerRegistry(
  vault: Vault,
  referencedNames: ReadonlySet<string>,
  broker: SecretManagerBroker = getSecretManagerBroker(),
): Promise<SecretManagerSnapshot> {
  const registry = new Map<string, string>();
  const failures = new Map<string, SecretResolveFailureReason>();
  const entries = vault.secrets.filter(
    (s): s is VaultSecretManager => s.kind === 'secret-manager' && referencedNames.has(s.name),
  );
  if (entries.length === 0) return { registry, failures };
  const results = await broker.resolveBatch(entries.map((entry) => ({ name: entry.name, locator: entry.locator })));
  for (const entry of entries) {
    const result = results.get(entry.name);
    if (result === undefined) failures.set(entry.name, 'unavailable');
    else if (result.ok) registry.set(entry.name, result.value);
    else failures.set(entry.name, result.reason);
  }
  return { registry, failures };
}
