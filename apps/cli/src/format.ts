/**
 * Human formatters — compact single-purpose lines over the tool
 * results. The payload interfaces here are the CLI's read view of the
 * server's tool contract (mcp/tools/read-tools.ts projections); the
 * `--json` path bypasses all of this and emits the payload verbatim,
 * so these types never become a second machine schema.
 */

export interface WorkspacesPayload {
  activeWorkspaceId: string | null;
  workspaces: { id: string; name: string; kind: string; active: boolean; loaded: boolean }[];
}

export function formatWorkspaces(payload: unknown): string[] {
  const { activeWorkspaceId, workspaces } = payload as WorkspacesPayload;
  const lines = workspaces.map(
    (ws) => `${ws.active ? '*' : ' '} ${ws.id}  ${ws.name} (${ws.kind})${ws.loaded ? '' : '  — not loaded'}`,
  );
  lines.push(`${workspaces.length} workspace(s) · active: ${activeWorkspaceId ?? 'none'}`);
  return lines;
}

export interface RulesPayload {
  workspaceId: string;
  rules: { uid: string; name: string; type: string; enabled: boolean; published: boolean }[];
}

export function formatRules(payload: unknown): string[] {
  const { workspaceId, rules } = payload as RulesPayload;
  const lines = rules.map(
    (rule) =>
      `${rule.enabled ? 'on ' : 'off'}  ${rule.uid}  ${rule.name}  [${rule.type}]${rule.published ? '' : '  (draft)'}`,
  );
  const enabled = rules.filter((rule) => rule.enabled).length;
  lines.push(`${enabled} enabled · ${rules.length - enabled} disabled · workspace ${workspaceId}`);
  return lines;
}

export interface EnvironmentsPayload {
  workspaceId: string;
  activeEnvironmentId: string | null;
  environments: { uid: string; name: string; variables: ProjectedVariable[] }[];
}

export function formatEnvironments(payload: unknown): string[] {
  const { activeEnvironmentId, environments, workspaceId } = payload as EnvironmentsPayload;
  const lines = environments.map(
    (env) => `${env.uid === activeEnvironmentId ? '*' : ' '} ${env.uid}  ${env.name}  (${env.variables.length} vars)`,
  );
  lines.push(`${environments.length} environment(s) · workspace ${workspaceId}`);
  return lines;
}

export interface ProjectedVariable {
  name: string;
  value?: string;
  masked: boolean;
}

interface VariablesPayload {
  workspaceId: string;
  vault: { name: string; kind: string }[];
  environments: { name: string; variables: ProjectedVariable[] }[];
  collections: { name: string; scope: string; variables: ProjectedVariable[] }[];
  workspace: ProjectedVariable[];
  live: { reference: string; workflowUid: string }[];
}

function variableLine(variable: ProjectedVariable): string {
  return variable.masked ? `  ${variable.name} (masked)` : `  ${variable.name} = ${variable.value ?? ''}`;
}

export function formatVariables(payload: unknown): string[] {
  const { vault, environments, collections, workspace, live } = payload as VariablesPayload;
  const lines: string[] = [];
  lines.push(`vault (${vault.length}):`);
  lines.push(...vault.map((secret) => `  ${secret.name} (${secret.kind})`));
  for (const env of environments) {
    lines.push(`environment "${env.name}" (${env.variables.length}):`);
    lines.push(...env.variables.map(variableLine));
  }
  for (const collection of collections) {
    lines.push(`collection "${collection.name}" [${collection.scope}] (${collection.variables.length}):`);
    lines.push(...collection.variables.map(variableLine));
  }
  lines.push(`workspace (${workspace.length}):`);
  lines.push(...workspace.map(variableLine));
  lines.push(`live (${live.length}):`);
  lines.push(...live.map((entry) => `  ${entry.reference} ← workflow ${entry.workflowUid}`));
  return lines;
}

interface RequestsPayload {
  workspaceId: string;
  requests: { uid: string; name: string; method: string; url: string }[];
}

