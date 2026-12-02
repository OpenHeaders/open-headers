/**
 * Display helpers for Live Variable / Live Workflow editors + sidebar.
 *
 * Pure functions — no React, no bridge calls. Every surface that needs
 * to render a "last refreshed 3m ago" label, a countdown to next fire,
 * or a status color derives it here so the strings stay in lockstep.
 */

import type { LiveWorkflowRunSnapshot } from '@openheaders/core/bridge';
import type { RefreshPolicy } from '@openheaders/core/types';
import type { Translate } from '@openheaders/ui/context/LocaleContext';

export type LiveStatusLevel = 'green' | 'yellow' | 'red' | 'idle';

/**
 * Format a millisecond gap as a compact human string.
 *   - future → "in 45s" / "in 12m" / "in 3h 42m" / "in 2d 4h"
 *   - past → "5s ago" / "2m ago" / "3h 42m ago" / "2d 4h ago"
 *   - absent → "never"
 *
 * Above the minute boundary the larger unit carries the smaller one
 * alongside (`3h 42m`, `2d 4h`) so a 3h 42m countdown doesn't round
 * down to "3h" and hide 42 minutes of imprecision. Sub-minute values
 * stay single-unit — a "45s 200ms" display would be noise for the
 * user, and second-level precision is already what the surface expects.
 * Zero-minor-unit cases collapse cleanly (`3h 0m` → `3h`, `2d 0h` → `2d`).
 */
export function formatRelativeMs(targetMs: number | null | undefined, nowMs: number = Date.now()): string {
  if (targetMs === null || targetMs === undefined) return 'never';
  const diff = targetMs - nowMs;
  const label = formatSpan(Math.abs(diff));
  return diff < 0 ? `${label} ago` : `in ${label}`;
}

/** A length of time, compact, by the rule above: "45s", "12m", "3h 42m", "2d 4h". */
function formatSpan(ms: number): string {
  if (ms < 60_000) return `${Math.max(1, Math.floor(ms / 1000))}s`;
  if (ms < 3_600_000) return `${Math.max(1, Math.floor(ms / 60_000))}m`;
  if (ms < 86_400_000) {
    const hours = Math.floor(ms / 3_600_000);
    const minutes = Math.floor((ms % 3_600_000) / 60_000);
    return minutes > 0 ? `${hours}h ${minutes}m` : `${hours}h`;
  }
  const days = Math.floor(ms / 86_400_000);
  const hours = Math.floor((ms % 86_400_000) / 3_600_000);
  return hours > 0 ? `${days}d ${hours}h` : `${days}d`;
}

/**
 * Pick the snapshot for the active env STRICTLY. Returns `null` when
 * no row is keyed to the active env — even if rows exist for other
 * envs.
 *
 * Cross-env fallback was the previous behavior and produced a
 * dangerous trap: the workflow header would render "green · 28m ago"
 * by silently picking the null-env (or any other env) row, while the
 * resolver — which strictly env-matches at compile time — found
 * nothing for the active env and dropped the rule. Users saw a green
 * badge with broken rules and no diagnostic path.
 *
 * If the caller wants the cross-env state, it should walk `runs`
 * directly (e.g., the per-env table in the workflow header).
 */
export function pickActiveRun(
  runs: LiveWorkflowRunSnapshot[],
  activeEnvironmentId: string | null,
): LiveWorkflowRunSnapshot | null {
  if (runs.length === 0) return null;
  return runs.find((r) => r.environmentId === activeEnvironmentId) ?? null;
}

/**
 * Per-env summary for the workflow header's status table. One entry
 * per env that has a cache row, plus a synthetic "active env, no
 * row" entry when the user's active env has never been refreshed
 * (so the table always shows the actionable state for the env the
 * user is currently using).
 *
 * `isActive` flags the entry that matches the user's active env so
 * the UI can highlight it. Order: active env first, then other envs
 * sorted by most-recently extracted descending (newest at top).
 */
