/**
 * An address as it crosses the room's wall — what the library's `URL`
 * asks of the room's reading of addresses (`./address`), and what it is
 * answered. Both sides of the wall are bundled from this module, so it
 * holds shapes and one number, and nothing that reads or parses.
 */

/**
 * The longest address a room reads, in characters. The platform's
 * parser writes some characters as nine, and each part of an address is
 * answered beside the whole: measured, the longest address of the worst
 * kind is answered in 4.7 million characters, which every room holds.
 */
export const MOST_ADDRESS_CHARS = 256 * 1024;

/** The parts of an address a script may set. */
export const SETTABLE_PARTS = [
  'href',
  'protocol',
  'username',
  'password',
  'host',
  'hostname',
  'port',
  'pathname',
  'search',
  'hash',
] as const;

export type SettablePart = (typeof SETTABLE_PARTS)[number];

/** Every part of a parsed address, as the platform writes each. */
export type AddressParts = Readonly<Record<SettablePart | 'origin', string>>;

/** What the library asks: an address parsed, against a base when one is given, or one part of a parsed address set. */
export type AddressAsk = { url: string; base?: string } | { url: string; set: SettablePart; value: string };

/** What an ask came to: the address's parts, or nothing when no address came of it. */
export type AddressAnswer = AddressParts | null;
