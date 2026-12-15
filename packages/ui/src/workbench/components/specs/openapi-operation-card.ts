/**
 * An operation, the path item it is written under and a callback, as
 * OpenAPI's cards say them.
 *
 * An operation: the address a call goes to — what the first server that
 * applies gives, its own before its path item's before the document's,
 * or, in a text that says where it is served in parts, the first
 * address by the schemes the operation lists of its own before the
 * document's (`@openheaders/core/openapi-servers`) —
 * then its path — how a call
 * may sign in, and whose those ways are: the document's where it writes
 * no list, its own where it writes one, none where the list it writes
 * is empty (`openapi-security`); its parameters and those its path item
 * shares, its request body, its responses and its callbacks. A
 * webhook's operation says no URL: its receiver gives the address. One
 * that writes itself says where it says that it is no longer to be
 * used, for a page that ticks it (`openapi-flags`). In a text that
 * lists the content types of a body and of a response beside the
 * operation (`@openheaders/core/openapi-bodies`), a list is read where
 * what it is of stands on the card — the body, a response that says a
 * schema — and is no fact of the operation's own there.
 *
 * A path item — a path, a webhook, a reusable one — says its own
 * parameters and its operations, those the text's version has it write
 * (`openapi-operations`): a name that leads to each the outline lists,
 * and one the outline does not list in place, under a heading of its
 * own.
 *
 * A callback an operation names by a reference is a name that leads to
 * it; one it writes itself is said in place, as a reusable callback's
 * card says it: under each address it calls, the operations that
 * address takes.
 *
 * What an operation writes in place it says the place of, down through
 * a callback's own operations; an entry read through a reference on the
 * way is another part's to change, said at every step (`heldBy`).
 */

import { OPENAPI_CONSUMES, OPENAPI_PRODUCES, openApiBodyParameter } from '@openheaders/core/openapi-bodies';
import { OPENAPI_SCHEMES, openApiAddresses } from '@openheaders/core/openapi-servers';
import {
  deprecatedSaidAt,
  type OpenApiCardReader,
  type OpenApiPartCard,
  signInSection,
  tagsField,
  usedBySection,
} from './openapi-card-readings';
import { requestBodySection, responsesSection } from './openapi-content-card';
import { openApiOperationLink } from './openapi-links';
import { openApiOperationKeys, openApiOperationsIn } from './openapi-operations';
import { operationParameterSections, parameterSections } from './openapi-parameter-card';
import { openApiComponentGroupKey } from './openapi-part-keys';
import type { OpenApiFollowed } from './openapi-reading';
import {
  fieldsSection,
  partsSection,
  plainField,
  type SpecCardAddress,
  type SpecCardField,
  type SpecCardHeading,
  type SpecCardLink,
  type SpecCardSection,
} from './spec-card-shapes';
import { isRecord, list, own, text, valueAt } from './spec-doc-values';
import { heldBy } from './spec-reading';
import {
  described,
  describedAt,
  fieldsIfAny,
  groupHeading,
  lineFields,
  linksIfAny,
  standsFor,
  unread,
} from './spec-reading-card';

/** What an operation's sections read, and its summary: its card's name, or the line under its heading in place. */
const OPERATION_READ: ReadonlySet<string> = new Set([
  'summary',
  'description',
  'tags',
  'parameters',
  'requestBody',
  'responses',
  'callbacks',
  'security',
  'servers',
]);
/** An operation's own card draws its id as its quiet line and strikes a deprecated one's name. */
const OPERATION_CARD_READ: ReadonlySet<string> = new Set([...OPERATION_READ, 'operationId', 'deprecated']);
/** What a path item's sections read beside its operations. */
const PATH_ITEM_READ = ['description', 'parameters', 'servers'];

