/**
 * Script sandboxing — shared types for pre-request + test scripts
 * (ARCHITECTURE §19). Platform-agnostic; the extension wraps these in
 * an offscreen-document sandbox, and the desktop app will wrap the
 * same types in a Worker when it lands.
 *
 * Design:
 *   • `ScriptExecutionRequest` + `ScriptExecutionResult` are the
 *     request/reply envelope for running ONE script — pure data, no
 *     code references, JSON-round-trippable so it can cross the
 *     SW ⇄ offscreen ⇄ iframe boundary via `postMessage`.
 *   • `oh.*` API calls from inside the sandbox are reflected back to
 *     the host as `ScriptHostRequest` messages; the host replies with
 *     `ScriptHostResponse`. The sandbox never touches storage or
 *     network directly.
 *   • `RequestSnapshot` / `ResponseSnapshot` are the mutable views of
 *     the request/response exposed to scripts. Pre-request scripts
 *     return a `RequestMutation` describing the diff; test scripts
 *     return assertion results.
 */

import type { HttpMethod, RequestBody, Variable } from '../types';
import type { SessionHookInput, SessionPublishMessage, SessionScriptMutation } from './session-hooks';
import type { HttpScriptKind, SessionScriptKind } from './slots';

// ── Kinds ──────────────────────────────────────────────────────────
// The vocabulary lives in `./slots` (kinds, storage paths, sibling
// files); the execution envelope below carries the kind as data.

export { SCRIPT_SANDBOX_DOCUMENT_CSP, scriptSandboxDocument } from './sandbox-document';
export type {
  GrpcCallShape,
  GrpcFrameSnapshot,
  GrpcHookInput,
  GrpcInvokeMutation,
  GrpcInvokeSnapshot,
  GrpcResponseSnapshot,
  MqttCloseSnapshot,
  MqttConnectMutation,
  MqttConnectSnapshot,
  MqttConnectSubscription,
  MqttConnectWill,
  MqttHookInput,
  MqttInboundMessageSnapshot,
  MqttOutboundMessageSnapshot,
  MqttPublishMutation,
  MqttScriptMessageProperties,
  MqttScriptPayloadFormat,
  MqttSessionQos,
  MutatingGrpcScriptKind,
  MutatingMqttScriptKind,
  MutatingWsScriptKind,
  SessionHeader,
  SessionHookInput,
  SessionParam,
  SessionPublishMessage,
  SessionScriptMutation,
  WsCloseSnapshot,
  WsConnectMutation,
  WsConnectSnapshot,
  WsHookInput,
  WsInboundMessageSnapshot,
  WsOutboundMessageSnapshot,
  WsSendMutation,
} from './session-hooks';
export type {
  GrpcScriptKind,
  HttpScriptKind,
  MqttScriptKind,
  ScriptKind,
  ScriptSlotCarrier,
  ScriptSlotPath,
  ScriptSlotRecord,
  SessionScriptKind,
  WsScriptKind,
} from './slots';
export {
  GRPC_SCRIPT_KINDS,
  HTTP_SCRIPT_KINDS,
  hasScriptSlots,
  isSessionScriptKind,
  MQTT_SCRIPT_KINDS,
  POST_RESPONSE_SCRIPT_FILE,
  PRE_REQUEST_SCRIPT_FILE,
  presentScriptSlots,
  readScriptSlot,
  SCRIPT_KINDS,
  SESSION_SCRIPT_KINDS,
  scriptKindOfFile,
  scriptSlotFile,
  scriptSlotPath,
  WS_SCRIPT_KINDS,
  withScriptSlot,
} from './slots';

// ── Request / response shapes the script sees ──────────────────────

/**
 * Lightweight view of the outgoing request the script can read in
 * pre-request mode and read-only inspect in test mode. Headers + params
 * are carried as ordered tuples to preserve the user's edit intent.
 *
 * `body` mirrors the persistence-layer `RequestBody` discriminated
 * union — same variants, same field names — so a pre-request script
 * can return `{ type: 'form', formParts: [...] }` and the host can
 * apply the mutation without re-shaping. File parts are surfaced by
 * their `FileRef` metadata only; raw bytes don't cross the sandbox
 * boundary (scripts can't read or modify the wire blobs).
 */
export type RequestSnapshotBody = RequestBody;

