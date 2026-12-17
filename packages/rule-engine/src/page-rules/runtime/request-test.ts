/**
 * Which requests of this page a rule takes. The conditions are compiled in core
 * (`compilePageRequestGate`) and are the same for every page; here they are run,
 * and what they ask of the page is asked of this one. It is in the script that
 * keeps the list, once: its parts are handed it.
 */

import type { PageRequestGate } from '@openheaders/core/utils';
import { type Party, partyFrom } from '@openheaders/core/utils/party';

/** Takes the ABSOLUTE address and the method in capitals. */
export type RequestTest = (url: string, method: string) => boolean;

export interface ThisPage {
  /** The host its requests come from; `''` for a page that has none. */
  readonly host: string;
  testOf(gate: PageRequestGate): RequestTest;
}

export function readThisPage(): ThisPage {
  // Its origin, not its address: a page in a frame can have its parent's.
  const { origin } = window;
  // Worked out where a rule asks for it: most pages have none that does.
  let partyOf: ReturnType<typeof partyFrom> | undefined;
  const isParty = (party: Party, url: string): boolean => {
    partyOf ??= partyFrom(origin);
    return partyOf(url) === party;
  };
  return {
    host: hostOf(origin),
    testOf(gate) {
      const regexes = gate.regexSources.map((source) => new RegExp(source, 'i'));
      return (url, method) =>
        (!gate.methods || gate.methods.includes(method)) &&
        !gate.excludedMethods?.includes(method) &&
        regexes.some((regex) => regex.test(url)) &&
        (!gate.party || isParty(gate.party, url));
    },
  };
}

function hostOf(origin: string): string {
  try {
    return new URL(origin).hostname;
  } catch {
    return '';
  }
}
