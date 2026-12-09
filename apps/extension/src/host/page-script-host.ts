/**
 * Page-realm script host — the workbench page's own script runtime
 * for the sessions that execute IN this page (WebSocket today, MQTT
 * with its slice). The service worker's offscreen host serves the HTTP
 * pair alone; a session's hooks fire per frame under an open socket
 * that lives in the page, so the rooms live beside it: the manifest's
 * `sandbox.html` (a unique opaque origin, the one place that may
 * compile the engine a script runs in — the same page the offscreen
 * document mounts) as a hidden frame of the workbench page, and inside
 * it a worker for each session that runs scripts, its one room on it
 * from the session's first hook to its end (`@openheaders/script-room`).
 * Which thread a hook gets and the end behind its deadline are decided
 * here, on the page; which run a call belongs to, and under which
 * terms, behind the ledger every host's rooms stand behind
 * (`createRoomScriptRuns`).
 *
 * The `oh.*` host RPCs answer off the RENDERER, the scope the editor
 * publishes at Connect ({@link setPageScriptScope} — the resolution
 * factory's twin): `variables.get` and `vault.get` through the
 * EXECUTION's variable scope the ledger hands in — the session's
 * retained resolution, the renderer closure the executor rides, with
 * its secret-manager pre-pass (a hook dispatched without one reads the
 * published scope's resolver); `variables.set` through the
 * workspace-variables write client (HLC-stamped, synced, in the
 * Activity Feed like any renderer write), the written row then taken
 * by the scope so the hook's next read resolves with it; a `vault.get`
 * ref no entry
 * answers reads as an OAuth 2.0 credentialRef off the workspace's
 * token store the page's auth chain reads (the bundle's access token —
 * the SW host's rule); `sendRequest` through the bridge to the SW's own
 * Send pipeline, and
 * `session.send` / `session.publish` into the page-local active-session
 * registries as SCRIPT-origin writes (captured like any ↑ frame, never
 * re-entering Before send / Before publish). `oh.require` reads the
 * workspace's Package Library off the same scope.
 *
 * A refusal this host MEANS — no scope published, an empty name, no
 * workspace to write to, a write the workspace rejected — is thrown in
 * here as the servicings' one refusal (`ScriptHostRefusal`) and
 * answered in its own words, which the script reads. Anything else
 * thrown under a call is an accident and is let through as it was
 * thrown: what a script reads of it is the rooms' rule, their one fixed
 * sentence, and the detail goes to this page's log. A send the worker
 * answered as not sent is one
 * of those here: that answer carries the worker's own failures in its
 * words, so this host cannot tell a send that was refused from one
 * that broke.
 *
 * Firefox ships no sandbox page (no `sandbox` manifest key) and keeps
 * the HTTP posture: {@link getPageScriptHost} answers `null` there and
 * the session runs scriptless.
 */

import { hostBridge } from '@openheaders/core/bridge';
import { hostLogger as logger } from '@openheaders/core/logger';
import type {
  RequestSnapshot,
  ResponseSnapshot,
  ScriptHostRequest,
  ScriptHostResponse,
  ScriptPackageModule,
  ScriptVariableScope,
} from '@openheaders/core/scripts';
import type { Request, Variable, Vault } from '@openheaders/core/types';
import { generateUid } from '@openheaders/core/utils';
import { getTokenBundle } from '@openheaders/oracle/entity/oauth-token-store';
import { publishActiveMqttMessage, scriptPublishToWire } from '@openheaders/oracle/live/mqtt-exec/session-plane';
import type { SessionScriptHost } from '@openheaders/oracle/live/request-exec/script-hooks';
import { ScriptHostRefusal } from '@openheaders/oracle/live/script-host/refusal';
import { createRoomScriptRuns, type RoomScriptRuns } from '@openheaders/oracle/live/script-host/room-runs';
import { sendActiveWsSessionMessage } from '@openheaders/oracle/live/ws-exec/session-plane';
import { roomFrameLink } from '@openheaders/oracle-host-browser/live/room-frame-link';
import { frameThreads, runsAtOnce } from '@openheaders/script-room/browser/frame-threads';
import { ROOM_LIMITS } from '@openheaders/script-room/limits';
import { threadedRuns } from '@openheaders/script-room/threaded-runs';
import { applyWorkspaceVarSet } from '@openheaders/ui/shared/sync/workspace-variables-write-client';
import { manifestNamesScriptSandbox, SCRIPT_SANDBOX_PAGE } from '@/offscreen/script-sandbox-page';
import { getBrowserAPI } from '@/types/browser';