export interface PerEnvRunSummary {
  environmentId: string | null;
  /** `null` when no cache row exists for this env (active-env synthetic only). */
  run: LiveWorkflowRunSnapshot | null;
  isActive: boolean;
}

export function summarizeRunsByEnv(
  runs: LiveWorkflowRunSnapshot[],
  activeEnvironmentId: string | null,
): PerEnvRunSummary[] {
  const out: PerEnvRunSummary[] = [];
  const seenEnvs = new Set<string | null>();
  // Active env first, even when it has no row yet — that's the
  // diagnostic the user needs most.
  const activeRow = runs.find((r) => r.environmentId === activeEnvironmentId) ?? null;
  out.push({ environmentId: activeEnvironmentId, run: activeRow, isActive: true });
  seenEnvs.add(activeEnvironmentId);
  // Other envs sorted by extractedAt descending so the most recently
  // refreshed alternate envs appear first (helpful when the user is
  // diagnosing "where did this token come from?").
  const others = runs
    .filter((r) => !seenEnvs.has(r.environmentId))
    .sort((a, b) => (b.extractedAt ?? 0) - (a.extractedAt ?? 0));
  for (const run of others) {
    out.push({ environmentId: run.environmentId, run, isActive: false });
  }
  return out;
}

/**
 * Aggregate green/yellow/red from a cache snapshot. Matches the
 * live-refresh-scheduler recompute thresholds so the sidebar dot and
 * the footer pill can never disagree about a workflow's health.
 */
export function classifyRun(run: LiveWorkflowRunSnapshot | null, nowMs: number = Date.now()): LiveStatusLevel {
  if (!run) return 'idle';
  // Circuit-breaker state wins over raw failure counts — the state
  // machine is the source of truth for "is this workflow paused /
  // probing / failing?" The fallback to consecutiveFailures covers
  // the brief window where a pre-circuit cache row is still being
  // migrated on read.
  if (run.circuit) {
    if (run.circuit.state === 'open') return 'red';
    if (run.circuit.state === 'half-open') return 'yellow';
    // closed — still yellow if recent pre-breaker failures in play.
    if (run.circuit.consecutiveFailures >= 1) return 'yellow';
  } else {
    if (run.consecutiveFailures >= 5) return 'red';
    if (run.consecutiveFailures >= 1) return 'yellow';
  }
  if (!run.lastExtractorOk) return 'yellow';
  if (run.expiresAt !== null && run.extractedAt > 0) {
    const ttl = run.expiresAt - run.extractedAt;
    if (ttl > 0 && nowMs - run.extractedAt > 2 * ttl) return 'yellow';
  }
  return 'green';
}

// ── Circuit descriptors ────────────────────────────────────────────
//
// One-liner human-readable descriptions of circuit state used by the
// editor header's status line + the Workflow Status sidebar's row
// labels. Identical wording across both surfaces so users learn one
// vocabulary.

export interface CircuitDescriptor {
  /** Short label — fits in a status pill. */
  label: string;
  /** Longer hint shown in a tooltip. */
  hint: string;
  /** Visual tier — matches `classifyRun`. */
  level: LiveStatusLevel;
  /** Whether a "Retry now" button should be surfaced alongside the label. */
  actionable: boolean;
  /**
   * Wall-clock ms of the next scheduled attempt (OPEN state only).
   * Callers render a countdown off `Math.max(0, nextAttemptAt - now)`.
   */
  nextAttemptAt: number | null;
}

