/**
 * Offscreen host — SW-side owner of the single offscreen document
 * that runs user-provided pre-request / test scripts (ARCHITECTURE
 * §19). One doc for the whole extension; one sandboxed iframe inside
 * it; one `oh.*` surface.
 *
 * Lifecycle:
 *   • Created on first `runScript(...)` via `chrome.offscreen.createDocument`.
 *     Idempotent — concurrent callers share the same spawn promise.
 *   • An idle timer closes the doc {@link IDLE_CLOSE_MS} after the
 *     last in-flight script settles. Re-spawns on next call.
 *   • If the doc is already alive but the next call lands during a
 *     spawn race, we queue on the creation promise and proceed.
 *
 * Security posture:
 *   • Scripts never touch storage or chrome.* directly — every
 *     side-effecting `oh.*` call crosses the SW via a typed host RPC.
 *   • `oh.variables.get` / `oh.vault.get` answer off the EXECUTION's
 *     variable scope — the resolution the send itself rode (the
 *     oracle's `script-scope.ts`), kept here under the execution id;
 *     a run dispatched without one answers off the ACTIVE workspace's
 *     mirrors. Scripts can't reach into another workspace's vault or
 *     variables either way; a write lands on the active workspace, and
 *     the execution's scope takes the written row so the script's next
 *     read resolves with it.
 *   • A host request is answered only for an execution this host
 *     started and has not seen settle (core's execution ledger): the
 *     id on a request is the sandbox's word.
 *   • The sandbox iframe runs under a manifest-declared sandboxed
 *     origin (see `manifests/chrome/manifest.json` > `sandbox.pages`)
 *     so the CSP relaxation to allow `new Function(...)` is scoped to
 *     the sandbox page only.
 *
 * Firefox has no `chrome.offscreen` API; callers on Firefox get a
 * `unsupported-runtime` rejection from `runScript` and surface the
 * limitation per-rule in the UI.
 */

import type {
  HttpScriptKind,
  RequestSnapshot,
  ResponseSnapshot,
  ScriptExecutionRequest,
  ScriptExecutionResult,
  ScriptHostRequest,
  ScriptHostResponse,
  ScriptPackageModule,
  ScriptVariableScope,
} from '@openheaders/core/scripts';
import { createExecutionLedger, type ScriptHostContext } from '@openheaders/core/scripts/execution-ledger';
import type { Request, Variable } from '@openheaders/core/types';
import { generateUid } from '@openheaders/core/utils';
import { logger } from '@utils/logger';
import type { WireFetchResult, WirePlan } from '@/shared/wire-fetch/plan';
import { recordLog } from './observability-log';

// The absolute request executor import is deferred via a getter to
// dodge the cycle: executor → offscreen-host (via oh.sendRequest) and
// offscreen-host → executor (to run an ad-hoc request). Both are SW-
// local so static imports would collapse the cycle at module eval,
// producing a temporal-dead-zone reference. The getter defers the
// binding until first use — by then the executor module has finished
// initializing.
let executeRequestDraftRef: ((req: Request) => Promise<import('./request-executor').ExecutedRequestSnapshot>) | null =
  null;
export function __setExecuteRequestDraft(fn: typeof executeRequestDraftRef): void {
  executeRequestDraftRef = fn;
}

import { buildSetWorkspaceVarBatch } from '@openheaders/core/sync-builders/mutations/workspace-variables-mutations';
import { getWorkspaceVariables } from '@openheaders/oracle/entity/environment-store';
import { getTokenBundle as getOAuthTokenBundle } from '@openheaders/oracle/entity/oauth-token-store';
import { activeWorkspaceScriptScope } from '@openheaders/oracle/live/request-exec/script-scope';
import { ScriptHostRefusal } from '@openheaders/oracle/live/script-host/refusal';
import type { ScriptPackageCache } from '@openheaders/oracle/sync/caches/script-package-cache';
import { SCRIPT_PACKAGE_REGISTRATION } from '@openheaders/oracle/sync/entity-registry';
import {
  getActiveCacheForRegistration,
  getOracleForCurrentWorkspace,
  nextSwMutatorContext,
} from '@openheaders/oracle/sync/service/accessors';

const OFFSCREEN_URL = 'offscreen.html';
const IDLE_CLOSE_MS = 30_000;
const SCRIPT_EXECUTE_TRANSPORT_TIMEOUT_MS = 60_000;

// ── Capability probe ──────────────────────────────────────────────

export function isOffscreenSupported(): boolean {
  return (
    typeof chrome !== 'undefined' &&
    typeof chrome.offscreen !== 'undefined' &&
    typeof chrome.offscreen.createDocument === 'function'
  );
}

