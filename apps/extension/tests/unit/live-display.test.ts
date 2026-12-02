/**
 * Pure helpers in `workbench/components/live/live-display.ts` — the
 * single source of truth for "what env is this cache row for, what
 * does it look like to the user". Keeping the env-selection contract
 * pinned in tests prevents the cross-env fallback bug from ever
 * silently coming back (the previous behavior made the workflow
 * header lie about freshness when the active env had no row).
 */

import { initialCircuitSnapshot } from '@openheaders/core/live';
import type { RefreshPolicy } from '@openheaders/core/types';
import { DEFAULT_LOCALE, getTranslator } from '@openheaders/i18n';
import {
  classifyStepRun,
  describeCircuit,
  describePlaceWait,
  describeRunSchedule,
  describeSchedule,
  describeSchedulePause,
  formatCountdown,
  formatRelativeMs,
  isScheduleDue,
  pickActiveRun,
  serverWaitFireAt,
  summarizeRunsByEnv,
} from '@openheaders/ui/workbench/components/live/live-display';
import type { LiveWorkflowRunSnapshot } from '@utils/bridge';
import { describe, expect, it } from 'vitest';

const t = getTranslator(DEFAULT_LOCALE);

function makeRun(overrides: Partial<LiveWorkflowRunSnapshot> = {}): LiveWorkflowRunSnapshot {
  return {
    workflowUid: 'wf01',
    environmentId: null,
    stepCaptures: {},
    extractedAt: 1_700_000_000_000,
    expiresAt: null,
    stepResponseBytes: {},
    consecutiveFailures: 0,
    lastExtractorOk: true,
    circuit: initialCircuitSnapshot(),
    ...overrides,
  };
}

describe('a person’s pause and a circuit’s backoff are two words', () => {
  const NOW = 1_700_050_000_000;

  it('a pause says the word and when', () => {
    expect(describeSchedulePause({ at: NOW - 2 * 3_600_000 }, t, NOW)).toBe('paused · 2h ago');
    expect(describeSchedulePause({ at: NOW - 45_000 }, t, NOW)).toBe('paused · 45s ago');
  });

  it('a pause that names a person says who, before when', () => {
    expect(describeSchedulePause({ at: NOW - 2 * 3_600_000, by: 'John Doe' }, t, NOW)).toBe(
      'paused by John Doe · 2h ago',
    );
  });

  it('a pause that names nobody says no name, and no empty place for one', () => {
    expect(describeSchedulePause({ at: NOW - 45_000, by: undefined }, t, NOW)).toBe('paused · 45s ago');
  });

  it('a pause stamped by a device whose clock is ahead reads as just now, never as a time to come', () => {
    expect(describeSchedulePause({ at: NOW + 90_000 }, t, NOW)).toBe('paused · 1s ago');
    expect(describeSchedulePause({ at: NOW + 90_000, by: 'John Doe' }, t, NOW)).toBe('paused by John Doe · 1s ago');
  });

  it('an open circuit is said to back off, not to be paused', () => {
    const open = makeRun({
      consecutiveFailures: 3,
      circuit: { ...initialCircuitSnapshot(), state: 'open', consecutiveFailures: 3, nextAttemptAt: NOW + 60_000 },
    });

    expect(describeCircuit(open, t)).toMatchObject({ label: 'backing off', level: 'red', nextAttemptAt: NOW + 60_000 });
  });
});

