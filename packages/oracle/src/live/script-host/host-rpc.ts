/**
 * `oh.*` host-RPC servicing for sandboxed scripts — ONE host-neutral
 * answer for every host whose scripts run against the ORACLE MIRRORS:
 * the desktop app and the standalone daemon (their node runtimes) and
 * the served web tab (its sandbox iframe). The extension's workbench
 * page is the one host that answers off a renderer scope instead
 * (its page has empty mirrors — `page-script-host.ts` there). A read
 * answers off the EXECUTION's variable scope the broker hands in with
 * the RPC — the resolution the send itself rode (`script-scope.ts`);
 * every call that reaches past that scope stays on the execution's
 * GROUND, handed in beside it: the workspace its send ran in and the
 * person it was run for (`ScriptRunGround`). A script never reaches a
 * workspace its send was not judged on, whichever one this host has
 * active when the call arrives; a run dispatched without a ground is
 * this host's own and falls to its active workspace.
 *
 *   • `variables.get(name)`  — the name as `{{name}}` resolves on this
 *     send: the request's collection, its environment, the step
 *     captures, the TOTP codes, the live registry, the files, a secret
 *     manager's value (asked of the broker on first read). A run
 *     dispatched without a scope reads the mirrors of the workspace it
 *     stands in.
 *   • `variables.set(name, value)` — writes the `workspace` scope of
 *     the run's workspace through the canonical apply path
 *     (`applySyncRequest`), so the mutation is HLC-stamped, persisted,
 *     broadcast to renderers and WS peers, and classified into the
 *     Activity Feed with a working Revert — same discipline as MCP
 *     writes. Where the run was started for another host's person the
 *     write is THEIRS: applied in their name, with what they may do
 *     resolved for this write, so the engine's door judges it like any
 *     write of theirs and a refusal is answered in the door's own
 *     sentence. The execution's scope then takes the written row, so
 *     the script's next read resolves with it.
 *   • `vault.get(ref)`       — the entry as `{{vault.ref}}` resolves
 *     on this send (a string's literal, a TOTP entry's current code, a
 *     secret manager's value), else the access token of an OAuth bundle
 *     of the run's workspace.
 *   • `sendRequest(request)` — an ad-hoc draft through the host's own
 *     workbench-Send pipeline (the seam's `sendRequest`), in the run's
 *     workspace, sharing its transport, dispatcher cache and cookie
 *     jars. The draft carries no scripts, so this cannot recurse.
 *   • `session.send(...)`  — a session hook's `oh.send` / `oh.emit` /
 *     `oh.sendBinary` into ITS open WebSocket session, through the
 *     active-session registry as a SCRIPT-origin write: captured and
 *     broadcast like any ↑ frame, never re-entering Before send.
 *   • `session.publish(...)` — the MQTT twin: an On message hook's
 *     `oh.publish` into its own session through the publish rider as a
 *     script-origin write, never re-entering Before publish.
 *
 * The host contributes only its seam ({@link ScriptHostSeam}): the
 * request transport the vault-ref OAuth refresh leg rides (the same
 * seam every send rides, so the host's proxy and trust planes cover
 * it) and the Send pipeline an ad-hoc request goes through.
 *
 * A refusal the host MEANS — an empty name, a workspace with no sync
 * service, a write the sync plane rejected, a send the host's pipeline
 * did not run — is thrown in here as a {@link ScriptHostRefusal}, the
 * one class every host's servicing throws (`./refusal`), and answered
 * in its own words, which the script reads. Anything else thrown in
 * here is an ACCIDENT inside the host and is let through as it was
 * thrown: what a script reads of it is the caller's rule. A broker
 * writes its message into a refusal; a host whose scripts run in rooms
 * notes it in its log and lets none of its words cross (`./room-runs`).
 */