export function describeCircuit(run: LiveWorkflowRunSnapshot | null, t: Translate): CircuitDescriptor {
  if (!run?.circuit) {
    return {
      label: t('workbench.editors.live.circuit.idleLabel'),
      hint: t('workbench.editors.live.circuit.idleHint'),
      level: 'idle',
      actionable: true,
      nextAttemptAt: null,
    };
  }
  const c = run.circuit;
  if (c.state === 'open') {
    return {
      label: t('workbench.editors.live.circuit.backingOffLabel'),
      hint: t('workbench.editors.live.circuit.backingOffHint', { count: c.consecutiveFailures }),
      level: 'red',
      actionable: true,
      nextAttemptAt: c.nextAttemptAt,
    };
  }
  if (c.state === 'half-open') {
    return {
      label: t('workbench.editors.live.circuit.probingLabel'),
      hint: t('workbench.editors.live.circuit.probingHint'),
      level: 'yellow',
      actionable: false,
      nextAttemptAt: null,
    };
  }
  // closed
  if (c.consecutiveFailures > 0) {
    const attempt = c.consecutiveFailures + 1;
    return {
      label: t('workbench.editors.live.circuit.retryLabel', { attempt }),
      hint: t('workbench.editors.live.circuit.retryHint'),
      level: 'yellow',
      actionable: true,
      nextAttemptAt: null,
    };
  }
  return {
    label: t('workbench.editors.live.circuit.healthyLabel'),
    hint: t('workbench.editors.live.circuit.healthyHint'),
    level: 'green',
    actionable: false,
    nextAttemptAt: null,
  };
}

/**
 * Format a countdown `"in 15s"` / `"in 12m"` / `"in 3h 42m"` /
 * `"in 2d 4h"` from a future wall-clock ms. Returns `"now"` when the
 * target has passed.
 *
 * Above the minute boundary the larger unit carries the smaller one
 * alongside, matching `formatRelativeMs` — a 3h 42m backoff countdown
 * should read "3h 42m" not "3h" or "4h". Seconds round up via
 * `Math.ceil` so a countdown never shows "0s" at the moment of fire.
 */
export function formatCountdown(targetMs: number | null, nowMs: number = Date.now()): string {
  if (targetMs === null) return '';
  const diff = targetMs - nowMs;
  if (diff <= 0) return 'now';
  if (diff < 60_000) return `in ${Math.ceil(diff / 1000)}s`;
  if (diff < 3_600_000) return `in ${Math.ceil(diff / 60_000)}m`;
  if (diff < 86_400_000) {
    const hours = Math.floor(diff / 3_600_000);
    const minutes = Math.floor((diff % 3_600_000) / 60_000);
    return minutes > 0 ? `in ${hours}h ${minutes}m` : `in ${hours}h`;
  }
  const days = Math.floor(diff / 86_400_000);
  const hours = Math.floor((diff % 86_400_000) / 3_600_000);
  return hours > 0 ? `in ${days}d ${hours}h` : `in ${days}d`;
}

// ── Policy-aware schedule wording ──────────────────────────────────
//
// The cache's `expiresAt` field means different things depending on
// the refresh policy:
//
//   - `interval`    — derived as `extractedAt + seconds`. It's the
//                     NEXT auto-refresh tick, NOT a semantic expiry.
//                     Saying "expires in 3h" is wrong: nothing expires
//                     at that moment; the scheduler just ticks.
//   - `expires-in`  — derived from a captured `expires_in` value. IS a
//                     real expiry (OAuth-style TTL). Auto-refresh
//                     fires `leadSeconds` earlier to avoid racing a
//                     just-expired token against the next request.
//   - `expires-at`  — derived from a captured absolute-ms timestamp.
//                     Same — real expiry, refresh `leadSeconds` early.
//   - `manual`      — no auto-refresh at all; `expiresAt` stays null.
//
// `describeRunSchedule` returns the policy-appropriate chunks for one
// cache row, so the editor status line + sidebar dashboard speak the
// same vocabulary.
//
// Returns an ordered list of `{text, tone}` so the caller can render
// each chunk with the right typography (`secondary` for neutral info,
// `warning` for a looming expiry, `danger` handled upstream for
// errors + circuit).

export interface ScheduleChunk {
  text: string;
  tone: 'secondary' | 'warning';
}

