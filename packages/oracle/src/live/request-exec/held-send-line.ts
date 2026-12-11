/**
 * What a held send went without, as one line of the gates' English
 * (`unresolved-references.ts`) — for a report no person stands at. A
 * suite's row says it in place of a verdict: a send that ran none of
 * its scripts made none of its assertions, and one that read none of
 * the device's secrets was answered for a request nobody wrote.
 */

import type { ExecutedRequestSnapshot } from '@openheaders/core/types';

type WentWithout = Pick<ExecutedRequestSnapshot, 'heldBack' | 'sentAsWritten'>;

/** `null` for a send that is not held, and for a held one that went without nothing. */
export function heldSendLine(snapshot: WentWithout): string | null {
  const held = snapshot.heldBack;
  const scripts = held?.scripts.length ?? 0;
  const secrets =
    (snapshot.sentAsWritten ?? []).filter((note) => note.kind === 'held').length +
    (held?.oauthToken === true ? 1 : 0) +
    (held?.clientCertificate !== undefined ? 1 : 0) +
    (held?.proxyCredential !== undefined ? 1 : 0);
  if (scripts === 0 && secrets === 0) return null;
  const went = [
    ...(scripts > 0 ? [`${scripts} ${scripts === 1 ? 'script' : 'scripts'} not run`] : []),
    ...(secrets > 0 ? [`${secrets} of this device's secrets not read`] : []),
  ];
  return `This device has not trusted this request yet: ${went.join(', ')}. Trust it in the app, then run again.`;
}