import { resolveDaemonPeerIdentitySnapshot } from '@openheaders/core/identity';
import { isExpired as isOAuthTokenExpired } from '@openheaders/core/oauth';
import type {
  RequestSnapshot,
  ResponseSnapshot,
  ScriptHostRequest,
  ScriptHostResponse,
  ScriptRunGround,
  ScriptVariableScope,
} from '@openheaders/core/scripts';
import { computeInverseSpec, type MutatorContext } from '@openheaders/core/sync';
import { buildSetWorkspaceVarBatch } from '@openheaders/core/sync-builders/mutations/workspace-variables-mutations';
import type { ExecutedRequestSnapshot, Request, Variable, WorkspaceVariables } from '@openheaders/core/types';
import { generateUid } from '@openheaders/core/utils';
import { getWorkspaceVariables, getWorkspaceVariablesForWorkspace } from '../../entity/environment-store';
import {
  getRefreshConfig as getOAuthRefreshConfig,
  getTokenBundle as getOAuthTokenBundle,
} from '../../entity/oauth-token-store';
import { makeOracleInverseAccess, rememberPriorForMutation } from '../../sync';
import {
  applySyncRequest,
  getOracleForWorkspace,
  nextSwMutatorContext,
  nextSwMutatorContextForWorkspace,
} from '../../sync/service';
import { type LocalWriteSource, madeFor } from '../../sync/write-source';
import { publishActiveMqttMessage, scriptPublishToWire } from '../mqtt-exec/session-plane';
import { buildRefreshOAuthHook } from '../request-exec/oauth-refresh';
import { activeWorkspaceScriptScope, workspaceScriptScope } from '../request-exec/script-scope';
import type { RequestTransport } from '../request-exec/transport';
import { sendActiveWsSessionMessage } from '../ws-exec/session-plane';
import { ScriptHostRefusal } from './refusal';

/** Activity-feed attribution for script-initiated writes. */
const SCRIPT_HOST_SURFACE_ID = 'script-host';

/** The workbench Send's answer, as every host's route resolves it. */
export interface ScriptHostSendResult {
  success: boolean;
  snapshot?: ExecutedRequestSnapshot;
  error?: string;
}

/** What a host contributes to the `oh.*` servicing — see the module doc. */
export interface ScriptHostSeam {
  /** Egress for the vault-ref OAuth refresh leg — the transport the
   *  host's own sends ride. */
  refreshTransport: RequestTransport;
  /** The host's workbench-Send pipeline for an ad-hoc draft, on the
   *  ground of the run that asks (`null`: this host's active workspace,
   *  its own person). `success: false` is a send the pipeline did not
   *  run; one that failed unexpectedly is thrown as it was. */
  sendRequest(draft: Request, ground: ScriptRunGround | null): Promise<ScriptHostSendResult>;
}

/** The `oh.*` handler over one host's seam — the broker's `handleHostRequest`. */
export function createScriptHostRequestHandler(
  seam: ScriptHostSeam,
): (
  request: ScriptHostRequest,
  scope?: ScriptVariableScope | null,
  ground?: ScriptRunGround | null,
) => Promise<ScriptHostResponse> {
  return (request, scope = null, ground = null) => handleScriptHostRequest(request, scope, ground, seam);
}