export function describeRunSchedule(
  run: LiveWorkflowRunSnapshot,
  policy: RefreshPolicy,
  t: Translate,
  nowMs: number = Date.now(),
  /** A person paused the schedule: nothing runs again by itself, so no chunk says when. */
  paused = false,
): ScheduleChunk[] {
  const chunks: ScheduleChunk[] = [];
  if (run.extractedAt > 0) {
    chunks.push({
      text: t('workbench.editors.live.schedule.last', { when: formatRelativeMs(run.extractedAt, nowMs) }),
      tone: 'secondary',
    });
  }
  switch (policy.kind) {
    case 'manual':
      chunks.push({ text: t('workbench.editors.live.schedule.manualOnly'), tone: 'secondary' });
      break;
    case 'interval':
      // `expiresAt` here is the scheduler's next-tick target, not an
      // actual token expiry. Word it accordingly.
      if (run.expiresAt != null && !paused) {
        const again = runsAgainChunk(run.expiresAt, t, nowMs);
        if (again !== null) chunks.push(again);
      }
      break;
    case 'expires-in':
    case 'expires-at': {
      // The captured value IS a real expiry. Show it; if leadSeconds
      // is set, also surface the auto-refresh moment so the user sees
      // both "token dies at X" and "we'll refresh at X−lead".
      if (run.expiresAt == null) break;
      const expiryTone: 'secondary' | 'warning' = run.expiresAt - nowMs < 0 ? 'warning' : 'secondary';
      chunks.push({
        text: t('workbench.editors.live.schedule.expires', { when: formatRelativeMs(run.expiresAt, nowMs) }),
        tone: expiryTone,
      });
      const leadMs = policy.leadSeconds * 1000;
      if (leadMs > 0 && !paused) {
        const refreshAt = run.expiresAt - leadMs;
        // Only worth showing when distinct enough from the expiry to
        // matter (> 30s gap).
        if (run.expiresAt - refreshAt > 30_000) {
          const again = runsAgainChunk(refreshAt, t, nowMs);
          if (again !== null) chunks.push(again);
        }
      }
      break;
    }
  }
  const waitsUntil = paused ? null : serverWaitFireAt(run, policy, nowMs);
  if (waitsUntil !== null) {
    chunks.push({
      text: t('workbench.editors.live.status.serverWait', { countdown: formatCountdown(waitsUntil, nowMs) }),
      tone: 'warning',
    });
  }
  return chunks;
}

/** A schedule a person paused: when, and who — by name — where the pause names a person this surface can name. */
export interface SchedulePause {
  at: number;
  by?: string;
}

/**
 * What a surface says of a schedule a person paused: the word, who where
 * a name is known, and when. The time is the pausing device's own, so
 * one ahead of this clock reads as just now.
 */
export function describeSchedulePause(pause: SchedulePause, t: Translate, nowMs: number = Date.now()): string {
  const when = formatRelativeMs(Math.min(pause.at, nowMs - 1000), nowMs);
  return pause.by === undefined
    ? t('workbench.editors.live.status.pausedSince', { when })
    : t('workbench.editors.live.status.pausedSinceBy', { name: pause.by, when });
}

/** When the schedule runs a row again — said only for a time still ahead. */
function runsAgainChunk(at: number, t: Translate, nowMs: number): ScheduleChunk | null {
  if (at <= nowMs) return null;
  return {
    text: t('workbench.editors.live.schedule.runsAgain', { when: formatRelativeMs(at, nowMs) }),
    tone: 'secondary',
  };
}

/**
 * A healthy scheduled row past its own time: its host runs it as soon as
 * its alarm floor allows. The host tells no page that time — a due row is
 * armed again at the floor on every store change — so a surface says it
 * without a number.
 */
