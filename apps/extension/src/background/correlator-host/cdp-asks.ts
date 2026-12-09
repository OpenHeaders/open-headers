/**
 * Who asks for a tab to be debugged, and what the user answered.
 *
 * An ASK is a reason a tab should be attached, and each kind has an
 * identity, so an ask made again is told apart from the one the user
 * already answered:
 *
 *   - `devtools` — DevTools is open on the tab. Its identity is the
 *     DevTools session token, minted once per DevTools-open; closing and
 *     reopening DevTools is a new ask.
 *   - `pin` — the tab is pinned into scope. A pin is the user's own
 *     decision, so a "no" to it is simply the pin taken back.
 *   - `active` — the scope follows the active tab. One standing ask for
 *     the whole browser, identified by the scope mode it stands under.
 *   - `follow` — the Inspect window follows the tab in front. One standing
 *     ask for every tab the window moves to, identified by the turn-on of
 *     following it stands under; it counts where DevTools open on the tab
 *     counts.
 *
 * An ANSWER is the user's Cancel on the browser's debugging bar. It
 * answers the asks standing for the tab at that moment and nothing else:
 * an ask with a new identity attaches again.
 *
 * Pure: no browser API. The reconciler derives from this; the host keeps
 * the answers for the browser session behind {@link CdpAnswers}.
 */

import type { CdpScopeMode } from '@openheaders/core/types';

/** The tab a following Inspect window holds, and the turn-on of following it is asked for under. */
export interface FollowedTab {
  readonly tabId: number;
  readonly turnOn: string;
}

/** The reconciler's ask-bearing inputs, as they stand now. */
export interface CdpAskInputs {
  readonly scopeMode: CdpScopeMode;
  /** Live DevTools session tokens per tab. */
  readonly sessions: ReadonlyMap<number, readonly string[]>;
  readonly pinned: ReadonlySet<number>;
  /** The current attachable tab, or null. */
  readonly activeTab: number | null;
  /** The tab a following Inspect window holds, or null. */
  readonly followed: FollowedTab | null;
}

/**
 * The user's answers. Kept by the host for the browser session — the
 * lifetime of a tab id — so a woken background still knows them.
 */
export interface CdpAnswers {
  /** Resolves once the kept answers are readable; nothing attaches before it. */
  readonly ready: Promise<void>;
  /** The DevTools sessions of a tab the user said no to. */
  refusedSessions(tabId: number): readonly string[];
  /** The scope mode whose standing active-tab ask the user paused, if any. */
  pausedScope(): CdpScopeMode | undefined;
  /** The turn-on of following whose standing ask the user paused, if any. */
  pausedFollow(): string | undefined;
  refuseSessions(tabId: number, sessions: readonly string[]): void;
  pauseScope(mode: CdpScopeMode): void;
  resumeScope(): void;
  pauseFollow(turnOn: string): void;
  resumeFollow(): void;
  /** Drop everything answered for a tab (it closed, or the user resumed it). */
  forgetTab(tabId: number): void;
  /** Drop every answer (Debug mode is off). */
  clear(): void;
}

/** An ask standing for a tab, with what a "no" to it would answer. */
export type CdpAsk =
  | { readonly kind: 'devtools'; readonly sessions: readonly string[] }
  | { readonly kind: 'pin' }
  | { readonly kind: 'active'; readonly scopeMode: CdpScopeMode }
  | { readonly kind: 'follow'; readonly turnOn: string };

function scopeHasDevtools(mode: CdpScopeMode): boolean {
  return mode === 'devtools' || mode === 'both';
}

/** Whether the scope mode follows the active tab. */
export function scopeHasActive(mode: CdpScopeMode): boolean {
  return mode === 'active' || mode === 'both';
}

/** The tab's live DevTools sessions, when the scope asks by DevTools and one of them is unanswered. */
function devtoolsAsk(tabId: number, inputs: CdpAskInputs, answers: CdpAnswers): readonly string[] | null {
  if (!scopeHasDevtools(inputs.scopeMode)) return null;
  const live = inputs.sessions.get(tabId);
  if (live === undefined) return null;
  const refused = answers.refusedSessions(tabId);
  return live.some((session) => !refused.includes(session)) ? live : null;
}

