/**
 * Offscreen host — SW-side owner of the single offscreen document, and
 * of the `oh.*` surface of the scripts a send runs (ARCHITECTURE §19).
 * One doc for the whole extension; the sandboxed frame inside it holds
 * the rooms' workers.
 *
 * A script runs in a room: an engine of its own, on a worker inside
 * the document's sandboxed frame (`@openheaders/script-room`). The SW
 * hands a run to the document and waits for its result
 * (`./offscreen-room-runs`); which run it is, under which terms and
 * what answers its calls is said here, behind the ledger every host's
 * rooms stand behind (`createRoomScriptRuns`).
 *
 * Lifecycle:
 *   • Created on the first run or wire fetch via
 *     `chrome.offscreen.createDocument`. Idempotent — concurrent
 *     callers share the same spawn promise.
 *   • An idle timer closes the doc {@link IDLE_CLOSE_MS} after the
 *     last thing asked of it is answered, and every worker with it.
 *     Re-spawns on next call.
 *   • If the doc is already alive but the next call lands during a
 *     spawn race, we queue on the creation promise and proceed.
 *
 * Security posture:
 *   • Scripts never touch storage or chrome.* directly — every
 *     side-effecting `oh.*` call crosses the SW via a typed host RPC.
 *   • `oh.variables.get` / `oh.vault.get` answer off the EXECUTION's
 *     variable scope — the resolution the send itself rode (the
 *     oracle's `script-scope.ts`), kept in the ledger under the
 *     execution id; a run dispatched without one answers off the ACTIVE
 *     workspace's mirrors. Scripts can't reach into another workspace's
 *     vault or variables either way; a write lands on the active
 *     workspace, and the execution's scope takes the written row so the
 *     script's next read resolves with it.
 *   • A call is answered only for a run this host started and has not
 *     seen settle: the id on a call is the room's word.
 *   • The sandbox page is a manifest-declared sandboxed origin (see
 *     `manifests/chrome/manifest.json` > `sandbox.pages`), the one
 *     place that may compile the engine, and its own policy refuses
 *     run-time code.
 *
 * Firefox has no `chrome.offscreen` API; callers gate on
 * {@link isOffscreenSupported} and surface the limitation per-rule in
 * the UI.
 */

import type {
  RequestSnapshot,
  ResponseSnapshot,
  ScriptExecutionResult,
  ScriptHostRequest,
  ScriptHostResponse,
  ScriptVariableScope,
} from '@openheaders/core/scripts';
import type { RunHttpScriptOptions } from '@openheaders/core/scripts/broker';
import type { Request, Variable } from '@openheaders/core/types';
import { generateUid } from '@openheaders/core/utils';
import { logger } from '@utils/logger';
import type { RunInRoomMessage } from '@/shared/script-rooms-wire';
import type { WireFetchResult, WirePlan } from '@/shared/wire-fetch/plan';
import { recordLog } from './observability-log';
import { offscreenRoomRuns } from './offscreen-room-runs';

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
import { createRoomScriptRuns, type RoomAnswerer } from '@openheaders/oracle/live/script-host/room-runs';
import { getOracleForCurrentWorkspace, nextSwMutatorContext } from '@openheaders/oracle/sync/service/accessors';

const OFFSCREEN_URL = 'offscreen.html';
const IDLE_CLOSE_MS = 30_000;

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

// ── Runs ──────────────────────────────────────────────────────────

/** Asks the offscreen document one thing: it is opened for the ask, and kept open until it is answered. */
async function askOffscreenDocument(message: RunInRoomMessage): Promise<unknown> {
  await ensureOffscreen();
  if (idleTimer) {
    clearTimeout(idleTimer);
    idleTimer = null;
  }
  inFlight += 1;
  try {
    return await chrome.runtime.sendMessage(message);
  } finally {
    inFlight -= 1;
    if (inFlight <= 0) scheduleIdleClose();
  }
}

/** A fault on the host's side of a room's wall, in this host's log. No word of it is in a result. */
export function noteRoomFault(detail: string): void {
  recordLog({ subsystem: 'scripts', op: 'execute', level: 'error', message: detail, context: {} });
}

/** What answers the calls of the runs out in the document's rooms, handed over as the runs are opened. */
let answerCall: RoomAnswerer | null = null;

const scripts = createRoomScriptRuns({
  openRuns(answer) {
    answerCall = answer;
    return offscreenRoomRuns({
      askDocument: askOffscreenDocument,
      noteFault: noteRoomFault,
      closeDocument: () => void teardown('shutdown'),
    });
  },
  handleHostRequest: handleScriptHostRequest,
});

/**
 * Runs one script of a send, in a room of its own. The SW runs the HTTP
 * pair alone — the workbench page's sessions (WebSocket, MQTT) run
 * their hooks in the page's own rooms. Whatever happened is a result.
 */
export function runScript(opts: RunHttpScriptOptions): Promise<ScriptExecutionResult> {
  return scripts.runScript(opts);
}

/**
 * Answers one `oh.*` call a run in the document's rooms made — wired by
 * `message-handler`, where `{ target: 'background', type:
 * 'script.host-request' }` lands. A call under a run this host is not
 * running, and a write or a send from a workflow's run, is refused in
 * the ledger's words; an admitted call goes to the servicing below. An
 * accident under it is thrown, after the host's log was told: the door
 * answers that call with no answer, and the script reads the room's one
 * sentence.
 */
export async function answerRoomCall(request: ScriptHostRequest): Promise<ScriptHostResponse> {
  if (answerCall === null) throw new Error('the script runs of this host are not open');
  return answerCall(request);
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

// ── Host RPC (oh.variables / oh.vault / oh.sendRequest) ───────────

/**
 * The SW's `oh.*` servicing: answers one admitted call of a run under
 * the variable scope its send resolved with (`null` for a run
 * dispatched without one).
 *
 * A refusal this host MEANS — an empty name, no sync service, a write
 * the oracle rejected, a session op — is answered in its own words,
 * which the script reads. Anything else thrown under a call is an
 * accident and is let through as it was thrown: what a script reads of
 * it is the rooms' rule, their one fixed sentence.
 */
export async function handleScriptHostRequest(
  request: ScriptHostRequest,
  scope: ScriptVariableScope | null,
): Promise<ScriptHostResponse> {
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
  const result = await oracle.apply(batch, 'host');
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