async function handleScriptHostRequest(
  request: ScriptHostRequest,
  scope: ScriptVariableScope | null,
  ground: ScriptRunGround | null,
  seam: ScriptHostSeam,
): Promise<ScriptHostResponse> {
  try {
    switch (request.op) {
      case 'variables.get':
        return okReply(request, await readScopedVariable(scope, ground, request.name));
      case 'variables.set': {
        const written = await writeWorkspaceVariable(request.name, request.value, ground);
        // The execution's scope takes the row it wrote; a run dispatched
        // without one reads the mirrors, which hold it already.
        scope?.takeWorkspaceVariable(written);
        return okReply(request, null);
      }
      case 'vault.get':
        return okReply(request, await resolveVaultRef(request.ref, scope, ground, seam.refreshTransport));
      case 'sendRequest':
        return okReply(request, await dispatchAdHocRequest(request.request, ground, seam));
      case 'session.send':
        return okReply(
          request,
          await sendActiveWsSessionMessage(
            request.sessionId,
            request.messageText,
            request.socketio,
            request.binary,
            'script',
          ),
        );
      case 'session.publish':
        return okReply(
          request,
          await publishActiveMqttMessage(request.sessionId, scriptPublishToWire(request.message), 'script'),
        );
      default: {
        const unreachable: never = request;
        return errorReply(
          (unreachable as ScriptHostRequest).executionId,
          (unreachable as ScriptHostRequest).rpcId,
          'unknown host op',
        );
      }
    }
  } catch (err) {
    if (!(err instanceof ScriptHostRefusal)) throw err;
    return errorReply(request.executionId, request.rpcId, err.message);
  }
}

function okReply(request: ScriptHostRequest, value: unknown): ScriptHostResponse {
  return {
    executionId: request.executionId,
    rpcId: request.rpcId,
    ok: true,
    value,
  };
}

function errorReply(executionId: string, rpcId: string, error: string): ScriptHostResponse {
  return { executionId, rpcId, ok: false, error };
}

/**
 * The execution's scope reads the name; a scope-less run reads the
 * mirrors of the workspace it stands in, the active one's where it
 * stands on no ground.
 */
async function readScopedVariable(
  scope: ScriptVariableScope | null,
  ground: ScriptRunGround | null,
  name: string,
): Promise<string | null> {
  const reads =
    scope ??
    (ground === null
      ? await activeWorkspaceScriptScope()
      : await workspaceScriptScope(ground.workspaceId, ground.offDevice === true));
  return reads.readVariable(name);
}

/** A write's context off the sequencer of the run's workspace, its author the person the run was started for. */
function mintWriteContext(ground: ScriptRunGround | null): MutatorContext | null {
  const surface = { surfaceId: SCRIPT_HOST_SURFACE_ID };
  if (ground === null) return nextSwMutatorContext(surface);
  const ctx = nextSwMutatorContextForWorkspace(ground.workspaceId, surface);
  return ctx !== null && ground.actsFor !== null ? { ...ctx, userId: ground.actsFor } : ctx;
}

/** The variables a write lands among: those of the run's workspace. */
function workspaceVariablesOf(ground: ScriptRunGround | null): WorkspaceVariables {
  return ground === null ? getWorkspaceVariables() : getWorkspaceVariablesForWorkspace(ground.workspaceId);
}

/**
 * Who a script's write is made by. A run another host's person asked
 * for writes as that person, with what they may do resolved for this
 * write and never kept from the send's start; every other run's write
 * is the host's own.
 */
async function writeSourceOf(ground: ScriptRunGround | null): Promise<LocalWriteSource> {
  if (ground === null || ground.actsFor === null) return 'host';
  return madeFor({ userId: ground.actsFor, snapshot: await resolveDaemonPeerIdentitySnapshot(ground.actsFor) });
}

