/**
 * Definitional-freshness detectors (LF1–LF4) — host-neutral.
 *
 * A live workflow's cached token is a function of four recipe inputs:
 * the request its steps embed (LF1), the variable VALUES that request
 * resolves (LF2), the workflow DEFINITION itself (LF3), and any
 * UPSTREAM live value its request embeds (LF4). When any of those
 * changes, every value the workflow already cached was minted by a
 * recipe that no longer exists.
 *
 * Each detector flags the affected `(workflow, env)` cache rows
 * definitionally stale: every surface that shows the value says it
 * needs a re-run, and the first run after — on the workflow's schedule,
 * or a person's press — clears the flag.
 *
 * An EDIT never starts a run (the workflow runs plan, Decisions log,
 * S86): for a changed request, variable or definition (LF1–LF3) the
 * flag is the whole treatment, whatever the workflow's schedule — when
 * a workflow runs is its person's to say, and a save may be the first
 * of several. The cadence does not read the flag either.
 *
 * The chained case alone starts one (LF4): an upstream workflow made a
 * new value — no edit — so a non-manual consumer runnable right now
 * refreshes its ACTIVE env at once; a value built on the old one may no
 * longer be accepted where it is sent.
 *
 * This module owns the detector state (per-workspace fingerprint
 * baselines + debounce timers + the cascade bucket) and its own
 * subscriptions to the host-neutral oracle store events. A host wires it
 * once via {@link startDefinitionalFreshness}, passing the single
 * host-specific seam — `refreshNow`, a gated immediate refresh of one
 * `(workspace, workflow, env)` identity (the extension's sync-warm
 * adapter path / the desktop's gated fire), which the cascade alone
 * calls. Both hosts share one definition of "the recipe changed."
 */

export { startDefinitionalFreshness, stopDefinitionalFreshness } from './lifecycle';
export { __resetLiveCascadeBaseline, __setLiveCascadeRefreshDebounceMs } from './live-cascade';
export { __setRequestEditRefreshDebounceMs } from './request-edit';
export type { RefreshNow } from './shared';
export { __setVariableEditRefreshDebounceMs } from './variable-edit';
export { __resetWorkflowDefinitionBaseline } from './workflow-definition';