describe('describePlaceWait', () => {
  const NOW = 1_700_050_000_000;
  const MINUTE = 60_000;
  /** John Doe closed the desktop app 13 hours and 50 minutes ago. */
  const SINCE = NOW - (13 * 60 + 50) * MINUTE;

  it('says nothing for a row that does not wait, and nothing with no row', () => {
    expect(describePlaceWait(makeRun(), true, t, NOW)).toBeNull();
    expect(describePlaceWait(null, true, t, NOW)).toBeNull();
  });

  it('says how long the row has waited for the desktop app', () => {
    const run = makeRun({ placeWait: { since: SINCE, place: 'desktop-app', reason: 'preference-unavailable' } });
    expect(describePlaceWait(run, false, t, NOW)).toBe('Waiting 13h 50m for the desktop app · not connected');
    expect(describePlaceWait(run, false, t, SINCE + 2 * MINUTE)).toBe('Waiting 2m for the desktop app · not connected');
  });

  it('tells a server that is not connected from a workspace that has none by the page’s own fact', () => {
    const run = makeRun({ placeWait: { since: SINCE, place: 'workspace-server', reason: 'preference-unavailable' } });
    expect(describePlaceWait(run, true, t, NOW)).toBe('Waiting 13h 50m for the server · not connected');
    expect(describePlaceWait(run, false, t, NOW)).toBe('Waiting 13h 50m for a server · this workspace has none');
  });

  it('says the setting that keeps requests off a server, whether the workspace has one or not', () => {
    const run = makeRun({ placeWait: { since: SINCE, place: 'workspace-server', reason: 'server-off' } });
    expect(describePlaceWait(run, true, t, NOW)).toBe('Waiting 13h 50m for the server · turned off in Settings');
    expect(describePlaceWait(run, false, t, NOW)).toBe('Waiting 13h 50m for the server · turned off in Settings');
  });

  it('names no place where none of this device’s can run the workflow', () => {
    const run = makeRun({ placeWait: { since: SINCE, place: 'here', reason: 'no-runtime' } });
    expect(describePlaceWait(run, true, t, NOW)).toBe('Waiting 13h 50m for a place that can run it');
  });

  it('never counts backwards: a mark a moment ahead of the page’s clock reads as a second', () => {
    const run = makeRun({ placeWait: { since: NOW + 500, place: 'desktop-app', reason: 'preference-unavailable' } });
    expect(describePlaceWait(run, false, t, NOW)).toBe('Waiting 1s for the desktop app · not connected');
  });
});

describe('pickActiveRun', () => {
  it('returns the row strictly matching the active env', () => {
    const a = makeRun({ environmentId: 'env-a' });
    const b = makeRun({ environmentId: 'env-b' });
    expect(pickActiveRun([a, b], 'env-a')).toBe(a);
    expect(pickActiveRun([a, b], 'env-b')).toBe(b);
  });

  it('returns null when no row matches the active env (NO cross-env fallback)', () => {
    // The prior implementation fell back to the null-env row, which
    // produced a "looks green but doesn't resolve" trap: the badge
    // showed a fresh capture from a different env while the SW-side
    // resolver (strict env match) found nothing for the active env.
    const nullRun = makeRun({ environmentId: null });
    const otherRun = makeRun({ environmentId: 'env-other' });
    expect(pickActiveRun([nullRun, otherRun], 'env-corp')).toBeNull();
  });

  it('returns the null-env row when active env IS null (still strict)', () => {
    const nullRun = makeRun({ environmentId: null });
    const otherRun = makeRun({ environmentId: 'env-other' });
    expect(pickActiveRun([nullRun, otherRun], null)).toBe(nullRun);
  });

  it('returns null on an empty run list', () => {
    expect(pickActiveRun([], 'env-corp')).toBeNull();
    expect(pickActiveRun([], null)).toBeNull();
  });
});

describe('summarizeRunsByEnv', () => {
  it('always lists the active env first, even when no row exists for it', () => {
    const otherRun = makeRun({ environmentId: 'env-other', extractedAt: 100 });
    const summary = summarizeRunsByEnv([otherRun], 'env-corp');
    expect(summary).toHaveLength(2);
    expect(summary[0]).toMatchObject({ environmentId: 'env-corp', run: null, isActive: true });
    expect(summary[1]).toMatchObject({ environmentId: 'env-other', isActive: false });
  });

  it('marks the active env entry with its existing row when present', () => {
    const activeRun = makeRun({ environmentId: 'env-corp', extractedAt: 200 });
    const otherRun = makeRun({ environmentId: 'env-other', extractedAt: 100 });
    const summary = summarizeRunsByEnv([activeRun, otherRun], 'env-corp');
    expect(summary[0]).toMatchObject({ environmentId: 'env-corp', run: activeRun, isActive: true });
  });

  it('sorts non-active envs by extractedAt descending', () => {
    const oldRun = makeRun({ environmentId: 'env-old', extractedAt: 100 });
    const newRun = makeRun({ environmentId: 'env-new', extractedAt: 500 });
    const summary = summarizeRunsByEnv([oldRun, newRun], 'env-corp');
    // Active env first (no row), then envs by extractedAt descending.
    expect(summary[0].environmentId).toBe('env-corp');
    expect(summary[1].environmentId).toBe('env-new');
    expect(summary[2].environmentId).toBe('env-old');
  });

  it('handles the all-empty case — single active-env entry with null run', () => {
    const summary = summarizeRunsByEnv([], 'env-corp');
    expect(summary).toEqual([{ environmentId: 'env-corp', run: null, isActive: true }]);
  });

  it('does NOT duplicate the active env when a row already exists for it', () => {
    const activeRun = makeRun({ environmentId: 'env-corp', extractedAt: 200 });
    const summary = summarizeRunsByEnv([activeRun], 'env-corp');
    expect(summary).toHaveLength(1);
    expect(summary[0]).toMatchObject({ environmentId: 'env-corp', run: activeRun, isActive: true });
  });
});

