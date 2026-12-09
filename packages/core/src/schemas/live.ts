/**
 * Valibot schemas for Live Variables + Live Workflows.
 *
 * See the live-variables plan for the architectural motivation.
 *
 * ── Entity split ──────────────────────────────────────────────────
 *
 *   LiveWorkflow — a refreshable data source. Owns the ordered step
 *   list, the refresh schedule, and (at runtime) the cached step
 *   captures + failure state. A "single request LV" is internally a
 *   workflow with exactly one step; chains have many. Multiple
 *   LiveVariables can bind to one workflow and refresh atomically
 *   with it.
 *
 *   LiveVariable — a thin namespace projection. "Expose
 *   `<workflow>.<stepId>.<captureName>` as `{{live.<name>}}`." All
 *   extraction logic lives on the workflow's step captures; the LV
 *   is just the binding + UX metadata (manual override, sync-warm
 *   flag, enabled state).
 *
 * ── Identifier conventions ────────────────────────────────────────
 *
 *   - `stepId`, `captureName`, and `LiveVariable.name` all share a
 *     strict identifier shape (leading letter / underscore, followed
 *     by letters / digits / underscore / hyphen). No dots — the dot
 *     is the separator inside `{{step.<stepId>.<captureName>}}`, and
 *     the resolver splits on the first dot after `step.`, so any dot
 *     inside a stepId or capture name would ambiguate the reference.
 *   - `uid` width + charset live in `common.ts` (8-char lowercase
 *     alphanumeric, invariant #2).
 *   - `LiveVariable.name` doubles as the namespace key in `{{live.X}}`
 *     templates, so it must be a valid identifier AND unique within
 *     the workspace. Uniqueness is enforced by the store layer, not
 *     at the schema boundary (same as `Environment.name`).
 */

import * as v from 'valibot';
import { RelativePathSchema, SchemaVersionSchema, UidSchema } from './common';

// ── Shared identifier shapes ──────────────────────────────────────

/**
 * Step ids and capture names — both must be URL-safe identifiers
 * without dots, so `{{step.<id>.<capture>}}` parses unambiguously.
 */
const IDENT_PATTERN = /^[a-zA-Z_][a-zA-Z0-9_-]*$/;
const IDENT_MESSAGE =
  'Must start with a letter or underscore; only letters, digits, hyphens, and underscores are allowed.';

export const StepIdSchema = v.pipe(v.string(), v.minLength(1), v.maxLength(64), v.regex(IDENT_PATTERN, IDENT_MESSAGE));

export const CaptureNameSchema = v.pipe(
  v.string(),
  v.minLength(1),
  v.maxLength(64),
  v.regex(IDENT_PATTERN, IDENT_MESSAGE),
);

/**
 * Live Variable names double as the namespace key in `{{live.<name>}}`
 * templates. Same identifier shape as step ids + capture names.
 */
export const LiveVariableNameSchema = v.pipe(
  v.string(),
  v.minLength(1),
  v.maxLength(64),
  v.regex(IDENT_PATTERN, IDENT_MESSAGE),
);

// ── Extractor ─────────────────────────────────────────────────────

/**
 * Discriminated union over the five v1 extractor kinds.
 *
 * - `json-path` — `$.a.b`, `$.a[0]`, dotted paths. The v1 evaluator
 *   supports only a minimal subset (no wildcards, no filters); expand
 *   as real use cases justify the complexity.
 * - `header` — case-insensitive response-header lookup.
 * - `body-regex` — JavaScript `RegExp` over the text body; `group`
 *   defaults to 0 (whole match) when absent.
 * - `whole-body` — the text body verbatim. Errors if the body is
 *   binary (Content-Type doesn't decode as text).
 * - `status-code` — the numeric status code as a decimal string (e.g.
 *   `"200"`). Handy for rules that want to capture upstream liveness.
 */
export const ExtractorSchema = v.variant('kind', [
  v.object({
    kind: v.literal('json-path'),
    path: v.pipe(v.string(), v.minLength(1)),
  }),
  v.object({
    kind: v.literal('header'),
    name: v.pipe(v.string(), v.minLength(1)),
  }),
  v.object({
    kind: v.literal('body-regex'),
    pattern: v.pipe(v.string(), v.minLength(1)),
    /** RegExp group index to return; defaults to 0 (whole match). */
    group: v.optional(v.pipe(v.number(), v.integer(), v.minValue(0))),
  }),
  v.object({
    kind: v.literal('whole-body'),
  }),
  v.object({
    kind: v.literal('status-code'),
  }),
]);

