/**
 * Fire bridge (ISOLATED world) — the relay between a page's rules and the
 * background (`./page-rules-relay`).
 *
 * A static content script of the manifest, on every page at document_start. A
 * page without the rules' script pays for two event names and nothing after:
 * what this file imports is paid on every page the person opens. The background
 * drops fires on the floor for tabs that aren't being tracked.
 */

import { relayPageRules } from './page-rules-relay';

relayPageRules();
