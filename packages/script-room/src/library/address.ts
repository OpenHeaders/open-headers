/**
 * The room's reading of an address — the platform's own parser, which
 * an engine would need a quarter of a million characters of script to
 * stand in for. The library's `URL` (`./inside/url`) asks here for an
 * address parsed, alone or against a base, and for one part of a parsed
 * address set; either way the answer is every part of the address that
 * came of it, as text, or the word that none did (`./address-parts`).
 *
 * An ask is a stranger's text, read through one schema. One that cannot
 * be read fails, and so does one that carries an address longer than a
 * room reads, whoever wrote it: what the host builds for an ask is held
 * to a small multiple of that length.
 */

import * as v from 'valibot';
import type { HostFunction } from '../engine/text-wall';
import {
  type AddressAnswer,
  type AddressAsk,
  type AddressParts,
  MOST_ADDRESS_CHARS,
  SETTABLE_PARTS,
} from './address-parts';

const AddressSchema = v.pipe(v.string(), v.maxLength(MOST_ADDRESS_CHARS));

const AskSchema = v.union([
  v.strictObject({ url: AddressSchema, base: v.optional(AddressSchema) }),
  v.strictObject({ url: AddressSchema, set: v.picklist(SETTABLE_PARTS), value: AddressSchema }),
]);

function parsed(url: string, base?: string): URL | null {
  try {
    return new URL(url, base);
  } catch {
    return null;
  }
}

/** The address an ask comes to. A part the platform will not take is left as it was; an `href` that is no address leaves none. */
function addressOf(ask: AddressAsk): URL | null {
  if (!('set' in ask)) return parsed(ask.url, ask.base);
  const address = parsed(ask.url);
  if (address === null) return null;
  try {
    address[ask.set] = ask.value;
  } catch {
    return null;
  }
  return address;
}

function partsOf(address: URL): AddressParts {
  return {
    href: address.href,
    origin: address.origin,
    protocol: address.protocol,
    username: address.username,
    password: address.password,
    host: address.host,
    hostname: address.hostname,
    port: address.port,
    pathname: address.pathname,
    search: address.search,
    hash: address.hash,
  };
}

export const address: HostFunction = (text) => {
  const ask: AddressAsk = v.parse(AskSchema, JSON.parse(text));
  const came = addressOf(ask);
  const answer: AddressAnswer = came === null ? null : partsOf(came);
  return JSON.stringify(answer);
};
