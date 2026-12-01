/**
 * Live Variables workflow-run cache row.
 *
 * One row per (workflow × environment), persisted per workspace. The
 * runtime writers (chain runner, scheduler) live in the engine; UI
 * surfaces (live-vars page, observability log) consume the shape via
 * bridge RPC. The pure shape lives here as the single source of truth.
 */

import type { ExecutionPlaceReason } from '../execution-place';
import type { CircuitSnapshot } from '../live';
import type { ExecutionPlaceRole } from './request';

/**
 * How the *producing* host's last refresh of a live value fared, as a
 * closed three-value summary that rides §4 beside the value (WS-C C7):
 *
 *   - `ok` — the last refresh succeeded.
 *   - `source-failing` — the refresh failed at a non-credential step (the
 *     upstream data source is down / erroring).
 *   - `auth-failing` — the refresh failed at the credential/auth step (a
 *     401/403, or a failure on a step that consumes a TOTP code / is
 *     OAuth-authed) — the credential, not the data source, is the problem.
 *
 * Deliberately NOT the circuit / failure-count bookkeeping: a peer reads
 * *presence* from its connection probe and only consults this enum to
 * specialize the "exclusive credential can't refresh" banner copy into
 * "the backend's source is failing" vs "...auth is failing." Pinned to a
 * closed enum so it never widens into host-local circuit state.
 */
export type RefreshHealth = 'ok' | 'source-failing' | 'auth-failing';

/**
 * How one step fared in the last successful run — `completed` (the step
 * executed; its {@link WorkflowRunCache.stepCaptures} entry is from that
 * run) vs `skipped` (its `runIf` gate evaluated false, directly or by
 * cascade from a skipped ancestor; any captures entry is a prior run's
 * value preserved by the skip-merge). A closed two-value enum: failure
 * is not a per-step outcome — a failed run commits nothing (atomic
 * refresh), so the failure point lives on the row-level `lastErrorStepId`.
 */
export type WorkflowStepOutcome = 'completed' | 'skipped';

/**
 * A schedule's fire that found its workflow's place not ready and waits
 * for it: nothing was sent and nothing was counted.
 */
export interface WorkflowPlaceWait {
  /** Wall-clock ms of the first fire that found the place not ready. */
  since: number;
  /** The place the run is set to open its connections at. */
  place: ExecutionPlaceRole;
  /** Why that place is not ready, in the place reader's own word. */
  reason: ExecutionPlaceReason['kind'];
}

/**
 * One workflow's last-extraction snapshot for one environment.
 * Intentionally NOT a valibot schema — the cache is ephemeral and
 * written exclusively by the SW, so the at-rest shape is defined by
 * this interface + the engine's tolerant read path.
 */