// ── describeRunSchedule ─────────────────────────────────────────────
//
// The cache's `expiresAt` field is written by the chain adapter with
// policy-specific semantics:
//   - `interval`    → extractedAt + seconds (next scheduler tick, NOT
//                     a semantic expiry — value is still valid)
//   - `expires-in`  → extractedAt + captured_seconds (real token TTL)
//   - `expires-at`  → captured_absolute_ms (real token expiry)
//   - `manual`      → always null (no scheduler)
//
// Using the same "expires in X" label across all policies confused
// users on interval workflows — nothing expires there; the value is
// fresh until the scheduler ticks. These tests pin the policy-aware
// vocabulary so every surface (editor header, sidebar dashboard,
// future tooltips) speaks the same language.

describe('describeRunSchedule', () => {
  const NOW = 1_700_000_000_000;

  it('interval policy — says "runs again" instead of "expires"', () => {
    const run = makeRun({ extractedAt: NOW - 60_000, expiresAt: NOW + 240_000 });
    const policy: RefreshPolicy = { kind: 'interval', seconds: 300 };
    const chunks = describeRunSchedule(run, policy, t, NOW);
    const labels = chunks.map((c) => c.text);
    expect(labels).toContain('last 1m ago');
    expect(labels).toContain('runs again in 4m');
    // No "expires" wording for interval — the cached value doesn't
    // actually expire; the scheduler just ticks at expiresAt.
    expect(labels.some((l) => l.startsWith('expires'))).toBe(false);
  });

  it('expires-in policy — says "expires" and optionally "runs again" when leadSeconds gap is significant', () => {
    const run = makeRun({ extractedAt: NOW - 60_000, expiresAt: NOW + 600_000 });
    const policy: RefreshPolicy = {
      kind: 'expires-in',
      stepId: 'step1',
      captureName: 'expires_in',
      leadSeconds: 60,
    };
    const chunks = describeRunSchedule(run, policy, t, NOW);
    const labels = chunks.map((c) => c.text);
    expect(labels.some((l) => l.startsWith('expires'))).toBe(true);
    // leadSeconds is 60s and the gap (600s) is large enough to
    // surface both — real token expiry + refresh window.
    expect(labels.some((l) => l.startsWith('runs again'))).toBe(true);
  });

  it('expires-in policy — suppresses the "runs again" chunk when leadSeconds gap is < 30s', () => {
    const run = makeRun({ extractedAt: NOW - 60_000, expiresAt: NOW + 60_000 });
    const policy: RefreshPolicy = {
      kind: 'expires-in',
      stepId: 'step1',
      captureName: 'expires_in',
      leadSeconds: 10, // gap between expiry and refresh is only 10s
    };
    const chunks = describeRunSchedule(run, policy, t, NOW);
    const labels = chunks.map((c) => c.text);
    expect(labels.some((l) => l.startsWith('expires'))).toBe(true);
    // Two nearly-identical timestamps would be noise; only expiry shown.
    expect(labels.some((l) => l.startsWith('runs again'))).toBe(false);
  });

  it('expires-at policy — treats the captured ms as true expiry', () => {
    const run = makeRun({ extractedAt: NOW - 60_000, expiresAt: NOW + 300_000 });
    const policy: RefreshPolicy = {
      kind: 'expires-at',
      stepId: 'step1',
      captureName: 'exp',
      leadSeconds: 30,
    };
    const chunks = describeRunSchedule(run, policy, t, NOW);
    const labels = chunks.map((c) => c.text);
    expect(labels.some((l) => l.startsWith('expires'))).toBe(true);
  });

  it('manual policy — says "runs manually"', () => {
    const run = makeRun({ extractedAt: NOW - 60_000, expiresAt: null });
    const policy: RefreshPolicy = { kind: 'manual' };
    const chunks = describeRunSchedule(run, policy, t, NOW);
    const labels = chunks.map((c) => c.text);
    expect(labels).toEqual(['last 1m ago', 'runs manually']);
  });

  it('past-expired token — flags the expiry chunk with warning tone', () => {
    const run = makeRun({ extractedAt: NOW - 3600_000, expiresAt: NOW - 60_000 });
    const policy: RefreshPolicy = {
      kind: 'expires-in',
      stepId: 'step1',
      captureName: 'expires_in',
      leadSeconds: 60,
    };
    const chunks = describeRunSchedule(run, policy, t, NOW);
    const expiresChunk = chunks.find((c) => c.text.startsWith('expires'));
    expect(expiresChunk).toBeDefined();
    expect(expiresChunk?.tone).toBe('warning');
  });

  it('a schedule a person paused promises no next run: the row keeps when it ran and when its value expires', () => {
    const every5m: RefreshPolicy = { kind: 'interval', seconds: 300 };
    const fresh = makeRun({ extractedAt: NOW - 60_000, expiresAt: NOW + 240_000 });
    expect(describeRunSchedule(fresh, every5m, t, NOW, true).map((c) => c.text)).toEqual(['last 1m ago']);

    const expiring: RefreshPolicy = { kind: 'expires-in', stepId: 'step1', captureName: 'expires_in', leadSeconds: 60 };
    const token = makeRun({ extractedAt: NOW - 60_000, expiresAt: NOW + 600_000 });
    const labels = describeRunSchedule(token, expiring, t, NOW, true).map((c) => c.text);
    expect(labels.some((l) => l.startsWith('expires'))).toBe(true);
    expect(labels.some((l) => l.startsWith('runs again'))).toBe(false);

    // A server's wait counts down to an attempt that is not coming.
    const asked = makeRun({ extractedAt: NOW - 320_000, expiresAt: NOW - 20_000, serverWaitUntil: NOW + 120_000 });
    expect(describeRunSchedule(asked, every5m, t, NOW).length).toBe(2);
    expect(describeRunSchedule(asked, every5m, t, NOW, true).map((c) => c.text)).toEqual(['last 5m ago']);
  });

  it('says no time for a run whose time has passed — the row is being run, or about to be', () => {
    const overdue = makeRun({ extractedAt: NOW - 320_000, expiresAt: NOW - 20_000 });
    const every5m: RefreshPolicy = { kind: 'interval', seconds: 300 };
    expect(describeRunSchedule(overdue, every5m, t, NOW).map((c) => c.text)).toEqual(['last 5m ago']);
    expect(isScheduleDue(overdue, every5m, NOW)).toBe(true);
  });

  it('a row is due only when healthy, scheduled, past its own time and held by no server’s wait', () => {
    const every5m: RefreshPolicy = { kind: 'interval', seconds: 300 };
    const overdue = makeRun({ extractedAt: NOW - 320_000, expiresAt: NOW - 20_000 });
    expect(isScheduleDue(makeRun({ extractedAt: NOW - 60_000, expiresAt: NOW + 240_000 }), every5m, NOW)).toBe(false);
    expect(isScheduleDue(overdue, { kind: 'manual' }, NOW)).toBe(false);
    expect(isScheduleDue({ ...overdue, consecutiveFailures: 1 }, every5m, NOW)).toBe(false);
    expect(isScheduleDue({ ...overdue, serverWaitUntil: NOW + 60_000 }, every5m, NOW)).toBe(false);
    // An expiry's own time is its lead before the expiry.
    const expiring = makeRun({ extractedAt: NOW - 3_000_000, expiresAt: NOW + 30_000 });
    const lead60: RefreshPolicy = { kind: 'expires-in', stepId: 'step1', captureName: 'expires_in', leadSeconds: 60 };
    expect(isScheduleDue(expiring, lead60, NOW)).toBe(true);
  });

  it('omits the "last ..." chunk when the cache has never been populated', () => {
    const run = makeRun({ extractedAt: 0, expiresAt: null });
    const policy: RefreshPolicy = { kind: 'interval', seconds: 300 };
    const chunks = describeRunSchedule(run, policy, t, NOW);
    const labels = chunks.map((c) => c.text);
    expect(labels.some((l) => l.startsWith('last'))).toBe(false);
  });
});