// ── Capture ───────────────────────────────────────────────────────

/**
 * A named extraction from one workflow step's response. Referenced
 * within later steps as `{{step.<stepId>.<captureName>}}`; exposed to
 * `{{live.X}}` only if a `LiveVariable` binds to it.
 */
export const CaptureSchema = v.object({
  uid: UidSchema,
  name: CaptureNameSchema,
  description: v.optional(v.string()),
  extractor: ExtractorSchema,
});

// ── Step gate clauses (Phase I — conditional execution) ───────────

/**
 * HTTP status range — accepted by `status` gate clauses in either
 * class-literal form (`'2xx'`, `'4xx'`) or tuple form for exact /
 * negated / in-list matches. Tuple form serializes cleanly in YAML
 * (`match: [eq, 200]`) and the discriminating `'eq'` / `'ne'` / `'in'`
 * literal keeps the union unambiguous.
 */
export const StatusClassSchema = v.picklist(['2xx', '3xx', '4xx', '5xx'] as const);

const HttpStatusNumberSchema = v.pipe(v.number(), v.integer(), v.minValue(100), v.maxValue(599));

export const StatusMatchSchema = v.union([
  StatusClassSchema,
  v.tuple([v.literal('eq'), HttpStatusNumberSchema]),
  v.tuple([v.literal('ne'), HttpStatusNumberSchema]),
  v.tuple([v.literal('in'), v.pipe(v.array(HttpStatusNumberSchema), v.minLength(1))]),
]);

/**
 * One clause inside a {@link StepGateSchema}. v1 ships four kinds;
 * future kinds (`capture-numeric-compare`, `capture-in-list`,
 * `header-contains`) land with their own schema variants later.
 *
 * Every clause references a `stepId` that must be a transitive
 * `dependsOn` ancestor of the gated step. Validator enforces this;
 * schema only enforces shape.
 */
export const StepGateClauseSchema = v.variant('kind', [
  v.object({
    kind: v.literal('status'),
    uid: UidSchema,
    stepId: StepIdSchema,
    match: StatusMatchSchema,
  }),
  v.object({
    kind: v.literal('capture-exists'),
    uid: UidSchema,
    stepId: StepIdSchema,
    captureName: CaptureNameSchema,
  }),
  v.object({
    kind: v.literal('capture-equals'),
    uid: UidSchema,
    stepId: StepIdSchema,
    captureName: CaptureNameSchema,
    value: v.string(),
  }),
  v.object({
    kind: v.literal('capture-matches'),
    uid: UidSchema,
    stepId: StepIdSchema,
    captureName: CaptureNameSchema,
    /** JavaScript `RegExp` source. Compiled at evaluation time. */
    pattern: v.pipe(v.string(), v.minLength(1)),
  }),
]);

/**
 * Step gate — an AND-of-clauses predicate. Empty list matches
 * everything (equivalent to no gate). `any: [...]` for OR semantics is
 * reserved for a future phase; the UI surfaces it as disabled.
 */
export const StepGateSchema = v.object({
  all: v.array(StepGateClauseSchema),
});

// ── Priority reference (Phase I — runtime ordering tiebreak) ──────

export const PrioritySortModeSchema = v.picklist(['numeric', 'lexicographic'] as const);

/**
 * Reads a value from an ancestor step's capture to decide ordering
 * among multiple ready-set steps. Missing capture at runtime → sorted
 * last; non-parseable under `numeric` → falls back to lexicographic
 * comparison. Both degradations are explicit non-errors — the runner
 * prefers "keep going" over "abort for metadata."
 */
export const PriorityRefSchema = v.object({
  stepId: StepIdSchema,
  captureName: CaptureNameSchema,
  sort: v.optional(PrioritySortModeSchema),
});

// ── Step retry policy + timeout ───────────────────────────────────

/** Bounds on the per-step retry policy. `maxAttempts` counts the first
 *  try — 2 is the smallest value that actually retries. */