export function formatRequests(payload: unknown): string[] {
  const { workspaceId, requests } = payload as RequestsPayload;
  const lines = requests.map((req) => `${req.uid}  ${req.method.padEnd(7)} ${req.url}  ${req.name}`);
  lines.push(`${requests.length} request(s) · workspace ${workspaceId}`);
  return lines;
}

interface WorkflowsPayload {
  workspaceId: string;
  workflows: {
    uid: string;
    name: string;
    enabled: boolean;
    published: boolean;
    stepCount: number;
    /** There while the workflow's schedule is paused: the time of the pause. */
    schedulePausedAt?: number;
    liveVariables: string[];
  }[];
}

export function formatWorkflows(payload: unknown): string[] {
  const { workspaceId, workflows } = payload as WorkflowsPayload;
  const lines = workflows.map((wf) => {
    const vars = wf.liveVariables.length > 0 ? `  → ${wf.liveVariables.join(', ')}` : '';
    const paused = wf.schedulePausedAt !== undefined ? '  (paused)' : '';
    return `${wf.enabled ? 'on ' : 'off'}  ${wf.uid}  ${wf.name}  ${wf.stepCount} step(s)${wf.published ? '' : '  (draft)'}${paused}${vars}`;
  });
  lines.push(`${workflows.length} workflow(s) · workspace ${workspaceId}`);
  return lines;
}

interface RunsPayload {
  workspaceId: string;
  runs: {
    workflowUid: string;
    extractedAt: number;
    consecutiveFailures: number;
    lastErrorMessage: string | null;
    refreshHealth: string;
  }[];
}

export function formatWorkflowRuns(payload: unknown): string[] {
  const { workspaceId, runs } = payload as RunsPayload;
  const lines = runs.map((run) => {
    const error = run.lastErrorMessage ? `  err: ${run.lastErrorMessage}` : '';
    return `${run.workflowUid}  ${run.refreshHealth}  fail×${run.consecutiveFailures}  extracted ${new Date(run.extractedAt).toISOString()}${error}`;
  });
  lines.push(`${runs.length} run record(s) · workspace ${workspaceId}`);
  return lines;
}

interface ActivityPayload {
  workspaceId: string;
  entries: {
    observedAt: number;
    kind: string;
    entityType: string;
    entityId: string;
    summary?: string;
  }[];
}

export function formatActivity(payload: unknown): string[] {
  const { workspaceId, entries } = payload as ActivityPayload;
  const lines = entries.map((entry) => {
    const what = entry.summary ?? `${entry.kind} ${entry.entityType} ${entry.entityId}`;
    return `${new Date(entry.observedAt).toISOString()}  ${what}`;
  });
  lines.push(`${entries.length} entries · workspace ${workspaceId}`);
  return lines;
}

/** Detail commands (`rules get`, `request get`) — the full definition IS the honest human view. */
export function formatPayloadJson(payloadText: string): string[] {
  return [payloadText];
}

interface RuleTogglePayload {
  workspaceId: string;
  uid: string;
  enabled: boolean;
  published: boolean;
}

/** Agent-honest: rules apply on connected browser extensions, never "the desktop intercepts". */
export function formatRuleToggle(payload: unknown): string[] {
  const { workspaceId, uid, enabled, published } = payload as RuleTogglePayload;
  const effect = published ? ' — live on connected browser extensions' : '  (draft — no effect on live traffic)';
  return [`rule ${uid} → ${enabled ? 'on' : 'off'}${effect} · workspace ${workspaceId}`];
}

interface WorkflowRef {
  uid: string;
  name: string;
}

interface WorkflowPausePayload {
  workspaceId: string;
  workflow: WorkflowRef;
  pausedAt: number;
  /** False when the schedule was paused already: nothing was written. */
  changed: boolean;
}

export function formatWorkflowPause(payload: unknown): string[] {
  const { workspaceId, workflow, pausedAt, changed } = payload as WorkflowPausePayload;
  const what = changed ? '→ schedule paused' : `— schedule already paused since ${new Date(pausedAt).toISOString()}`;
  return [`workflow ${workflow.name} (${workflow.uid}) ${what} · workspace ${workspaceId}`];
}

