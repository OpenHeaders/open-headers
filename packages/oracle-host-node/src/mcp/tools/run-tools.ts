/**
 * Runner MCP tool — the daemon face of the standalone-runner surface
 * (`oh run collection|folder|workflow`). One execute-tier tool,
 * `runs_execute`: resolve the target, run it headless on this host,
 * and return ONE structured run report whose `items` array is the
 * ordered event list — the CLI formats the reporters (human / JSON /
 * JUnit) from it and never grows a private protocol.
 *
 * The execution capabilities are injected by the host shell, mirroring
 * `execute-tools`: `runSuite` is the suite loop (transport + script
 * capability live host-side), `runWorkflow` the same chain runner
 * `workflows_run` uses — a workflow run through this tool IS a normal
 * run (atomic cache commit, publish-on-run), reshaped as report items.
 */

import {
  HELD_STEP_PHASE,
  isKnownStep,
  isSessionStep,
  type RunExecutedOn,
  UNKNOWN_STEP_PHASE,
  unknownStepMessage,
} from '@openheaders/core/live';
import type { LiveWorkflow, Request, SessionWorkflowStep } from '@openheaders/core/types';
import { getWorkflowRunCache } from '@openheaders/oracle/live/live-cache-store';
import { snapshotLiveWorkflowPostStates } from '@openheaders/oracle/sync/service';
import { type McpToolCallContext, type McpToolDefinition, McpToolInputError } from '../registry';
import { RUNS_A_WORKFLOW, SENDS_FROM_THIS_HOST } from '../tool-asks';
import {
  requireStringArg,
  requireWorkspace,
  resolveEnvironmentArg,
  resolveWorkspaceIdArg,
  WORKSPACE_ID_PROPERTY,
} from './common';
import {
  ENVIRONMENT_ID_PROPERTY,
  type McpWorkflowRunArgs,
  type McpWorkflowRunOutcome,
  workflowServerWait,
  workflowStoppedMessage,
} from './execute-tools';
import { resolveSuitePlan } from './run-plan';

export type RunTargetKind = 'collection' | 'folder' | 'workflow';

/**
 * One report row — a suite request or a workflow step. `error` is a row
 * this host could not run at all: never a skip, never a failed test.
 */
export interface McpRunItem {
  kind: 'request' | 'step';
  uid: string;
  name: string;
  path?: string;
  method?: string;
  url?: string;
  /** A workflow step that is not a call says which it is; a call's row is as it always was. */
  action?: SessionWorkflowStep['action'];
  status: 'passed' | 'failed' | 'skipped' | 'error';
  httpStatus?: number;
  durationMs?: number;
  assertions?: Array<{ name: string; passed: boolean; message?: string }>;
  error?: string;
  /** The host that answered a workflow's call or listen in this host's place; a step this host sent carries none. */
  executedOn?: RunExecutedOn;
}

/** Contract of the injected suite runner — the host's execution loop
 *  (daemon `suite-runner.ts`), mirroring the `runWorkflow` injection. */
export interface McpSuiteRunArgs {
  workspaceId: string;
  /** `null` = "No environment". */
  environmentId: string | null;
  requests: readonly Request[];
  bail: boolean;
  /** Optional progress listener — additive; the buffered report stays
   *  the ratified contract either way. */
  onEvent?: (event: McpSuiteRunEvent) => void;
}

/** Progress vocabulary of the injected runner (structural mirror of
 *  the daemon suite-runner's events — the injection stays type-only). */
export type McpSuiteRunEvent =
  | { type: 'begin'; total: number }
  | { type: 'item-start'; index: number; uid: string; name: string; method: string; url: string }
  | { type: 'item-settle'; index: number; item: McpRunItem }
  | { type: 'end'; passed: number; failed: number; skipped: number; errors?: number };

export interface McpSuiteRunResult {
  scripts: { available: boolean; mode?: string };
  items: McpRunItem[];
}

export interface McpRunToolDeps {
  /** Host suite loop for collection/folder targets. */
  runSuite: (args: McpSuiteRunArgs) => Promise<McpSuiteRunResult>;
  /** Host chain runner for workflow targets — same injection as `workflows_run`. */
  runWorkflow: (args: McpWorkflowRunArgs) => Promise<McpWorkflowRunOutcome>;
}

