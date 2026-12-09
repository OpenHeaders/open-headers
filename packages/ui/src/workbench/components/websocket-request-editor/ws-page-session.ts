/**
 * WebSocket page-session resolution — the seam between the workbench
 * React tree (which owns the renderer variable scopes) and a host that
 * executes WebSocket sessions IN the page realm (the extension's
 * `wsPageSession` capability). The oracle executor is host-neutral but
 * its own resolver reads the oracle module mirrors, which are empty in
 * a page realm — so the editor PUBLISHES a resolution factory built
 * from the renderer scope snapshot, and the page host injects its
 * product into `executeWsSession` (`options.resolution` +
 * `options.authChain` — the ancestor pool chain the oracle walk
 * cannot derive in a page realm).
 *
 * Single-publisher module slot (the awareness-publisher discipline):
 * the WebSocket editor republishes on every scope change while
 * mounted; the host reads the CURRENT factory at Connect time. No
 * editor mounted ⇒ nothing can Connect ⇒ a stale slot is unreachable.
 *
 * The factory builds an EXECUTION-posture resolver: default `'reject'`
 * vault mode plus a freshly computed TOTP registry — never the display
 * surfaces' `'defer'` mode, which substitutes an empty placeholder
 * where a live code belongs. Its secret-manager scope (the Secret
 * Providers plan's P2b) is the session's: the executor's pre-pass asks
 * for the referenced entries through the host's broker at Connect and
 * per rider, and the values stay in this scope for the session. The
 * same pre-pass re-mints the TOTP registry when a batch names a TOTP
 * entry — a rider's `{{vault.otp}}` is the code of ITS moment — and the
 * session's cooldown plane gates and records through the service
 * worker's store (`shared/totp-cooldown.ts`).
 *
 * A session this device holds back (`shared/page-session-hold.ts`)
 * reads none of that: the host hands the device's word to the factory,
 * and a held session's scope answers nothing the device keeps secret.
 */

import type { AuthCarrier } from '@openheaders/core/auth-inheritance';
import type { ScriptPackageModule } from '@openheaders/core/scripts';
import type { SettingsCarrier } from '@openheaders/core/settings-inheritance';
import {
  generateTotp,
  referencesTotp,
  type TotpCooldownPlane,
  type TotpUsageTracker,
  totpNamesOf,
} from '@openheaders/core/totp';
import type { Variable, Vault, VaultSecretTotp, WebSocketRequest } from '@openheaders/core/types';
import {
  collectTemplateVariableNames,
  collectUnresolvedReferences,
  createSecretManagerScope,
  type ResolutionError,
  referencesSecretManager,
  secretManagerNamesOf,
  type TotpRegistry,
} from '@openheaders/core/variables';
import type { RendererResolverInputs } from '@openheaders/ui/shared/hooks/variables/useVariableResolver';
import { resolveSecretManagerBatch } from '@openheaders/ui/shared/secret-manager';
import { pageTotpCooldownPlane } from '@openheaders/ui/shared/totp-cooldown';
import {
  type AncestorScriptCarrier,
  authChainOf,
  findRequestAncestry,
  type RequestAncestryInputs,
  scriptChainOf,
  settingsChainOf,
} from '../request-container/ancestry';
import { buildPageScriptScope, type PageScriptScope } from '../shared/page-script-scope';
import { buildPageSessionResolver, type PageLeafHeld, type PageSessionHeld } from '../shared/page-session-hold';

/** The executor's injected-resolution contract
 *  (`ExecuteWsSessionOptions.resolution`): every unresolved reference
 *  lands in the collector with its reason, every TOTP code the template
 *  carried on the batch's tracker when the executor hands one. */
export type WsPageResolution = (
  template: string,
  unresolved: Map<string, ResolutionError>,
  totp?: TotpUsageTracker | null,
) => string;

/** The executor's injected pre-pass contract
 *  (`ExecuteWsSessionOptions.prepareResolution`): the secret-manager
 *  entries the templates reference that the session has not resolved
 *  yet, asked of the host's broker; `null` when nothing needs asking. */
export type WsPagePrepare = (templates: readonly string[]) => Promise<void> | null;

/** The renderer scope a session's script hooks answer against — see
 *  `shared/page-script-scope.ts`. */
export type WsPageScriptScope = PageScriptScope;

/** What the page host injects into the executor per Connect: the
 *  template resolution plus the ancestor auth, script and settings
 *  chains (outer → inner) the oracle walk cannot derive in a page
 *  realm, and the scope the session's hooks answer against. */
