/**
 * OpenAPI's parameters — what an operation and a path item take one
 * more of: an item of the list each writes under `parameters`, which
 * says its name and where a call carries it, or a reference to a
 * reusable parameter. What a parameter says as a card is
 * `openapi-parameter-card`'s; what one is first written with is
 * `openapi-insert`'s.
 *
 * A parameter written anew is given a name, and its place follows: a
 * header where it is given among the headers; in the path where the
 * address its list's holder is called at has the name in braces — a
 * path's own list, and an operation's of a path; in the query
 * otherwise. A callback's address and a webhook's name are no such
 * address. Any text is a name; a header's is what HTTP writes as one
 * (`openapi-headers`).
 *
 * A list holds no two parameters of one name carried in one place, so a
 * name is taken where a parameter the list holds — written in place or
 * named by a reference — goes by it in the place the name would be
 * given. The names known are, among the headers, the ones a call is
 * likeliest to carry; elsewhere the names the address has in braces
 * that no parameter says yet — the list's own, or for an operation its
 * path's.
 *
 * A reusable parameter is one a list can name where it names it by no
 * reference yet and holds none of its name and place — nor, for an
 * operation's list, does the path item that shares its parameters with
 * the operation: a header among the headers, any other among the rest.
 * One carried in the path is of an address that has its name in braces:
 * where the list's holder is called at an address that has not — or at
 * none, as a webhook's and a callback's — the list can name none such.
 * A reusable path item is called wherever a path names it, and can name
 * any.
 *
 * A text that has an operation say its body among its parameters
 * (`@openheaders/core/openapi-bodies`) has the fields of a form be
 * given among themselves too, as the headers are: a name is then a
 * field's, none is known for it, and a reusable parameter is one the
 * list can name there where it is such a field. One that is of a body
 * is none the rest can name.
 */

import { openApiBodyParameter } from '@openheaders/core/openapi-bodies';
import { isHttpHeaderName, OPENAPI_KNOWN_REQUEST_HEADERS } from './openapi-headers';
import { openApiPartsAt } from './openapi-parts';
import { openApiHeldAt, openApiOperationHolder } from './openapi-places';
import type { OpenApiReading } from './openapi-reading';
import { list, own, pointerOf, text, valueAt } from './spec-doc-values';

const PARAMETERS = 'parameters';
/** The place whose parameters are a list of their own on a card, and are given among themselves. */
export const OPENAPI_HEADER_PLACE = 'header';
/** The place a call always carries a parameter in: the format has every one of them required. */
export const OPENAPI_PATH_PLACE = 'path';
const QUERY_PLACE = 'query';

/** Whether a place is the list of parameters an operation or a path item writes, the text writing it yet or not. */
export function openApiParametersAt(at: readonly string[]): boolean {
  if (at[at.length - 1] !== PARAMETERS) return false;
  const holder = openApiHeldAt(at.slice(0, -1));
  return holder === 'operation' || holder === 'pathItem';
}

/** The path item a list's holder is, or is an operation of: the names from the text's root down to it. */
function pathItemOf(at: readonly string[]): readonly string[] {
  const holder = at.slice(0, -1);
  return openApiOperationHolder(holder) ?? holder;
}

/**
 * The names the address a list's holder is called at has in braces: a
 * path's. None where it is called at no such address — a webhook's, a
 * callback's — and null where the text does not say the address: a
 * reusable path item is called wherever a path names it.
 */
function addressNames(at: readonly string[]): string[] | null {
  const item = pathItemOf(at);
  const parts = openApiPartsAt(item);
  if (parts?.kind === 'pathItems' && item.length === parts.names + 1) return null;
  const [section, name, ...more] = item;
  if (section !== 'paths' || name === undefined || more.length > 0) return [];
  return [...new Set([...name.matchAll(/\{([^{}]+)\}/g)].map(([, braced]) => braced))];
}

/**
 * Where a call carries a parameter given a name at a list: `carried`
 * where the name is given among the parameters of one place — the
 * headers — and by the name itself otherwise.
 */
export function openApiParameterPlace(at: readonly string[], name: string, carried?: string): string {
  if (carried !== undefined) return carried;
  return addressNames(at)?.includes(name) === true ? OPENAPI_PATH_PLACE : QUERY_PLACE;
}