/** The servers a part writes for itself, in place of the document's. */
function ownServers(read: OpenApiFollowed): SpecCardSection[] {
  const fields = list(own(read.value, 'servers')).flatMap((server): SpecCardField[] => {
    const url = text(own(server, 'url'));
    return url === undefined ? [] : [plainField(url, described(server))];
  });
  return fields.length > 0 ? [fieldsSection(groupHeading('servers', 'servers'), fields)] : [];
}

/** The first URL a list of servers says, the lists taken in order. */
function firstServerUrl(...lists: unknown[]): string | undefined {
  for (const servers of lists) {
    for (const server of list(servers)) {
      const url = text(own(server, 'url'));
      if (url !== undefined) return url;
    }
  }
  return undefined;
}

/** The operations a path item writes: a name that leads to each the outline lists, the others in place. */
function operationsOf(reader: OpenApiCardReader, item: OpenApiFollowed, address?: string): SpecCardSection[] {
  const { reading } = reader;
  const listed: SpecCardLink[] = [];
  const written: SpecCardSection[] = [];
  for (const { names, method } of openApiOperationsIn(reading.operationRule, item.value)) {
    const path = [...item.path, ...names];
    const part = reading.partAt(path);
    if (part !== undefined) {
      listed.push(openApiOperationLink(reading, part));
      continue;
    }
    const operation = heldBy(item, { value: isRecord(item.value) ? valueAt(item.value, names) : undefined, path });
    const summary = text(own(operation.value, 'summary'));
    // An operation in place is named by the address it is called at, its method beside; by its method where it has none.
    const heading: SpecCardHeading = { kind: 'text', text: address ?? method };
    written.push(
      partsSection(heading, operationSections(reader, operation, item, OPERATION_READ), {
        ...(address !== undefined ? { chips: [method] } : {}),
        ...(summary !== undefined ? { summary } : {}),
        ...describedAt(reading, operation),
      }),
    );
  }
  return [...linksIfAny({ kind: 'label', label: 'operations' }, listed), ...written];
}

/** What a callback says: under each address it calls, the operations that address takes. */
function callbackSections(reader: OpenApiCardReader, callback: OpenApiFollowed): SpecCardSection[] {
  const { reading } = reader;
  if (!isRecord(callback.value)) return [];
  return Object.keys(callback.value).flatMap((address) => {
    if (address.startsWith('x-')) return [];
    const item = heldBy(callback, reading.follow(own(callback.value, address), [...callback.path, address]));
    return operationsOf(reader, item, address);
  });
}

/**
 * An operation's callbacks under one heading: one named by a reference
 * a name that leads to it, one written in place said there.
 */
function callbacksSection(reader: OpenApiCardReader, operation: OpenApiFollowed): SpecCardSection[] {
  const { reading } = reader;
  const callbacks = own(operation.value, 'callbacks');
  if (!isRecord(callbacks) || Object.keys(callbacks).length === 0) return [];
  const named: SpecCardField[] = [];
  const written: SpecCardSection[] = [];
  for (const name of Object.keys(callbacks)) {
    const callback = heldBy(operation, reading.follow(own(callbacks, name), [...operation.path, 'callbacks', name]));
    if (callback.ref !== undefined) named.push(plainField(name, standsFor(reading, callback, reader.namesAt)));
    else written.push(partsSection({ kind: 'text', text: name }, callbackSections(reader, callback)));
  }
  const heading = groupHeading(openApiComponentGroupKey('callbacks'), 'callbacks');
  // A callback is a call made back to the caller: it stands with what comes back.
  return [{ ...partsSection(heading, [...fieldsIfAny(named), ...written]), back: true }];
}

/**
 * The lists of content types an operation writes that its card reads
 * where what they are of stands: the types a body is sent in where a
 * parameter of the operation or of its path item is of a body, those a
 * response comes in where a response says a schema. None in a text
 * that lists no content types beside its operations.
 */