export interface RequestSnapshot {
  method: HttpMethod;
  url: string;
  headers: Array<{ key: string; value: string }>;
  params: Array<{ key: string; value: string }>;
  /**
   * The request's path parameters with their RESOLVED values — the
   * `/:name` segments were already substituted into `url` before the
   * script runs, so this list is read-only context, not a mutator:
   * a script that wants another path sets `url`.
   */
  pathParams: Array<{ key: string; value: string }>;
  body: RequestSnapshotBody;
}

/**
 * Read-only view of the response handed to test scripts. `body` is a
 * string — scripts parse JSON themselves (e.g. `JSON.parse(oh.response.body)`).
 */
export interface ResponseSnapshot {
  status: number;
  statusText: string;
  url: string;
  headers: Array<{ key: string; value: string }>;
  /** Response body. UTF-8 text verbatim; a binary payload arrives
   *  base64-encoded with `bodyEncoding` set — lossless either way. */
  body: string;
  /** Present (`'base64'`) when `body` carries base64-encoded wire bytes
   *  because the payload is not valid UTF-8 text. Absent = text.
   *  Scripts branch on this before parsing (a base64 `body` is never
   *  JSON) or decode it themselves (`atob`) when they want the bytes. */
  bodyEncoding?: 'base64';
  durationMs: number;
}

// ── What scripts return ────────────────────────────────────────────

/**
 * A single assertion the test script registered via `oh.test(...)`.
 * Ordered so UI can render them in call order. `passed: false` carries
 * a best-effort message; uncaught errors land as a failed assertion
 * with name {@link SCRIPT_ERROR_ASSERTION}.
 */
export const SCRIPT_ERROR_ASSERTION = 'script error';

export interface TestAssertion {
  name: string;
  passed: boolean;
  message?: string;
  durationMs?: number;
}

/**
 * Mutation diff a pre-request script produced. The host applies these
 * on top of the resolved request BEFORE the wire-level fetch.
 *
 * Absent keys mean "no change" — so a script that only tweaks one
 * header doesn't have to re-emit the whole request. This also keeps
 * the wire payload small when the script is a no-op.
 */
export interface RequestMutation {
  method?: HttpMethod;
  url?: string;
  /** Full replacement for the request's header list (post-resolution). */
  headers?: Array<{ key: string; value: string }>;
  /** Full replacement for the request's param list. */
  params?: Array<{ key: string; value: string }>;
  /** New body shape — same discriminated union as `RequestSnapshot.body`.
   *  Omit to leave the body untouched. */
  body?: RequestSnapshotBody;
}

/**
 * Log entry captured from `console.log/warn/error/info` inside the
 * sandbox. Serialized as stringified args so the log can cross the
 * postMessage boundary safely.
 */
export interface ScriptConsoleEntry {
  level: 'log' | 'warn' | 'error' | 'info' | 'debug';
  args: string[];
  /** Millis since script start (`performance.now()`-based). */
  timeMs: number;
}

// ── Outer envelopes ────────────────────────────────────────────────

/**
 * One workspace script package shipped alongside an execution so
 * `oh.require('<name>')` resolves synchronously inside the sandbox.
 * The module source assigns its public surface to `module.exports`;
 * packages cannot require other packages.
 */
export interface ScriptPackageModule {
  name: string;
  source: string;
}

/**
 * The scope one execution's `oh.variables.get` / `oh.vault.get` read —
 * the resolution the send itself rode: its collection, its environment,
 * the step captures, the TOTP codes, the live registry, the files and
 * the secret-manager entries it may ask for. The executor builds it
 * beside its resolver, the runner hands it to the host with the script,
 * and the host's `oh.*` servicing reads it under the execution's id;
 * it never crosses into the sandbox.
 */
export interface ScriptVariableScope {
  /** One reference as the request's own `{{ref}}` resolves it; `null`
   *  when no scope answers. */
  readVariable(reference: string): Promise<string | null>;
  /**
   * The host wrote this workspace variable for a script of the scope
   * (`oh.variables.set`): the scope's workspace layer takes the row, so
   * every later read resolves with it — under the usual order, a vault
   * entry, an environment's or a collection's variable of the same name
   * still answers first. Called once the write succeeded, never before.
   */
  takeWorkspaceVariable(variable: Variable): void;
}

/**
 * Where one execution stands — what every `oh.*` call of it that
 * reaches past the variable scope is held to: a write, a send of its
 * own, an OAuth token, a package. The gate that starts the run states
 * it from the send the script belongs to; it is kept host-side under
 * the execution's id and never crosses into the sandbox.
 */
