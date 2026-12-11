/**
 * `CdpAttachController` — the SW-side reconciler that owns the locked
 * invariant
 *
 *     attached = { tabs with a standing ask } − { tabs settled for their page }
 *                ∩ { master switch ON }
 *
 * It is the **only** code that drives a tab into CDP. Every attach/detach
 * is this reconciler recomputing the set and applying the delta — never an
 * imperative one-off `attach` sprinkled elsewhere. Concurrent CDP across N
 * tabs, global teardown on flag-OFF, and no-attach-when-OFF all fall out of
 * the one rule, not separate code paths.
 *
 * Every reason a tab is or is not attached is an input — there is no step
 * that holds the reconciler back from its own derivation:
 *
 *   - **asks** — who wants the tab debugged ({@link asksFor}): DevTools
 *     open on it (`noteDevtoolsSessions`, fed by `devtools-port-presence`
 *     with each DevTools session's token), an explicit pin (`notePinned` /
 *     `noteUnpinned`), the active-tab scope reaching it (`noteActiveTab`,
 *     fed by `cdp-active-tab` with the last *attachable* active tab), or a
 *     following Inspect window holding it (`noteFollowedTab`, fed by
 *     `inspector-window`). `setScopeMode`, fed by `inspection.cdpScope`,
 *     chooses which of them are live; default `devtools`.
 *   - **answers** — the user's Cancel on the browser's debugging bar
 *     ({@link CdpAnswers}). It answers the asks standing for the tab at
 *     that moment: those DevTools sessions are refused, a pin is taken
 *     back, the active-tab scope is paused, the following window's ask is
 *     paused. Only an ask with a new identity attaches again — DevTools
 *     reopened, the tab pinned again, the scope chosen again, following
 *     turned on again — or the answer taken back (`resume`). Until
 *     then the tab is paused, and the state says so. The host keeps the
 *     answers for the browser session, and nothing attaches before they
 *     are readable.
 *   - **outcomes** — the browser refused the tab, or let go of it, for the
 *     page it holds. Remembered until the tab loads a new page
 *     (`noteDocument`, fed by `cdp-tab-document`) or is asked for anew, so
 *     a page the debugger cannot enter costs one try, not one per input
 *     change.
 *   - **the master switch** — `setEnabled`, fed by `inspection.cdpEnabled`.
 *     Default OFF, so a live build attaches nothing until it flips. OFF
 *     holds no answers: turning Debug mode off and on starts over.
 *
 * Each newly-desired tab pairs `source.attach(tabId)` with
 * `router.route(tabId, 'cdp')` and, once committed, a `replay.replay(tabId)`
 * that re-applies the tab's derived standing CDP control state (§4.6 replay
 * over persistence). Each newly-undesired tab pairs `source.detach(tabId)`
 * with `router.route(tabId, 'heuristic')` and `replay.release(tabId)`. The
 * router keeps the no-double-feed invariant; the source owns the chrome
 * handshake; the replay owns the control-plane state. All together.
 *
 * A tab that is in the desired set gets the **full** control suite — there
 * is no observe-vs-control split. What any individual rule does on an
 * in-scope tab is the rule's own job (enabled / published / conditions);
 * `isInScope` is the single gate the host's `deriveState` reads.
 *
 * Effect-only over its inputs: it names no chrome API. The plumbing lives
 * in the `correlator-host` observers; the router, the source and the kept
 * answers are injected via narrow interfaces.
 *
 * Async gap. `source.attach` is a `Promise<void>` — the
 * `chrome.debugger.attach` → `Network.enable` handshake. A
 * connect→disconnect race during that window must not leave a half-attached
 * tab, so per-tab operations are serialized through a chain and each link
 * re-reads the current desire after the await: if the tab fell out of the
 * desired set while attaching, it is detached again and never routed to cdp.
 *
 * What is kept. The asks and the outcomes are derived from live inputs and
 * self-recover on SW wake (ports lazy-reconnect, the active-tab observer
 * re-queries, settings re-seed). The answers are the user's decisions and
 * cannot be re-read from anywhere, so the host keeps them.
 */