function resolveWorkflowRef(workspaceId: string, ref: string): LiveWorkflow {
  const workflows = snapshotLiveWorkflowPostStates(workspaceId).map((ps) => ps.workflow);
  const byUid = workflows.find((workflow) => workflow.uid === ref);
  if (byUid) return byUid;
  const byName = workflows.filter((workflow) => workflow.name === ref);
  const [match] = byName;
  if (match !== undefined && byName.length === 1) return match;
  if (byName.length > 1) {
    throw new McpToolInputError(
      `workflow name '${ref}' is ambiguous — use a uid: ${byName.map((workflow) => workflow.uid).join(', ')}`,
    );
  }
  throw new McpToolInputError(`no workflow matching '${ref}' in workspace '${workspaceId}' — see workflows_list`);
}

function requireKindArg(args: Record<string, unknown>): RunTargetKind {
  const raw = args.kind;
  if (raw === 'collection' || raw === 'folder' || raw === 'workflow') return raw;
  throw new McpToolInputError(`'kind' must be 'collection', 'folder', or 'workflow'`);
}

/** `errors` is present only when a row is one — a report with none reads as it always did. */
function totalsFor(items: readonly McpRunItem[]): {
  items: number;
  passed: number;
  failed: number;
  skipped: number;
  errors?: number;
} {
  const errors = items.filter((item) => item.status === 'error').length;
  return {
    items: items.length,
    passed: items.filter((item) => item.status === 'passed').length,
    failed: items.filter((item) => item.status === 'failed').length,
    skipped: items.filter((item) => item.status === 'skipped').length,
    ...(errors > 0 ? { errors } : {}),
  };
}

/** A settled row's word on the progress seat. */
const PROGRESS_VERDICT: Record<McpRunItem['status'], string> = {
  passed: 'PASS',
  failed: 'FAIL',
  skipped: 'SKIP',
  error: 'ERR',
};

/** Map runner events onto the caller's `notifications/progress` seat —
 *  one compact human line for suite begin and for each settled item;
 *  the structured detail stays in the final buffered report (streaming
 *  is additive, never a contract fork). */
function progressBridge(
  progress: NonNullable<McpToolCallContext['progress']>,
  targetName: string,
): (event: McpSuiteRunEvent) => void {
  let total = 0;
  let settled = 0;
  return (event) => {
    if (event.type === 'begin') {
      total = event.total;
      progress({ progress: 0, total, message: `running ${targetName}: ${total} item${total === 1 ? '' : 's'}` });
      return;
    }
    if (event.type !== 'item-settle') return;
    settled += 1;
    const { item } = event;
    const verdict = PROGRESS_VERDICT[item.status];
    const label = item.method !== undefined && item.url !== undefined ? `${item.method} ${item.url}` : item.name;
    const timing = item.durationMs !== undefined ? ` (${item.durationMs}ms)` : '';
    const failure = item.status !== 'passed' && item.error !== undefined ? ` — ${item.error}` : '';
    progress({ progress: settled, total, message: `[${settled}/${total}] ${verdict} ${label}${timing}${failure}` });
  };
}

/** A step's report row before its verdict. */
function stepRow(step: LiveWorkflow['steps'][number]): Pick<McpRunItem, 'kind' | 'uid' | 'name' | 'action'> {
  return {
    kind: 'step',
    uid: step.uid,
    name: step.id,
    ...(isSessionStep(step) ? { action: step.action } : {}),
  };
}

/** Reshape one workflow run as report items — atomic semantics made
 *  visible: on failure only the failing step ran to a verdict; every
 *  other step's work was discarded with the cache commit, so it
 *  reports `skipped`, never a phantom pass. A run refused before its
 *  first step ran nothing: a step of an action this build does not know
 *  is an `error` row with its reason, the step this host's own check
 *  refused is an `error` row with the check's sentence, every other step
 *  `skipped`. A call this device held back whose send went without a
 *  script or a secret is an `error` row with what it went without, as a
 *  suite's held request is. A row with a verdict says who answered its
 *  step, where another host did. */