/** Writes the workspace variable of the run's workspace and answers the row as written. */
async function writeWorkspaceVariable(name: string, value: string, ground: ScriptRunGround | null): Promise<Variable> {
  const trimmed = name.trim();
  if (!trimmed) throw new ScriptHostRefusal('oh.variables.set: empty variable name');
  const ctx = mintWriteContext(ground);
  if (!ctx) {
    throw new ScriptHostRefusal('oh.variables.set: sync service not initialized');
  }
  const existing = workspaceVariablesOf(ground).variables.find((v) => v.name === trimmed);
  const variable: Variable = {
    uid: existing?.uid ?? generateUid(),
    name: trimmed,
    value,
    type: existing?.type ?? 'default',
  };
  const { batch } = buildSetWorkspaceVarBatch({ variable }, ctx);
  // Speculative prior capture, mirroring the MCP write plumbing —
  // script writes are a non-renderer surface, so the host classifies
  // them into the Activity Feed (with working Revert) itself.
  for (const env of batch.mutations) {
    const oracle = getOracleForWorkspace(env.workspaceId);
    const prior = oracle ? oracle.materializeOne(env.body.type, env.body.id) : null;
    const access = makeOracleInverseAccess({ oracle, entityType: env.body.type, entityId: env.body.id, prior });
    const spec = computeInverseSpec(env.body, access);
    const inverse = spec === null ? null : { mutatorVersion: env.mutatorVersion, spec };
    rememberPriorForMutation(env.mutationId, env.workspaceId, prior, inverse);
  }
  const response = await applySyncRequest({ type: 'oh.sync.apply', batch }, await writeSourceOf(ground));
  if (!response.ok) {
    throw new ScriptHostRefusal(
      `oh.variables.set: apply rejected (${response.failure?.status} — ${response.failure?.detail ?? 'no detail'})`,
    );
  }
  return variable;
}

async function resolveVaultRef(
  ref: string,
  scope: ScriptVariableScope | null,
  ground: ScriptRunGround | null,
  refreshTransport: RequestTransport,
): Promise<string | null> {
  // The runtime can request either a vault entry or an OAuth
  // credentialRef. An entry answers as `{{vault.ref}}` would on this
  // send (a string's literal, a TOTP entry's current code, a secret
  // manager's value); anything else reads as a credentialRef whose
  // bundle surfaces its access token (the common need — signing an
  // outbound ad-hoc request). The bundle is the run's workspace's.
  const entry = await readScopedVariable(scope, ground, `vault.${ref}`);
  if (entry !== null) return entry;
  const workspaceId = ground?.workspaceId;
  let bundle = await getOAuthTokenBundle(ref, workspaceId);
  // Same staleness discipline as the executor's attach: an expired
  // bundle refreshes at the token endpoint first, rebuilt from the
  // store's config sidecar (no request tree at hand). Lenient — a
  // failed refresh answers the stale token and the target's 401 speaks.
  if (bundle && isOAuthTokenExpired(bundle) && bundle.refreshToken) {
    const config = await getOAuthRefreshConfig(ref, workspaceId);
    if (config) {
      bundle = (await buildRefreshOAuthHook(workspaceId, refreshTransport)(config)) ?? bundle;
    }
  }
  return bundle?.accessToken ?? null;
}

async function dispatchAdHocRequest(
  snapshot: RequestSnapshot,
  ground: ScriptRunGround | null,
  seam: ScriptHostSeam,
): Promise<ResponseSnapshot> {
  const request: Request = {
    schemaVersion: 5,
    uid: `script-${Date.now().toString(36)}`,
    path: 'scripts/ad-hoc',
    name: 'script ad-hoc',
    method: snapshot.method,
    url: snapshot.url,
    headers: snapshot.headers.map((h) => ({ uid: generateUid(), key: h.key, value: h.value, enabled: true })),
    params: snapshot.params.map((p) => ({ uid: generateUid(), key: p.key, value: p.value, enabled: true })),
    auth: { type: 'none' },
    body: snapshot.body,
  };
  const result = await seam.sendRequest(request, ground);
  if (!result.success || !result.snapshot) {
    throw new ScriptHostRefusal(result.error ?? 'oh.sendRequest failed');
  }
  // A wire failure comes back as an error snapshot (status 0) — passed
  // through as-is, matching the extension's ad-hoc dispatch: scripts
  // inspect `status` themselves rather than catching transport prose.
  return {
    status: result.snapshot.status,
    statusText: result.snapshot.statusText,
    url: result.snapshot.url,
    headers: result.snapshot.headers,
    body: result.snapshot.body,
    ...(result.snapshot.bodyEncoding ? { bodyEncoding: result.snapshot.bodyEncoding } : {}),
    durationMs: result.snapshot.durationMs,
  };
}