import type { CdpScopeMode } from '@openheaders/core/types';
import {
  asksFor,
  type CdpAnswers,
  type CdpAskInputs,
  createMemoryCdpAnswers,
  type FollowedTab,
  isAsked,
  pausedTabs,
  scopeHasActive,
} from './cdp-asks';
import type { TabSourceRouter } from './tab-source-router';

/** The slice of the debugger source the reconciler drives. */
interface DebuggerSourceRef {
  attach(tabId: number): Promise<void>;
  detach(tabId: number): Promise<void>;
  onDetach(listener: (tabId: number, reason: string) => void): () => void;
}

/** The slice of the router the reconciler drives. */
type RouterRef = Pick<TabSourceRouter, 'route'>;

/**
 * Re-applies a tab's derived standing CDP control state after a (re-)attach,
 * and releases it on detach — the §4.6 "replay over persistence" seam. The
 * controller drives it in lock-step with attach/detach; the host wires it to
 * the {@link CdpTabControlPort} plus the per-tab state derivation. Both
 * methods are fire-and-forget from the controller's view: a control-command
 * failure must never knock the tab off a committed CDP attachment, so the
 * host implementation owns its own async + error handling.
 */
export interface CdpControlReplay {
  replay(tabId: number): void;
  release(tabId: number): void;
}

export interface CdpAttachControllerOptions {
  readonly source: DebuggerSourceRef;
  readonly router: RouterRef;
  /**
   * Optional control-plane replay seam (§4.6). Absent in the pure
   * observation build (T1) and in tests that don't exercise replay; present
   * once the debug-mode control plane is wired.
   */
  readonly replay?: CdpControlReplay;
  /**
   * The user's kept answers. Absent, they live in memory for this
   * controller alone — hosts with no session storage, and tests.
   */
  readonly answers?: CdpAnswers;
}

/**
 * A fault that knocked a tab off the CDP path, surfaced for the status
 * pill: `source.attach` rejected and the tab stays heuristic-owned. The
 * user's Cancel on the debugging bar is not one — it is an answer, and
 * shows as a paused tab.
 */
export interface CdpAttachFault {
  readonly kind: 'attach-failed';
  readonly tabId: number;
}

/**
 * The reconciler's effective state, read-only. `enabled` is the master
 * switch; `attachedTabs` is the committed desired set (the roster the
 * footer renders, each entry a tab the user can jump to); `lastFault` is
 * the most-recent fault (last-event-wins, matching the Status snapshot
 * model), cleared on a flag flip and on the next clean attach.
 */
export interface CdpAttachState {
  readonly enabled: boolean;
  readonly attachedTabs: readonly number[];
  /**
   * Tabs an ask stands for that are not attached yet: the handshake with
   * the browser is under way, or waits for the kept answers. On its way in,
   * such a tab is neither attached nor outside the scope, and a surface
   * that speaks of the tab must not say either. Empty while the master
   * switch is OFF.
   */
  readonly attachingTabs: readonly number[];
  /**
   * Tabs the user's Cancel keeps out while something still asks for them
   * ({@link pausedTabs}) — what a surface offers to resume. Empty while the
   * master switch is OFF, which holds no answers.
   */
  readonly pausedTabs: readonly number[];
  /**
   * Tabs explicitly pinned into scope — the per-tab overlay, surfaced
   * independently of `attachedTabs` because a pin is recorded even while the
   * master switch is OFF (it just doesn't attach yet). The control surface
   * reads this so the "include this tab" toggle reflects the pin before the
   * user enables inspection.
   */
  readonly pinnedTabs: readonly number[];
  readonly lastFault: CdpAttachFault | null;
}

/**
 * Observe the reconciler's effective state. The status reporter reads the
 * baseline via {@link getState} then subscribes via {@link onChange};
 * `setEnabled` and the chrome plumbing stay off this narrow surface.
 */
