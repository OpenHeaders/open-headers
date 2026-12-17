/**
 * Terminal-shadow compilation — the cross-plane arbitration seam.
 *
 * DNR resolves conflicts by priority with terminal actions winning: a
 * `block` (priority 200) beats every non-terminal rule on the same
 * request. The in-page wrappers (delay, request-body, response) act
 * BEFORE the request reaches DNR, so without arbitration they compose
 * wrongly with block: a delay holds the request its block will kill, and
 * a mock response serves a body for a request the user asked to block —
 * the mock never touches the network, silently defeating the block.
 *
 * This module compiles the effective block rules into gates the wrappers test
 * per request (the same gates their own rules compile to). A request one of
 * them takes is the block's: the wrapper stands down (no action, no fire) and
 * lets the request proceed straight to its DNR fate.
 *
 * Eligibility is CONSERVATIVE: a block rule whose conditions a wrapper cannot
 * all judge is skipped — one that names initiator domains, asks something of
 * the reply, or has a domain type. Skipping errs toward NO suppression: the
 * worst case is the wrapper acting and DNR blocking after, never a wrapper
 * standing down for a request the block would not have taken.
 */

import type { Rule } from '@openheaders/core/types';
import type { PageRequestGate } from '@openheaders/core/utils';
import { gateBeforeSend } from './request-gate';

function namesInitiators(rule: Rule): boolean {
  return rule.conditions.some(
    (c) => (c.type === 'initiator-domains' || c.type === 'exclude-initiator-domains') && c.values.some((v) => v.trim()),
  );
}

/** The gates of the effective block rules. Empty = no terminal shadow, wrappers
 *  act on every request of their own. */
export function compileTerminalGates(rules: readonly Rule[]): PageRequestGate[] {
  return rules.flatMap((rule) => {
    if (rule.type !== 'block' || namesInitiators(rule)) return [];
    return gateBeforeSend(rule, 'xmlhttprequest', {}) ?? [];
  });
}