/** Whether a text is a name a parameter carried in a place goes by. */
export function openApiParameterFits(place: string, name: string): boolean {
  return place === OPENAPI_HEADER_PLACE ? isHttpHeaderName(name) : name.trim() !== '';
}

/** A parameter a list holds, read through the reference it may be written as. */
interface Held {
  name: string;
  place: string;
  /** The reference it is written as, where it is one. */
  ref?: string;
}

function heldAt(reading: OpenApiReading, at: readonly string[]): Held[] {
  return list(valueAt(reading.root, at)).map((raw, index): Held => {
    const { value, ref } = reading.follow(raw, [...at, String(index)]);
    return {
      name: text(own(value, 'name')) ?? '',
      place: text(own(value, 'in')) ?? '',
      ...(ref !== undefined ? { ref } : {}),
    };
  });
}

/**
 * The parameters the path item an operation's list is written under
 * shares with the operation; none for a path item's own list.
 */
function sharedWith(reading: OpenApiReading, at: readonly string[]): Held[] {
  const item = pathItemOf(at);
  return item.length === at.length - 1 ? [] : heldAt(reading, [...item, PARAMETERS]);
}

/** What the name of a parameter more of a list can be written as. */
export interface OpenApiParameterNames {
  /** The names the list holds a parameter under already, in the place the name would be given. */
  taken: readonly string[];
  /** The names a person is likeliest to mean, none of them taken, in one order. */
  known: readonly string[];
  /** Whether a text is a name at all, where not every text is: a header's. */
  fits?: (name: string) => boolean;
}

/**
 * What the name of a parameter more of the list written at a place can
 * be written as, given among the parameters `carried` in one place or
 * among the rest; null for a place that is no such list.
 */
export function openApiParameterNames(
  reading: OpenApiReading,
  at: readonly string[],
  carried?: string,
): OpenApiParameterNames | null {
  if (!openApiParametersAt(at)) return null;
  const held = heldAt(reading, at);
  const taken = held
    .filter(({ name, place }) => name !== '' && place === openApiParameterPlace(at, name, carried))
    .map(({ name }) => name);
  if (carried === OPENAPI_HEADER_PLACE) {
    return {
      taken,
      known: OPENAPI_KNOWN_REQUEST_HEADERS.filter((name) => !taken.includes(name)),
      fits: isHttpHeaderName,
    };
  }
  // Those given among the parameters of any other place go by names their author chose: none is known.
  if (carried !== undefined) return { taken, known: [] };
  // What an operation's path says of a name in the address, the operation need not say again.
  const said = new Set(
    [...held, ...sharedWith(reading, at)].filter(({ place }) => place === OPENAPI_PATH_PLACE).map(({ name }) => name),
  );
  return {
    taken,
    known: (addressNames(at) ?? []).filter((name) => !said.has(name)).sort(),
  };
}

/** A reusable parameter a list can name: by the name its author chose, written as a pointer to where it is. */
export interface OpenApiParameterOffer {
  written: string;
  name: string;
  /** Where a call carries it, as the document names the place. */
  place?: string;
}

/**
 * The reusable parameters the list written at a place can name, among
 * the parameters `carried` in one place or among the rest, in the order
 * the document writes them; null for a place that is no such list.
 */
export function openApiParametersOffered(
  reading: OpenApiReading,
  at: readonly string[],
  carried?: string,
): OpenApiParameterOffer[] | null {
  if (!openApiParametersAt(at)) return null;
  // What an operation's path item shares with it, the operation holds already.
  const held = [...heldAt(reading, at), ...sharedWith(reading, at)];
  const braced = addressNames(at);
  return reading.componentsOf('parameters').flatMap((part): OpenApiParameterOffer[] => {
    const written = pointerOf(part.path);
    const { value } = reading.read(part);
    const name = text(own(value, 'name'));
    const place = text(own(value, 'in'));
    // Among the parameters of one place, one carried there; among the rest, one no place of its own lists apart.
    const apart = place === OPENAPI_HEADER_PLACE || openApiBodyParameter(reading.bodyRule, value) !== null;
    if (carried !== undefined ? place !== carried : apart) return [];
    // One carried in the path is of an address that has its name in braces.
    if (place === OPENAPI_PATH_PLACE && braced !== null && (name === undefined || !braced.includes(name))) return [];
    const said = held.some((one) => one.ref === written || (one.name === name && one.place === place));
    return said ? [] : [{ written, name: part.name, ...(place !== undefined ? { place } : {}) }];
  });
}