export interface CdpAttachObservable {
  getState(): CdpAttachState;
  onChange(listener: (state: CdpAttachState) => void): () => void;
  /** Whether a tab is explicitly pinned — the roster's per-tab pin flag. */
  isPinned(tabId: number): boolean;
  /**
   * Wall-clock ms just before the debugger was asked onto a tab it is on now:
   * every request this attachment watched started after it, and every request
   * an earlier attachment watched started before. None for a tab it is not on.
   */
  attachedAt(tabId: number): number | undefined;
}

/** The part of the state no attach or detach announces, as one comparable key. */
function derivedKey(state: CdpAttachState): string {
  return `${state.pausedTabs.join()}|${state.attachingTabs.join()}`;
}

export class CdpAttachController implements CdpAttachObservable {
  private readonly source: DebuggerSourceRef;
  private readonly router: RouterRef;
  private readonly replay: CdpControlReplay | undefined;
  private readonly answers: CdpAnswers;
  private readonly unsubscribeDetach: () => void;

  /** Live DevTools session tokens per tab (ask input). */
  private readonly sessions = new Map<number, readonly string[]>();
  /** Tabs explicitly pinned into scope (ask input). */
  private readonly pinned = new Set<number>();
  /** The current attachable active tab, or null (ask input). */
  private activeTab: number | null = null;
  /** The tab a following Inspect window holds, or null (ask input). */
  private followed: FollowedTab | null = null;
  /** Which asks the selected scope turns on (input flag). */
  private scopeMode: CdpScopeMode = 'devtools';
  /** Master switch (input flag); driven by `inspection.cdpEnabled`. */
  private enabled = false;
  /** Tabs the browser refused or let go of, for the page they hold. */
  private readonly settled = new Set<number>();
  /** Tabs we hold a committed CDP attachment for (the derived desired set), each with when it was asked for. */
  private readonly attached = new Map<number, number>();
  /** Per-tab op chain — serializes attach/detach so races can't interleave. */
  private readonly pending = new Map<number, Promise<void>>();
  /** Most-recent fault for the status pill; see {@link CdpAttachState}. */
  private lastFault: CdpAttachFault | null = null;
  /** The paused and the attaching tabs as last fanned — a change of them alone is a change of state. */
  private fannedDerived = '|';
  /** Status observers — fed the effective state on every change. */
  private readonly changeListeners = new Set<(state: CdpAttachState) => void>();

  constructor(options: CdpAttachControllerOptions) {
    this.source = options.source;
    this.router = options.router;
    this.replay = options.replay;
    this.answers = options.answers ?? createMemoryCdpAnswers();
    this.unsubscribeDetach = this.source.onDetach((tabId, reason) => this.handleDetach(tabId, reason));
    // The kept answers become readable: what they pause is known from here.
    void this.answers.ready.then(() => this.fanDerived());
  }

  /**
   * The tab's live DevTools sessions changed (`[]` — DevTools closed, the
   * tab closed, or the background was evicted). A session not seen before
   * is a new ask, so the tab's remembered outcome no longer holds.
   */
  noteDevtoolsSessions(tabId: number, sessions: readonly string[]): void {
    const before = this.sessions.get(tabId) ?? [];
    if (sessions.some((session) => !before.includes(session))) this.settled.delete(tabId);
    if (sessions.length === 0) this.sessions.delete(tabId);
    else this.sessions.set(tabId, sessions);
    this.scheduleTab(tabId);
    this.fanDerived();
  }

  /**
   * The current attachable active tab changed. `null` clears it (the active
   * tab was closed and no attachable tab took its place). Only meaningful
   * under the `active` / `both` scope modes; stored regardless so a later
   * mode switch reconciles against a current value. An active-tab scope
   * newly reaching a tab is that tab's ask, so its remembered outcome no
   * longer holds.
   */
  noteActiveTab(tabId: number | null): void {
    if (this.activeTab === tabId) return;
    this.activeTab = tabId;
    if (tabId !== null && scopeHasActive(this.scopeMode)) this.settled.delete(tabId);
    this.reconcile();
    this.fanDerived();
  }