export interface WorkflowRunCache {
  workflowUid: string;
  /** Active env uid at extraction time; `null` for the "No environment" state. */
  environmentId: string | null;
  /** `stepId → captureName → extractedValue` across every step. */
  stepCaptures: Record<string, Record<string, string>>;
  /** Wall-clock ms when the last successful extraction completed. */
  extractedAt: number;
  /** Derived expiry (from refresh policy / `expires-in` / `expires-at`), or null if none. */
  expiresAt: number | null;
  /** Per-step response body byte count — observability only, never value bytes. */
  stepResponseBytes: Record<string, number>;
  /**
   * `stepId → outcome` attestation for the last successful run — what
   * lets a consumer tell "ran and captured nothing" from "gate-skipped
   * with a preserved prior value", which `stepCaptures` presence alone
   * cannot (skipped steps keep their prior entries so `{{live.X}}`
   * stays resolvable). Written only by a successful
   * `putWorkflowRunCache`; preserved through a failed refresh (it
   * describes the preserved captures); dropped when a synced remote
   * value lands (this host cannot attest a remote run's per-step
   * outcomes). Host-local runner bookkeeping — never enters
   * {@link LiveValueRecord}, never syncs. Absent on rows that predate
   * the field (tolerant read: fall back to capture presence).
   */
  stepOutcomes?: Record<string, WorkflowStepOutcome>;
  /** Consecutive failed refreshes since the last success. Drives backoff. */
  consecutiveFailures: number;
  /** Wall-clock ms of the last failed refresh. */
  lastErrorAt?: number;
  /** Human-readable last-failure message (truncated to 200 chars). */
  lastErrorMessage?: string;
  /** Step id where the last failure halted — lets the UI pinpoint the broken hop. */
  lastErrorStepId?: string;
  /**
   * `false` when the most recent refresh succeeded at fetching every
   * step but failed during extraction (a capture's json-path / header /
   * regex didn't match). Preserves the cache because the RESPONSE was
   * real; the extractor config is what's wrong.
   */
  lastExtractorOk: boolean;
  /**
   * Circuit-breaker snapshot — persisted alongside cache state so the
   * state machine survives SW eviction. Source of truth for the
   * scheduler's attempt gate + the UI's "retry 2 of 3 in 5s" /
   * "paused · next attempt in 12m" signals.
   */
  circuit: CircuitSnapshot;
  /**
   * Wall-clock ms a server asked this host to stay away until — the
   * latest `Retry-After` of the last run's 429 or 503 responses, kept no
   * later than an hour past the write. A scheduled refresh fires no
   * sooner; a run by hand is never held by it. A later run that meets
   * no such answer keeps it when it fails and clears it when it passes.
   * Host-local runner bookkeeping — never enters {@link LiveValueRecord},
   * never syncs.
   */
  serverWaitUntil?: number;
  /**
   * `true` when an input to this value's production recipe changed —
   * the embedded request's executable surface, the workflow definition,
   * or a variable it resolves — but the value has NOT been re-extracted
   * since. Distinct from time-staleness (`expiresAt`): a definitionally-
   * stale value is wrong-recipe, not merely old. Set on a *manual*-
   * trigger workflow's rows when a material edit lands (the workflow
   * must not auto-run), so the LV picker / inspector can badge "needs
   * re-run." A successful `putWorkflowRunCache` writes a row without
   * this flag, clearing it.
   */
  definitionallyStale?: boolean;
  /**
   * Wall-clock ms when {@link definitionallyStale} flipped false→true —
   * the recipe-change timestamp (WS-C C8 / audit C-1). Stamped beside the
   * flag on the not-stale→stale transition; preserved through a failed
   * refresh; absent whenever the flag is absent.
   *
   * Its purpose is to let a *deferring consumer* (a peer with a connected
   * backend that never produces the value locally) clear the flag safely.
   * The flag's only other clear path is a successful local
   * `putWorkflowRunCache`, which a pure consumer never reaches — so without
   * this timestamp the flag would stick forever on a connected peer (a
   * permanent wrong-"needs re-run" badge + a 30s alarm hot-loop). The merge
   * (`applySyncedLiveValues`) clears the flag when a synced value with
   * `extractedAt ≥ definitionallyStaleSince` lands — that value provably
   * post-dates the recipe change, so it is the corrected value. Comparing a
   * raw fresh value would be unsafe (the backend may push a value it minted
   * *before* the edit reached it); the timestamp gate is what makes the
   * clear correct. Host-local runner bookkeeping — never enters
   * {@link LiveValueRecord}, never syncs.
   */
  definitionallyStaleSince?: number;
  /**
   * Wall-clock ms when this row's value last arrived from a *remote*
   * paired peer over §4 — the cadence-ownership marker (WS-C C8). Set by
   * the receive-side merge when a genuinely-different remote value lands
   * (the producer's own echo is an identical no-op and never stamps it);
   * cleared when *this* host produces the value itself
   * (`putWorkflowRunCache`). Its presence means "the value here is
   * remote-sourced," which a connected peer reads to defer its own
   * cadence to the backend (the peer arms only a near-expiry safety
   * fire instead of the normal lead-time refresh). Host-local runner
   * bookkeeping — never enters {@link LiveValueRecord}, never syncs.
   */
  lastSyncedValueAt?: number;
  /**
   * Wall-clock ms when a connected peer declined to self-refresh this
   * row's *exclusive* credential at the near-expiry escape hatch
   * (WS-C C9). Set when the backend that was producing this remote-sourced
   * value went silent near expiry AND the workflow is `exclusive` (a
   * self-refresh would burn a single-use TOTP code / trip OAuth
   * reuse-detection) — so the peer degrades rather than races. The `live`
   * Status pill reads it to surface "reconnect the desktop app to refresh
   * X" instead of a generic stale-yellow. Cleared the moment a fresh
   * remote value lands (`applySyncedLiveValues`) or this host produces the
   * value itself (`putWorkflowRunCache`). Like {@link lastSyncedValueAt},
   * host-local runner bookkeeping — never enters {@link LiveValueRecord}.
   */
  exclusiveDegradedSince?: number;
  /**
   * Set while this host's scheduled fires wait for the workflow's place.
   * A fire that finds the place not ready keeps it — `since` from the
   * first such fire — and the next fire that finds the place ready lifts
   * it; a run that passes writes a row without it, a run that fails keeps
   * it. Host-local runner bookkeeping — never enters
   * {@link LiveValueRecord}, never syncs.
   */
  placeWait?: WorkflowPlaceWait;
  /**
   * The producing host's last-refresh health for this row (WS-C C7).
   * Unlike the host-local bookkeeping above, this is part of the synced
   * value subset — it rides §4 in {@link LiveValueRecord} so a deferring
   * peer can specialize its degraded banner ("the backend's source is
   * failing" vs "...auth is failing"). The producer sets `'ok'` on a
   * successful {@link putWorkflowRunCache} and the classified failure
   * category on `recordRefreshError`; the receive-side merge mirrors it.
   * Absent ⇒ treated as `'ok'` (no specialization).
   */
  refreshHealth?: RefreshHealth;
}

