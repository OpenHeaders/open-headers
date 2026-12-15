/**
 * A document of an older form given whole in the form a 3.1 text writes
 * it in, with what it says that a 3.1 text has no place for.
 *
 * Every part is read by its own version's rule and written as the rule
 * of a newer text has it: where the document is served as a list of
 * servers (`openapi-servers`), an operation's body under `requestBody`
 * and a response's under `content`, each beneath the content types the
 * text lists beside them, a parameter's and a header's type under
 * `schema` (`openapi-bodies`), a security scheme in the newer form
 * (`openapi-sign-in`), and the reusable parts under `components`, with
 * every reference to one led there (`openapi-parts`).
 *
 * A list a call carries is written out as the text has it: joined by
 * commas where the text says nothing, which a newer text says of a
 * query's or a form's list in words of its own; by a space or a bar
 * under the style that goes by that name. A schema says its
 * discriminator as an object, and a bound that is not itself allowed as
 * the bound's own number.
 *
 * What goes by nothing in a 3.1 text is left out and said (`left`),
 * each with the names that lead to where the text writes it: a scheme
 * no request is sent over, a list joined by tabs or one inside another,
 * an empty value allowed in a form's field, the name of a whole body,
 * and a list of content types with nothing to stand over.
 *
 * A part that changes nothing is given as it was, the same value: a
 * writer can tell what still stands as it stood.
 */

import { createRefResolver, type RefResolver } from '../import/openapi/ref';
import {
  OPENAPI_CONSUMES,
  OPENAPI_PRODUCES,
  type OpenApiBodyRule,
  openApiBodyParameter,
  openApiBodyRule,
  openApiContentTypesListed,
  openApiParameterBody,
  openApiResponseContent,
  openApiTypeSaid,
  openApiValueSchema,
} from '../openapi-bodies';
import { openApiOperationRule } from '../openapi-operations';
import {
  OPENAPI_NEWEST_PART_RULE,
  OPENAPI_PARTS_SECTION,
  type OpenApiPartRule,
  openApiPartRule,
  openApiPartSection,
} from '../openapi-parts';
import { OPENAPI_BASE_PATH, OPENAPI_HOST, OPENAPI_SCHEMES, openApiAddresses } from '../openapi-servers';
import { type OpenApiSignInRule, openApiSchemeForm, openApiSignInRule } from '../openapi-sign-in';
import { OPENAPI_OLDER_VERSION_KEYWORD, OPENAPI_VERSION_KEYWORD, type SpecVersion } from '../spec-version';

/** The version an upgraded text declares. */
export const OPENAPI_UPGRADED_VERSION = '3.1.0';

/** What a document says that a 3.1 text has no place for; `at` is the names that lead to where the text writes it. */
export type OpenApiUpgradeLeft =
  /** Schemes no request is sent over. */
  | { kind: 'socket-schemes'; at: readonly string[]; schemes: readonly string[] }
  /** A list written out a way a newer text has no word for: joined by tabs, or a list inside another. */
  | { kind: 'list-format'; at: readonly string[]; format: string }
  /** An empty value allowed where a newer text allows it for a query's parameter alone. */
  | { kind: 'empty-value'; at: readonly string[] }
  /** The name a whole body goes by. */
  | { kind: 'body-name'; at: readonly string[]; name: string }
  /** A list of content types with no body or response to stand over. */
  | { kind: 'content-types'; at: readonly string[]; keyword: string }
  /** A reusable parameter that is of a body, which no operation takes. */
  | { kind: 'unused-body'; at: readonly string[] };

export interface OpenApiUpgrade {
  /** The document in the form a 3.1 text writes it in. */
  readonly root: Record<string, unknown>;
  readonly left: readonly OpenApiUpgradeLeft[];
}

type Written = Record<string, unknown>;

