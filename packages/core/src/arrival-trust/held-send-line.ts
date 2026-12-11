/**
 * What a held send went without, as one line of the gates' English — for
 * a report no person stands at. A suite's row and a workflow's step say
 * it in place of a verdict: a send that ran none of its scripts made none
 * of its assertions, and one that read none of the device's secrets was
 * answered for a request nobody wrote. A workflow's own template — a
 * criterion's value, an `expect`'s address — says the same of the
 * workspace it arrived with.
 */

import type { ExecutedRequestSnapshot } from '../types';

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
  return line('request', [
    ...(scripts > 0 ? [`${scripts} ${scripts === 1 ? 'script' : 'scripts'} not run`] : []),
    ...(secrets > 0 ? [secretsNotRead(secrets)] : []),
  ]);
}

/**
 * The line of a workflow's template that named `secrets` references this
 * device holds back. A workflow lives in no collection: what it is held
 * with, and what the person trusts, is its workspace.
 */
export function heldTemplateLine(secrets: number): string {
  return line('workspace', [secretsNotRead(secrets)]);
}

function secretsNotRead(count: number): string {
  return `${count} of this device's secrets not read`;
}

function line(held: 'request' | 'workspace', went: readonly string[]): string {
  return `This device has not trusted this ${held} yet: ${went.join(', ')}. Trust it in the app, then run again.`;
}