// ── Lifecycle ─────────────────────────────────────────────────────

let spawnPromise: Promise<void> | null = null;
let inFlight = 0;
let idleTimer: ReturnType<typeof setTimeout> | null = null;

async function ensureOffscreen(): Promise<void> {
  if (!isOffscreenSupported()) {
    throw new OffscreenUnavailableError();
  }
  if (spawnPromise) return spawnPromise;

  spawnPromise = (async () => {
    // `hasDocument` may not exist on older Chrome — guard it.
    const hasDocument =
      typeof chrome.offscreen.hasDocument === 'function' ? await chrome.offscreen.hasDocument() : false;
    if (hasDocument) return;
    try {
      await chrome.offscreen.createDocument({
        url: OFFSCREEN_URL,
        reasons: ['IFRAME_SCRIPTING' as chrome.offscreen.Reason],
        justification: 'Runs user-provided pre-request and test scripts in a sandboxed iframe (ARCHITECTURE §19).',
      });
      logger.info('OffscreenHost', 'Offscreen document created');
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      // `Only a single offscreen document may be created.` — treat as
      // success; another caller raced us and won. The real failure
      // modes are denied permission / reason invalid / URL rejected.
      if (!/single offscreen document/i.test(message)) {
        spawnPromise = null;
        throw err;
      }
    }
  })();

  try {
    await spawnPromise;
  } catch (err) {
    spawnPromise = null;
    throw err;
  }
  return;
}

function scheduleIdleClose(): void {
  if (idleTimer) clearTimeout(idleTimer);
  idleTimer = setTimeout(() => {
    void teardown('idle');
  }, IDLE_CLOSE_MS);
}

export async function teardown(reason: 'idle' | 'shutdown'): Promise<void> {
  if (idleTimer) {
    clearTimeout(idleTimer);
    idleTimer = null;
  }
  spawnPromise = null;
  if (!isOffscreenSupported()) return;
  try {
    const hasDocument =
      typeof chrome.offscreen.hasDocument === 'function' ? await chrome.offscreen.hasDocument() : false;
    if (hasDocument) {
      await chrome.offscreen.closeDocument();
      logger.info('OffscreenHost', `Offscreen document closed (${reason})`);
    }
  } catch (err) {
    logger.info('OffscreenHost', `Teardown failed (${reason}): ${err instanceof Error ? err.message : String(err)}`);
  }
}

export class OffscreenUnavailableError extends Error {
  constructor() {
    super('chrome.offscreen API is unavailable in this runtime (Firefox, or MV2 build)');
    this.name = 'OffscreenUnavailableError';
  }
}

// ── Public API ────────────────────────────────────────────────────

/** The SW runs the HTTP pair alone — the workbench page's sessions
 *  (WebSocket, MQTT) run their hooks on the page realm's own host. */
export interface RunScriptOptions {
  kind: HttpScriptKind;
  source: string;
  request: RequestSnapshot;
  response?: ResponseSnapshot;
  credentialRef?: string;
  timeoutMs?: number;
  /**
   * Which execution surface this script runs for. `'chain'` (a Live
   * Workflow step with `runScripts: true`) gets a READ-ONLY host API:
   * `oh.sendRequest` and `oh.variables.set` are rejected — a scheduled
   * background refresh must not send unmetered extra requests (no
   * rate-limit bucket, no bypass header → DNR feedback loop) or write
   * workspace state; the chain's sanctioned output path is captures →
   * live variables. Default `'interactive'` = full `oh.*` surface.
   */
  hostContext?: ScriptHostContext;
  /** The execution's variable scope — what `oh.variables.get` and
   *  `oh.vault.get` read; see the module doc. */
  scope?: ScriptVariableScope;
}

/** Every execution in flight, with its tier and its variable scope —
 *  consulted by the host-RPC handler below. */
const ledger = createExecutionLedger();

let nextExecCounter = 0;

function nextExecutionId(): string {
  nextExecCounter += 1;
  // Include SW boot moment so two boots can't collide via module-local
  // counter reset.
  return `exec-${Date.now().toString(36)}-${nextExecCounter}`;
}