/** Activity-feed attribution for script-initiated writes. */
const PAGE_SCRIPT_HOST_SURFACE_ID = 'page-script-host';

const SCOPE = 'script-runtime';

/**
 * The renderer scope a session's hooks answer against — published by
 * the editor at Connect (the resolution factory's product), read by
 * the host at each `oh.*` call. One page, one active workspace: the
 * latest Connect's scope serves every open session.
 */
export interface PageScriptScope {
  workspaceId: string | null;
  /** The renderer resolver's read of one name — the full scope walk;
   *  `null` when nothing in scope defines it. */
  resolveVariable(name: string): string | null;
  /** The workspace's row of this name as the scope's resolver holds it
   *  — `variables.set` keeps an existing row's uid and type. */
  findWorkspaceVariable(name: string): Variable | undefined;
  /** Take a workspace variable a hook wrote into the scope's workspace
   *  layer: the next read resolves with it, the next write of the name
   *  finds its row. */
  takeWorkspaceVariable(variable: Variable): void;
  vault: Vault;
  /** The workspace's Package Library — `oh.require`'s modules. */
  packages: ScriptPackageModule[];
}

let scope: PageScriptScope | null = null;

export function setPageScriptScope(next: PageScriptScope): void {
  scope = next;
}

/** True where the manifest declares the sandbox page — Chromium. */
export function pageScriptHostAvailable(): boolean {
  return manifestNamesScriptSandbox(getBrowserAPI().runtime.getManifest());
}

// ── The `oh.*` host RPCs ──────────────────────────────────────────

function okReply(request: ScriptHostRequest, value: unknown): ScriptHostResponse {
  return { executionId: request.executionId, rpcId: request.rpcId, ok: true, value };
}

function errorReply(request: ScriptHostRequest, error: string): ScriptHostResponse {
  return { executionId: request.executionId, rpcId: request.rpcId, ok: false, error };
}

function requireScope(): PageScriptScope {
  if (scope === null) {
    throw new ScriptHostRefusal('the editor scope is not published — reopen the request and connect again');
  }
  return scope;
}

/**
 * Writes the workspace variable and answers the row as written. The
 * published scope is this page's copy of the workspace: it takes every
 * row written here, so a second write of a new name finds the first
 * one's row instead of minting another.
 */
async function writeWorkspaceVariable(name: string, value: string): Promise<Variable> {
  const trimmed = name.trim();
  if (!trimmed) throw new ScriptHostRefusal('oh.variables.set: empty variable name');
  const current = requireScope();
  if (current.workspaceId === null) throw new ScriptHostRefusal('oh.variables.set: no workspace to write to');
  const existing = current.findWorkspaceVariable(trimmed);
  const variable: Variable = {
    uid: existing?.uid ?? generateUid(),
    name: trimmed,
    value,
    type: existing?.type ?? 'default',
  };
  const result = await applyWorkspaceVarSet(
    { variable },
    { workspaceId: current.workspaceId, surfaceId: PAGE_SCRIPT_HOST_SURFACE_ID },
  );
  if (!result.ok) {
    const detail = result.reason === 'not-found' ? 'the workspace variables are not available' : result.message;
    throw new ScriptHostRefusal(`oh.variables.set: ${detail ?? 'the write was rejected'}`);
  }
  current.takeWorkspaceVariable(variable);
  return variable;
}

/** The execution's scope reads the name; a hook dispatched without one reads the published renderer scope. */
async function readScopedVariable(scope: ScriptVariableScope | null, name: string): Promise<string | null> {
  return scope !== null ? scope.readVariable(name) : requireScope().resolveVariable(name);
}

