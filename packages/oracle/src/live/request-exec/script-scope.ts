/**
 * Script variable scope — what a script's `oh.variables.get(name)` and
 * `oh.vault.get(ref)` read: the SAME resolution the send itself rode,
 * never a second resolver built from bare mirrors. An HTTP send hands
 * the resolver it resolved the request with (its collection off the
 * tree index, the pinned environment, the step captures, the TOTP codes
 * computed for this send, the live registry, the file registry); a
 * live session hands the resolution it retains from Connect (the
 * oracle-side one, or the page realm's injected renderer closure). A
 * secret-manager entry the request's own templates never named is
 * asked of the host's broker on first read — the script named it, so
 * the ask is the author's, exactly as a `{{vault.X}}` in a header
 * would be; a TOTP code a script reads is the send's usage, noted on
 * the send's tracker (`totp-usage.ts`) for the cooldown gate and the
 * record like a template's.
 *
 * A script's own write is part of what it reads next: the host that
 * wrote a workspace variable for `oh.variables.set` hands the row to
 * the scope, and the RESOLUTION takes it into its workspace layer — the
 * resolution, not the scope, because a session keeps several scopes
 * (Connect's, each rider's, the hooks') over the one it retains, and
 * all of them, and the session's later templates, read the same layer.
 * A send's own templates resolved before its Pre-request script ran and
 * are not resolved again.
 *
 * One builder over the halves every resolution has — the async
 * pre-pass (`prepare`), the synchronous template resolve into an
 * unresolved-reference collector, and the written row taken
 * (`takeWorkspaceVariable`) — so the HTTP pipeline and the three
 * session executors produce one scope shape for the host's `oh.*`
 * servicing (`script-host/host-rpc.ts`, the extension's two hosts).
 */

import type { TemplateLookups } from '@openheaders/core/arrival-trust';
import type { ScriptVariableScope } from '@openheaders/core/scripts';
import type { TotpUsageTracker } from '@openheaders/core/totp';
import type { ResolutionContext, Variable, Vault } from '@openheaders/core/types';
import {
  collectTemplateVariableNames,
  collectUnresolvedReferences,
  createSecretManagerScope,
  resolveTemplate,
  type UnresolvedReferences,
  type VariableResolver,
} from '@openheaders/core/variables';
import { buildResolver } from './resolver-scope';
import { getSecretManagerBroker } from './secret-manager-broker';
import { withholdVault } from './vault-reach';

/** The halves a scope reads and writes through — the session resolution's shape. */
export interface ScriptScopeResolution {
  /** The async pre-pass naming the entries the templates reference (a
   *  secret manager may prompt); `null` when nothing needs asking. */
  prepare(templates: readonly string[]): Promise<void> | null;
  /** Resolve one template; every miss lands in the collector, every
   *  TOTP code the template carried on the tracker when one is handed. */
  resolve(template: string, unresolved: UnresolvedReferences, totp?: TotpUsageTracker | null): string;
  /** Take a workspace variable a script of this resolution wrote into
   *  the workspace layer `resolve` reads. */
  takeWorkspaceVariable(variable: Variable): void;
}

/** The scope over one resolution: a reference reads as `{{reference}}`
 *  would, `null` when any part of it stays unresolved. A session hands
 *  the BATCH's tracker (Connect's to Before connect, the rider's to
 *  Before send / Before publish), so a code a hook reads is that
 *  batch's usage; the hooks outside a wire write read with none. */
export function createScriptVariableScope(
  resolution: ScriptScopeResolution,
  totp?: TotpUsageTracker | null,
): ScriptVariableScope {
  return {
    async readVariable(reference) {
      const template = `{{${reference}}}`;
      await resolution.prepare([template]);
      const unresolved: UnresolvedReferences = new Map();
      const result = resolution.resolve(template, unresolved, totp);
      return unresolved.size > 0 || result === template ? null : result;
    },
    takeWorkspaceVariable: (variable) => resolution.takeWorkspaceVariable(variable),
  };
}

/** The two lookups one send resolves its templates through — the resolver's own, under the send's context. */
export function lookupsOf(resolver: VariableResolver, context: ResolutionContext): TemplateLookups {
  return {
    flat: (name) => resolver.resolve(name, context),
    scoped: (name, namespace) => resolver.resolveScopedWithDiagnostics(name, namespace, context),
  };
}

/**
 * The scope over a built resolver and the context one send resolves
 * with — the HTTP pipeline's. The secret-manager pre-pass rides the
 * host's installed broker (the values live in the resolver's registry
 * for this send alone, the Secret Providers plan's L1); every read
 * reports its resolved variables to the send's TOTP tracker when the
 * send keeps one. `lookups` are the ones the send's own templates
 * resolved through — a held send's (`leaf-hold.ts`) — so the scope
 * never reads past what the send read.
 */
export function scriptScopeOverResolver(
  resolver: VariableResolver,
  context: ResolutionContext,
  vault: Vault,
  totp?: TotpUsageTracker,
  lookups: TemplateLookups = lookupsOf(resolver, context),
): ScriptVariableScope {
  const secrets = createSecretManagerScope(resolver, vault, (entries) =>
    getSecretManagerBroker().resolveBatch(entries),
  );
  return createScriptVariableScope({
    prepare: (templates) => secrets.ensure(collectTemplateVariableNames(templates)),
    resolve: (template, unresolved) => {
      const result = resolveTemplate(template, lookups.flat, lookups.scoped);
      totp?.observe(result.variables);
      collectUnresolvedReferences(result.errors, unresolved);
      return result.result;
    },
    takeWorkspaceVariable: (variable) => resolver.putWorkspaceVariable(variable),
  });
}

/**
 * The scope a run dispatched WITHOUT one falls back to — the runtime-
 * Active workspace's mirrors under the active environment pointer, no
 * collection, no step captures. Every executor hands its own scope;
 * this is the host servicing's honest answer for a script that reached
 * it another way.
 */
export async function activeWorkspaceScriptScope(): Promise<ScriptVariableScope> {
  const { resolver, context } = await buildResolver(undefined);
  return scriptScopeOverResolver(resolver, {}, context.vault);
}

/**
 * The same fallback for a run that stands in a workspace of its own
 * (`ScriptRunGround`): that workspace's mirrors under its own active
 * environment pointer, never the runtime-Active workspace's. A run
 * asked from another device reads no vault entry there
 * (`vault-reach.ts`).
 */
export async function workspaceScriptScope(workspaceId: string, offDevice = false): Promise<ScriptVariableScope> {
  const { resolver, context } = await buildResolver(workspaceId, undefined, undefined, undefined, offDevice);
  const lookups = lookupsOf(resolver, {});
  return scriptScopeOverResolver(resolver, {}, context.vault, undefined, offDevice ? withholdVault(lookups) : lookups);
}