export async function runScript(opts: RunScriptOptions): Promise<ScriptExecutionResult> {
  if (!opts.source?.trim()) {
    // No-op source → no-op result. Saves an offscreen spawn for the
    // common "no script configured" path.
    return {
      executionId: nextExecutionId(),
      succeeded: true,
      assertions: [],
      consoleLog: [],
      durationMs: 0,
    };
  }

  await ensureOffscreen();
  if (idleTimer) {
    clearTimeout(idleTimer);
    idleTimer = null;
  }
  inFlight += 1;

  const packages = listActiveScriptPackages();
  const executionId = nextExecutionId();
  const request: ScriptExecutionRequest = {
    executionId,
    kind: opts.kind,
    source: opts.source,
    request: opts.request,
    response: opts.response,
    credentialRef: opts.credentialRef,
    timeoutMs: opts.timeoutMs,
    packages: packages.length > 0 ? packages : undefined,
  };

  ledger.open(executionId, { hostContext: opts.hostContext, scope: opts.scope });
  try {
    const result = await sendExecuteToOffscreen(request);
    return result;
  } finally {
    ledger.close(executionId);
    inFlight -= 1;
    if (inFlight <= 0) scheduleIdleClose();
  }
}

/** Ceiling on the wire-fetch reply transport when the plan carries no
 *  timeout of its own — a plan `timeoutMs` aborts inside the offscreen
 *  document well before this fires. */
const WIRE_FETCH_TRANSPORT_TIMEOUT_MS = 300_000;

/**
 * Run a serialized wire fetch inside the offscreen document — the
 * certificate-exception retry path (see shared/wire-fetch). Shares the
 * script host's document lifecycle: spawn on demand, in-flight
 * counting, idle close.
 */
export async function runWireFetch(plan: WirePlan): Promise<WireFetchResult> {
  await ensureOffscreen();
  if (idleTimer) {
    clearTimeout(idleTimer);
    idleTimer = null;
  }
  inFlight += 1;
  try {
    const timeoutMs = plan.timeoutMs !== undefined ? plan.timeoutMs + 10_000 : WIRE_FETCH_TRANSPORT_TIMEOUT_MS;
    const transport = new Promise<WireFetchResult>((resolve, reject) => {
      const timer = setTimeout(() => {
        reject(new Error(`offscreen wire.fetch transport timed out after ${timeoutMs}ms`));
      }, timeoutMs);
      chrome.runtime
        .sendMessage({ target: 'offscreen', type: 'wire.fetch', plan })
        .then((reply: unknown) => {
          clearTimeout(timer);
          if (!reply || typeof reply !== 'object' || typeof (reply as WireFetchResult).ok !== 'boolean') {
            reject(new Error('offscreen returned no reply for wire.fetch'));
            return;
          }
          resolve(reply as WireFetchResult);
        })
        .catch((err: Error) => {
          clearTimeout(timer);
          reject(err);
        });
    });
    return await transport;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    recordLog({
      subsystem: 'request-executor',
      op: 'wire-fetch-offscreen',
      level: 'error',
      message: `wire.fetch transport failed for ${plan.url}: ${message}`,
      context: {},
    });
    return { ok: false, message };
  } finally {
    inFlight -= 1;
    if (inFlight <= 0) scheduleIdleClose();
  }
}

/**
 * Snapshot the ACTIVE workspace's script packages for `oh.require` —
 * same workspace posture as the host RPCs (variables / vault). Reads
 * the in-memory sync cache; an unhydrated or missing service yields
 * no packages rather than blocking the execution.
 */
function listActiveScriptPackages(): ScriptPackageModule[] {
  const cache = getActiveCacheForRegistration<ScriptPackageCache>(SCRIPT_PACKAGE_REGISTRATION);
  if (!cache) return [];
  return cache.getScriptPackages().map((p) => ({ name: p.name, source: p.source }));
}

async function sendExecuteToOffscreen(request: ScriptExecutionRequest): Promise<ScriptExecutionResult> {
  const transport = new Promise<ScriptExecutionResult>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`offscreen script.execute transport timed out after ${SCRIPT_EXECUTE_TRANSPORT_TIMEOUT_MS}ms`));
    }, SCRIPT_EXECUTE_TRANSPORT_TIMEOUT_MS);

    chrome.runtime
      .sendMessage({ target: 'offscreen', type: 'script.execute', request })
      .then((reply: unknown) => {
        clearTimeout(timer);
        if (!reply || typeof reply !== 'object') {
          reject(new Error('offscreen returned no reply for script.execute'));
          return;
        }
        resolve(reply as ScriptExecutionResult);
      })
      .catch((err: Error) => {
        clearTimeout(timer);
        reject(err);
      });
  });

  try {
    return await transport;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    recordLog({
      subsystem: 'scripts',
      op: 'execute',
      level: 'error',
      message: `script.execute transport failed: ${message}`,
      context: { scriptKind: request.kind, executionId: request.executionId },
    });
    return {
      executionId: request.executionId,
      succeeded: false,
      error: { name: 'OffscreenTransportError', message },
      assertions: [],
      consoleLog: [],
      durationMs: 0,
    };
  }
}

