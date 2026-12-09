/**
 * A page session under trust at arrival — the page realm's twin of the
 * engine's reading (the oracle's `session-resolution.ts`). A session
 * that executes IN a page resolves from the renderer scopes, so its
 * resolver is made here; whether this device holds the leaf back is the
 * HOST's to say (the page imports none of the engine's stores): the
 * host hands its read to the session factory, which asks it once per
 * Connect by the collection the trees place the request in.
 *
 * Held, the resolver defers every vault entry (no TOTP code is minted,
 * nothing is asked of a secret manager), the session's templates
 * resolve through the core's held lookups — the one rule of what a held
 * leaf may read — and the vault the session's other halves read holds
 * no entry. Not held, the resolver is the execution-posture one the
 * factories have always built.
 */

import { holdLookups } from '@openheaders/core/arrival-trust';
import type { ResolutionContext, Vault } from '@openheaders/core/types';
import {
  type ResolutionError,
  resolveTemplate,
  type TotpRegistry,
  type VariableResolver,
} from '@openheaders/core/variables';
import {
  buildRendererResolver,
  type RendererResolverInputs,
} from '@openheaders/ui/shared/hooks/variables/useVariableResolver';

/**
 * The device's word on a leaf: whether it is held back, by the workspace
 * the session runs under and the collection it lives in (`undefined` =
 * in none). A read that fails answers held.
 */
export type PageLeafHeld = (workspaceId: string | null, collectionUid: string | undefined) => Promise<boolean>;

/** The executor's injected hold (`held` on each session executor's options). */
export interface PageSessionHeld {
  /** Whether the session's resolution held back the reference an error names. */
  took: (error: ResolutionError) => boolean;
}

export interface PageSessionResolver {
  resolver: VariableResolver;
  /** One template as the session reads it. */
  resolveTemplate(template: string): ReturnType<VariableResolver['resolveTemplate']>;
  /** The vault the session's other halves read — its secret-manager
   *  scope, its TOTP names, its cooldown plane: no entry when held. */
  vault: Vault;
  /** Present when this device holds the session back. */
  held?: PageSessionHeld;
}

const NO_ENTRIES: Vault = { schemaVersion: 5, secrets: [] };

/**
 * The resolver one page session reads through. `totpRegistry` mints the
 * current code of every TOTP entry — asked only for a session that is
 * not held.
 */
export async function buildPageSessionResolver(
  inputs: RendererResolverInputs,
  context: ResolutionContext,
  held: boolean,
  totpRegistry: (vault: Vault) => Promise<TotpRegistry>,
): Promise<PageSessionResolver> {
  if (!held) {
    const resolver = buildRendererResolver(inputs, { totpRegistry: await totpRegistry(inputs.vault) });
    return {
      resolver,
      resolveTemplate: (template) => resolver.resolveTemplate(template, context),
      vault: inputs.vault,
    };
  }
  const resolver = buildRendererResolver(inputs, { deferredVaultMode: 'defer' });
  const hold = holdLookups({
    flat: (name) => resolver.resolve(name, context),
    scoped: (name, namespace) => resolver.resolveScopedWithDiagnostics(name, namespace, context),
  });
  const env = { activeEnvironmentId: inputs.activeEnvironmentId, defaultEnvironmentId: inputs.defaultEnvironmentId };
  return {
    resolver,
    resolveTemplate: (template) => resolveTemplate(template, hold.flat, hold.scoped, env),
    vault: NO_ENTRIES,
    held: { took: (error) => hold.took(error.namespace, error.variableName) },
  };
}