/**
 * The cross-host-synced projection of a {@link WorkflowRunCache} row —
 * the *value* subset that rides §4 to paired peers (WS-C C6) plus the
 * tiny `refreshHealth` enum (WS-C C7). The derived value + that one
 * health byte cross the wire; every other `WorkflowRunCache` field
 * (`circuit`, `consecutiveFailures`, `lastError*`, `lastExtractorOk`,
 * `serverWaitUntil`, `stepResponseBytes`, `stepOutcomes`, `definitionallyStale`,
 * `definitionallyStaleSince`,
 * `lastSyncedValueAt`, `exclusiveDegradedSince`, `placeWait`) is per-host *runner*
 * bookkeeping that each host derives for itself and never syncs.
 *
 * `workflowUid` + `environmentId` are carried explicitly (not only in
 * the set itemId / run-key) so the receiving host can re-key into its
 * own cache without parsing the composite key.
 *
 * Flagged sensitive at rest + in the snapshot transport: a resolved
 * capture set can hold an access token (a derived secret).
 */
export interface LiveValueRecord {
  workflowUid: string;
  /** Active env uid at extraction time; `null` for the "No environment" state. */
  environmentId: string | null;
  /** `stepId → captureName → extractedValue` across every step. */
  stepCaptures: Record<string, Record<string, string>>;
  /** Wall-clock ms when the last successful extraction completed. */
  extractedAt: number;
  /** Derived expiry (from refresh policy / `expires-in` / `expires-at`), or null if none. */
  expiresAt: number | null;
  /**
   * The producing host's last-refresh health (WS-C C7) — the only
   * non-value field in the synced subset. Lets a deferring peer say *why*
   * an exclusive credential isn't refreshing (source vs auth) instead of a
   * backend-agnostic "reconnect." Absent ⇒ `'ok'`. NOT the circuit / error
   * bookkeeping, which stays host-local (see {@link RefreshHealth}).
   */
  refreshHealth?: RefreshHealth;
}
