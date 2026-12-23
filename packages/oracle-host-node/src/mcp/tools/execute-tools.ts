/**
 * Execute-tier MCP tools — Phase 3 of the catalog. These are the tools
 * that produce real network egress from the user's machine, so they sit
 * behind the separate `execute` opt-in (`mcp.allowExecute`).
 *
 * The tools are façades over the C1 resolve→execute core the live
 * runner uses — no parallel data path:
 *
 *   - `requests_send` runs one saved request through `runStepRequest`
 *     (full scope-chain resolution, TOTP cooldown gate, OAuth refresh
 *     via the host transport's seam) over the host transport, one call
 *     in flight per origin. No window per minute: a first attempt is
 *     never capped. Once a 429 or a 503 asks for a wait, the same
 *     request is refused before the wire until that time — the tool has
 *     no way to lift it (the workflow runs plan, Decisions log, S48).
 *   - `workflows_run` fires the host's chain runner — the same gated
 *     run a cadence tick performs, including the atomic cache commit
 *     and publish-on-run for exposed live variables — then reads the
 *     committed cache row back for the per-step outcomes. A workflow
 *     whose row holds a server's wait still ahead is not run.
 *   - `requests_authorize` acquires an OAuth 2.0 token for a saved
 *     request's oauth2 config without a browser on THIS host — the
 *     grants that need none run now (client credentials, password,
 *     JWT bearer), the device grant (RFC 8628) starts and answers the
 *     user code + verification URL while the host polls, and the
 *     authorization code grant is refused with the fix. The token
 *     itself never rides the payload — `requests_send` attaches it.
 *     `requests_authorize_status` reads the device flow's state and
 *     the stored token's facts (the CLI's poll).
 *
 * The workflow runner is injected by the host shell (the desktop
 * passes its `runDesktopWorkflowRefresh`) so the cache-commit +
 * failure-classification discipline stays owned by the one module
 * that already implements it for the scheduler.
 */

import {
  keptServerWaitUntil,
  type RunExecutedOn,
  serverWaitLeft,
  serverWaitRefusal,
  serverWaitUntil,
} from '@openheaders/core/live';
import type { OAuth2DeviceState, OAuth2TokenBundle } from '@openheaders/core/oauth';
import type { LiveWorkflow, OAuth2Auth, Request } from '@openheaders/core/types';
import { getTokenBundle } from '@openheaders/oracle/entity/oauth-token-store';
import { getWorkflowRunCache } from '@openheaders/oracle/live/live-cache-store';
import { resolveRequestAuth } from '@openheaders/oracle/live/request-exec/ancestor-chain';
import { getDeviceFlowState, startDeviceFlow } from '@openheaders/oracle/live/request-exec/oauth-device';
import { OAuth2FlowError } from '@openheaders/oracle/live/request-exec/oauth-exchange';
import {
  performClientCredentialsFlow,
  performJwtBearerFlow,
  performPasswordCredentialsFlow,
} from '@openheaders/oracle/live/request-exec/oauth-flows';
import { buildRefreshOAuthHook } from '@openheaders/oracle/live/request-exec/oauth-refresh';
import { withRefreshRateLimit } from '@openheaders/oracle/live/request-exec/rate-limiter';
import { runStepRequest } from '@openheaders/oracle/live/request-exec/run-step-request';
import type { RequestTransport } from '@openheaders/oracle/live/request-exec/transport';
import { snapshotLiveVariablePostStates } from '@openheaders/oracle/sync/service';
import { type McpToolDefinition, McpToolInputError } from '../registry';
import { GETS_A_TOKEN, READS_THE_WORKSPACE, RUNS_A_WORKFLOW, SENDS_FROM_THIS_HOST } from '../tool-asks';
import {
  findRequest,
  findWorkflow,
  personActedFor,
  requireStringArg,
  requireWorkspace,
  resolveEnvironmentArg,
  resolveWorkspaceIdArg,
  WORKSPACE_ID_PROPERTY,
} from './common';

/**
 * Cap on the response-body text returned to the MCP client. The
 * transport already streams + caps at its own byte ceiling; this is
 * the tighter agent-facing bound so one large body can't flood a
 * client context window. Truncation is always flagged, never silent.
 */
const MCP_BODY_CAP_CHARS = 100_000;