export const MIN_RETRY_ATTEMPTS = 2;
export const MAX_RETRY_ATTEMPTS = 10;
export const MAX_RETRY_DELAY_MS = 60_000;
/** Delay applied between attempts when the policy omits `delayMs`. */
export const DEFAULT_RETRY_DELAY_MS = 1_000;

export const RetryBackoffSchema = v.picklist(['fixed', 'exponential'] as const);

/**
 * Per-step retry policy. Fetch-phase failures (network, DNS, timeout)
 * are ALWAYS retried while attempts remain; `retryOn` additionally
 * retries responses whose status matches (reusing the gate vocabulary,
 * e.g. `'5xx'` or `['eq', 429]`). Extract failures never retry — they
 * are configuration errors a re-fetch can't fix. When `retryOn` still
 * matches on the final attempt the response is accepted as-is, so
 * status gates and extractors keep seeing 4xx/5xx bodies.
 */
export const StepRetryPolicySchema = v.object({
  maxAttempts: v.pipe(v.number(), v.integer(), v.minValue(MIN_RETRY_ATTEMPTS), v.maxValue(MAX_RETRY_ATTEMPTS)),
  /** Base delay between attempts; defaults to {@link DEFAULT_RETRY_DELAY_MS}. */
  delayMs: v.optional(v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(MAX_RETRY_DELAY_MS))),
  /** `'exponential'` doubles the base delay per attempt; default `'fixed'`. */
  backoff: v.optional(RetryBackoffSchema),
  /** Extra status-based retry trigger on top of the always-on network retry. */
  retryOn: v.optional(StatusMatchSchema),
});

/** Bounds on the per-step, per-attempt timeout. */
export const MIN_STEP_TIMEOUT_MS = 100;
export const MAX_STEP_TIMEOUT_MS = 300_000;

export const StepTimeoutMsSchema = v.pipe(
  v.number(),
  v.integer(),
  v.minValue(MIN_STEP_TIMEOUT_MS),
  v.maxValue(MAX_STEP_TIMEOUT_MS),
);

// ── Criteria ──────────────────────────────────────────────────────

/**
 * One criterion a response or a message is held to (the workflow runs
 * plan, The model): an extractor plus a comparison, or a status match.
 * `value` is a template, resolved once when its step judges; `pattern`
 * is a JavaScript `RegExp` source taken as written.
 */
export const CriterionSchema = v.variant('kind', [
  v.object({
    kind: v.literal('status'),
    uid: UidSchema,
    match: StatusMatchSchema,
  }),
  v.object({
    kind: v.literal('exists'),
    uid: UidSchema,
    extractor: ExtractorSchema,
  }),
  v.object({
    kind: v.literal('equals'),
    uid: UidSchema,
    extractor: ExtractorSchema,
    value: v.string(),
  }),
  v.object({
    kind: v.literal('matches'),
    uid: UidSchema,
    extractor: ExtractorSchema,
    pattern: v.pipe(v.string(), v.minLength(1)),
  }),
]);

// ── Step poll ─────────────────────────────────────────────────────

/** Bounds on a step's poll. `maxAttempts` counts the first send. */
export const MIN_POLL_ATTEMPTS = 2;
export const MAX_POLL_ATTEMPTS = 100;
export const MIN_POLL_DELAY_MS = 100;
export const MAX_POLL_DELAY_MS = 60_000;
/** The longest a poll's waits may add up to. */
export const MAX_POLL_TOTAL_MS = 300_000;

/**
 * Re-send a call until its `successCriteria` hold: at most `maxAttempts`
 * sends, `delayMs` apart. Retry stays inside each send, for network
 * failures; a poll re-sends the request, so it is for reads.
 */
export const StepPollSchema = v.object({
  maxAttempts: v.pipe(v.number(), v.integer(), v.minValue(MIN_POLL_ATTEMPTS), v.maxValue(MAX_POLL_ATTEMPTS)),
  delayMs: v.pipe(v.number(), v.integer(), v.minValue(MIN_POLL_DELAY_MS), v.maxValue(MAX_POLL_DELAY_MS)),
});

// ── Workflow step ─────────────────────────────────────────────────