describe('a schedule its server pushed back', () => {
  const NOW = 1_700_000_000_000;
  const ASKED = NOW + 720_000;
  const every5m: RefreshPolicy = { kind: 'interval', seconds: 300 };
  const failing = (overrides: Partial<LiveWorkflowRunSnapshot> = {}): LiveWorkflowRunSnapshot =>
    makeRun({
      extractedAt: NOW - 600_000,
      expiresAt: NOW - 300_000,
      consecutiveFailures: 1,
      circuit: { ...initialCircuitSnapshot(), consecutiveFailures: 1, lastErrorAt: NOW },
      serverWaitUntil: ASKED,
      ...overrides,
    });

  it('says so, with the time to its next attempt, in the warning tone', () => {
    const chunks = describeRunSchedule(failing(), every5m, t, NOW);
    expect(chunks.at(-1)).toEqual({ text: 'The server asked to wait · next attempt in 12m', tone: 'warning' });
  });

  it('counts to a paused circuit’s own time where that is the later one', () => {
    const paused = failing({
      circuit: { ...initialCircuitSnapshot(), state: 'open', consecutiveFailures: 3, nextAttemptAt: NOW + 1_800_000 },
    });
    expect(serverWaitFireAt(paused, every5m, NOW)).toBe(NOW + 1_800_000);
    expect(serverWaitFireAt(failing(), every5m, NOW)).toBe(ASKED);
  });

  it('says nothing once the time has passed, with no ask, or for a workflow run by hand only', () => {
    expect(serverWaitFireAt(failing(), every5m, ASKED)).toBeNull();
    expect(serverWaitFireAt(failing({ serverWaitUntil: undefined }), every5m, NOW)).toBeNull();
    expect(serverWaitFireAt(failing(), { kind: 'manual' }, NOW)).toBeNull();
    expect(serverWaitFireAt(null, every5m, NOW)).toBeNull();
    const labels = describeRunSchedule(failing(), { kind: 'manual' }, t, NOW).map((c) => c.text);
    expect(labels).toEqual(['last 10m ago', 'runs manually']);
  });

  it('says nothing on a healthy row whose own next run is later anyway', () => {
    const healthy = makeRun({ extractedAt: NOW - 60_000, expiresAt: NOW + 3_540_000, serverWaitUntil: ASKED });
    expect(serverWaitFireAt(healthy, { kind: 'interval', seconds: 3600 }, NOW)).toBeNull();
    // Its own run comes first: the server's time is what the schedule waits for.
    expect(serverWaitFireAt({ ...healthy, expiresAt: NOW + 240_000 }, every5m, NOW)).toBe(ASKED);
  });
});