async function resolveVaultRef(ref: string, scope: ScriptVariableScope | null): Promise<string | null> {
  // A vault entry answers as `{{vault.ref}}` would on this session (a
  // string's literal, a TOTP entry's current code, a secret manager's
  // value); anything else is read as an OAuth 2.0 credentialRef whose
  // bundle surfaces its access token (the SW host's rule), off the
  // workspace's token store the page's own auth chain reads — no
  // workspace, no store.
  const entry = await readScopedVariable(scope, `vault.${ref}`);
  if (entry !== null) return entry;
  const current = requireScope();
  if (current.workspaceId === null) return null;
  const bundle = await getTokenBundle(ref, current.workspaceId);
  return bundle?.accessToken ?? null;
}

async function dispatchAdHocRequest(snapshot: RequestSnapshot): Promise<ResponseSnapshot> {
  const draft: Request = {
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
  const result = await hostBridge.call('executeRequest', { draft });
  if (!result.success || !result.snapshot) throw new Error(result.error ?? 'oh.sendRequest failed');
  const response = result.snapshot;
  return {
    status: response.status,
    statusText: response.statusText,
    url: response.url,
    headers: response.headers,
    body: response.body,
    ...(response.bodyEncoding ? { bodyEncoding: response.bodyEncoding } : {}),
    durationMs: response.durationMs,
  };
}

export async function handlePageScriptHostRequest(
  request: ScriptHostRequest,
  scope: ScriptVariableScope | null = null,
): Promise<ScriptHostResponse> {
  try {
    switch (request.op) {
      case 'variables.get':
        return okReply(request, await readScopedVariable(scope, request.name));
      case 'variables.set': {
        const written = await writeWorkspaceVariable(request.name, request.value);
        // The execution's own scope takes the row too; a hook dispatched
        // without one reads the published scope, which has it.
        scope?.takeWorkspaceVariable(written);
        return okReply(request, null);
      }
      case 'vault.get':
        return okReply(request, await resolveVaultRef(request.ref, scope));
      case 'sendRequest':
        return okReply(request, await dispatchAdHocRequest(request.request));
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
        return errorReply(unreachable as ScriptHostRequest, 'unknown host op');
      }
    }
  } catch (err) {
    if (!(err instanceof ScriptHostRefusal)) throw err;
    return errorReply(request, err.message);
  }
}

// ── The host ──────────────────────────────────────────────────────

let runs: RoomScriptRuns | null = null;

/** The page's runs in rooms, opened at the first hook: nothing is mounted for a page that runs no script. */
function pageRuns(): RoomScriptRuns {
  if (runs === null) {
    const frame = roomFrameLink({ src: getBrowserAPI().runtime.getURL(SCRIPT_SANDBOX_PAGE) });
    runs = createRoomScriptRuns({
      openRuns: (answer) =>
        threadedRuns(
          { answer, limits: ROOM_LIMITS, noteFault: (detail) => logger.warn(SCOPE, detail) },
          frameThreads(frame),
          runsAtOnce(),
        ),
      handleHostRequest: handlePageScriptHostRequest,
      listScriptPackages: () => scope?.packages ?? [],
    });
  }
  return runs;
}

/** The session script host the page's session executors inject —
 *  `null` where the page cannot mount the sandbox (Firefox). */
export function getPageScriptHost(): SessionScriptHost | null {
  if (!pageScriptHostAvailable()) return null;
  return {
    mode: 'safe',
    run: (input) =>
      pageRuns().runScript({
        kind: input.kind,
        source: input.source,
        sessionId: input.sessionId,
        hook: input.hook,
      }),
    endSession: (sessionId) => pageRuns().endSession(sessionId),
  };
}

/**
 * The script host of a session a workflow run opens in this page (the
 * workflow runs plan, The model — scripts on a run's session): the run's
 * tier, where the ledger refuses `oh.sendRequest` and `oh.variables.set`,
 * and each hook reads the scope its own session resolved under — the
 * run's environment and captures. `null` where the page cannot mount the
 * sandbox (Firefox).
 */
export function getPageRunScriptHost(): SessionScriptHost | null {
  if (!pageScriptHostAvailable()) return null;
  return {
    mode: 'safe',
    run: (input) =>
      pageRuns().runScript({
        kind: input.kind,
        source: input.source,
        sessionId: input.sessionId,
        hook: input.hook,
        hostContext: 'chain',
        scope: input.scope,
      }),
    endSession: (sessionId) => pageRuns().endSession(sessionId),
  };
}