export function isScheduleDue(
  run: LiveWorkflowRunSnapshot,
  policy: RefreshPolicy,
  nowMs: number = Date.now(),
): boolean {
  if (run.consecutiveFailures > 0 || (run.circuit?.state ?? 'closed') !== 'closed') return false;
  if (serverWaitFireAt(run, policy, nowMs) !== null) return false;
  const at = policyRunsAgainAt(run, policy);
  return at !== null && at <= nowMs;
}

/** When the refresh policy alone runs a healthy row again; `null` where it names no time. */
function policyRunsAgainAt(run: LiveWorkflowRunSnapshot, policy: RefreshPolicy): number | null {
  if (policy.kind === 'manual' || run.expiresAt == null) return null;
  return policy.kind === 'interval' ? run.expiresAt : run.expiresAt - policy.leadSeconds * 1000;
}

/**
 * The time a scheduled workflow's next attempt waits for because its
 * server asked: the later of the server's time and a paused circuit's
 * own. `null` where no server's wait holds the schedule — none was
 * asked, it has passed, the workflow runs by hand only, or a healthy
 * row's own next run is later anyway.
 */
export function serverWaitFireAt(
  run: LiveWorkflowRunSnapshot | null,
  policy: RefreshPolicy,
  nowMs: number = Date.now(),
): number | null {
  if (run === null || policy.kind === 'manual') return null;
  const asked = run.serverWaitUntil;
  if (asked === undefined || asked <= nowMs) return null;
  const circuitState = run.circuit?.state ?? 'closed';
  if (run.consecutiveFailures === 0 && circuitState === 'closed') {
    const own = policyRunsAgainAt(run, policy);
    if (own !== null && own >= asked) return null;
  }
  return Math.max(asked, circuitState === 'open' ? (run.circuit.nextAttemptAt ?? 0) : 0);
}

/**
 * What a row says while its scheduled fires wait for the workflow's
 * place: how long, for which place, and why. `null` for a row that does
 * not wait. The row's mark names one reason for a server that is not
 * connected and a workspace that has none; which of the two it is, is the
 * page's own fact (`workspaceHasServer`).
 */
export function describePlaceWait(
  run: LiveWorkflowRunSnapshot | null,
  workspaceHasServer: boolean,
  t: Translate,
  nowMs: number = Date.now(),
): string | null {
  const wait = run?.placeWait;
  if (wait === undefined) return null;
  const duration = formatSpan(Math.max(0, nowMs - wait.since));
  if (wait.place === 'desktop-app') return t('workbench.editors.live.status.waitDesktopApp', { duration });
  if (wait.place === 'workspace-server') {
    if (wait.reason === 'server-off') return t('workbench.editors.live.status.waitServerOff', { duration });
    return t(
      workspaceHasServer ? 'workbench.editors.live.status.waitServer' : 'workbench.editors.live.status.waitNoServer',
      { duration },
    );
  }
  return t('workbench.editors.live.status.waitPlace', { duration });
}

export function statusColor(level: LiveStatusLevel): string {
  switch (level) {
    case 'green':
      return 'var(--ant-color-success, #52c41a)';
    case 'yellow':
      return 'var(--ant-color-warning, #faad14)';
    case 'red':
      return 'var(--ant-color-error, #ff4d4f)';
    default:
      return 'var(--ant-color-text-tertiary, #999)';
  }
}

/**
 * Describe a refresh policy in one short phrase. Used in editor summaries
 * and the sidebar's per-LV subtitle so the user immediately sees whether
 * a workflow re-runs on its own or only when they press Run.
 */
export function describeRefreshPolicy(policy: RefreshPolicy, t: Translate): string {
  switch (policy.kind) {
    case 'interval':
      return t('workbench.editors.live.policy.interval', { seconds: policy.seconds });
    case 'expires-in':
      return t('workbench.editors.live.policy.expiresIn', {
        source: `step.${policy.stepId}.${policy.captureName}`,
        lead: policy.leadSeconds,
      });
    case 'expires-at':
      return t('workbench.editors.live.policy.expiresAt', {
        source: `step.${policy.stepId}.${policy.captureName}`,
        lead: policy.leadSeconds,
      });
    case 'manual':
      return t('workbench.editors.live.policy.manual');
  }
}