interface WorkflowResumePayload {
  workspaceId: string;
  workflow: WorkflowRef;
  /** False when the schedule was not paused: nothing was written. */
  changed: boolean;
}

export function formatWorkflowResume(payload: unknown): string[] {
  const { workspaceId, workflow, changed } = payload as WorkflowResumePayload;
  const what = changed ? '→ schedule resumed' : '— schedule was not paused';
  return [`workflow ${workflow.name} (${workflow.uid}) ${what} · workspace ${workspaceId}`];
}

interface WorkflowStopPayload {
  workspaceId: string;
  workflow: WorkflowRef;
  stoppedRuns: { runId: string; environmentId: string | null; trigger?: string }[];
}

/** Honest about its reach: the runs of the host the command talks to, never a browser's. */
export function formatWorkflowStop(payload: unknown): string[] {
  const { workspaceId, workflow, stoppedRuns } = payload as WorkflowStopPayload;
  const which = `${workflow.name} (${workflow.uid})`;
  if (stoppedRuns.length === 0) {
    return [`no run of workflow ${which} is going on the daemon host · workspace ${workspaceId}`];
  }
  const started = stoppedRuns.map((run) => run.trigger ?? 'run').join(', ');
  return [`stopped ${stoppedRuns.length} run(s) of workflow ${which}: ${started} · workspace ${workspaceId}`];
}

interface EnvironmentSwitchPayload {
  workspaceId: string;
  environment: { uid: string; name: string } | null;
}

export function formatEnvironmentSwitch(payload: unknown): string[] {
  const { workspaceId, environment } = payload as EnvironmentSwitchPayload;
  const which = environment === null ? 'none' : `${environment.name} (${environment.uid})`;
  return [`active environment: ${which} · workspace ${workspaceId}`];
}

interface VariableSetPayload {
  workspaceId: string;
  scope: string;
  collection?: { uid: string; name: string };
  variable: { name: string; type: string; updated: boolean };
}

export function formatVariableSet(payload: unknown): string[] {
  const { workspaceId, scope, collection, variable } = payload as VariableSetPayload;
  const where = collection ? `collection "${collection.name}" [${scope}]` : 'workspace scope';
  const secret = variable.type === 'secret' ? ' (secret)' : '';
  return [`${variable.updated ? 'updated' : 'added'} ${variable.name}${secret} in ${where} · workspace ${workspaceId}`];
}

interface WorkspaceSwitchPayload {
  previousWorkspaceId: string | null;
  workspace: { id: string; name?: string; loaded: boolean };
}

export function formatWorkspaceSwitch(payload: unknown): string[] {
  const { previousWorkspaceId, workspace } = payload as WorkspaceSwitchPayload;
  const from =
    previousWorkspaceId !== null && previousWorkspaceId !== workspace.id ? ` · was ${previousWorkspaceId}` : '';
  const loading = workspace.loaded ? '' : '  — still loading';
  return [`active workspace: ${workspace.name ?? workspace.id} (${workspace.id})${loading}${from}`];
}

function humanBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} kB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

interface RequestSendPayload {
  workspaceId: string;
  request: { uid: string; name: string; method: string; url: string };
  response: {
    status: number;
    statusText: string;
    url: string;
    bodyBytes: number;
    durationMs: number;
    bodyTruncated: boolean;
  };
  /** What a 429 or a 503 asked for in its `Retry-After`, as a sentence. */
  serverWait?: string;
}

/**
 * The line of a send that went out — a failed send never reaches here
 * (checkFailure → exit 1). A server's ask to wait is a second line: the
 * same send is refused until then.
 */
export function formatRequestSend(payload: unknown): string[] {
  const { workspaceId, request, response, serverWait } = payload as RequestSendPayload;
  const truncated = response.bodyTruncated ? '  (body truncated — use --json for the capped body)' : '';
  return [
    `${request.method} ${response.url} → ${response.status} ${response.statusText} · ` +
      `${humanBytes(response.bodyBytes)} · ${Math.round(response.durationMs)} ms${truncated} · workspace ${workspaceId}`,
    ...(serverWait !== undefined ? [serverWait] : []),
  ];
}

