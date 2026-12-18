/**
 * Holds the headers the browser gives a listener only on request while a
 * rule in force reads one of them.
 *
 * A rule with a reply-header condition is counted by judging the reply's
 * headers as the browser judges them (`fire-recorder`), and `Set-Cookie`
 * is the one reply header kept from a listener that has not asked. Every
 * other reply header comes without asking, so only a rule whose condition
 * names `Set-Cookie` holds them, and only while the engine runs it.
 *
 * The rule engine says which rules are in force each time that set
 * changes; whoever owns the headers registers the way to take them.
 *
 * A worker's first apply comes late in its start, and until it has
 * committed nothing gates what is counted (`getEffectiveFireUids`): every
 * enabled rule counts. So the rules the start restores are followed the
 * same way, from the moment they are read.
 */

import type { Rule } from '@openheaders/core/types';

/** Take the headers; the result gives them back. */
type HoldHeaderOptIn = () => () => void;

const WITHHELD_REPLY_HEADER = 'set-cookie';

let holdHeaderOptIn: HoldHeaderOptIn | null = null;
let release: (() => void) | null = null;
let isWanted = false;
let hasEngineSpoken = false;

/** Whether a reply-header condition of the rule, either kind, names `Set-Cookie`. */
export function readsSetCookie(rule: Rule): boolean {
  return rule.conditions.some(
    (condition) =>
      (condition.type === 'response-header' || condition.type === 'exclude-response-header') &&
      (condition.headerName ?? '').trim().toLowerCase() === WITHHELD_REPLY_HEADER,
  );
}

/** Wired once at SW boot by the lifecycle pipeline. */
export function registerSetCookieConditionHold(hold: HoldHeaderOptIn): void {
  holdHeaderOptIn = hold;
  follow();
}

/** The rules as the worker's start restored them: each enabled one counts until the engine has first spoken. */
export function followRestoredRules(rules: readonly Rule[]): void {
  if (hasEngineSpoken) return;
  isWanted = rules.some((rule) => rule.enabled && readsSetCookie(rule));
  follow();
}

/** The rules the engine runs from now on: every one of them is live, none is paused. */
export function followRulesInForce(rules: readonly Rule[]): void {
  hasEngineSpoken = true;
  isWanted = rules.some(readsSetCookie);
  follow();
}

function follow(): void {
  if (isWanted && release === null) {
    release = holdHeaderOptIn?.() ?? null;
  } else if (!isWanted && release !== null) {
    release();
    release = null;
  }
}

/** Test-only — forget the registered hold and the rules in force. */
export function __resetSetCookieConditionHoldForTests(): void {
  release?.();
  release = null;
  holdHeaderOptIn = null;
  isWanted = false;
  hasEngineSpoken = false;
}