function isWritten(value: unknown): value is Written {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

const KINDS = ['schemas', 'parameters', 'responses', 'securitySchemes'] as const;

const PARAMETERS = 'parameters';
const RESPONSES = 'responses';
const REFERENCE = '$ref';
const LIST_FORMAT = 'collectionFormat';
const EMPTY_VALUE = 'allowEmptyValue';
const QUERY_PLACE = 'query';

/** The bounds a schema says, each with the keyword that says the bound itself is not allowed. */
const EXCLUSIVE: Readonly<Record<string, string>> = { maximum: 'exclusiveMaximum', minimum: 'exclusiveMinimum' };

/** The style a newer text writes a list out under, for each way an older one names that a style goes by. */
const LIST_STYLES: Readonly<Record<string, string>> = { ssv: 'spaceDelimited', pipes: 'pipeDelimited' };

interface Reading {
  readonly root: Written;
  readonly bodies: OpenApiBodyRule;
  readonly parts: OpenApiPartRule;
  readonly signIn: OpenApiSignInRule;
  readonly verbs: readonly string[];
  readonly resolver: RefResolver;
  readonly left: OpenApiUpgradeLeft[];
  /** Where each thing left out is written, so one is said once however many calls take it. */
  readonly leftAt: Set<string>;
  /** The reusable parameters that are of a body, by name, and whether an operation took each. */
  readonly bodyParts: Map<string, boolean>;
}

/** Says a thing the upgrade leaves out, once for where the text writes it. */
function leave(reading: Reading, left: OpenApiUpgradeLeft): void {
  const at = `${left.kind}\0${left.at.join('\0')}`;
  if (reading.leftAt.has(at)) return;
  reading.leftAt.add(at);
  reading.left.push(left);
}

function pointer(names: readonly string[]): string {
  return `#/${names.join('/')}`;
}

/** A value of each entry of a map, the map itself where none changes. */
function mapped(map: Written, each: (value: unknown, name: string) => unknown): Written {
  const entries = Object.entries(map).map(([name, value]) => [name, each(value, name)] as const);
  return entries.every(([name, value]) => value === map[name]) ? map : Object.fromEntries(entries);
}

function listed(list: readonly unknown[], each: (value: unknown, at: number) => unknown): readonly unknown[] {
  const items = list.map(each);
  return items.every((item, at) => item === list[at]) ? list : items;
}

/** A reference to a reusable part, led to where a newer text keeps the part's kind. */
function referenceUpgraded(reading: Reading, reference: string): string {
  for (const kind of KINDS) {
    const from = openApiPartSection(reading.parts, kind);
    const to = openApiPartSection(OPENAPI_NEWEST_PART_RULE, kind);
    if (from === null || to === null) continue;
    const lead = `${pointer(from)}/`;
    if (reference.startsWith(lead)) return `${pointer(to)}/${reference.slice(lead.length)}`;
  }
  return reference;
}

function schemaUpgraded(reading: Reading, schema: unknown): unknown {
  if (!isWritten(schema)) return schema;
  const out: Written = {};
  let changed = false;
  for (const [keyword, value] of Object.entries(schema)) {
    let next = value;
    if (keyword === REFERENCE && typeof value === 'string') next = referenceUpgraded(reading, value);
    else if (keyword === 'discriminator' && typeof value === 'string') next = { propertyName: value };
    else if (keyword === 'properties' && isWritten(value)) next = mapped(value, (one) => schemaUpgraded(reading, one));
    else if (keyword === 'items' || keyword === 'additionalProperties') next = schemaUpgraded(reading, value);
    else if (keyword === 'allOf' && Array.isArray(value)) next = listed(value, (one) => schemaUpgraded(reading, one));
    const exclusive = Object.hasOwn(EXCLUSIVE, keyword) ? EXCLUSIVE[keyword] : undefined;
    if (exclusive !== undefined && schema[exclusive] === true) {
      out[exclusive] = next;
      changed = true;
    } else if (Object.values(EXCLUSIVE).includes(keyword) && typeof value === 'boolean') {
      changed = true;
    } else {
      out[keyword] = next;
      changed ||= next !== value;
    }
  }
  return changed ? out : schema;
}

/** A schema a holder says of itself, less how a list inside its list is written out: a schema has no word for it. */
function itemsPlain(schema: unknown): unknown {
  if (!isWritten(schema) || !isWritten(schema.items)) return schema;
  const { [LIST_FORMAT]: _format, ...items } = schema.items;
  return { ...schema, items: itemsPlain(items) };
}

/** A form's schema, each of its fields less how a list inside its list is written out. */
function formPlain(schema: unknown): unknown {
  if (!isWritten(schema) || !isWritten(schema.properties)) return schema;
  return { ...schema, properties: mapped(schema.properties, itemsPlain) };
}

/** Says each list inside a holder's list that is written out a way of its own. */
function innerListsLeft(reading: Reading, holder: Written, at: readonly string[]): void {
  if (!isWritten(holder.items)) return;
  const inner = [...at, 'items'];
  const format = holder.items[LIST_FORMAT];
  if (format !== undefined)
    leave(reading, { kind: 'list-format', at: [...inner, LIST_FORMAT], format: String(format) });
  innerListsLeft(reading, holder.items, inner);
}

/**
 * How a newer text says a holder's list is written out, where the holder
 * says one. `repeats` is whether a newer text writes a list of the
 * holder's place out as one value for each item unless told otherwise.
 */
function listWritten(reading: Reading, holder: Written, at: readonly string[], repeats: boolean): Written {
  if (holder.type !== 'array') return {};
  const format = typeof holder[LIST_FORMAT] === 'string' ? holder[LIST_FORMAT] : 'csv';
  if (format === 'csv') return repeats ? { explode: false } : {};
  if (repeats && format === 'multi') return {};
  if (repeats && Object.hasOwn(LIST_STYLES, format)) return { style: LIST_STYLES[format] };
  leave(reading, { kind: 'list-format', at: [...at, LIST_FORMAT], format });
  return {};
}

/**
 * A parameter that is no body, or a header: its type under `schema`,
 * where its first word of a type stood. `place` is where a parameter is
 * carried; null for a header.
 */
function valueUpgraded(reading: Reading, holder: Written, at: readonly string[], place: string | null): Written {
  const typed = openApiTypeSaid(reading.bodies, holder) ?? {};
  const schema = schemaUpgraded(reading, itemsPlain(openApiValueSchema(reading.bodies, holder)));
  innerListsLeft(reading, holder, at);
  const out: Written = {};
  for (const [keyword, value] of Object.entries(holder)) {
    if (keyword === LIST_FORMAT) continue;
    if (Object.hasOwn(typed, keyword)) {
      if (schema !== undefined) out.schema = schema;
    } else if (keyword === EMPTY_VALUE && place !== QUERY_PLACE) {
      leave(reading, { kind: 'empty-value', at: [...at, keyword] });
    } else {
      out[keyword] = value;
    }
  }
  return { ...out, ...listWritten(reading, holder, at, place === QUERY_PLACE) };
}

function followed(reading: Reading, value: unknown): unknown {
  const resolved = reading.resolver.resolve(value);
  return resolved.ok ? resolved.value : undefined;
}

/** The name of the reusable parameter a list's item is written as a reference to, if it is one. */
function namedPart(reading: Reading, item: unknown): string | undefined {
  const section = openApiPartSection(reading.parts, PARAMETERS);
  const reference = isWritten(item) ? item[REFERENCE] : undefined;
  if (section === null || typeof reference !== 'string') return undefined;
  const lead = `${pointer(section)}/`;
  return reference.startsWith(lead) ? reference.slice(lead.length) : undefined;
}

/** A list of parameters less those that are of a body, each in the newer form. */
function parametersUpgraded(reading: Reading, list: readonly unknown[], at: readonly string[]): unknown[] {
  return list.flatMap((item, index) => {
    const says = followed(reading, item);
    if (openApiBodyParameter(reading.bodies, says) !== null) {
      const name = namedPart(reading, item);
      if (name !== undefined) reading.bodyParts.set(name, true);
      return [];
    }
    if (!isWritten(item)) return [item];
    if (typeof item[REFERENCE] === 'string')
      return [{ ...item, [REFERENCE]: referenceUpgraded(reading, item[REFERENCE]) }];
    return [valueUpgraded(reading, item, [...at, String(index)], typeof item.in === 'string' ? item.in : null)];
  });
}

interface Taken {
  says: Written;
  at: readonly string[];
}

/** Every parameter a call takes, a path item's first, less those its operation says again by name and place. */
function parametersTaken(reading: Reading, lists: readonly { list: unknown; at: readonly string[] }[]): Taken[] {
  const taken = new Map<string, Taken>();
  for (const { list, at } of lists) {
    if (!Array.isArray(list)) continue;
    list.forEach((item, index) => {
      const says = followed(reading, item);
      if (!isWritten(says)) return;
      const name = namedPart(reading, item);
      const section = openApiPartSection(reading.parts, PARAMETERS);
      const written = name !== undefined && section !== null ? [...section, name] : [...at, String(index)];
      taken.set(`${String(says.in)}\0${String(says.name)}`, { says, at: written });
    });
  }
  return [...taken.values()];
}

/** The body an operation says among its parameters, as a newer text writes one; undefined for a call with none. */
function bodyUpgraded(reading: Reading, taken: readonly Taken[], consumes: readonly string[]): Written | undefined {
  const body = openApiParameterBody(
    taken.map(({ says }) => says),
    consumes,
  );
  if (body === undefined) return undefined;
  const whole = taken.find(({ says }) => openApiBodyParameter(reading.bodies, says) === 'whole');
  if (whole !== undefined && body.name !== undefined) {
    leave(reading, { kind: 'body-name', at: [...whole.at, 'name'], name: body.name });
  }
  const fields =
    whole === undefined ? taken.filter(({ says }) => openApiBodyParameter(reading.bodies, says) === 'field') : [];
  const encoding: Written = {};
  for (const { says, at } of fields) {
    const written = listWritten(reading, says, at, true);
    if (Object.keys(written).length > 0) encoding[String(says.name)] = written;
    if (says[EMPTY_VALUE] !== undefined) leave(reading, { kind: 'empty-value', at: [...at, EMPTY_VALUE] });
    innerListsLeft(reading, says, at);
  }
  const content = isWritten(body.said.content) ? body.said.content : {};
  return {
    ...body.said,
    content: mapped(content, (media) => {
      if (!isWritten(media)) return media;
      const schema = schemaUpgraded(reading, fields.length > 0 ? formPlain(media.schema) : media.schema);
      return {
        ...media,
        ...(schema !== undefined ? { schema } : {}),
        ...(Object.keys(encoding).length > 0 ? { encoding } : {}),
      };
    }),
  };
}

function headersUpgraded(reading: Reading, headers: unknown, at: readonly string[]): unknown {
  if (!isWritten(headers)) return headers;
  return mapped(headers, (header, name) =>
    isWritten(header) ? valueUpgraded(reading, header, [...at, name], null) : header,
  );
}

/** A response's schema that is a file, as the text of bytes a parameter that is one says; any other as it is. */
function fileAsBytes(reading: Reading, schema: unknown): unknown {
  if (!isWritten(schema)) return schema;
  const said = openApiValueSchema(reading.bodies, schema);
  return isWritten(said) && said.type !== schema.type ? said : schema;
}

/** A response as a newer text writes one: what it carries under `content`, beneath each content type it comes in. */
function responseUpgraded(
  reading: Reading,
  response: unknown,
  produces: readonly string[],
  at: readonly string[],
): unknown {
  if (!isWritten(response)) return response;
  if (typeof response[REFERENCE] === 'string') {
    return { ...response, [REFERENCE]: referenceUpgraded(reading, response[REFERENCE]) };
  }
  const content = mapped(openApiResponseContent(reading.bodies, response, produces), (media) => {
    if (!isWritten(media) || media.schema === undefined) return media;
    return { ...media, schema: schemaUpgraded(reading, fileAsBytes(reading, media.schema)) };
  });
  const out: Written = {};
  for (const [keyword, value] of Object.entries(response)) {
    if (keyword === 'schema' || keyword === 'examples') continue;
    out[keyword] = keyword === 'headers' ? headersUpgraded(reading, value, [...at, keyword]) : value;
  }
  return Object.keys(content).length > 0 ? { ...out, content } : out;
}

/** The servers a list of schemes gives, each by its address; none for a document that says no address. */
function serversOf(reading: Reading, at: readonly string[], ownSchemes?: unknown): Written[] {
  const { urls, otherSchemes } = openApiAddresses(reading.root, ownSchemes);
  if (otherSchemes.length > 0) leave(reading, { kind: 'socket-schemes', at, schemes: otherSchemes });
  return urls.filter((url) => url !== '').map((url) => ({ url }));
}

function operationUpgraded(reading: Reading, operation: Written, shared: unknown, at: readonly string[]): Written {
  const taken = parametersTaken(reading, [
    { list: shared, at: [...at.slice(0, -1), PARAMETERS] },
    { list: operation[PARAMETERS], at: [...at, PARAMETERS] },
  ]);
  const body = bodyUpgraded(
    reading,
    taken,
    openApiContentTypesListed(operation[OPENAPI_CONSUMES], reading.root[OPENAPI_CONSUMES]),
  );
  const produces = openApiContentTypesListed(operation[OPENAPI_PRODUCES], reading.root[OPENAPI_PRODUCES]);
  const out: Written = {};
  let carried = false;
  const putBody = () => {
    if (body !== undefined) out.requestBody = body;
  };
  for (const [keyword, value] of Object.entries(operation)) {
    if (keyword === OPENAPI_CONSUMES) {
      if (body === undefined) leave(reading, { kind: 'content-types', at: [...at, keyword], keyword });
    } else if (keyword === OPENAPI_PRODUCES) {
      // Said once the responses are read: a list with no response to stand over.
    } else if (keyword === OPENAPI_SCHEMES) {
      // An operation called at the document's own addresses says no servers of its own.
      const servers = serversOf(reading, [...at, keyword], value);
      const document = openApiAddresses(reading.root).urls;
      const same = servers.length === document.length && servers.every(({ url }, index) => url === document[index]);
      if (servers.length > 0 && !same) out.servers = servers;
    } else if (keyword === PARAMETERS && Array.isArray(value)) {
      const kept = parametersUpgraded(reading, value, [...at, keyword]);
      if (kept.length > 0) out[keyword] = kept;
      putBody();
    } else if (keyword === RESPONSES && isWritten(value)) {
      if (out.requestBody === undefined) putBody();
      const responses = mapped(value, (response, status) =>
        responseUpgraded(reading, response, produces, [...at, keyword, status]),
      );
      carried = Object.values(responses).some((response) => isWritten(response) && response.content !== undefined);
      out[keyword] = responses;
    } else {
      out[keyword] = value;
    }
  }
  if (out.requestBody === undefined) putBody();
  if (operation[OPENAPI_PRODUCES] !== undefined && !carried) {
    leave(reading, { kind: 'content-types', at: [...at, OPENAPI_PRODUCES], keyword: OPENAPI_PRODUCES });
  }
  return out;
}

function pathItemUpgraded(reading: Reading, item: unknown, at: readonly string[]): unknown {
  if (!isWritten(item)) return item;
  const out: Written = {};
  for (const [keyword, value] of Object.entries(item)) {
    if (keyword === PARAMETERS && Array.isArray(value)) {
      const kept = parametersUpgraded(reading, value, [...at, keyword]);
      if (kept.length > 0) out[keyword] = kept;
    } else if (reading.verbs.includes(keyword) && isWritten(value)) {
      out[keyword] = operationUpgraded(reading, value, item[PARAMETERS], [...at, keyword]);
    } else {
      out[keyword] = value;
    }
  }
  return out;
}

/** The reusable parts of a kind as a newer text writes them; undefined for a kind the document keeps none of. */
function partsUpgraded(reading: Reading, kind: (typeof KINDS)[number], at: readonly string[]): Written | undefined {
  const section = reading.root[at[0]];
  if (!isWritten(section)) return undefined;
  if (kind === 'schemas') return mapped(section, (schema) => schemaUpgraded(reading, schema));
  if (kind === 'securitySchemes') return mapped(section, (scheme) => openApiSchemeForm(reading.signIn, scheme));
  if (kind === 'responses') {
    const produces = openApiContentTypesListed(undefined, reading.root[OPENAPI_PRODUCES]);
    return mapped(section, (response, name) => responseUpgraded(reading, response, produces, [...at, name]));
  }
  const kept: Written = {};
  for (const [name, parameter] of Object.entries(section)) {
    if (openApiBodyParameter(reading.bodies, parameter) !== null) {
      if (!reading.bodyParts.has(name)) reading.bodyParts.set(name, false);
    } else {
      kept[name] = isWritten(parameter)
        ? valueUpgraded(reading, parameter, [...at, name], typeof parameter.in === 'string' ? parameter.in : null)
        : parameter;
    }
  }
  return Object.keys(kept).length > 0 ? kept : undefined;
}

/** Whether a document of a version is of an older form than the one an upgrade writes. */
export function openApiUpgradeOffered(declared: SpecVersion | null): boolean {
  return openApiBodyRule(declared).byParameters;
}

/**
 * A document given whole in the form a 3.1 text writes it in, by the
 * version its text declares; null for one that is of a newer form
 * already, and for what is no document.
 */
export function openApiUpgraded(root: unknown, declared: SpecVersion | null): OpenApiUpgrade | null {
  if (!openApiUpgradeOffered(declared) || !isWritten(root)) return null;
  const bodies = openApiBodyRule(declared);
  const parts = openApiPartRule(declared);
  const reading: Reading = {
    root,
    bodies,
    parts,
    signIn: openApiSignInRule(declared),
    verbs: openApiOperationRule(declared).verbs,
    resolver: createRefResolver(root),
    left: [],
    leftAt: new Set(),
    bodyParts: new Map(),
  };
  const sections = new Map<string, (typeof KINDS)[number]>();
  for (const kind of KINDS) {
    const section = openApiPartSection(parts, kind);
    if (section !== null) sections.set(section[0], kind);
  }
  const address: readonly string[] = [OPENAPI_HOST, OPENAPI_BASE_PATH, OPENAPI_SCHEMES];
  const out: Written = {};
  const components: Written = {};
  let addressRead = false;
  for (const [keyword, value] of Object.entries(root)) {
    const kind = sections.get(keyword);
    if (keyword === OPENAPI_OLDER_VERSION_KEYWORD) {
      out[OPENAPI_VERSION_KEYWORD] = OPENAPI_UPGRADED_VERSION;
    } else if (address.includes(keyword)) {
      // The servers stand where the text first says a part of its address.
      if (addressRead) continue;
      addressRead = true;
      const servers = serversOf(reading, [OPENAPI_SCHEMES]);
      if (servers.length > 0) out.servers = servers;
    } else if (keyword === OPENAPI_CONSUMES || keyword === OPENAPI_PRODUCES) {
      // Read where a body and a response stand under them.
    } else if (kind !== undefined) {
      out[OPENAPI_PARTS_SECTION] = components;
      const upgraded = partsUpgraded(reading, kind, [keyword]);
      if (upgraded !== undefined) components[kind] = upgraded;
    } else if (keyword === 'paths' && isWritten(value)) {
      out[keyword] = mapped(value, (item, path) => pathItemUpgraded(reading, item, [keyword, path]));
    } else {
      out[keyword] = value;
    }
  }
  const section = openApiPartSection(parts, PARAMETERS);
  for (const [name, taken] of reading.bodyParts) {
    if (!taken && section !== null) leave(reading, { kind: 'unused-body', at: [...section, name] });
  }
  if (Object.keys(components).length === 0) delete out[OPENAPI_PARTS_SECTION];
  return { root: out, left: reading.left };
}