describe('describeSchedule — when a workflow runs, in a word', () => {
  it('says Manual for a workflow that runs on a press alone', () => {
    expect(describeSchedule({ kind: 'manual' }, t)).toBe('Manual');
  });

  it('says an interval in its largest whole unit', () => {
    expect(describeSchedule({ kind: 'interval', seconds: 45 }, t)).toBe('Every 45 s');
    expect(describeSchedule({ kind: 'interval', seconds: 300 }, t)).toBe('Every 5 min');
    expect(describeSchedule({ kind: 'interval', seconds: 90 }, t)).toBe('Every 90 s');
    expect(describeSchedule({ kind: 'interval', seconds: 7200 }, t)).toBe('Every 2 h');
    expect(describeSchedule({ kind: 'interval', seconds: 5400 }, t)).toBe('Every 90 min');
  });

  it('says Before expiry for both expiry kinds', () => {
    const source = { stepId: 'login', captureName: 'expires_in', leadSeconds: 60 };
    expect(describeSchedule({ kind: 'expires-in', ...source }, t)).toBe('Before expiry');
    expect(describeSchedule({ kind: 'expires-at', ...source }, t)).toBe('Before expiry');
  });
});

// ── formatRelativeMs + formatCountdown precision ───────────────────
//
// Above the 1h boundary both formatters must include the minutes
// component — a 3h 42m countdown that reads "in 3h" hides 42 minutes
// of slack and misleads users reading the sidebar at a glance.

