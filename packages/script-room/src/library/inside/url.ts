/**
 * `URL` for an engine that has none, as the script editor declares it.
 * The parsing is the platform's own, asked of the room (`../address`):
 * an address is read there, alone or against a base, and one part of
 * it is set there, and every part that came of it is held here as
 * text. Nothing is parsed inside the engine.
 *
 * An address's `searchParams` is one list for as long as the address
 * lives, kept in step both ways (`./url-search-params`): a change a
 * script makes to the list is set as the address's query, and a query
 * that changed by the address's own parts puts its pairs in the list.
 *
 * A text that is no address fails as on a platform. One longer than a
 * room reads (`MOST_ADDRESS_CHARS`) fails in a sentence of its own.
 */

import { type AddressAnswer, type AddressAsk, type AddressParts, MOST_ADDRESS_CHARS } from '../address-parts';
import { LIBRARY_ADDRESS_FUNCTION } from '../names';
import { roomFunction } from './room-function';
import { paramsOfAddress, refill, type URLSearchParams } from './url-search-params';

const readAddress = roomFunction(LIBRARY_ADDRESS_FUNCTION);

const NO_ADDRESS = 'Invalid URL';
const TOO_LONG = `URL: an address is read up to ${MOST_ADDRESS_CHARS} characters here`;

interface Held {
  parts: AddressParts;
  params: URLSearchParams;
}

/** What each address holds, out of a script's reach. */
const held = new WeakMap<object, Held>();

function heldBy(url: object): Held {
  const found = held.get(url);
  if (found === undefined) throw new TypeError('this is no URL');
  return found;
}

/** Whether every text of an ask is one a room reads. */
function readable(ask: AddressAsk): boolean {
  return Object.values(ask).every((text) => text.length <= MOST_ADDRESS_CHARS);
}

/** What the room made of an ask: the parts of the address that came of it, or nothing. */
function asked(ask: AddressAsk): AddressAnswer {
  const answer = readAddress(JSON.stringify(ask));
  if (typeof answer !== 'string') throw new Error('the room answered no address');
  return JSON.parse(answer);
}

function askToParse(url: unknown, base: unknown): AddressAsk {
  return base === undefined ? { url: `${url}` } : { url: `${url}`, base: `${base}` };
}

/** The parts an ask comes to; fails when it comes to no address, or cannot be read. */
function partsFor(ask: AddressAsk): AddressParts {
  if (!readable(ask)) throw new TypeError(TOO_LONG);
  const parts = asked(ask);
  if (parts === null) throw new TypeError(NO_ADDRESS);
  return parts;
}

/** Sets one part of an address as a script asked; the list of its query follows when the query changed. */
function setPart(url: URL, part: Exclude<keyof AddressParts, 'origin'>, value: unknown): void {
  const address = heldBy(url);
  const parts = partsFor({ url: address.parts.href, set: part, value: `${value}` });
  const queryChanged = parts.search !== address.parts.search;
  address.parts = parts;
  if (queryChanged) refill(address.params, parts.search);
}

export class URL {
  constructor(url: string, base?: string | URL) {
    const parts = partsFor(askToParse(url, base));
    const address: Held = {
      parts,
      params: paramsOfAddress(parts.search, (written) => {
        address.parts = partsFor({ url: address.parts.href, set: 'search', value: written });
      }),
    };
    held.set(this, address);
  }

  static canParse(url: string, base?: string | URL): boolean {
    const ask = askToParse(url, base);
    return readable(ask) && asked(ask) !== null;
  }

  static parse(url: string, base?: string | URL): URL | null {
    try {
      return new URL(url, base);
    } catch {
      return null;
    }
  }

  get href(): string {
    return heldBy(this).parts.href;
  }

  set href(value: string) {
    setPart(this, 'href', value);
  }

  get origin(): string {
    return heldBy(this).parts.origin;
  }

  get protocol(): string {
    return heldBy(this).parts.protocol;
  }

  set protocol(value: string) {
    setPart(this, 'protocol', value);
  }

  get username(): string {
    return heldBy(this).parts.username;
  }

  set username(value: string) {
    setPart(this, 'username', value);
  }

  get password(): string {
    return heldBy(this).parts.password;
  }

  set password(value: string) {
    setPart(this, 'password', value);
  }

  get host(): string {
    return heldBy(this).parts.host;
  }

  set host(value: string) {
    setPart(this, 'host', value);
  }

  get hostname(): string {
    return heldBy(this).parts.hostname;
  }

  set hostname(value: string) {
    setPart(this, 'hostname', value);
  }

  get port(): string {
    return heldBy(this).parts.port;
  }

  set port(value: string) {
    setPart(this, 'port', value);
  }

  get pathname(): string {
    return heldBy(this).parts.pathname;
  }

  set pathname(value: string) {
    setPart(this, 'pathname', value);
  }

  get search(): string {
    return heldBy(this).parts.search;
  }

  set search(value: string) {
    setPart(this, 'search', value);
  }

  get hash(): string {
    return heldBy(this).parts.hash;
  }

  set hash(value: string) {
    setPart(this, 'hash', value);
  }

  get searchParams(): URLSearchParams {
    return heldBy(this).params;
  }

  toString(): string {
    return heldBy(this).parts.href;
  }

  toJSON(): string {
    return heldBy(this).parts.href;
  }
}