function activeAsk(tabId: number, inputs: CdpAskInputs, answers: CdpAnswers): boolean {
  return scopeHasActive(inputs.scopeMode) && inputs.activeTab === tabId && answers.pausedScope() !== inputs.scopeMode;
}

/** The turn-on the tab is asked for under, when a following Inspect window holds it and that ask is unanswered. */
function followAsk(tabId: number, inputs: CdpAskInputs, answers: CdpAnswers): string | null {
  const { followed } = inputs;
  if (!scopeHasDevtools(inputs.scopeMode) || followed?.tabId !== tabId) return null;
  return answers.pausedFollow() === followed.turnOn ? null : followed.turnOn;
}

/** Whether any ask stands for the tab — the reconciler's derivation, read on hot paths. */
export function isAsked(tabId: number, inputs: CdpAskInputs, answers: CdpAnswers): boolean {
  return (
    inputs.pinned.has(tabId) ||
    devtoolsAsk(tabId, inputs, answers) !== null ||
    activeAsk(tabId, inputs, answers) ||
    followAsk(tabId, inputs, answers) !== null
  );
}

/**
 * The asks that stand for a tab: every reason it should be attached that
 * the user has not answered — what a "no" on the debugging bar answers.
 */
export function asksFor(tabId: number, inputs: CdpAskInputs, answers: CdpAnswers): CdpAsk[] {
  const asks: CdpAsk[] = [];
  const sessions = devtoolsAsk(tabId, inputs, answers);
  if (sessions !== null) asks.push({ kind: 'devtools', sessions });
  if (inputs.pinned.has(tabId)) asks.push({ kind: 'pin' });
  if (activeAsk(tabId, inputs, answers)) asks.push({ kind: 'active', scopeMode: inputs.scopeMode });
  const turnOn = followAsk(tabId, inputs, answers);
  if (turnOn !== null) asks.push({ kind: 'follow', turnOn });
  return asks;
}

/**
 * Whether the user's "no" is all that keeps a tab out: an input asks for
 * it — DevTools is open on it, the active-tab scope reaches it, or a
 * following Inspect window holds it — and no ask stands. A tab nothing asks
 * for is not paused, only out of scope.
 */
export function isPaused(tabId: number, inputs: CdpAskInputs, answers: CdpAnswers): boolean {
  if (isAsked(tabId, inputs, answers)) return false;
  const devtoolsOpen = scopeHasDevtools(inputs.scopeMode) && (inputs.sessions.get(tabId)?.length ?? 0) > 0;
  const scopeReaches = scopeHasActive(inputs.scopeMode) && inputs.activeTab === tabId;
  const followHolds = scopeHasDevtools(inputs.scopeMode) && inputs.followed?.tabId === tabId;
  return devtoolsOpen || scopeReaches || followHolds;
}

/** Every tab the user's "no" keeps out, among the tabs an input names. */
export function pausedTabs(inputs: CdpAskInputs, answers: CdpAnswers): number[] {
  const named = new Set<number>(inputs.sessions.keys());
  if (inputs.activeTab !== null) named.add(inputs.activeTab);
  if (inputs.followed !== null) named.add(inputs.followed.tabId);
  return [...named].filter((tabId) => isPaused(tabId, inputs, answers));
}

/** Answers held in memory alone — hosts with no session storage, and tests. */
export function createMemoryCdpAnswers(): CdpAnswers {
  const refused = new Map<number, readonly string[]>();
  let paused: CdpScopeMode | undefined;
  let pausedFollow: string | undefined;
  return {
    ready: Promise.resolve(),
    refusedSessions: (tabId) => refused.get(tabId) ?? [],
    pausedScope: () => paused,
    pausedFollow: () => pausedFollow,
    refuseSessions(tabId, sessions) {
      refused.set(tabId, [...new Set([...(refused.get(tabId) ?? []), ...sessions])]);
    },
    pauseScope(mode) {
      paused = mode;
    },
    resumeScope() {
      paused = undefined;
    },
    pauseFollow(turnOn) {
      pausedFollow = turnOn;
    },
    resumeFollow() {
      pausedFollow = undefined;
    },
    forgetTab(tabId) {
      refused.delete(tabId);
    },
    clear() {
      refused.clear();
      paused = undefined;
      pausedFollow = undefined;
    },
  };
}
