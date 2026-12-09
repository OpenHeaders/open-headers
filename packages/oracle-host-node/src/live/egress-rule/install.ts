/**
 * A server's egress rule, switched on — made from the administrator's
 * list, registered for every dial this host makes on a person's word,
 * and each dial it refuses one line of the host's log: the address and
 * why, nothing of the request. A host that never calls this has no rule.
 */

import { isIP } from 'node:net';
import { hostLogger as logger } from '@openheaders/core/logger';
import type { PrivateAllowList } from './private-allow-list';
import type { EgressRefusedError } from './refusal';
import { registerEgressRule } from './registry';
import { createEgressRule, type EgressRefusalKind } from './rule';

const SCOPE = 'egress';

const WHY: Record<EgressRefusalKind, string> = {
  'own-machine': "this server's own machine",
  metadata: 'a link-local or cloud metadata address',
  private: 'a private address egress.allowPrivate does not list',
};

/** What a refused dial leaves in the host's log. A local socket's path
 *  is a request's own text: written quoted, so it stays one plain line. */
export function refusedDialLogLine(refusal: EgressRefusedError): string {
  const where = isIP(refusal.address) !== 0 ? refusal.address : JSON.stringify(refusal.address);
  return `refused a dial to ${where} — ${WHY[refusal.kind]}`;
}

/** What a server's operator set for its egress rule. */
export interface EgressRuleSettings {
  /** The private addresses and ranges it may send to. */
  allowPrivate: PrivateAllowList;
  /** It may send to the machine it runs on — a test rig's setting, or a
   *  server on a person's own machine. Never a metadata address. */
  allowOwnMachine: boolean;
}

export function installEgressRule(settings: EgressRuleSettings): void {
  registerEgressRule({
    ...createEgressRule(settings.allowPrivate, undefined, settings.allowOwnMachine),
    onRefused: (refusal) => logger.warn(SCOPE, refusedDialLogLine(refusal)),
  });
}
