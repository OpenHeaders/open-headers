/**
 * The administrator's list — the private addresses and ranges a server
 * may send to. Addresses and ranges, never names: a name is whatever
 * its resolver says today. Nothing on it reaches this machine or a
 * metadata service; an entry that could name nothing else is refused
 * where the list is read, so a config that cannot mean what it says
 * does not start a server. Pure.
 */

import { carriedAddress, isTranslatedRange, neverReachableClass } from './address-classes';
import {
  type AddressBytes,
  type AddressRange,
  alignedRange,
  parseRange,
  rangeHolds,
  rangeText,
  sameAddress,
} from './ip-range';

export interface PrivateAllowList {
  /** Each entry as an aligned range, in the order written. */
  readonly entries: readonly string[];
  holds(address: AddressBytes): boolean;
}

export type PrivateAllowListParse = { ok: true; list: PrivateAllowList } | { ok: false; error: string };

function listOf(ranges: readonly AddressRange[]): PrivateAllowList {
  return {
    entries: ranges.map(rangeText),
    holds: (address) => {
      const carried = carriedAddress(address);
      return ranges.some((entry) => rangeHolds(entry, carried));
    },
  };
}

export const EMPTY_PRIVATE_ALLOW_LIST: PrivateAllowList = listOf([]);

const NEVER_REACHABLE: Record<'own-machine' | 'metadata', string> = {
  'own-machine': "is this machine's own address, which a server never sends to",
  metadata: 'is a link-local or cloud metadata address, which a server never sends to',
};

export function parsePrivateAllowList(written: readonly string[]): PrivateAllowListParse {
  const ranges: AddressRange[] = [];
  for (const raw of written) {
    const entry = raw.trim();
    const parsed = parseRange(entry);
    if (parsed === undefined) {
      return {
        ok: false,
        error: `'${entry}' is not an IP address or a range such as 10.0.0.0/8 — names are not listed`,
      };
    }
    const aligned = alignedRange(parsed);
    if (!sameAddress(aligned.base, parsed.base)) {
      return { ok: false, error: `'${entry}' is not a range — did you mean ${rangeText(aligned)}?` };
    }
    if (isTranslatedRange(aligned)) {
      return { ok: false, error: `'${entry}' is a translated address — list the IPv4 range it carries` };
    }
    const never = neverReachableClass(aligned);
    if (never !== undefined) return { ok: false, error: `'${entry}' ${NEVER_REACHABLE[never]}` };
    ranges.push(aligned);
  }
  return { ok: true, list: listOf(ranges) };
}