interface RequestAuthorizePayload {
  request: { uid: string; name: string };
  flow?: string;
  token?: { expiresAt: number | null; hasRefreshToken: boolean } | null;
}

/** The grant landed — name the request, the grant, the expiry and
 *  whether a refresh token is held; the token itself never prints. */
export function formatRequestAuthorize(payload: unknown): string[] {
  const { request, flow, token } = payload as RequestAuthorizePayload;
  const expiry =
    token === undefined || token === null
      ? ''
      : token.expiresAt === null
        ? ' · no expiry'
        : ` · expires ${new Date(token.expiresAt).toISOString()}`;
  const refresh = token ? ` · refresh token: ${token.hasRefreshToken ? 'yes' : 'no'}` : '';
  return [`token acquired for ${request.name} (${request.uid})${flow ? ` · ${flow}` : ''}${expiry}${refresh}`];
}

interface WorkflowRunPayload {
  workspaceId: string;
  workflowUid: string;
  skippedStepIds: string[];
  extractedAt: number | null;
  stepCaptures: Record<string, Record<string, unknown>>;
  liveVariables: { name: string; reference: string; published: boolean }[];
}

/** Capture names, never values — same discipline as workflow history; `--json` carries values. */
export function formatWorkflowRun(payload: unknown): string[] {
  const { workspaceId, workflowUid, skippedStepIds, extractedAt, stepCaptures, liveVariables } =
    payload as WorkflowRunPayload;
  const captureCount = Object.values(stepCaptures).reduce((sum, captures) => sum + Object.keys(captures).length, 0);
  const skipped = skippedStepIds.length > 0 ? ` · skipped: ${skippedStepIds.join(', ')}` : '';
  const extracted = extractedAt === null ? '' : ` · extracted ${new Date(extractedAt).toISOString()}`;
  const lines = [`workflow ${workflowUid} ran ok · ${captureCount} capture(s)${extracted}${skipped}`];
  for (const lv of liveVariables) {
    lines.push(`  ${lv.reference} ${lv.published ? '(published)' : '(draft)'}`);
  }
  lines.push(`workspace ${workspaceId}`);
  return lines;
}

interface DiffIdentity {
  id: string;
  name: string;
}

interface WorkspaceDiffPayload {
  workspaceId: string;
  otherWorkspaceId: string;
  diff: Record<string, { added: DiffIdentity[]; removed: DiffIdentity[]; changed: DiffIdentity[] }>;
}

export function formatWorkspaceDiff(payload: unknown): string[] {
  const { workspaceId, otherWorkspaceId, diff } = payload as WorkspaceDiffPayload;
  const lines: string[] = [];
  let total = 0;
  for (const [family, familyDiff] of Object.entries(diff)) {
    const count = familyDiff.added.length + familyDiff.removed.length + familyDiff.changed.length;
    if (count === 0) continue;
    total += count;
    lines.push(`${family}: +${familyDiff.added.length} −${familyDiff.removed.length} ~${familyDiff.changed.length}`);
    for (const row of familyDiff.added) lines.push(`  + ${row.name} (${row.id})`);
    for (const row of familyDiff.removed) lines.push(`  − ${row.name} (${row.id})`);
    for (const row of familyDiff.changed) lines.push(`  ~ ${row.name} (${row.id})`);
  }
  if (total === 0) lines.push('no differences');
  lines.push(`${total} difference(s) · ${workspaceId} vs ${otherWorkspaceId}`);
  return lines;
}

interface MockRef {
  uid: string;
  /** Absent where the daemon host neither holds the mock nor runs it. */
  name?: string;
}

/** Where a mock answers on the daemon host. */
interface MockAnswersAt {
  /** Its whole address, where the host gives it one (a server). */
  address?: string;
  addresses: string[];
  port: number;
}

function mockName(mock: MockRef): string {
  return mock.name !== undefined ? `${mock.name} (${mock.uid})` : mock.uid;
}