export const ENVIRONMENT_ID_PROPERTY = {
  environmentId: {
    type: 'string',
    description:
      'Environment to resolve variables under (see environments_list). Omit to use the active environment ' +
      'of the active workspace; background workspaces default to no environment.',
  },
} as const;

/** Arguments the injected workflow runner receives — one workflow run
 *  against one environment, the chain scheduler's fire shape, saying
 *  what started it. */
export interface McpWorkflowRunArgs {
  workspaceId: string;
  workflow: LiveWorkflow;
  /** `null` = "No environment". */
  environmentId: string | null;
  trigger: 'agent';
  /** Aborts when the caller goes away: the run is stopped as a person stops one. */
  cancel?: AbortSignal;
}

/** Outcome contract of the injected runner. Mirrors the desktop chain
 *  runner's result: failure is a value (already committed to the live
 *  cache by the runner), not an exception. A run stopped while it went
 *  is a third value: it wrote nothing. `stepExecutedOn` names
 *  the host that answered a step in this host's place, by step id —
 *  present only where one did. */
export type McpWorkflowRunOutcome =
  | { ok: true; skippedStepIds: readonly string[]; stepExecutedOn?: Readonly<Record<string, RunExecutedOn>> }
  | {
      ok: false;
      failedStepId: string;
      failedPhase: string;
      message: string;
      stepExecutedOn?: Readonly<Record<string, RunExecutedOn>>;
    }
  | { ok: false; stopped: true; stoppedStepId: string | null };

/** What a stopped run's report says at its head, whoever stopped it (the workflow runs plan, Decisions log, S82). */
export function workflowStoppedMessage(stoppedStepId: string | null): string {
  const where = stoppedStepId === null ? 'between two steps' : `at step ${stoppedStepId}`;
  return `The run was stopped ${where}. Nothing was written.`;
}

export interface McpExecuteToolDeps {
  /** Host network capability for `requests_send`. */
  transport: RequestTransport;
  /** Host chain runner for `workflows_run` (run + cache commit + publish-on-run). */
  runWorkflow: (args: McpWorkflowRunArgs) => Promise<McpWorkflowRunOutcome>;
}

/** The request's effective oauth2 config (its own or the inherited
 *  pool entry), or the agent-readable refusal. */
function requireOAuth2Auth(workspaceId: string, request: Request): OAuth2Auth {
  const { auth } = resolveRequestAuth(request, workspaceId);
  if (auth.type !== 'oauth2') {
    throw new McpToolInputError(
      `request '${request.name}' uses ${auth.type} auth — requests_authorize acquires OAuth 2.0 tokens only`,
    );
  }
  return auth;
}

/** The stored token's facts — never the token itself. */
function tokenFacts(bundle: OAuth2TokenBundle | null) {
  if (bundle === null) return null;
  return {
    tokenType: bundle.tokenType,
    issuedAt: bundle.issuedAt,
    expiresAt: bundle.expiresAt,
    scope: bundle.scope,
    hasRefreshToken: bundle.refreshToken !== undefined,
    // A DPoP-bound token names the thumbprint of the key it is bound
    // to (RFC 9449 §6 `jkt`) — public by construction, never the key.
    ...(bundle.dpop !== undefined ? { dpopKeyThumbprint: bundle.dpop.jkt } : {}),
  };
}

const NEEDS_BROWSER =
  'the authorization code grant needs a browser on the host running the app — run Get new access token from the ' +
  'desktop app or the extension, or switch the request to the device code grant';

/**
 * The server's wait a workflow's cache row still holds, and what an
 * agent's run is refused with while it runs; `null` where none is ahead.
 * A person's Run never reads it.
 */
export async function workflowServerWait(
  workflowUid: string,
  environmentId: string | null,
  workspaceId: string,
): Promise<{ until: number; message: string } | null> {
  const row = await getWorkflowRunCache(workflowUid, environmentId, workspaceId);
  const until = row?.serverWaitUntil;
  const now = Date.now();
  if (until === undefined || until <= now) return null;
  return { until, message: serverWaitLeft('workflow', until - now) };
}