function workflowItems(
  workflow: LiveWorkflow,
  outcome: Exclude<McpWorkflowRunOutcome, { stopped: true }>,
): McpRunItem[] {
  const answeredBy = (stepId: string): Pick<McpRunItem, 'executedOn'> => {
    const executedOn = outcome.stepExecutedOn?.[stepId];
    return executedOn === undefined ? {} : { executedOn };
  };
  return workflow.steps.map((step) => {
    const row = stepRow(step);
    if (outcome.ok) {
      if (outcome.skippedStepIds.includes(step.id)) return { ...row, status: 'skipped' as const };
      return { ...row, status: 'passed' as const, ...answeredBy(step.id) };
    }
    if (outcome.failedPhase === UNKNOWN_STEP_PHASE) {
      if (!isKnownStep(step)) return { ...row, status: 'error' as const, error: unknownStepMessage(step) };
      if (step.id === outcome.failedStepId) return { ...row, status: 'error' as const, error: outcome.message };
      return { ...row, status: 'skipped' as const };
    }
    if (step.id === outcome.failedStepId) {
      if (outcome.failedPhase === HELD_STEP_PHASE) {
        return { ...row, status: 'error' as const, error: outcome.message, ...answeredBy(step.id) };
      }
      return {
        ...row,
        status: 'failed' as const,
        error: `${outcome.failedPhase}: ${outcome.message}`,
        ...answeredBy(step.id),
      };
    }
    return { ...row, status: 'skipped' as const };
  });
}