export interface ScriptRunGround {
  /** The workspace the send ran in. */
  workspaceId: string;
  /** The person another host's send was run for; `null` where this
   *  host's own person asked, or nobody did (a schedule). */
  actsFor: string | null;
  /** That person sits on another device: no call of the run reads a
   *  vault entry of this host. Absent where the asker is on this one. */
  offDevice?: true;
}

/**
 * Host → sandbox: run this script — the envelope's shared half. The
 * family (HTTP or session) decides what the script sees; the union
 * below discriminates on `kind`.
 */
export interface ScriptExecutionBase {
  /** Correlation id for this execution (host-assigned). */
  executionId: string;
  source: string;
  /** Optional OAuth credentialRef the script may request via `oh.vault.get(ref)`. */
  credentialRef?: string;
  /** Hard timeout for this script (default: 5000 ms). */
  timeoutMs?: number;
  /** Workspace script packages available to `oh.require` (active workspace). */
  packages?: ScriptPackageModule[];
}

/**
 * An HTTP send's script — one-shot: the request the script may rewrite
 * (pre-request) and the response it tests (post-response). No session
 * context: every execution stands alone.
 */
export interface HttpScriptExecution extends ScriptExecutionBase {
  kind: HttpScriptKind;
  request: RequestSnapshot;
  response?: ResponseSnapshot;
}

/**
 * One hook call of a live session (a WebSocket, MQTT or gRPC session's
 * connect / send / message / close scripts). `sessionId` — the
 * session's send id — pins a runtime-side session context:
 * `oh.session`, one plain object every hook call of the session shares
 * (a counter across messages, a challenge kept from connect to the
 * first reply), and the compiled-hook cache, so a chatty session never
 * recompiles per event. Each call still runs in a fresh scope — only
 * `oh.session` carries state across. The host ends the context with a
 * `script.session-end` message when the session settles.
 */
export interface SessionScriptExecution extends ScriptExecutionBase {
  kind: SessionScriptKind;
  sessionId: string;
  /** The hook's input — what this call sees (see `./session-hooks`). */
  hook: SessionHookInput;
}

export type ScriptExecutionRequest = HttpScriptExecution | SessionScriptExecution;

export function isSessionScriptExecution(req: ScriptExecutionRequest): req is SessionScriptExecution {
  return 'hook' in req;
}

/**
 * Sandbox → host: result of running one script.
 *
 * `succeeded` is false when the script threw a synchronous error,
 * exceeded `timeoutMs`, or raised a syntax error. Even then,
 * `assertions` + `mutation` + `consoleLog` carry whatever the script
 * produced BEFORE the error — a test script that asserts twice and
 * then throws still surfaces both assertion outcomes.
 */
export interface ScriptExecutionResult {
  executionId: string;
  succeeded: boolean;
  error?: { name: string; message: string; stack?: string };
  /** An HTTP pre-request script's request diff. */
  mutation?: RequestMutation;
  /** A session hook's diff — a connect or send mutation under its tag
   *  (see `./session-hooks`); absent when the hook changed nothing. */
  sessionMutation?: SessionScriptMutation;
  assertions: TestAssertion[];
  consoleLog: ScriptConsoleEntry[];
  /** Wall-clock duration, ms. */
  durationMs: number;
}

// ── `oh.*` host RPC envelopes ─────────────────────────────────────

/**
 * API calls the sandbox reflects back to the host. Each `HostRequest`
 * is replied to with a matching `HostResponse` whose `rpcId` matches.
 *
 * Discriminated on `op` so TypeScript enforces exhaustive handling on
 * the host side.
 *
 * Supported ops (the `oh.*` surface):
 *   • `variables.get(name)`       → string | null
 *   • `variables.set(name, value)` → void (writes to the `workspace`
 *                                    scope by default — env / vault
 *                                    can't be mutated from scripts
 *                                    without explicit opt-in)
 *   • `vault.get(ref)`             → string | null (read-only per §18)
 *   • `sendRequest(request)`       → ResponseSnapshot
 *   • `session.send(...)`          → { success, error? } — a session
 *                                    hook writing into ITS open session
 *                                    (`oh.send` / `oh.sendBinary` /
 *                                    `oh.emit`), the rider's shape: the
 *                                    host routes it to the active-session
 *                                    registry under the session's id.
 *   • `session.publish(...)`       → { success, error? } — the MQTT
 *                                    twin (`oh.publish`): one PUBLISH
 *                                    into the hook's own session through
 *                                    the publish rider as a script-origin
 *                                    write.
 */