/** A step that sends one saved request — a step with no `action`. */
export const CallWorkflowStepSchema = v.object({
  uid: UidSchema,
  id: StepIdSchema,
  description: v.optional(v.string()),
  /** Uid of the persisted `Request` this step invokes. */
  requestUid: UidSchema,
  captures: v.array(CaptureSchema),
  /**
   * Phase I — ordered DAG edges. stepIds of direct ancestors whose
   * completion this step waits on. Empty / absent = root step.
   * Validator rejects cycles + unknown stepIds; runner walks the
   * graph topologically. Declared array order is the canonical
   * serialization; execution order is determined by deps + priority.
   */
  dependsOn: v.optional(v.array(StepIdSchema)),
  /**
   * Phase I — conditional gate. AND-of-clauses predicate over prior
   * step captures / statuses. Absent = always run. Gate references
   * must resolve to transitive ancestors (validator enforces).
   */
  runIf: v.optional(StepGateSchema),
  /**
   * Phase I — runtime ordering tiebreak among ready-set steps.
   * Absent = declared-list position breaks ties.
   */
  priorityFrom: v.optional(PriorityRefSchema),
  /**
   * Per-step retry policy. Absent = one attempt (any fetch failure
   * aborts the run immediately, today's atomic-refresh behavior).
   */
  retry: v.optional(StepRetryPolicySchema),
  /**
   * Per-attempt timeout in milliseconds — the transport aborts the
   * request (including the body read) past this ceiling. Absent = no
   * ceiling beyond the host's own network stack.
   */
  timeoutMs: v.optional(StepTimeoutMsSchema),
  /**
   * Run the referenced request's pre-request / post-response scripts
   * as part of this step's execution. Absent / false = pure
   * data-source fetch (no scripts — the long-standing chain behavior).
   * Opt-in per step; hosts without a script runtime skip scripts even
   * when set. Chain-run scripts get a read-only host API
   * (`oh.sendRequest` / `oh.variables.set` are rejected), and a failed
   * script or failed `oh.test` assertion fails the step — assertions
   * act as publication gates for the run's captures.
   */
  runScripts: v.optional(v.boolean()),
  /**
   * What the response is held to. Absent = today's rule: any response
   * that arrived completes the step. A criterion that does not hold
   * fails the step, or sends it again under `poll`.
   */
  successCriteria: v.optional(v.array(CriterionSchema)),
  poll: v.optional(StepPollSchema),
});

/**
 * A step that opens a session request and completes when the session is
 * ready to receive (the workflow runs plan, The model). `timeoutMs` is
 * its deadline to become ready. The session is the run's: it is closed
 * when the run ends.
 */
export const ListenWorkflowStepSchema = v.object({
  uid: UidSchema,
  id: StepIdSchema,
  action: v.literal('listen'),
  description: v.optional(v.string()),
  /** Uid of the persisted session request this step opens. */
  sessionRequestUid: UidSchema,
  timeoutMs: StepTimeoutMsSchema,
  /** Run the session request's scripts, under the run's read-only tier. */
  runScripts: v.optional(v.boolean()),
  captures: v.array(CaptureSchema),
  dependsOn: v.optional(v.array(StepIdSchema)),
  runIf: v.optional(StepGateSchema),
  priorityFrom: v.optional(PriorityRefSchema),
});

/**
 * A step that sends one saved message of a `listen` step's request on
 * that step's session. Its captures read the message as sent, or the
 * reply where the kind answers the send itself.
 */
export const SendWorkflowStepSchema = v.object({
  uid: UidSchema,
  id: StepIdSchema,
  action: v.literal('send'),
  description: v.optional(v.string()),
  /** The `listen` step whose session carries the message. */
  on: StepIdSchema,
  /** Uid of the saved message. Absent only where the step ends the input alone. */
  messageUid: v.optional(UidSchema),
  /** After the message, say no more comes from this side — for a kind that has it. */
  endInput: v.optional(v.boolean()),
  captures: v.array(CaptureSchema),
  dependsOn: v.optional(v.array(StepIdSchema)),
  runIf: v.optional(StepGateSchema),
  priorityFrom: v.optional(PriorityRefSchema),
});

