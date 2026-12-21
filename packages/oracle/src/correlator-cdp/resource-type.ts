/**
 * The type a request's row and its entry carry, in the browser's own casing.
 *
 * The browser's request event gives each request its type, with one
 * exception: the question it asks before a cross-origin request — the
 * preflight — is typed `Other` there, and named `Preflight` only from its
 * answer on. A row is typed at its start, and one typed `Other` reads as
 * no part of the call it belongs to. The request event does say what the
 * request is, in its initiator, so the type is taken from there.
 */

import type { CdpRequestWillBeSent } from './events';

export function cdpResourceType(event: Pick<CdpRequestWillBeSent, 'type' | 'initiator'>): string | undefined {
  return event.initiator?.type === 'preflight' ? 'Preflight' : event.type;
}