export interface WsPageSessionScope {
  resolve: WsPageResolution;
  prepare: WsPagePrepare;
  /** The executor's injected write half (`takeWorkspaceVariable`): a
   *  workspace variable one of the session's hooks wrote, put into the
   *  layer this scope's resolver reads — the hooks' later reads and the
   *  session's later templates resolve with it. */
  takeWorkspaceVariable: (variable: Variable) => void;
  /** The executor's injected "names a secret-manager entry" check
   *  (`referencesSecret`): what it records from such a template is
   *  stamped secret-bearing so the timelines mask it (L3). */
  referencesSecret: (templates: readonly string[]) => boolean;
  /** The executor's injected TOTP cooldown plane (`totp`): the batch
   *  tracker over this scope's vault, the gate and the record over the
   *  service worker's store. */
  totp: TotpCooldownPlane;
  /** The executor's injected hold (`held`): present when this device
   *  holds the session back — the halves above then answer nothing it
   *  keeps secret. */
  held?: PageSessionHeld;
  authChain: AuthCarrier[];
  scriptChain: AncestorScriptCarrier[];
  /** The ancestor settings carriers (outer → inner) — the per-knob
   *  cascade the session's Settings knobs resolve over. */
  settingsChain: SettingsCarrier[];
  scripts: WsPageScriptScope;
  /** The workspace the session runs under — the OAuth 2.0 token store
   *  an inherited entry's bundle reads from (the page realm has no
   *  active-workspace hook of its own). */
  workspaceId: string | null;
}

/** Built per Connect — TOTP codes have ~30s lifetime, so the registry
 *  computes fresh each time (the SW request executor's discipline).
 *  The request's uid is all the scope needs (its tree ancestry); the
 *  gRPC page-invoke seam builds on the same factory. `leafHeld` is the
 *  host's read of trust at arrival, asked once per Connect. */
export type WsPageResolutionFactory = (
  request: Pick<WebSocketRequest, 'uid'>,
  leafHeld: PageLeafHeld,
) => Promise<WsPageSessionScope>;

let currentFactory: WsPageResolutionFactory | null = null;

export function publishWsPageResolutionFactory(factory: WsPageResolutionFactory): void {
  currentFactory = factory;
}

export function getWsPageResolutionFactory(): WsPageResolutionFactory | null {
  return currentFactory;
}

/**
 * Precompute the current code for every kind:'totp' vault entry — the
 * SW request executor's `buildTotpRegistry` twin (keep in lock-step
 * with `background/modules/request-executor/scope.ts`). Entries whose
 * seed fails to decode are skipped; the resolver surfaces them as
 * `unset-in-scope` and the Connect gate reports the unresolved name.
 */
async function buildPageTotpRegistry(vault: Vault): Promise<TotpRegistry> {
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
      } catch {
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

/** Build the factory from one renderer scope snapshot. The collection
 *  scope and the auth chain both come off the TREES via the request's
 *  ancestry (the tree containment law — never the stored path); the
 *  environment defers to the active pointer the snapshot carries —
 *  the in-process Connect path. */
export function makeWsPageResolutionFactory(
  inputs: RendererResolverInputs,
  ancestryInputs: RequestAncestryInputs,
  workspaceId: string | null,
  packages: readonly ScriptPackageModule[] = [],
): WsPageResolutionFactory {
  return async (request, leafHeld) => {
    const ancestry = findRequestAncestry(
      ancestryInputs.collectionTrees,
      ancestryInputs.collections,
      ancestryInputs.folders,
      request.uid,
    );
    const context = ancestry !== null ? { collectionId: ancestry.collection.uid } : {};
    // Trust at arrival, asked ONCE for this Connect: the resolver, its
    // templates and the vault the halves below read all follow from it.
    const { resolver, resolveTemplate, vault, held } = await buildPageSessionResolver(
      inputs,
      context,
      await leafHeld(workspaceId, ancestry?.collection.uid),
      buildPageTotpRegistry,
    );
    const resolve: WsPageResolution = (template, unresolved, totp) => {
      const result = resolveTemplate(template);
      totp?.observe(result.variables);
      collectUnresolvedReferences(result.errors, unresolved);
      return result.result;
    };
    const secrets = createSecretManagerScope(resolver, vault, resolveSecretManagerBatch);
    const secretNames = secretManagerNamesOf(vault);
    const totpNames = totpNamesOf(vault);
    return {
      resolve,
      prepare: (templates) => {
        const names = collectTemplateVariableNames(templates);
        const asked = secrets.ensure(names);
        // A batch naming a TOTP entry re-mints the registry — the code
        // of this moment, never Connect's.
        const remint = referencesTotp(names, totpNames)
          ? buildPageTotpRegistry(vault).then((registry) => resolver.setTotpRegistry(registry))
          : null;
        if (asked === null) return remint;
        if (remint === null) return asked;
        return Promise.all([asked, remint]).then(() => undefined);
      },
      takeWorkspaceVariable: (variable) => resolver.putWorkspaceVariable(variable),
      referencesSecret: (templates) => referencesSecretManager(templates, secretNames),
      totp: pageTotpCooldownPlane(vault, workspaceId),
      ...(held !== undefined ? { held } : {}),
      authChain: ancestry !== null ? authChainOf(ancestry) : [],
      scriptChain: ancestry !== null ? scriptChainOf(ancestry) : [],
      settingsChain: ancestry !== null ? settingsChainOf(ancestry) : [],
      scripts: buildPageScriptScope(resolver, context, inputs, workspaceId, packages),
      workspaceId,
    };
  };
}