/**
 * A step that waits for a message on a `listen` step's session. Its
 * window opens when the step named by `after` starts, and `timeoutMs`
 * counts from there. `address` is a template naming where the message
 * lands — absent for a kind with one stream; `match` picks the message.
 */
export const ExpectWorkflowStepSchema = v.object({
  uid: UidSchema,
  id: StepIdSchema,
  action: v.literal('expect'),
  description: v.optional(v.string()),
  /** The `listen` step whose session is read. */
  on: StepIdSchema,
  /** The trigger: the step whose start opens the window. */
  after: StepIdSchema,
  address: v.optional(v.string()),
  match: v.array(CriterionSchema),
  timeoutMs: StepTimeoutMsSchema,
  /** Take a message the session marks stored, not live. Absent = passed over. */
  includeStored: v.optional(v.boolean()),
  captures: v.array(CaptureSchema),
  dependsOn: v.optional(v.array(StepIdSchema)),
  runIf: v.optional(StepGateSchema),
  priorityFrom: v.optional(PriorityRefSchema),
});

/**
 * A step this build does not know (the workflow runs plan, Laws): its
 * `action` names something other than a call. Only `uid`, `id` and
 * `action` are read; every other key is kept as it is, so a workflow a
 * newer build wrote is stored, synced and written back whole.
 */
export const UnknownWorkflowStepSchema = v.looseObject({
  uid: UidSchema,
  id: StepIdSchema,
  action: v.pipe(v.string(), v.minLength(1), v.notValue('call')),
});

/** A step's `action` where it names something other than a call. */
function nonCallActionOf(step: unknown): string | null {
  if (typeof step !== 'object' || step === null || !('action' in step)) return null;
  return typeof step.action === 'string' && step.action !== 'call' ? step.action : null;
}

/**
 * Whether a step's `action` names something other than a call — what a
 * reader that knows only calls asks before it reads a step.
 */
export function hasUnknownStepAction(step: unknown): boolean {
  return nonCallActionOf(step) !== null;
}

/** The session actions a step may name. */
export const SESSION_STEP_ACTIONS = ['listen', 'send', 'expect'] as const;

/**
 * One workflow step. Picked by `action`, never tried in turn: a step
 * with an action this build does not know is never read as a call, and
 * a step's issues keep the path of the field they are about.
 */
export const WorkflowStepSchema = v.lazy((step) => {
  switch (nonCallActionOf(step)) {
    case null:
      return CallWorkflowStepSchema;
    case 'listen':
      return ListenWorkflowStepSchema;
    case 'send':
      return SendWorkflowStepSchema;
    case 'expect':
      return ExpectWorkflowStepSchema;
    default:
      return UnknownWorkflowStepSchema;
  }
});

// ── Refresh policy ────────────────────────────────────────────────

/**
 * Minimum refresh interval in seconds. Chrome's packed MV3 build
 * clamps `chrome.alarms.create` to a 30-second floor; schemas mirror
 * that so editors can't persist sub-floor values.
 */
export const MIN_REFRESH_INTERVAL_SECONDS = 30;

/**
 * Discriminated union over the four refresh cadences.
 *
 * - `interval` — fire every N seconds.
 * - `expires-in` — read a numeric seconds value from a step's capture
 *   and fire `leadSeconds` BEFORE that many seconds have passed since
 *   the last refresh. Classic OAuth `expires_in` shape.
 * - `expires-at` — read an absolute milliseconds value from a
 *   capture (e.g. a JWT `exp` field) and fire at
 *   `value - leadSeconds * 1000`.
 * - `manual` — never auto-fire; the user refreshes explicitly.
 */
export const RefreshPolicySchema = v.variant('kind', [
  v.object({
    kind: v.literal('interval'),
    seconds: v.pipe(v.number(), v.integer(), v.minValue(MIN_REFRESH_INTERVAL_SECONDS)),
  }),
  v.object({
    kind: v.literal('expires-in'),
    stepId: StepIdSchema,
    captureName: CaptureNameSchema,
    leadSeconds: v.pipe(v.number(), v.integer(), v.minValue(0)),
  }),
  v.object({
    kind: v.literal('expires-at'),
    stepId: StepIdSchema,
    captureName: CaptureNameSchema,
    leadSeconds: v.pipe(v.number(), v.integer(), v.minValue(0)),
  }),
  v.object({
    kind: v.literal('manual'),
  }),
]);