  /**
   * The tab a following Inspect window holds changed (`null` — it holds
   * none, or stands under no ask of following). The ask is one for every
   * tab the window moves to; reaching a tab is that tab's ask, so its
   * remembered outcome no longer holds.
   */
  noteFollowedTab(followed: FollowedTab | null): void {
    const before = this.followed;
    if (before?.tabId === followed?.tabId && before?.turnOn === followed?.turnOn) return;
    this.followed = followed;
    if (followed !== null) this.settled.delete(followed.tabId);
    if (before !== null) this.scheduleTab(before.tabId);
    if (followed !== null) this.scheduleTab(followed.tabId);
    this.fanDerived();
  }

  /**
   * The scope mode is `mode` — seeded at start and on every change. A pause
   * answered the active-tab ask of the mode it was made under; under any
   * other mode that ask is gone, and choosing the mode again is a new one.
   */
  setScopeMode(mode: CdpScopeMode): void {
    void this.answers.ready.then(() => {
      const paused = this.answers.pausedScope();
      if (paused !== undefined && paused !== mode) this.answers.resumeScope();
      this.fanDerived();
    });
    if (this.scopeMode === mode) return;
    this.scopeMode = mode;
    // Another scope asks differently: what was settled under the old one is tried anew.
    this.settled.clear();
    this.reconcile();
  }

  /** A tab was pinned into scope — a new ask for it. Reconciles. */
  notePinned(tabId: number): void {
    if (this.pinned.has(tabId)) return;
    this.pinned.add(tabId);
    this.settled.delete(tabId);
    this.reconcile();
    // The pinned set is part of the observable state, so a pin emits even when
    // the master switch is OFF (no attach happens, but the control toggle must
    // reflect the pin immediately). When ON, the async attach emits again.
    this.emit();
  }

  /** A tab was unpinned. Updates the overlay set + reconciles. */
  noteUnpinned(tabId: number): void {
    if (!this.pinned.delete(tabId)) return;
    this.reconcile();
    this.emit();
  }

  /** Whether a tab is explicitly pinned (the per-tab overlay). */
  isPinned(tabId: number): boolean {
    return this.pinned.has(tabId);
  }

  attachedAt(tabId: number): number | undefined {
    return this.attached.get(tabId);
  }

  /**
   * The tab's main frame committed a page the debugger may enter. Whatever
   * the browser did with the page before says nothing of this one.
   */
  noteDocument(tabId: number): void {
    if (!this.settled.delete(tabId)) return;
    this.scheduleTab(tabId);
    this.fanDerived();
  }

  /**
   * The tab closed. Its pin and its answers have no source that clears
   * them on its own — the DevTools and active-tab inputs fan their own
   * teardown — so they are dropped here, with its remembered outcome.
   */
  forgetTab(tabId: number): void {
    this.settled.delete(tabId);
    this.answers.forgetTab(tabId);
    this.noteUnpinned(tabId);
    this.fanDerived();
  }

  /**
   * The user took their Cancel back for the tab: what was answered for it
   * is dropped — its refused DevTools sessions, and the pause of the
   * active-tab scope or of the following window's ask where that is what
   * keeps it out — so the asks its inputs make stand again. A new ask like
   * any other: the tab's remembered outcome no longer holds.
   */
  resume(tabId: number): void {
    void this.answers.ready.then(() => {
      this.answers.forgetTab(tabId);
      if (this.activeTab === tabId) this.answers.resumeScope();
      if (this.followed?.tabId === tabId) this.answers.resumeFollow();
      this.settled.delete(tabId);
      this.scheduleTab(tabId);
      this.fanDerived();
    });
  }

  /**
   * Whether a tab is currently in the CDP scope — the single gate the
   * host's `deriveState` reads to decide whether to compile the debug-tier
   * control state (Fetch patterns, overrides) for it. True for any tab the
   * derivation desires: a tab in scope gets the full suite, with no separate
   * observe-vs-control flag.
   */
  isInScope(tabId: number): boolean {
    return this.isDesired(tabId);
  }

