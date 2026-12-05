/**
 * The acts of a server the person holds, answered at once for every
 * place a workspace can live, as the page's identity mirror stands. A
 * place is an Org: the device's own, where the host speaks, or one a
 * back end is bound to, where that back end's word is the whole
 * standing.
 *
 * The answers travel as a key, as one workspace's do (`held-acts`): for
 * each Org, in the order of the ids, one character an act. Two readings
 * with the same answers give the same key, so a surface that follows the
 * key draws again only when an answer changed. An act whose answer is
 * not known yet reads as not held — a control that does is absent until
 * the page knows.
 */

import { hasActOnServerOf, type IdentitySnapshot, SERVER_ACTS, type ServerAct } from '@openheaders/core/identity';

export interface HeldServerActs {
  /** The answers as one string: equal keys are equal answers. */
  readonly key: string;
  /** Whether the page knows the answers. Until it does nothing reads as held. */
  readonly known: boolean;
  /** Whether `act` is held on the server that speaks for the Org. An Org the mirror does not hold reads as not held. */
  holds(act: ServerAct, orgId: string): boolean;
}

export interface HeldServerActsInput {
  /** The page's identity mirror, `null` before its first fill. */
  readonly snapshot: IdentitySnapshot | null;
  /** Whether the page keeps a realm of its own, where what the back ends said reaches the mirror late. */
  readonly ownRealm: boolean;
}

const NOT_KNOWN = '';
const HELD = '1';
const NOT_HELD = '0';
const BETWEEN_ORGS = ' ';
const AFTER_AN_ORG_ID = '=';

export function heldServerActsKey({ snapshot, ownRealm }: HeldServerActsInput): string {
  if (snapshot === null) return NOT_KNOWN;
  if (ownRealm && snapshot.saidServerActsByOrgId === undefined) return NOT_KNOWN;
  return [...snapshot.orgs.keys()]
    .sort()
    .map((orgId) => {
      let answers = '';
      for (const act of SERVER_ACTS) {
        answers += hasActOnServerOf(snapshot, act, orgId).allow ? HELD : NOT_HELD;
      }
      return `${orgId}${AFTER_AN_ORG_ID}${answers}`;
    })
    .join(BETWEEN_ORGS);
}

export function heldServerActsOfKey(key: string): HeldServerActs {
  const heldByOrg = new Map<string, ReadonlySet<ServerAct>>();
  if (key !== NOT_KNOWN) {
    for (const ofAnOrg of key.split(BETWEEN_ORGS)) {
      const cut = ofAnOrg.lastIndexOf(AFTER_AN_ORG_ID);
      const answers = ofAnOrg.slice(cut + 1);
      heldByOrg.set(ofAnOrg.slice(0, cut), new Set(SERVER_ACTS.filter((_act, index) => answers[index] === HELD)));
    }
  }
  return {
    key,
    known: key !== NOT_KNOWN,
    holds: (act, orgId) => heldByOrg.get(orgId)?.has(act) ?? false,
  };
}