export function createExecuteToolDefinitions(deps: McpExecuteToolDeps): McpToolDefinition[] {
  /**
   * The time a server asked each request to stay away until, by
   * workspace, request and environment. This host's, in memory: a
   * restart forgets it, and the server says it again.
   */
  const requestWaits = new Map<string, number>();

  const workspaceScoped: Pick<McpToolDefinition, 'tier' | 'resolveWorkspaceId'> = {
    tier: 'execute',
    // Arg-or-active — the same resolution the handler's `requireWorkspace`
    // applies, so the gate always sees the workspace the run targets.
    resolveWorkspaceId: resolveWorkspaceIdArg,
  };

  return [
    {
      name: 'requests_send',
      title: 'Send API request',
      description:
        "Execute a saved API request from the user's machine. Every {{variable}} is resolved through the " +
        'full scope chain (vault > environment > collection > workspace, plus {{live.*}}), auth is applied, ' +
        'and the request goes out over the network. Returns status, headers, body, and timing; bodies over ' +
        '100,000 characters are truncated with bodyTruncated: true. A variable no scope defines is sent as ' +
        'written (the literal {{name}}) and listed in sentAsWritten with the fix; a secret manager that ' +
        'cannot answer refuses the send before the wire (the error names the fix). A 429 or 503 whose ' +
        'Retry-After asks for a wait is answered with serverWait and serverWaitUntil; until that time (at ' +
        'most an hour) the same request under the same environment is not sent again — the call answers ' +
        'sent: false, refused: true and the time left. Nothing lifts it: wait, then send again.',
      inputSchema: {
        type: 'object',
        properties: {
          uid: { type: 'string', description: 'Request uid from requests_list.' },
          ...ENVIRONMENT_ID_PROPERTY,
          ...WORKSPACE_ID_PROPERTY,
        },
        required: ['uid'],
        additionalProperties: false,
      },
      ...workspaceScoped,
      asks: SENDS_FROM_THIS_HOST,
      handler: async (args) => {
        const workspaceId = requireWorkspace(args);
        const request = findRequest(workspaceId, requireStringArg(args, 'uid'));
        const environmentId = resolveEnvironmentArg(workspaceId, args);
        const requestRow = { uid: request.uid, name: request.name, method: request.method, url: request.url };
        const waitKey = `${workspaceId}:${request.uid}:${environmentId ?? ''}`;
        const heldUntil = requestWaits.get(waitKey);
        const askedAt = Date.now();
        if (heldUntil !== undefined && heldUntil > askedAt) {
          return {
            workspaceId,
            request: requestRow,
            environmentId,
            sent: false,
            refused: true,
            error: serverWaitLeft('request', heldUntil - askedAt),
            serverWaitUntil: heldUntil,
          };
        }
        const snapshot = await withRefreshRateLimit(
          request.url,
          () =>
            runStepRequest(request, {
              workspaceId,
              environmentId,
              transport: deps.transport,
              refreshOAuth: buildRefreshOAuthHook(workspaceId, deps.transport),
            }),
          // The minute window never counts it; one call in flight per origin holds.
          { uncounted: true },
        );
        if (snapshot.error != null) {
          return { workspaceId, request: requestRow, environmentId, sent: false, error: snapshot.error };
        }
        // The server's latest word: an answer that asks for a wait keeps it, any other clears it.
        const answeredAt = Date.now();
        const asked = serverWaitUntil(snapshot, () => answeredAt);
        const waitUntil = keptServerWaitUntil(asked ?? undefined, answeredAt);
        if (waitUntil === undefined) requestWaits.delete(waitKey);
        else requestWaits.set(waitKey, waitUntil);
        const overCap = snapshot.body.length > MCP_BODY_CAP_CHARS;
        return {
          workspaceId,
          request: requestRow,
          environmentId,
          sent: true,
          ...(asked !== null && waitUntil !== undefined
            ? { serverWait: serverWaitRefusal(asked - answeredAt), serverWaitUntil: waitUntil }
            : {}),
          ...(snapshot.sentAsWritten !== undefined ? { sentAsWritten: snapshot.sentAsWritten } : {}),
          ...(snapshot.heldBack !== undefined ? { heldBack: snapshot.heldBack } : {}),
          response: {
            status: snapshot.status,
            statusText: snapshot.statusText,
            url: snapshot.url,
            ...(snapshot.httpVersion !== undefined ? { httpVersion: snapshot.httpVersion } : {}),
            headers: snapshot.headers,
            body: overCap ? snapshot.body.slice(0, MCP_BODY_CAP_CHARS) : snapshot.body,
            bodyTruncated: snapshot.bodyTruncated || overCap,
            bodyBytes: snapshot.bodyBytes,
            durationMs: snapshot.durationMs,
          },
        };
      },
    },
    {
      name: 'requests_authorize',
      title: 'Authorize API request (OAuth 2.0)',
      description:
        "Acquire an OAuth 2.0 token for a saved request's oauth2 auth without a browser on this host. Client " +
        'credentials, password and JWT bearer grants exchange now (outcome "granted"). The device code grant ' +
        '(RFC 8628) starts and answers outcome "pending" with the user code and verification URL the user ' +
        'approves on any device; the host keeps polling — check requests_authorize_status until it is granted. ' +
        'The authorization code grant needs a browser and is refused (outcome "refused"). The token never ' +
        'rides the payload; requests_send attaches it.',
      inputSchema: {
        type: 'object',
        properties: {
          uid: { type: 'string', description: 'Request uid from requests_list.' },
          ...WORKSPACE_ID_PROPERTY,
        },
        required: ['uid'],
        additionalProperties: false,
      },
      ...workspaceScoped,
      asks: GETS_A_TOKEN,
      handler: async (args, ctx) => {
        const workspaceId = requireWorkspace(args);
        const request = findRequest(workspaceId, requireStringArg(args, 'uid'));
        const auth = requireOAuth2Auth(workspaceId, request);
        const base = {
          workspaceId,
          request: { uid: request.uid, name: request.name },
          credentialRef: auth.credentialRef,
          flow: auth.flow,
        };
        try {
          switch (auth.flow) {
            case 'device-code': {
              const state = await startDeviceFlow(auth, workspaceId, deps.transport, await personActedFor(ctx));
              return { ...base, outcome: 'pending', state };
            }
            case 'client-credentials':
            case 'password-credentials':
            case 'jwt-bearer': {
              const by = await personActedFor(ctx);
              const bundle =
                auth.flow === 'client-credentials'
                  ? await performClientCredentialsFlow(auth, workspaceId, deps.transport, by)
                  : auth.flow === 'password-credentials'
                    ? await performPasswordCredentialsFlow(auth, workspaceId, deps.transport, by)
                    : await performJwtBearerFlow(auth, workspaceId, deps.transport, by);
              return { ...base, outcome: 'granted', token: tokenFacts(bundle) };
            }
            default:
              return { ...base, outcome: 'refused', error: NEEDS_BROWSER };
          }
        } catch (err) {
          if (err instanceof OAuth2FlowError)
            return { ...base, outcome: 'refused', error: `${err.step}: ${err.message}` };
          throw err;
        }
      },
    },
    {
      name: 'requests_authorize_status',
      title: 'OAuth 2.0 authorization status',
      description:
        "The state of a saved request's OAuth 2.0 credential on this host: the device authorization flow's " +
        'state when one was started (pending with the user code and verification URL, granted, denied, expired, ' +
        "failed) and the stored token's facts (type, expiry, scope, whether a refresh token is held, the DPoP key " +
        'thumbprint when the token is bound) — never ' +
        'the token itself. Poll it after requests_authorize answers "pending".',
      inputSchema: {
        type: 'object',
        properties: {
          uid: { type: 'string', description: 'Request uid from requests_list.' },
          ...WORKSPACE_ID_PROPERTY,
        },
        required: ['uid'],
        additionalProperties: false,
      },
      tier: 'read',
      asks: READS_THE_WORKSPACE,
      resolveWorkspaceId: resolveWorkspaceIdArg,
      handler: async (args) => {
        const workspaceId = requireWorkspace(args);
        const request = findRequest(workspaceId, requireStringArg(args, 'uid'));
        const auth = requireOAuth2Auth(workspaceId, request);
        const state: OAuth2DeviceState | null = getDeviceFlowState(auth.credentialRef, workspaceId);
        return {
          workspaceId,
          request: { uid: request.uid, name: request.name },
          credentialRef: auth.credentialRef,
          flow: auth.flow,
          state,
          token: tokenFacts(await getTokenBundle(auth.credentialRef, workspaceId)),
        };
      },
    },
    {
      name: 'workflows_run',
      title: 'Run live workflow',
      description:
        'Run a live workflow once, now — the same chained execution a scheduled refresh performs: steps ' +
        'run in dependency order, captures extract from each response, and on success ALL captures commit ' +
        'atomically to the live cache, bringing exposed {{live.*}} variables live (publish-on-run). ' +
        'Returns per-step captures and the live variables they feed; on failure, the failing step and ' +
        'phase. Drafts can be run explicitly, but only published workflows resolve {{live.*}} references. ' +
        'A step whose request this device has not trusted yet (it arrived by an import, a join or a tool, ' +
        "and nobody at the device trusted it) is sent without its scripts and without the device's " +
        'secrets; where it went without either, the run fails at that step with failedPhase held and what ' +
        'it went without in message, the step is not sent again and no capture is written — trust the ' +
        'request in the app, then run again. ' +
        'A failure on a 429 or 503 whose Retry-After asks for a wait is answered with serverWaitUntil; ' +
        'until that time (at most an hour) the workflow is not run again under that environment — the ' +
        'call answers ok: false, refused: true and the time left. Nothing lifts it: wait, then run again. ' +
        'The run can be stopped while it goes, by a person in the app or by workflows_stop: the call then ' +
        'answers ok: false, stopped: true and stoppedStepId, and nothing was written. A call whose caller ' +
        'goes away while the run goes — its connection closes — is stopped the same way: nothing is written.',
      inputSchema: {
        type: 'object',
        properties: {
          uid: { type: 'string', description: 'Workflow uid from workflows_list.' },
          ...ENVIRONMENT_ID_PROPERTY,
          ...WORKSPACE_ID_PROPERTY,
        },
        required: ['uid'],
        additionalProperties: false,
      },
      ...workspaceScoped,
      asks: RUNS_A_WORKFLOW,
      handler: async (args, ctx) => {
        const workspaceId = requireWorkspace(args);
        const workflow = findWorkflow(workspaceId, requireStringArg(args, 'uid'));
        const environmentId = resolveEnvironmentArg(workspaceId, args);
        const held = await workflowServerWait(workflow.uid, environmentId, workspaceId);
        if (held !== null) {
          return {
            workspaceId,
            workflowUid: workflow.uid,
            environmentId,
            ok: false,
            refused: true,
            message: held.message,
            serverWaitUntil: held.until,
          };
        }
        const outcome = await deps.runWorkflow({
          workspaceId,
          workflow,
          environmentId,
          trigger: 'agent',
          ...(ctx.signal !== undefined ? { cancel: ctx.signal } : {}),
        });
        if ('stopped' in outcome) {
          return {
            workspaceId,
            workflowUid: workflow.uid,
            environmentId,
            ok: false,
            stopped: true,
            stoppedStepId: outcome.stoppedStepId,
            message: workflowStoppedMessage(outcome.stoppedStepId),
          };
        }
        if (!outcome.ok) {
          const asked = await workflowServerWait(workflow.uid, environmentId, workspaceId);
          return {
            workspaceId,
            workflowUid: workflow.uid,
            environmentId,
            ok: false,
            failedStepId: outcome.failedStepId,
            failedPhase: outcome.failedPhase,
            message: outcome.message,
            ...(asked !== null ? { serverWaitUntil: asked.until } : {}),
          };
        }
        // The runner committed the captures atomically before returning
        // — read the cache row back as the authoritative run record.
        const cache = await getWorkflowRunCache(workflow.uid, environmentId, workspaceId);
        const liveVariables = snapshotLiveVariablePostStates(workspaceId)
          .map((ps) => ps.liveVariable)
          .filter((lv) => lv.workflowUid === workflow.uid)
          .map((lv) => ({
            name: lv.name,
            reference: `{{live.${lv.name}}}`,
            published: lv.published === true,
            value: cache?.stepCaptures[lv.stepId]?.[lv.captureName],
          }));
        return {
          workspaceId,
          workflowUid: workflow.uid,
          environmentId,
          ok: true,
          skippedStepIds: outcome.skippedStepIds,
          extractedAt: cache?.extractedAt ?? null,
          expiresAt: cache?.expiresAt ?? null,
          stepCaptures: cache?.stepCaptures ?? {},
          liveVariables,
        };
      },
    },
  ];
}