// ── LiveWorkflow ──────────────────────────────────────────────────

/** The longest a workflow may wait between two of its calls. */
export const MAX_WAIT_BETWEEN_CALLS_MS = 60_000;

export const LiveWorkflowSchema = v.object({
  schemaVersion: SchemaVersionSchema,
  uid: UidSchema,
  path: RelativePathSchema,
  name: v.pipe(v.string(), v.minLength(1)),
  description: v.optional(v.string()),
  steps: v.pipe(v.array(WorkflowStepSchema), v.minLength(1)),
  refresh: RefreshPolicySchema,
  enabled: v.boolean(),
  /**
   * Publication gate (CMS pattern). The refresh scheduler + every
   * downstream consumer (LV resolver, sync-warm path) filter on
   * `isWorkflowEffective`, which gates on `published === true`. New
   * workflows from `+ New Live Workflow` start `published: false` so
   * per-keystroke edits stream into a real entity without firing
   * scheduled requests against the user's network. Type-level
   * `published?: boolean`; runtime contract is "anything not `=== true`
   * is draft." Publication is a deliberate Save gate, separate from
   * `enabled`.
   */
  published: v.optional(v.boolean()),
  /**
   * Phase I — reserved for a future parallel-execution runner.
   * Accepted in the schema so UI-side YAML edits round-trip, but the
   * v1 validator (`validateWorkflowShape`) rejects `true` with a
   * structured `parallel-not-yet-implemented` error. Absent / false =
   * sequential execution (today's behavior).
   */
  parallelExecution: v.optional(v.boolean()),
  /**
   * A pace the user sets: each call leaves no sooner than this long
   * after the call before it ended. Absent or 0 = no wait. Never before
   * a `listen`, a `send` or an `expect`, whose deadline already counts.
   */
  waitBetweenCallsMs: v.optional(v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(MAX_WAIT_BETWEEN_CALLS_MS))),
  /**
   * A person paused the workflow's schedule, at this wall-clock ms: no
   * host starts a run nobody asked for while the field is there —
   * `isWorkflowSchedulePaused`. Resume removes it. It syncs with the
   * workflow and is never in its file. One scalar, so a build that
   * predates it holds it as one leaf a removal still reaches.
   */
  schedulePausedAt: v.optional(v.number()),
});

// ── LiveVariable ──────────────────────────────────────────────────

/**
 * Manual-override fixed value — while active, the resolver serves
 * `value` for `{{live.<name>}}`. The scheduler keeps refreshing the
 * backing workflow regardless, so toggling the override off exposes a
 * fresh cached value with no warm-up gap. If `until` is set, the
 * override expires at that wall-clock ms; absent means indefinite.
 */
export const LiveVariableOverrideSchema = v.object({
  value: v.string(),
  until: v.optional(v.pipe(v.number(), v.minValue(0))),
});

export const LiveVariableSchema = v.object({
  schemaVersion: SchemaVersionSchema,
  uid: UidSchema,
  path: RelativePathSchema,
  /** Namespace key: referenced as `{{live.<name>}}`. Unique within the workspace. */
  name: LiveVariableNameSchema,
  description: v.optional(v.string()),
  /** Uid of the owning workflow. */
  workflowUid: UidSchema,
  /** Which step of the workflow this LV reads from. */
  stepId: StepIdSchema,
  /** Which capture within that step supplies the value. */
  captureName: CaptureNameSchema,
  /**
   * When true, rule compile blocks on the backing workflow's refresh
   * if its cache is stale (sync-warm path). Default: async-warm.
   */
  requireFreshOnRuleBuild: v.optional(v.boolean()),
  manualOverride: v.optional(LiveVariableOverrideSchema),
  enabled: v.boolean(),
  /**
   * Publication gate (CMS pattern). Variable resolvers (rule compile,
   * inspector chain) filter on `isLiveVariableEffective`, which gates
   * on `published === true`. New variables from `+ New Live Variable`
   * start `published: false` so per-keystroke edits don't expose
   * half-typed bindings to live `{{live.<name>}}` resolution. Same
   * contract as the workflow gate above.
   */
  published: v.optional(v.boolean()),
});