describe('formatRelativeMs precision', () => {
  const NOW = 1_700_000_000_000;

  it('sub-minute targets stay single-unit (seconds)', () => {
    expect(formatRelativeMs(NOW + 15_000, NOW)).toBe('in 15s');
    expect(formatRelativeMs(NOW - 15_000, NOW)).toBe('15s ago');
  });

  it('sub-hour targets stay single-unit (minutes)', () => {
    expect(formatRelativeMs(NOW + 42 * 60_000, NOW)).toBe('in 42m');
    expect(formatRelativeMs(NOW - 42 * 60_000, NOW)).toBe('42m ago');
  });

  it('hour-range targets include the minutes remainder', () => {
    // 3h 42m
    const target = NOW + 3 * 3_600_000 + 42 * 60_000;
    expect(formatRelativeMs(target, NOW)).toBe('in 3h 42m');
    expect(formatRelativeMs(NOW - (3 * 3_600_000 + 42 * 60_000), NOW)).toBe('3h 42m ago');
  });

  it('hour-range targets collapse "0m" remainder into plain hours', () => {
    expect(formatRelativeMs(NOW + 3 * 3_600_000, NOW)).toBe('in 3h');
  });

  it('day-range targets include the hour remainder', () => {
    // 2d 4h
    const target = NOW + 2 * 86_400_000 + 4 * 3_600_000;
    expect(formatRelativeMs(target, NOW)).toBe('in 2d 4h');
  });

  it('day-range targets collapse "0h" remainder into plain days', () => {
    expect(formatRelativeMs(NOW + 2 * 86_400_000, NOW)).toBe('in 2d');
  });

  it('returns "never" for null/undefined targets', () => {
    expect(formatRelativeMs(null, NOW)).toBe('never');
    expect(formatRelativeMs(undefined, NOW)).toBe('never');
  });
});

describe('formatCountdown precision', () => {
  const NOW = 1_700_000_000_000;

  it('says "now" when the target has already passed', () => {
    expect(formatCountdown(NOW - 1000, NOW)).toBe('now');
    expect(formatCountdown(NOW, NOW)).toBe('now');
  });

  it('hour-range countdowns include minutes ("in 3h 42m", not "in 3h")', () => {
    const target = NOW + 3 * 3_600_000 + 42 * 60_000;
    expect(formatCountdown(target, NOW)).toBe('in 3h 42m');
  });

  it('hour-range countdowns collapse "0m" remainder', () => {
    expect(formatCountdown(NOW + 2 * 3_600_000, NOW)).toBe('in 2h');
  });

  it('day-range countdowns include hours ("in 1d 6h")', () => {
    const target = NOW + 86_400_000 + 6 * 3_600_000;
    expect(formatCountdown(target, NOW)).toBe('in 1d 6h');
  });

  it('seconds round up — a 100ms countdown shows "in 1s" not "in 0s"', () => {
    expect(formatCountdown(NOW + 100, NOW)).toBe('in 1s');
  });
});

describe('classifyStepRun', () => {
  it('returns not-run when the env has no cache row', () => {
    expect(classifyStepRun(null, 'root')).toBe('not-run');
  });

  it('reads the runner attestation: completed vs skipped vs not-run', () => {
    const run = makeRun({
      stepCaptures: { root: { token: 'tok' }, gated: { token: 'old' } },
      stepOutcomes: { root: 'completed', gated: 'skipped' },
    });
    expect(classifyStepRun(run, 'root')).toBe('completed');
    // Skipped step with skip-merge-preserved prior captures — presence
    // of captures must NOT be read as "ran"; the attestation wins.
    expect(classifyStepRun(run, 'gated')).toBe('skipped');
    expect(classifyStepRun(run, 'brand-new-step')).toBe('not-run');
  });

  it('a zero-capture completed step is completed, not not-run', () => {
    const run = makeRun({ stepCaptures: { ping: {} }, stepOutcomes: { ping: 'completed' } });
    expect(classifyStepRun(run, 'ping')).toBe('completed');
  });

  it('the failure point wins over a stale completed attestation', () => {
    const run = makeRun({
      stepCaptures: { root: { token: 'tok' } },
      stepOutcomes: { root: 'completed' },
      lastErrorStepId: 'root',
      lastErrorMessage: 'HTTP 500',
      lastExtractorOk: true,
    });
    expect(classifyStepRun(run, 'root')).toBe('failed');
  });

  it('extractor mismatch at the failure point classifies extract-failed', () => {
    const run = makeRun({
      lastErrorStepId: 'root',
      lastErrorMessage: 'Capture "token": no match',
      lastExtractorOk: false,
    });
    expect(classifyStepRun(run, 'root')).toBe('extract-failed');
  });

  it('tolerant read: no attestation falls back to capture presence', () => {
    // Rows written before stepOutcomes existed, or merged from a
    // remote peer (which drops the host-local attestation).
    const run = makeRun({ stepCaptures: { root: { token: 'tok' } } });
    expect(classifyStepRun(run, 'root')).toBe('completed');
    expect(classifyStepRun(run, 'gated')).toBe('not-run');
  });
});