export function createRunToolDefinitions(deps: McpRunToolDeps): McpToolDefinition[] {
  return [
    {
      name: 'runs_execute',
      title: 'Run request suite or workflow',
      description:
        'Run a request collection, a folder, or a live workflow headless on this host and return a ' +
        'structured run report (per-item status, timing, assertions, totals) — the CI runner surface. ' +
        'Collection/folder items run sequentially in sidebar tree order; scripts and their oh.test ' +
        'assertions execute when the host has a script runtime (scripts.available reports it). An item ' +
        'fails on a transport/script/assertion error, or on HTTP status >= 400 when it has no assertions; ' +
        'explicit assertions outrank the status code. A request this device has not trusted yet (it arrived ' +
        'by an import, a join or a tool, and nobody at the device trusted it) is sent without its scripts ' +
        "and without the device's secrets; where it went without either, its item reports status error with " +
        'what it went without, totals.errors counts it and ok is false — trust it in the app, then run ' +
        "again. ref accepts a name or uid (folders also a 'Collection/Folder' path); bail stops at the first " +
        'item that did not pass and reports the rest skipped. A ' +
        'workflow target runs exactly like workflows_run (atomic captures, publish-on-run), reported as ' +
        "per-step items. A workflow holding a step this host's version does not know runs nothing: each such " +
        'step reports status error with its reason, and totals.errors counts them; so does a step this host ' +
        'refuses for a reason of its own. A call whose request this device has not trusted yet is sent ' +
        "without its scripts and without the device's secrets; where it went without either, the step " +
        'reports status error with what it went without, it is not sent again, the steps after it report ' +
        'skipped and no capture is written — trust the request in the app, then run again. A listen, send or expect step carries its action. A call or a ' +
        'listen another host answered in place of this one — the workflow is set to run on the desktop ' +
        'app or a server — carries executedOn, the name that host gave itself; a step this host sent ' +
        'carries none. A workflow a ' +
        'server asked to wait (a 429 or 503 with Retry-After on its last run) is not run until that time, ' +
        'at most an hour: the report answers ok: false, refused: true, the time left in message, and ' +
        'every step skipped. A workflow run stopped while it goes, by a person in the app or by ' +
        'workflows_stop, answers ok: false, stopped: true, ' +
        'stoppedStepId and a message, every step skipped: nothing was written. A workflow run whose caller ' +
        'goes away while it goes — its connection closes — is stopped the same way. A collection/folder call ' +
        'carrying a _meta.progressToken streams live per-item ' +
        'progress notifications during the run; the final report is unchanged either way.',
      inputSchema: {
        type: 'object',
        properties: {
          kind: {
            type: 'string',
            enum: ['collection', 'folder', 'workflow'],
            description: 'What ref names: a request collection, a folder inside one, or a live workflow.',
          },
          ref: {
            type: 'string',
            description:
              "Target: name or uid; folders also accept a 'Collection/Folder[/Subfolder]' name path " +
              'when a bare name is ambiguous.',
          },
          bail: {
            type: 'boolean',
            description: 'Stop at the first item that did not pass; remaining items report skipped. Default false.',
          },
          ...ENVIRONMENT_ID_PROPERTY,
          ...WORKSPACE_ID_PROPERTY,
        },
        required: ['kind', 'ref'],
        additionalProperties: false,
      },
      tier: 'execute',
      // A workflow's run and a run of requests are two acts: the call's `kind` names which, read as the handler reads it.
      asks: (args) => (requireKindArg(args) === 'workflow' ? RUNS_A_WORKFLOW : SENDS_FROM_THIS_HOST),
      resolveWorkspaceId: resolveWorkspaceIdArg,
      handler: async (args, ctx) => {
        const workspaceId = requireWorkspace(args);
        const kind = requireKindArg(args);
        const ref = requireStringArg(args, 'ref');
        const environmentId = resolveEnvironmentArg(workspaceId, args);
        const bail = args.bail === true;
        const startedAt = Date.now();

        if (kind === 'workflow') {
          const workflow = resolveWorkflowRef(workspaceId, ref);
          // A server's wait still ahead on the workflow's row: nothing runs, and every step reports skipped.
          const held = await workflowServerWait(workflow.uid, environmentId, workspaceId);
          if (held !== null) {
            const items = workflow.steps.map((step): McpRunItem => ({ ...stepRow(step), status: 'skipped' }));
            return {
              workspaceId,
              target: { kind, uid: workflow.uid, name: workflow.name },
              environmentId,
              bail,
              ok: false,
              refused: true,
              message: held.message,
              serverWaitUntil: held.until,
              startedAt,
              durationMs: Date.now() - startedAt,
              items,
              totals: totalsFor(items),
            };
          }
          const outcome = await deps.runWorkflow({
            workspaceId,
            workflow,
            environmentId,
            trigger: 'agent',
            ...(ctx.signal !== undefined ? { cancel: ctx.signal } : {}),
          });
          // A stopped run: told at the head, its rows as after a failure — nothing was committed.
          if ('stopped' in outcome) {
            const items = workflow.steps.map((step): McpRunItem => ({ ...stepRow(step), status: 'skipped' }));
            return {
              workspaceId,
              target: { kind, uid: workflow.uid, name: workflow.name },
              environmentId,
              bail,
              ok: false,
              stopped: true,
              stoppedStepId: outcome.stoppedStepId,
              message: workflowStoppedMessage(outcome.stoppedStepId),
              startedAt,
              durationMs: Date.now() - startedAt,
              items,
              totals: totalsFor(items),
            };
          }
          const items = workflowItems(workflow, outcome);
          const cache = outcome.ok ? await getWorkflowRunCache(workflow.uid, environmentId, workspaceId) : null;
          return {
            workspaceId,
            target: { kind, uid: workflow.uid, name: workflow.name },
            environmentId,
            bail,
            ok: outcome.ok,
            startedAt,
            durationMs: Date.now() - startedAt,
            items,
            totals: totalsFor(items),
            ...(cache ? { extractedAt: cache.extractedAt } : {}),
          };
        }

        const plan = resolveSuitePlan(workspaceId, kind, ref);
        if (plan.requests.length === 0) {
          throw new McpToolInputError(`${kind} '${plan.name}' contains no requests — nothing to run`);
        }
        const result = await deps.runSuite({
          workspaceId,
          environmentId,
          requests: plan.requests,
          bail,
          ...(ctx.progress ? { onEvent: progressBridge(ctx.progress, plan.name) } : {}),
        });
        const totals = totalsFor(result.items);
        return {
          workspaceId,
          target: { kind, uid: plan.uid, name: plan.name, path: plan.path },
          environmentId,
          bail,
          ok: totals.failed === 0 && totals.errors === undefined,
          startedAt,
          durationMs: Date.now() - startedAt,
          scripts: result.scripts,
          items: result.items,
          totals,
        };
      },
    },
  ];
}