function formatInterval(seconds: number): string {
  if (seconds >= 3600 && seconds % 3600 === 0) return `${seconds / 3600} h`;
  if (seconds >= 60 && seconds % 60 === 0) return `${seconds / 60} min`;
  return `${seconds} s`;
}

/** When a workflow runs, in a word or two — the schedule button of its header. */
export function describeSchedule(policy: RefreshPolicy, t: Translate): string {
  switch (policy.kind) {
    case 'manual':
      return t('workbench.editors.live.workflow.scheduleManual');
    case 'interval':
      return t('workbench.editors.live.workflow.scheduleEvery', { interval: formatInterval(policy.seconds) });
    case 'expires-in':
    case 'expires-at':
      return t('workbench.editors.live.workflow.scheduleBeforeExpiry');
  }
}

// ── Per-step run state (graph overlay) ─────────────────────────────
//
// The whole-run vocabulary above (`classifyRun`) answers "how is this
// workflow doing?"; the graph overlay needs the per-node refinement
// "how did THIS step fare in the run the cache describes?". Derived
// entirely at consume time from one cache row — never cached itself.

export type StepRunState = 'completed' | 'failed' | 'extract-failed' | 'skipped' | 'not-run';

/**
 * Classify one step's state from the active run row.
 *
 *   - `failed` / `extract-failed` — the row's `lastErrorStepId` marks
 *     where the most recent attempt halted (a success clears it), with
 *     `lastExtractorOk: false` refining fetch-vs-extractor fault.
 *   - `completed` / `skipped` — the runner's per-step attestation for
 *     the last successful run (`stepOutcomes`).
 *   - `not-run` — no row, no attestation, no captures: the step has
 *     never been part of a successful run (new step, or never run).
 *
 * Tolerant read: rows written before `stepOutcomes` existed (or merged
 * from a remote peer, which drops the host-local attestation) fall back
 * to capture presence — present ⇒ `completed`, absent ⇒ `not-run`; the
 * ran-vs-skipped refinement returns after the next local run.
 */
export function classifyStepRun(run: LiveWorkflowRunSnapshot | null, stepId: string): StepRunState {
  if (!run) return 'not-run';
  if (run.lastErrorStepId === stepId) return run.lastExtractorOk ? 'failed' : 'extract-failed';
  const outcome = run.stepOutcomes?.[stepId];
  if (outcome === 'completed') return 'completed';
  if (outcome === 'skipped') return 'skipped';
  if (run.stepCaptures[stepId] !== undefined) return 'completed';
  return 'not-run';
}

/** Short human label per step state — tooltip vocabulary, one phrase each. */
export function describeStepRun(state: StepRunState, t: Translate): string {
  switch (state) {
    case 'completed':
      return t('workbench.editors.live.stepRun.completed');
    case 'failed':
      return t('workbench.editors.live.stepRun.failed');
    case 'extract-failed':
      return t('workbench.editors.live.stepRun.extractFailed');
    case 'skipped':
      return t('workbench.editors.live.stepRun.skipped');
    case 'not-run':
      return t('workbench.editors.live.stepRun.notRun');
  }
}

/** Mask a string for the default reveal-off display. */
export function maskValue(value: string, t: Translate): string {
  if (!value) return t('workbench.editors.live.maskEmpty');
  if (value.length <= 2) return '••';
  return '••••••••';
}

/** Read the captured value for an LV binding from a run snapshot. */
export function readCapture(run: LiveWorkflowRunSnapshot | null, stepId: string, captureName: string): string | null {
  if (!run) return null;
  return run.stepCaptures[stepId]?.[captureName] ?? null;
}
