/**
 * Fire bridge (ISOLATED world) — the relay between a page's rules and the
 * background (`./page-rules-relay`), as the browser puts it into a page before
 * the page's own code: there no one but the rules' script can ask for the rules,
 * and they are handed over.
 *
 * It goes where the rules' script goes, while a rule that acts inside pages
 * stands. What this file imports is paid in each of those pages. The background
 * drops fires on the floor for tabs that aren't being tracked.
 */

import { relayPageRules } from './page-rules-relay';

relayPageRules({ isAtStart: true });