// ── Host RPC (oh.variables / oh.vault / oh.sendRequest) ───────────

/**
 * Handle an incoming host-request from the offscreen doc. Wired by
 * `message-handler.ts` — messages with `{ target: 'background', type:
 * 'script.host-request' }` land here.
 *
 * A refusal this host MEANS — a call under an execution it is not
 * running, a write or a send from a workflow's run, an empty name, no
 * sync service, a write the oracle rejected, a session op — is answered
 * in its own words, which the script reads. Anything else thrown under
 * a call is an accident and is let through as it was thrown: what a
 * script reads of it is the message door's rule.
 */
export async function handleScriptHostRequest(request: ScriptHostRequest): Promise<ScriptHostResponse> {
  const admission = ledger.admit(request);
  if (!admission.admitted) return admission.response;
  const { scope } = admission;
  try {
    switch (request.op) {
      case 'variables.get':
        return okReply(request, await readScopedVariable(scope, request.name));
      case 'variables.set': {
        const written = await writeWorkspaceVariable(request.name, request.value);
        // The execution's scope takes the row it wrote; a run dispatched
        // without one reads the mirrors, which hold it already.
        scope?.takeWorkspaceVariable(written);
        return okReply(request, null);
      }
      case 'vault.get':
        return okReply(request, await resolveVaultRef(request.ref, scope));
      case 'sendRequest':
        return okReply(request, await dispatchAdHocRequest(request.request));
      case 'session.send':
        // The SW never runs a session hook — sessions execute in the
        // workbench page, whose own host answers this op.
        return errorReply(request.executionId, request.rpcId, 'session.send is not available to HTTP scripts');
      case 'session.publish':
        return errorReply(request.executionId, request.rpcId, 'session.publish is not available to HTTP scripts');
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

/** The execution's scope reads the name; a scope-less run reads the active workspace's mirrors. */
async function readScopedVariable(scope: ScriptVariableScope | null, name: string): Promise<string | null> {
  return (scope ?? (await activeWorkspaceScriptScope())).readVariable(name);
}

/** Writes the workspace variable and answers the row as written. */
async function writeWorkspaceVariable(name: string, value: string): Promise<Variable> {
  const trimmed = name.trim();
  if (!trimmed) throw new ScriptHostRefusal('oh.variables.set: empty variable name');
  const oracle = getOracleForCurrentWorkspace();
  const ctx = nextSwMutatorContext({ surfaceId: 'sw-script-host' });
  if (!oracle || !ctx) {
    throw new ScriptHostRefusal('oh.variables.set: sync service not initialized');
  }
  const existing = getWorkspaceVariables().variables.find((v) => v.name === trimmed);
  const variable: Variable = {
    uid: existing?.uid ?? generateUid(),
    name: trimmed,
    value,
    type: existing?.type ?? 'default',
  };
  const { batch } = buildSetWorkspaceVarBatch({ variable }, ctx);
  const result = await oracle.apply(batch);
  if (!result.ok) {
    throw new ScriptHostRefusal(
      `oh.variables.set: oracle rejected batch (${result.failure?.status} — ${result.failure?.detail ?? 'no detail'})`,
    );
  }
  return variable;
}

async function resolveVaultRef(ref: string, scope: ScriptVariableScope | null): Promise<string | null> {
  // The sandbox can request either a vault entry or an OAuth
  // credentialRef. An entry answers as `{{vault.ref}}` would on this
  // send (a string's literal, a TOTP entry's current code, a secret
  // manager's value); anything else reads as a credentialRef whose
  // bundle surfaces its access token (the common need — signing an
  // outbound ad-hoc request).
  const entry = await readScopedVariable(scope, `vault.${ref}`);
  if (entry !== null) return entry;
  const bundle = await getOAuthTokenBundle(ref);
  return bundle?.accessToken ?? null;
}

async function dispatchAdHocRequest(snapshot: RequestSnapshot): Promise<ResponseSnapshot> {
  if (!executeRequestDraftRef) {
    throw new Error('oh.sendRequest unavailable — request executor not wired');
  }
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
  const result = await executeRequestDraftRef(request);
  return {
    status: result.status,
    statusText: result.statusText,
    url: result.url,
    headers: result.headers,
    body: result.body,
    ...(result.bodyEncoding ? { bodyEncoding: result.bodyEncoding } : {}),
    durationMs: result.durationMs,
  };
}
