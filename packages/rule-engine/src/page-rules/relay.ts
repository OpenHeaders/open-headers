/**
 * What the page's script and the relay agree on. The relay is the extension's
 * own script beside it, in a world of its own: the page's script has no other
 * way to the background. They meet once, by an event, and from then on
 * both have the port that came with it, which no one else in the page has.
 *
 * The relay runs in every page a rule may act in: this module imports types alone.
 */

import type { BridgeRpcRequest } from '@openheaders/core/bridge';

/** The page's script offers the relay a port; the event's `data` says whether
 *  the script waits for its rules. */
export const PORT_OFFERED = 'oh:page-rules-port';
/** The relay says it is there: the browser promises no order between the two. */
export const RELAY_HERE = 'oh:page-rules-relay';

/** What the relay asks the background by: the whole list, for a page whose list
 *  on disk lacks a rule. */
export const WHOLE_RULES_WANTED = 'getPageRules';

/** What a page may tell the background: that a rule acted, and the side of what
 *  it did the network never saw. */
export const PAGE_REPORTS = ['tabFire', 'tabResponseOverride', 'tabRequestOverride', 'tabMessageCapture'] as const;

/**
 * A report is this event ON the script's port, one object in both worlds, with
 * the report as its `data`. It is not posted by the port: what is posted is
 * heard a moment later, and a tab that closes meanwhile loses it.
 */
export const PAGE_REPORT = 'report';

type PageReportType = (typeof PAGE_REPORTS)[number];
export type PageReport = { [K in PageReportType]: { type: K } & BridgeRpcRequest<K> }[PageReportType];