  /**
   * The master switch is `enabled` — seeded at start and on every change.
   * OFF holds no answers, whether flipped here or found off at a wake.
   */
  setEnabled(enabled: boolean): void {
    if (!enabled) this.answers.clear();
    if (this.enabled === enabled) return;
    this.enabled = enabled;
    // A flag flip is a fresh start: any stale fault or remembered outcome no
    // longer describes the current intent (OFF clears it; ON re-attempts cleanly).
    this.lastFault = null;
    this.settled.clear();
    this.reconcile();
    this.emit();
  }

  /** Detach every CDP tab + drop chrome subscriptions. Tests / SW shutdown. */
  dispose(): void {
    this.unsubscribeDetach();
    for (const tabId of [...this.attached.keys()]) {
      this.attached.delete(tabId);
      void this.source.detach(tabId);
      this.replay?.release(tabId);
    }
    this.sessions.clear();
    this.pinned.clear();
    this.settled.clear();
    this.pending.clear();
    this.changeListeners.clear();
    this.activeTab = null;
    this.followed = null;
    this.scopeMode = 'devtools';
    this.enabled = false;
    this.lastFault = null;
  }

  // ── observability (status pill) ──────────────────────────────────────

  /** Snapshot the effective state. */
  getState(): CdpAttachState {
    return {
      enabled: this.enabled,
      attachedTabs: [...this.attached.keys()],
      attachingTabs: [...this.namedTabs()].filter((tabId) => !this.attached.has(tabId) && this.isDesired(tabId)),
      pausedTabs: this.enabled ? pausedTabs(this.askInputs(), this.answers) : [],
      pinnedTabs: [...this.pinned],
      lastFault: this.lastFault,
    };
  }

  /** Subscribe to effective-state changes. Returns the unsubscribe handle. */
  onChange(listener: (state: CdpAttachState) => void): () => void {
    this.changeListeners.add(listener);
    return () => {
      this.changeListeners.delete(listener);
    };
  }

  /** Fan the current effective state to every observer. */
  private emit(): void {
    const state = this.getState();
    this.fannedDerived = derivedKey(state);
    for (const listener of this.changeListeners) listener(state);
  }

  /**
   * Fan the state when the paused or the attaching tabs moved. They are
   * derived from inputs and answers that can change with no attach or
   * detach to announce them.
   */
  private fanDerived(): void {
    if (derivedKey(this.getState()) !== this.fannedDerived) this.emit();
  }

  // ── reconcile ────────────────────────────────────────────────────────

  /**
   * Recompute the desired set and converge every affected tab toward it.
   * Edge-triggered; the actual attach/detach is serialized and re-evaluated
   * per tab in {@link applyTab}, so the latest inputs always win regardless
   * of in-flight handshakes. Iterates every tab any input or the current
   * attachment touches, so a tab that just left the desired set still gets a
   * convergence step that detaches it.
   */
  private reconcile(): void {
    for (const tabId of new Set<number>([...this.namedTabs(), ...this.attached.keys()])) {
      this.scheduleTab(tabId);
    }
  }

  /** Every tab an ask-bearing input names — the tabs an ask can stand for. */
  private namedTabs(): Set<number> {
    const named = new Set<number>([...this.sessions.keys(), ...this.pinned]);
    if (this.activeTab !== null) named.add(this.activeTab);
    if (this.followed !== null) named.add(this.followed.tabId);
    return named;
  }

  private askInputs(): CdpAskInputs {
    return {
      scopeMode: this.scopeMode,
      sessions: this.sessions,
      pinned: this.pinned,
      activeTab: this.activeTab,
      followed: this.followed,
    };
  }

  private isDesired(tabId: number): boolean {
    if (!this.enabled || this.settled.has(tabId)) return false;
    return isAsked(tabId, this.askInputs(), this.answers);
  }

  /** Append a convergence step to the tab's serialized op chain. */
  private scheduleTab(tabId: number): void {
    const prev = this.pending.get(tabId) ?? Promise.resolve();
    const next = prev.then(() => this.applyTab(tabId));
    this.pending.set(tabId, next);
    void next.finally(() => {
      if (this.pending.get(tabId) === next) this.pending.delete(tabId);
    });
  }