/** The address a caller writes: a server's whole one, or the first address and the port of a computer. */
function mockAddress(at: MockAnswersAt): string {
  return at.address ?? `http://${at.addresses[0] ?? '127.0.0.1'}:${at.port}`;
}

interface MocksPayload {
  workspaceId: string;
  runsMocksHere: boolean;
  whyNot?: string;
  mocks: {
    uid: string;
    name: string;
    /** False for a mock that runs on the host and is no longer saved. */
    saved: boolean;
    port?: number;
    routeCount?: number;
    running: (MockAnswersAt & { callsSinceStart: number }) | null;
  }[];
}

/** Honest about its reach: what runs on the host the command talks to, never at another place. */
export function formatMocks(payload: unknown): string[] {
  const { workspaceId, runsMocksHere, whyNot, mocks } = payload as MocksPayload;
  const lines = mocks.map((mock) => {
    const unsaved = mock.saved ? '' : '  (no longer saved)';
    if (mock.running !== null) {
      const { callsSinceStart } = mock.running;
      return `on   ${mock.uid}  ${mock.name}  ${mockAddress(mock.running)}  ${callsSinceStart} call(s) since it started${unsaved}`;
    }
    return `off  ${mock.uid}  ${mock.name}  port ${mock.port}  ${mock.routeCount} route(s)`;
  });
  const running = mocks.filter((mock) => mock.running !== null).length;
  lines.push(
    `${running} running on the daemon host · ${mocks.length - running} not running · workspace ${workspaceId}`,
  );
  if (!runsMocksHere && whyNot !== undefined) lines.push(whyNot);
  return lines;
}

interface MockStartPayload extends MockAnswersAt {
  workspaceId: string;
  mock: MockRef;
  /** True when it ran already: it was started again, its log emptied. */
  restarted: boolean;
}

/** The line of a mock that started — one that did not never reaches here (checkFailure → exit 1). */
export function formatMockStart(payload: unknown): string[] {
  const started = payload as MockStartPayload;
  const what = started.restarted ? 'started again' : 'started';
  return [`mock ${mockName(started.mock)} → ${what} at ${mockAddress(started)} · workspace ${started.workspaceId}`];
}

interface MockStopPayload {
  workspaceId: string;
  mock: MockRef;
  stopped: boolean;
}

export function formatMockStop(payload: unknown): string[] {
  const { workspaceId, mock, stopped } = payload as MockStopPayload;
  const what = stopped ? '→ stopped' : 'does not run on the daemon host';
  return [`mock ${mockName(mock)} ${what} · workspace ${workspaceId}`];
}

interface MockCallsPayload {
  workspaceId: string;
  mock: MockRef;
  running: boolean;
  /** Every call since the mock last started. */
  callsSinceStart: number;
  /** The calls the log still holds. */
  kept: number;
  /** Of those, the ones the filters leave. */
  matched: number;
  rows: {
    seq: number;
    at: number;
    method: string;
    path: string;
    status: number;
    routeUid: string | null;
    route?: string;
    answer?: string;
  }[];
}

/** A row a call — never a header value or a body; `mock call` opens one. Each count says what it counts. */
export function formatMockCalls(payload: unknown): string[] {
  const { workspaceId, mock, running, callsSinceStart, kept, matched, rows } = payload as MockCallsPayload;
  const lines = rows.map((row) => {
    const landed = row.routeUid === null ? 'no route matched' : (row.route ?? `route ${row.routeUid}`);
    const answer = row.answer !== undefined ? ` → ${row.answer}` : '';
    return `#${row.seq}  ${new Date(row.at).toISOString()}  ${row.method.padEnd(7)} ${row.path}  ${row.status}  ${landed}${answer}`;
  });
  lines.push(
    `${rows.length} shown · ${matched} pass the filters · ${kept} kept of ${callsSinceStart} call(s) since it started · ` +
      `mock ${mockName(mock)} ${running ? 'runs' : 'does not run'} on the daemon host · workspace ${workspaceId}`,
  );
  return lines;
}

/** One call opened — the whole answer is the honest human view, as for `rules get`. */
export function formatMockCall(payload: unknown): string[] {
  return [JSON.stringify(payload, null, 2)];
}
