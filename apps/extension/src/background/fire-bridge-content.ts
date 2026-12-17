/**
 * Fire bridge (ISOLATED world) — the relay between a page's rules and the
 * background (`./page-rules-relay`).
 *
 * It goes where the page's script goes: registered with the browser while a
 * rule that acts inside pages stands, put beside the script into a page that is
 * open already. What this file imports is paid in each of those pages. The
 * background drops fires on the floor for tabs that aren't being tracked.
 */

import { relayPageRules } from './page-rules-relay';

relayPageRules();