export type ScriptHostRequest =
  | {
      executionId: string;
      rpcId: string;
      op: 'variables.get';
      name: string;
    }
  | {
      executionId: string;
      rpcId: string;
      op: 'variables.set';
      name: string;
      value: string;
    }
  | {
      executionId: string;
      rpcId: string;
      op: 'vault.get';
      ref: string;
    }
  | {
      executionId: string;
      rpcId: string;
      op: 'sendRequest';
      request: RequestSnapshot;
    }
  | {
      executionId: string;
      rpcId: string;
      op: 'session.send';
      /** The session's send id — the active-session registry key. */
      sessionId: string;
      /** The message as the rider carries it: the text, a socketio
       *  event's arguments array, or a binary frame's byte spelling. */
      messageText: string;
      socketio?: { eventName: string; expectAck: boolean };
      binary?: { encoding: 'base64' | 'hex' };
    }
  | {
      executionId: string;
      rpcId: string;
      op: 'session.publish';
      /** The session's send id — the active-session registry key. */
      sessionId: string;
      message: SessionPublishMessage;
    };

/** The `session.send` / `session.publish` op's reply value — the
 *  rider's own answer. */
export interface SessionSendResult {
  success: boolean;
  error?: string;
}

/**
 * Reply envelope for `ScriptHostRequest`. `value` is the op-specific
 * result; `error` is set when the host refused / failed. Exactly one
 * of the two is set.
 */
export type ScriptHostResponse =
  | { executionId: string; rpcId: string; ok: true; value: unknown }
  | { executionId: string; rpcId: string; ok: false; error: string };

// ── postMessage wire envelopes ─────────────────────────────────────

/**
 * The messages a broker and a script runtime exchange, whatever the
 * transport (an offscreen iframe, a hidden window, a utility
 * process). Tagging them explicitly stops mis-routing when
 * multiple scripts run concurrently. Down (broker → runtime):
 * `script.execute`, `script.host-response`, `script.session-end`. Up
 * (runtime → broker): `sandbox.ready`, `script.result`,
 * `script.host-request`. The two sets are disjoint, so a transport
 * that echoes its own posts is safe.
 */
export type ScriptWireMessage =
  | { type: 'sandbox.ready' }
  | { type: 'script.execute'; request: ScriptExecutionRequest }
  | { type: 'script.result'; result: ScriptExecutionResult }
  | { type: 'script.host-request'; request: ScriptHostRequest }
  | { type: 'script.host-response'; response: ScriptHostResponse }
  | { type: 'script.session-end'; sessionId: string };

// ── Execution modes ────────────────────────────────────────────────

/**
 * The trust posture a host runs a scripted send under. `'safe'` is the
 * default everywhere: scripts execute in a real sandbox with the
 * brokered `oh.*` surface only — no filesystem, no process access, no
 * module loader. `'developer'` is an explicit per-workspace opt-in for
 * a full-runtime worker (a later host capability); the setting is
 * host-local by design so a synced workspace can never carry Developer
 * mode onto another device, and peer-forwarded sends never ride it.
 */
export type ScriptExecutionMode = 'safe' | 'developer';

export const DEFAULT_SCRIPT_EXECUTION_MODE: ScriptExecutionMode = 'safe';

/**
 * Resolve a workspace's script execution mode from the host-local
 * per-workspace map (`OH.scriptExecutionModes`). Absent map, absent
 * entry, or an unrecognized value all read as the safe default.
 */
export function readScriptExecutionMode(
  modes: Record<string, unknown> | null | undefined,
  workspaceId: string | null | undefined,
): ScriptExecutionMode {
  if (!modes || !workspaceId) return DEFAULT_SCRIPT_EXECUTION_MODE;
  const value = modes[workspaceId];
  return value === 'developer' ? 'developer' : DEFAULT_SCRIPT_EXECUTION_MODE;
}

/** Default timeout when `ScriptExecutionRequest.timeoutMs` is omitted. */
export const DEFAULT_SCRIPT_TIMEOUT_MS = 5000;

/** Hard upper bound — protects the SW from a runaway script even if
 *  the caller asks for more. */
export const MAX_SCRIPT_TIMEOUT_MS = 30000;

export function clampScriptTimeoutMs(requested: number | undefined): number {
  if (typeof requested !== 'number' || !Number.isFinite(requested) || requested <= 0) {
    return DEFAULT_SCRIPT_TIMEOUT_MS;
  }
  return Math.min(requested, MAX_SCRIPT_TIMEOUT_MS);
}