function listsRead(
  { reading }: OpenApiCardReader,
  operation: OpenApiFollowed,
  pathItem: OpenApiFollowed | undefined,
): string[] {
  const rule = reading.bodyRule;
  if (!rule.byParameters) return [];
  const followed = (holder: OpenApiFollowed, keyword: string) => {
    const held = own(holder.value, keyword);
    const entries = Array.isArray(held) ? held.map((entry, index) => [String(index), entry] as const) : [];
    const named = isRecord(held) ? Object.entries(held) : entries;
    return named.map(([name, entry]) => reading.follow(entry, [...holder.path, keyword, name]).value);
  };
  const parameters = [...followed(operation, 'parameters'), ...(pathItem ? followed(pathItem, 'parameters') : [])];
  const carries = parameters.some((parameter) => openApiBodyParameter(rule, parameter) !== null);
  const returns = followed(operation, 'responses').some((response) => own(response, 'schema') !== undefined);
  return [...(carries ? [OPENAPI_CONSUMES] : []), ...(returns ? [OPENAPI_PRODUCES] : [])];
}

/**
 * What an operation says under its name; `read` is what its holder
 * draws of it another way, and the rest it says reads as the document
 * wrote it.
 */
function operationSections(
  reader: OpenApiCardReader,
  operation: OpenApiFollowed,
  pathItem: OpenApiFollowed | undefined,
  read: ReadonlySet<string>,
): SpecCardSection[] {
  const { reading } = reader;
  const lists = listsRead(reader, operation, pathItem);
  const { fields, lines } = unread(reading, operation, lists.length > 0 ? new Set([...read, ...lists]) : read);
  return [
    ...fieldsIfAny([...fields, ...tagsField(reader, operation)]),
    ...signInSection(reader, operation),
    ...ownServers(operation),
    ...operationParameterSections(reader, operation, pathItem),
    ...requestBodySection(reader, operation),
    ...responsesSection(reader, operation),
    ...callbacksSection(reader, operation),
    ...lines,
  ];
}

export const operationCard: OpenApiPartCard = (reader, base, part, read) => {
  const { reading } = reader;
  const { value } = read;
  const { under } = part;
  const pathItem = under !== undefined ? reading.read(under) : undefined;
  const subtitle = text(own(value, 'operationId'));
  const said = reading.serverRule.inParts
    ? openApiAddresses(reading.root, own(value, OPENAPI_SCHEMES)).urls[0]
    : firstServerUrl(own(value, 'servers'), own(pathItem?.value, 'servers'), reading.root.servers);
  const server = (said ?? '').replace(/\/$/, '');
  const called: SpecCardAddress | undefined =
    under?.kind === 'paths' ? { ...(server !== '' ? { server } : {}), path: under.name } : undefined;
  return {
    ...base,
    deprecated: own(value, 'deprecated') === true,
    ...deprecatedSaidAt(reader, read),
    ...(subtitle !== undefined ? { subtitle } : {}),
    ...(called !== undefined ? { url: called } : {}),
    // Its name is its summary, where it says one: a value of its own as its id is.
    ...lineFields(reading, read, ['summary', 'operationId']),
    ...describedAt(reading, read),
    sections: operationSections(reader, read, pathItem, OPERATION_CARD_READ),
  };
};

/** A path's card, a webhook's and a reusable path item's; the reusable one says what refers to it. */
export const pathItemCard: OpenApiPartCard = (reader, base, part, read) => {
  const { reading } = reader;
  const { fields, lines } = unread(
    reading,
    read,
    new Set([...PATH_ITEM_READ, ...openApiOperationKeys(reading.operationRule)]),
  );
  return {
    ...base,
    ...describedAt(reading, read),
    sections: [
      ...fieldsIfAny(fields),
      ...ownServers(read),
      ...parameterSections(reader, read),
      ...operationsOf(reader, read),
      ...lines,
      ...(part.kind === 'pathItems' ? [usedBySection(reader, part)] : []),
    ],
  };
};

export const callbackCard: OpenApiPartCard = (reader, base, part, read) => ({
  ...base,
  sections: [...callbackSections(reader, read), usedBySection(reader, part)],
});