  /**
   * Converge one tab to its current desired state. Waits for the kept
   * answers first — a woken background must know what the user refused
   * before it attaches anything. Re-reads the inputs at run time and
   * re-checks after the attach await, so a tab that fell out of the desired
   * set mid-handshake leaves the tab detached and heuristic-owned (never
   * routed to cdp).
   */
  private async applyTab(tabId: number): Promise<void> {
    await this.answers.ready;
    const wantAttached = this.isDesired(tabId);
    const isAttached = this.attached.has(tabId);

    if (wantAttached && !isAttached) {
      // Read before the ask: a request the attachment watches starts after it.
      const askedAt = Date.now();
      try {
        await this.source.attach(tabId);
      } catch {
        // A real `chrome.debugger.attach` failure (not a tolerated
        // already-attached race): the tab never enters `attached`, stays
        // heuristic-owned, and the failure surfaces on the status pill. The
        // page it holds is settled — the same page is not tried again.
        this.settled.add(tabId);
        this.lastFault = { kind: 'attach-failed', tabId };
        this.emit();
        return;
      }
      if (!this.isDesired(tabId)) {
        // The tab fell out of the desired set (DevTools closed, focus moved,
        // flag flipped, the user cancelled) while attaching — undo the
        // handshake and leave the tab heuristic-owned.
        await this.source.detach(tabId);
        return;
      }
      this.attached.set(tabId, askedAt);
      this.router.route(tabId, 'cdp', Date.now());
      // Replay the tab's derived standing CDP control state onto the fresh
      // attachment (§4.6) — recomputed from canonical rules + scope, never
      // restored from cached imperative state.
      this.replay?.replay(tabId);
      // A clean attach supersedes any prior fault (last-event-wins).
      this.lastFault = null;
      this.emit();
      return;
    }

    if (!wantAttached && isAttached) {
      this.attached.delete(tabId);
      await this.source.detach(tabId);
      this.router.route(tabId, 'heuristic', Date.now());
      this.replay?.release(tabId);
      // A flag-OFF teardown already emitted "Off" in `setEnabled`; only a
      // per-tab release while still ON moves the rendered roster.
      if (this.enabled) this.emit();
    }
  }

  // ── chrome-initiated detach ──────────────────────────────────────────

  /**
   * `chrome.debugger.onDetach` fired — banner Cancel (`canceled_by_user`),
   * tab close (`target_closed`), or the (likely-dead in multi-client Chrome)
   * `replaced_with_devtools`. The source already cleared its own attachment
   * state; what is left is to say WHY the tab is out, as an input, and let
   * the derivation stand: a Cancel answers the asks that stood for the tab,
   * any other reason settles the page it holds. Neither is attached again by
   * a later input that says nothing new about the tab.
   */
  private handleDetach(tabId: number, reason: string): void {
    const byUser = reason === 'canceled_by_user';
    if (byUser) this.answerNo(tabId);
    if (!this.attached.delete(tabId)) {
      // A Cancel that beat the handshake still took a pin back.
      if (byUser) this.emit();
      return;
    }
    if (!byUser) this.settled.add(tabId);
    this.router.route(tabId, 'heuristic', Date.now());
    // The attachment died underneath us — drop the control-plane state so a
    // later re-attach replays cleanly from empty (never restores stale).
    this.replay?.release(tabId);
    // No fault either way: a Cancel shows as the paused tab it leaves, any
    // other reason (tab close, …) just drops the roster.
    this.emit();
  }

  /** The user said no on the debugging bar: answer every ask standing for the tab. */
  private answerNo(tabId: number): void {
    for (const ask of asksFor(tabId, this.askInputs(), this.answers)) {
      if (ask.kind === 'devtools') this.answers.refuseSessions(tabId, ask.sessions);
      else if (ask.kind === 'pin') this.pinned.delete(tabId);
      else if (ask.kind === 'active') this.answers.pauseScope(ask.scopeMode);
      else this.answers.pauseFollow(ask.turnOn);
    }
  }
}
