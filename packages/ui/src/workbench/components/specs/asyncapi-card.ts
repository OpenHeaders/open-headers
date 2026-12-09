/**
 * AsyncAPI's cards — what an AsyncAPI 3 document says of a part, read
 * through its reader (`asyncapi-reading`): a server its host, what a
 * connection must carry, its variables and the channels on it; a
 * channel its address, servers, parameters, operations and messages; an
 * operation its direction, channel, messages and reply; a message its
 * headers, payload and an example; a schema its fields; every reusable
 * part what refers to it.
 *
 * What a card has no reading of it draws as the document wrote it: a
 * plain value as a field under its own keyword, anything deeper as its
 * own lines of the file. A reference to a part is a name that leads to
 * it, never that part's text again; the channel an operation or a reply
 * is on says where its reference is written too, for a page that names
 * another in its place. A list of such names — the messages an
 * operation or a reply lists, the servers a channel is on, the traits
 * an operation or a message takes — says where the part writes it, for
 * a page that ticks them; the operation's messages have a section of
 * their own for that, which is the list's place alone where the card
 * draws each message it lists under the message's own heading. Where
 * a reply lists no message, and a part no trait, the field and the
 * section are the list's place alone: which parts the list could name
 * is not the card's to say (`asyncapi-relations`).
 *
 * The plain values a card draws as its mark and its box — a server's
 * host, pathname and protocol, a channel's address, an operation's
 * direction, the content type a message writes itself, the type a plain
 * part says — it says as fields too (`lineFields`), for a page that
 * writes one anew. A part's description, and the document's own, says
 * where the text writes it, for a page that writes it anew; one of an
 * entry written inside another part — a server's variable, a channel's
 * parameter — is that entry's field and says no place.
 *
 * A schema the card's part writes itself — a reusable schema, the
 * payload and the headers a message writes in place, those of a
 * channel's own message — says where its plain values are written
 * (`schema-fields`): a field's type and what it says beside it, its
 * description where the text writes it as a text, the
 * list that names the fields it requires and the list of the values it
 * allows, where the schema is of the format's own dialect and the text
 * takes a name or a value there; a field of the dialect says where it
 * is written itself, where the text takes a keyword more under it. What a
 * reusable schema says of itself, its type and what it says beside it,
 * the card draws as its mark and its quiet line, and says as fields
 * too. A message an operation lists is its channel's to change.
 */

import { synthesizeExamplePayload } from '@openheaders/core/asyncapi';
import type { SpecFormat } from '@openheaders/core/types';
import { actionOf, namePart, operationLink, operationsOn } from './asyncapi-links';
import { type AsyncApiComponentKind, asyncApiComponentGroupKey } from './asyncapi-part-keys';
import type { AsyncApiFollowed, AsyncApiPart, AsyncApiReading } from './asyncapi-reading';
import {
  asyncApiSchemaAllowsAt,
  asyncApiSchemaAt,
  asyncApiSchemaFormatRead,
  asyncApiSchemaHeld,
  asyncApiSchemaPlace,
  asyncApiSchemaRequiresAt,
} from './asyncapi-schemas';
import {
  joinedTypes,
  type SchemaDialect,
  schemaFacts,
  schemaFields,
  schemaFieldsRead,
  schemaOwnFields,
  schemaType,
} from './schema-fields';
import {
  factsSection,
  factText,
  fieldsSection,
  linesSection,
  linksSection,
  plainField,
  type SpecCardBody,
  type SpecCardField,
  type SpecCardHeading,
  type SpecCardLink,
  type SpecCardSection,
  type SpecCardTypePart,
} from './spec-card-shapes';
import { isLocalRef, isRecord, type Json, list, own, pointerSegments, refOf, text, valueAt } from './spec-doc-values';
import { SPEC_FORMAT_LABELS } from './spec-format-labels';

interface Reader {
  reading: AsyncApiReading;
  dialect: SchemaDialect;
}

type PartCard = (reader: Reader, base: SpecCardBody, part: AsyncApiPart, read: AsyncApiFollowed) => SpecCardBody;

const DESCRIBED: ReadonlySet<string> = new Set(['description']);
const HEAD_READ: ReadonlySet<string> = new Set(['asyncapi', 'info', 'servers', 'channels', 'operations', 'components']);
const INFO_READ: ReadonlySet<string> = new Set(['title', 'version', 'description', 'tags']);
const SERVER_READ: ReadonlySet<string> = new Set([
  'description',
  'host',
  'pathname',
  'protocol',
  'security',
  'tags',
  'variables',
]);
const CHANNEL_READ: ReadonlySet<string> = new Set([
  'description',
  'address',
  'messages',
  'servers',
  'parameters',
  'tags',
]);
const OPERATION_READ: ReadonlySet<string> = new Set([
  'description',
  'action',
  'channel',
  'messages',
  'security',
  'tags',
  'traits',
  'reply',
]);
const MESSAGE_READ: ReadonlySet<string> = new Set([
  'description',
  'contentType',
  'headers',
  'payload',
  'examples',
  'tags',
  'traits',
]);

function groupHeading(outlineKey: string, keyword: string): SpecCardHeading {
  return { kind: 'group', outlineKey, text: keyword };
}

function asyncApiReader(reading: AsyncApiReading): Reader {
  return {
    reading,
    dialect: {
      root: reading.root,
      refPart: (ref) => namePart(reading, ref),
      facts: [
        ['format', 'bare'],
        ['const', 'value'],
        ['default', 'value'],
        ['enum', 'list'],
        ['minimum', 'value'],
        ['maximum', 'value'],
        ['minLength', 'value'],
        ['maxLength', 'value'],
        ['pattern', 'value'],
        ['examples', 'list'],
      ],
      writesAt: (at) => reading.plainKindAt(at) !== null,
      requiresAt: (at) => asyncApiSchemaRequiresAt(reading, at) && reading.takesWordsAt(at),
      allowsAt: (at) => asyncApiSchemaAllowsAt(reading, at) && reading.plainItemsAt(at) !== null,
      describesAt: (at) => reading.takesTextAt(at),
      takesAt: (at) => asyncApiSchemaAt(asyncApiSchemaFormatRead(reading), at) && reading.takesFieldsAt(at),
    },
  };
}

function described(value: unknown): Pick<SpecCardBody, 'description'> {
  const description = text(own(value, 'description'));
  return description !== undefined ? { description } : {};
}

/**
 * What a part says of itself as its card's description, saying where
 * the part writes it itself, for a page to write it anew: under its
 * keyword, however many lines the text writes it over. One read through
 * a reference is another part's to change and says no place; a text is
 * one only where the keyword says a string, so none is said with no
 * description.
 */
function describedAt(
  reading: AsyncApiReading,
  read: AsyncApiFollowed,
): Pick<SpecCardBody, 'description' | 'descriptionAt'> {
  const said = described(read.value);
  const at = [...read.path, 'description'];
  return read.ref === undefined && reading.takesTextAt(at) ? { ...said, descriptionAt: at } : said;
}

function standsFor(reading: AsyncApiReading, followed: AsyncApiFollowed): { ref?: SpecCardTypePart } {
  return followed.ref !== undefined ? { ref: namePart(reading, followed.ref) } : {};
}

function isPlain(value: unknown): boolean {
  return text(value) !== undefined;
}

/**
 * Where a plain value is written, for a page to write it anew: under
 * its keyword — the reference by which a part names another under that
 * — where what says it writes it itself. One read through a reference
 * is another part's to change and says no place.
 */
function writtenAt(
  reading: AsyncApiReading,
  read: AsyncApiFollowed,
  ...names: string[]
): readonly string[] | undefined {
  const at = [...read.path, ...names];
  return read.ref === undefined && reading.plainKindAt(at) !== null ? at : undefined;
}

/**
 * Where a list of names is written, for a page to tick them: under its
 * keyword, where what says it writes it itself and the text takes an
 * item there. One read through a reference is another part's to change
 * and says no place.
 */
function listedAt(reading: AsyncApiReading, read: AsyncApiFollowed, keyword: string): readonly string[] | undefined {
  const at = [...read.path, keyword];
  return read.ref === undefined && reading.takesItemsAt(at) ? at : undefined;
}

/**
 * A part another names by a reference under a keyword: a name that
 * leads to it, saying where the reference is written for a page that
 * names another in its place.
 */
function namedPart(reading: AsyncApiReading, read: AsyncApiFollowed, keyword: string, ref: string): SpecCardTypePart {
  const at = writtenAt(reading, read, keyword, '$ref');
  return { ...namePart(reading, ref), ...(at !== undefined ? { at } : {}) };
}

/** A plain value a part says, as a field under its keyword, which says where the part writes it itself. */
function plainValueField(
  reading: AsyncApiReading,
  read: AsyncApiFollowed,
  keyword: string,
  said: string,
): SpecCardField {
  const at = writtenAt(reading, read, keyword);
  return plainField(keyword, { type: [{ text: said, ...(at !== undefined ? { at } : {}) }] });
}

/** The plain values a card draws as its mark and its box, as fields too, in the order the card draws them. */
function lineFields(
  reader: Reader,
  read: AsyncApiFollowed,
  keywords: readonly string[],
): Pick<SpecCardBody, 'lineFields'> {
  const fields = keywords.flatMap((keyword) => {
    const said = text(own(read.value, keyword));
    return said === undefined ? [] : [plainValueField(reader.reading, read, keyword, said)];
  });
  return fields.length > 0 ? { lineFields: fields } : {};
}

/**
 * What a part says that its card has no reading of, as the document
 * wrote it: a plain value, a list of them or a reference to a part a
 * field under its keyword, a map of plain values one field of its
 * pairs, anything deeper its own lines of the file.
 */
function unread(
  reader: Reader,
  read: AsyncApiFollowed,
  handled: ReadonlySet<string>,
): { fields: SpecCardField[]; lines: SpecCardSection[] } {
  const { reading } = reader;
  const fields: SpecCardField[] = [];
  const lines: SpecCardSection[] = [];
  if (!isRecord(read.value)) return { fields, lines };
  for (const [keyword, entry] of Object.entries(read.value)) {
    if (handled.has(keyword)) continue;
    const said = text(entry);
    if (said !== undefined) {
      fields.push(plainValueField(reading, read, keyword, said));
      continue;
    }
    const ref = refOf(entry);
    if (ref !== undefined && (!isLocalRef(ref) || reading.partAt(pointerSegments(ref)) !== undefined)) {
      fields.push(plainField(keyword, { type: [namePart(reading, ref)] }));
      continue;
    }
    const followed = reading.follow(entry, [...read.path, keyword]);
    const { value } = followed;
    if (Array.isArray(value) && value.length > 0 && value.every(isPlain)) {
      fields.push(plainField(keyword, { type: [{ text: value.map(text).join(', ') }] }));
    } else if (isRecord(value) && Object.keys(value).length > 0 && Object.values(value).every(isPlain)) {
      fields.push(
        plainField(keyword, {
          facts: Object.entries(value).map(([name, pair]) => ({ keyword: name, text: text(pair) ?? '' })),
        }),
      );
    } else if (isRecord(value) || Array.isArray(value)) {
      const written = reading.linesAt(followed.path);
      if (written !== undefined && written !== '') {
        lines.push({ ...linesSection({ kind: 'text', text: keyword }, written), ...standsFor(reading, followed) });
      }
    }
  }
  return { fields, lines };
}

function fieldsIfAny(fields: SpecCardField[]): SpecCardSection[] {
  return fields.length > 0 ? [factsSection(null, fields)] : [];
}

/** Entries that are each a part written in place or a reference to one, as links. */
function namedLinks(
  reader: Reader,
  entries: unknown,
  path: readonly string[],
  say: (value: unknown) => { label?: string; detail?: string },
): SpecCardLink[] {
  const { reading } = reader;
  return list(entries).flatMap((entry, index): SpecCardLink[] => {
    const followed = reading.follow(entry, [...path, String(index)]);
    const { label, detail } = say(followed.value);
    const more = detail !== undefined ? { detail } : {};
    if (followed.ref === undefined) return label === undefined ? [] : [{ label, ...more }];
    const { text: name, outlineKey, external } = namePart(reading, followed.ref);
    return [
      {
        label: name,
        ...(outlineKey !== undefined ? { outlineKey } : {}),
        ...more,
        ...(external === true ? { external } : {}),
      },
    ];
  });
}

function linksIfAny(heading: SpecCardHeading, links: SpecCardLink[]): SpecCardSection[] {
  return links.length > 0 ? [linksSection(heading, links)] : [];
}

function securitySection(reader: Reader, read: AsyncApiFollowed): SpecCardSection[] {
  const links = namedLinks(reader, own(read.value, 'security'), [...read.path, 'security'], (scheme) => {
    const type = text(own(scheme, 'type'));
    return type !== undefined ? { label: type } : {};
  });
  return linksIfAny({ kind: 'label', label: 'authorization' }, links);
}

/** The tags a part has, as one field of their names: a reusable tag's leads to it, and each says its description. */
function tagsField(reader: Reader, read: AsyncApiFollowed): SpecCardField[] {
  const links = namedLinks(reader, own(read.value, 'tags'), [...read.path, 'tags'], (tag) => {
    const label = text(own(tag, 'name'));
    const detail = text(own(tag, 'description'));
    return { ...(label !== undefined ? { label } : {}), ...(detail !== undefined ? { detail } : {}) };
  });
  if (links.length === 0) return [];
  const type = links.map(
    ({ label, outlineKey, detail, external }): SpecCardTypePart => ({
      text: label,
      ...(outlineKey !== undefined ? { outlineKey } : {}),
      ...(detail !== undefined ? { detail } : {}),
      ...(external === true ? { external } : {}),
    }),
  );
  return [plainField('tags', { type, marks: true })];
}

const WEB_ADDRESS = /^https?:\/\//i;

/**
 * Who a document names — its contact, its license — as one field: the
 * name, which leads to the web address written beside it, then what
 * else is said, an email by itself and anything more after its keyword.
 * None for an entry that is not plain values alone: it reads as the
 * rest of what the card has no reading of.
 */
function namedParty(info: AsyncApiFollowed, keyword: string): SpecCardField[] {
  const party = own(info.value, keyword);
  if (!isRecord(party) || Object.keys(party).length === 0 || !Object.values(party).every(isPlain)) return [];
  const name = text(party.name);
  const url = text(party.url);
  const href = url !== undefined && WEB_ADDRESS.test(url) ? url : undefined;
  const lead = name ?? href;
  const facts: SpecCardField['facts'] = [];
  for (const [said, value] of Object.entries(party)) {
    const read = text(value) ?? '';
    if (said === 'name' || (said === 'url' && href !== undefined)) continue;
    facts.push(said === 'email' ? { text: read } : { keyword: said, text: read });
  }
  return [
    plainField(keyword, {
      type: lead !== undefined ? [{ text: lead, ...(href !== undefined ? { href } : {}) }] : [],
      facts,
    }),
  ];
}

function traitsSection(reader: Reader, read: AsyncApiFollowed, kind: AsyncApiComponentKind): SpecCardSection[] {
  const links = namedLinks(reader, own(read.value, 'traits'), [...read.path, 'traits'], () => ({}));
  const at = listedAt(reader.reading, read, 'traits');
  if (links.length === 0 && at === undefined) return [];
  return [linksSection(groupHeading(asyncApiComponentGroupKey(kind), 'traits'), links, undefined, at)];
}

/** A map of named entries that each say a default, allowed values or examples — a server's variables, a channel's parameters. */
function namedFields(reader: Reader, read: AsyncApiFollowed, keyword: string): SpecCardField[] {
  const { reading, dialect } = reader;
  const entries = own(read.value, keyword);
  if (!isRecord(entries)) return [];
  return Object.entries(entries).map(([name, raw]) => {
    const entry = reading.follow(raw, [...read.path, keyword, name]);
    const location = text(own(entry.value, 'location'));
    return plainField(name, {
      type: entry.ref !== undefined ? [namePart(reading, entry.ref)] : [],
      facts: [
        ...schemaFacts(dialect, entry.value),
        ...(location !== undefined ? [{ keyword: 'location', text: location }] : []),
      ],
      ...described(entry.value),
    });
  });
}

/**
 * A schema a message carries, as fields: the schema itself, or the one
 * a schema format wraps. `written` says the card's part writes the
 * message itself: the fields of a schema it then writes in place say
 * where their values are written, for a page that writes one anew. One
 * read through a reference is another part's to change and says no
 * place.
 */
function schemaSection(
  reader: Reader,
  heading: SpecCardHeading,
  schema: AsyncApiFollowed,
  written: boolean,
): SpecCardSection {
  const held = asyncApiSchemaHeld(schema.value);
  const at = written && schema.ref === undefined ? asyncApiSchemaPlace(held, schema.path) : undefined;
  return fieldsSection(heading, schemaFields(reader.dialect, held.schema, at), {
    of: schema.ref !== undefined ? [namePart(reader.reading, schema.ref)] : [],
  });
}

/**
 * A message as a channel or an operation lists it: its name, the
 * reusable one it stands for, and its payload's fields. `listed` says
 * the card's part writes the list's messages itself, as a channel does
 * its own; an operation names its channel's.
 */
function messageSection(reader: Reader, name: string, path: readonly string[], listed: boolean): SpecCardSection {
  const { reading } = reader;
  const message = reading.follow(valueAt(reading.root, path), path);
  const payload = reading.follow(own(message.value, 'payload'), [...message.path, 'payload']);
  const part = reading.partAt(path);
  const summary = text(own(message.value, 'summary'));
  return {
    ...schemaSection(reader, { kind: 'text', text: name }, payload, listed && message.ref === undefined),
    ...(part !== undefined ? { headingKey: part.outlineKey } : {}),
    ...standsFor(reading, message),
    ...(summary !== undefined ? { summary } : {}),
  };
}

function sectionOf(part: AsyncApiPart): string {
  return part.path[0] === 'components' ? part.path[1] : part.path[0];
}

function usedBySection(reader: Reader, part: AsyncApiPart): SpecCardSection {
  const links = reader.reading
    .usesOf(part)
    .map(
      (use): SpecCardLink =>
        use.part !== undefined
          ? { label: use.name, outlineKey: use.part.outlineKey, detail: sectionOf(use.part) }
          : { label: use.name },
    );
  return linksSection({ kind: 'label', label: 'usedBy' }, links);
}

/**
 * What refers to a part another part can name. A reusable part says so
 * even when nothing does; a message a channel lists says it only where
 * an operation names it, since one that names none takes them all.
 */
function usedByIfNamed(reader: Reader, part: AsyncApiPart): SpecCardSection[] {
  if (part.path[0] === 'components' && part.path.length === 3) return [usedBySection(reader, part)];
  return part.kind === 'messages' && reader.reading.usesOf(part).length > 0 ? [usedBySection(reader, part)] : [];
}

function addressOf(reading: AsyncApiReading, part: AsyncApiPart): string | undefined {
  return text(own(reading.read(part).value, 'address'));
}

function channelLink(reading: AsyncApiReading, part: AsyncApiPart): SpecCardLink {
  const address = addressOf(reading, part);
  return { label: part.name, outlineKey: part.outlineKey, ...(address !== undefined ? { detail: address } : {}) };
}

/** Whether a list of references names the part. */
function names(reading: AsyncApiReading, refs: unknown, part: AsyncApiPart): boolean {
  return list(refs).some((entry) => {
    const ref = refOf(entry);
    return ref !== undefined && isLocalRef(ref) && reading.partAt(pointerSegments(ref)) === part;
  });
}

const serverCard: PartCard = (reader, base, part, read) => {
  const { reading } = reader;
  const { value } = read;
  const host = text(own(value, 'host'));
  const protocol = text(own(value, 'protocol'));
  const { fields, lines } = unread(reader, read, SERVER_READ);
  const variables = namedFields(reader, read, 'variables');
  // A channel that names no server is on every one.
  const channels =
    part.path[0] === 'servers'
      ? reading.channels.filter((channel) => {
          const servers = list(own(reading.read(channel).value, 'servers'));
          return servers.length === 0 || names(reading, servers, part);
        })
      : [];
  return {
    ...base,
    ...(protocol !== undefined ? { chip: protocol.toUpperCase() } : {}),
    ...(host !== undefined ? { url: `${host}${text(own(value, 'pathname')) ?? ''}` } : {}),
    ...lineFields(reader, read, ['host', 'pathname', 'protocol']),
    ...describedAt(reading, read),
    sections: [
      ...fieldsIfAny([...fields, ...tagsField(reader, read)]),
      ...securitySection(reader, read),
      ...(variables.length > 0 ? [fieldsSection({ kind: 'label', label: 'variables' }, variables)] : []),
      ...lines,
      ...(channels.length > 0
        ? [
            linksSection(
              groupHeading('channels', 'channels'),
              channels.map((channel) => channelLink(reading, channel)),
              'channels',
            ),
          ]
        : []),
      ...usedByIfNamed(reader, part),
    ],
  };
};

function channelServersSection(reader: Reader, read: AsyncApiFollowed): SpecCardSection[] {
  const { reading } = reader;
  if (reading.servers.length === 0) return [];
  const links = namedLinks(reader, own(read.value, 'servers'), [...read.path, 'servers'], () => ({}));
  const at = listedAt(reading, read, 'servers');
  const section = linksSection(groupHeading('servers', 'servers'), links, 'servers', at);
  return [links.length === 0 ? { ...section, note: 'everyServer' } : section];
}

const channelCard: PartCard = (reader, base, part, read) => {
  const { reading } = reader;
  const { value } = read;
  const address = text(own(value, 'address'));
  const { fields, lines } = unread(reader, read, CHANNEL_READ);
  const parameters = namedFields(reader, read, 'parameters');
  const operations = operationsOn(reading, part);
  return {
    ...base,
    ...(address !== undefined ? { url: address } : {}),
    ...lineFields(reader, read, ['address']),
    ...describedAt(reading, read),
    sections: [
      ...fieldsIfAny([...fields, ...tagsField(reader, read)]),
      ...channelServersSection(reader, read),
      ...(parameters.length > 0
        ? [fieldsSection(groupHeading(asyncApiComponentGroupKey('parameters'), 'parameters'), parameters)]
        : []),
      ...(operations.length > 0
        ? [
            linksSection(
              groupHeading('operations', 'operations'),
              operations.map((operation) =>
                operationLink(reading, operation, text(own(reading.read(operation).value, 'summary'))),
              ),
              'operations',
            ),
          ]
        : []),
      ...reading
        .messagesOf(read)
        .map((message) => messageSection(reader, message.name, message.path, read.ref === undefined)),
      ...lines,
      ...usedByIfNamed(reader, part),
    ],
  };
};

/** The messages an operation is of: the ones it lists, or every one of its channel where it lists none. */
function operationMessages(reader: Reader, read: AsyncApiFollowed, channel: AsyncApiFollowed): SpecCardSection[] {
  const { reading } = reader;
  const heading = groupHeading(asyncApiComponentGroupKey('messages'), 'messages');
  const at = listedAt(reading, read, 'messages');
  const listed = list(own(read.value, 'messages')).flatMap((entry) => refOf(entry) ?? []);
  if (listed.length === 0) {
    const every = reading.messagesOf(channel);
    if (every.length === 0) return [];
    return [
      { ...linksSection(heading, [], undefined, at), note: 'everyMessage' },
      ...every.map((message) => messageSection(reader, message.name, message.path, false)),
    ];
  }
  const elsewhere = listed.filter((ref) => !isLocalRef(ref));
  return [
    ...(at !== undefined ? [linksSection(heading, [], undefined, at)] : []),
    ...listed.filter(isLocalRef).map((ref) => {
      const path = pointerSegments(ref);
      return messageSection(reader, path[path.length - 1] ?? ref, path, false);
    }),
    ...(elsewhere.length > 0
      ? [
          factsSection(
            heading,
            elsewhere.map((ref) => plainField('$ref', { type: [{ text: ref, external: true }] })),
          ),
        ]
      : []),
  ];
}

function replyFields(reader: Reader, reply: AsyncApiFollowed): SpecCardField[] {
  const { reading } = reader;
  const fields: SpecCardField[] = [];
  const channelRef = refOf(own(reply.value, 'channel'));
  if (channelRef !== undefined) {
    const channel = reading.follow(own(reply.value, 'channel'), [...reply.path, 'channel']);
    const at = text(own(channel.value, 'address'));
    fields.push(
      plainField('channel', {
        type: [namedPart(reading, reply, 'channel', channelRef)],
        facts: at !== undefined ? [{ text: at }] : [],
      }),
    );
  }
  if (own(reply.value, 'address') !== undefined) {
    const address = reading.follow(own(reply.value, 'address'), [...reply.path, 'address']);
    const location = text(own(address.value, 'location'));
    fields.push(
      plainField('address', {
        type: address.ref !== undefined ? [namePart(reading, address.ref)] : [],
        facts: location !== undefined ? [{ text: location }] : [],
        ...described(address.value),
      }),
    );
  }
  const messages = list(own(reply.value, 'messages')).flatMap((entry) => {
    const ref = refOf(entry);
    return ref === undefined ? [] : [[namePart(reading, ref)]];
  });
  const listAt = listedAt(reading, reply, 'messages');
  if (messages.length > 0 || listAt !== undefined) {
    fields.push(
      plainField('messages', { type: joinedTypes(messages, ', '), ...(listAt !== undefined ? { listAt } : {}) }),
    );
  }
  return fields;
}

function replySection(reader: Reader, read: AsyncApiFollowed): SpecCardSection[] {
  const reply = reader.reading.follow(own(read.value, 'reply'), [...read.path, 'reply']);
  if (reply.ref === undefined && !isRecord(reply.value)) return [];
  // What an operation read through a reference says of its reply is that operation's to change.
  const said = read.ref !== undefined && reply.ref === undefined ? { ...reply, ref: read.ref } : reply;
  return [
    {
      ...factsSection({ kind: 'label', label: 'reply' }, replyFields(reader, said)),
      ...standsFor(reader.reading, reply),
    },
  ];
}

const operationCard: PartCard = (reader, base, part, read) => {
  const { reading } = reader;
  const { value } = read;
  const action = actionOf(value);
  const channelRef = refOf(own(value, 'channel'));
  const channel = reading.follow(own(value, 'channel'), [...read.path, 'channel']);
  const address = text(own(channel.value, 'address'));
  const { fields, lines } = unread(reader, read, OPERATION_READ);
  const named =
    channelRef !== undefined
      ? [
          plainField('channel', {
            type: [namedPart(reading, read, 'channel', channelRef)],
            facts: address !== undefined ? [{ text: address }] : [],
          }),
        ]
      : [];
  return {
    ...base,
    ...(action !== undefined ? { action } : {}),
    ...(address !== undefined ? { url: address } : {}),
    // The box is the channel's address, which is the channel's to say: the operation lists its direction alone.
    ...lineFields(reader, read, ['action']),
    ...describedAt(reading, read),
    sections: [
      ...fieldsIfAny([...named, ...fields, ...tagsField(reader, read)]),
      ...securitySection(reader, read),
      ...traitsSection(reader, read, 'operationTraits'),
      ...operationMessages(reader, read, channel),
      ...replySection(reader, read),
      ...lines,
      ...usedByIfNamed(reader, part),
    ],
  };
};

function schemaBodies(root: Json): { name: string; body: unknown }[] {
  const schemas = own(root.components, 'schemas');
  return isRecord(schemas) ? Object.entries(schemas).map(([name, body]) => ({ name, body })) : [];
}

/** A message's example: the first the document wrote with a payload, or one made from the payload's schema. */
function exampleSection(reader: Reader, message: unknown, payload: AsyncApiFollowed): SpecCardSection[] {
  const heading: SpecCardHeading = { kind: 'label', label: 'example' };
  const written = list(own(message, 'examples'))
    .map((example) => own(example, 'payload'))
    .find((example) => example !== undefined);
  if (written !== undefined) return [linesSection(heading, JSON.stringify(written, null, 2))];
  const made = synthesizeExamplePayload(asyncApiSchemaHeld(payload.value).schema, schemaBodies(reader.reading.root));
  return made === null
    ? []
    : [{ ...linesSection(heading, JSON.stringify(made.value, null, 2)), note: 'madeFromSchema' }];
}

const messageCard: PartCard = (reader, base, part, read) => {
  const { reading } = reader;
  const { value } = read;
  const contentType = text(own(value, 'contentType')) ?? text(reading.root.defaultContentType);
  const { fields, lines } = unread(reader, read, MESSAGE_READ);
  const headers = reading.follow(own(value, 'headers'), [...read.path, 'headers']);
  const payload = reading.follow(own(value, 'payload'), [...read.path, 'payload']);
  const said = (schema: AsyncApiFollowed) => schema.ref !== undefined || schema.value !== undefined;
  const written = read.ref === undefined;
  return {
    ...base,
    ...(contentType !== undefined ? { chip: contentType } : {}),
    // The document's default is the head's to say: the message lists the content type it writes itself.
    ...lineFields(reader, read, ['contentType']),
    ...describedAt(reading, read),
    sections: [
      ...fieldsIfAny([...fields, ...tagsField(reader, read)]),
      ...traitsSection(reader, read, 'messageTraits'),
      ...(said(headers) ? [schemaSection(reader, { kind: 'label', label: 'headerParameters' }, headers, written)] : []),
      ...(said(payload) ? [schemaSection(reader, { kind: 'label', label: 'payload' }, payload, written)] : []),
      ...exampleSection(reader, value, payload),
      ...lines,
      ...usedByIfNamed(reader, part),
    ],
  };
};

const schemaCard: PartCard = (reader, base, part, read) => {
  const { reading, dialect } = reader;
  const written = valueAt(reading.root, part.path);
  const named = refOf(written) !== undefined;
  // What a schema read through a reference says is that schema's to change.
  const at = read.ref === undefined ? read.path : undefined;
  const type = schemaType(dialect, written);
  const facts = schemaFacts(dialect, read.value);
  const { fields, keyword } = schemaFieldsRead(dialect, read.value, at);
  const said = schemaOwnFields(dialect, read.value, at);
  // Properties stand under their keyword, apart from what the schema says of itself; an array's items are one such value.
  const of = { of: named ? type : [] };
  const listed =
    fields.length > 0 && keyword !== 'properties'
      ? factsSection(null, fields, of)
      : fieldsSection(fields.length > 0 ? { kind: 'text', text: keyword } : null, fields, of);
  return {
    ...base,
    ...(!named && type.length > 0 ? { chip: type.map((run) => run.text).join('') } : {}),
    deprecated: own(read.value, 'deprecated') === true,
    ...(facts.length > 0 ? { subtitle: facts.map(factText).join(' · ') } : {}),
    ...(said.length > 0 ? { lineFields: said } : {}),
    ...describedAt(reading, read),
    sections: [...(fields.length > 0 || named ? [listed] : []), usedBySection(reader, part)],
  };
};

const replyCard: PartCard = (reader, base, part, read) => ({
  ...base,
  ...describedAt(reader.reading, read),
  sections: [...fieldsIfAny(replyFields(reader, read)), usedBySection(reader, part)],
});

/** A reusable part with no reading of its own: what it says, as the document wrote it; a type it says is its mark. */
const plainCard: PartCard = (reader, base, part, read) => {
  const chip = text(own(read.value, 'type'));
  const { fields, lines } = unread(reader, read, chip !== undefined ? new Set([...DESCRIBED, 'type']) : DESCRIBED);
  return {
    ...base,
    ...(chip !== undefined ? { chip } : {}),
    ...lineFields(reader, read, ['type']),
    ...describedAt(reader.reading, read),
    sections: [...fieldsIfAny(fields), ...lines, usedBySection(reader, part)],
  };
};

const PART_CARDS: Partial<Record<AsyncApiComponentKind, PartCard>> = {
  servers: serverCard,
  channels: channelCard,
  operations: operationCard,
  messages: messageCard,
  schemas: schemaCard,
  replies: replyCard,
};

/**
 * What the document's head says of itself: its name, version,
 * description, plain facts and tags. Its name and its version say where
 * the text writes them, as a plain fact does.
 */
export function asyncApiHeadFacts(reading: AsyncApiReading, format: SpecFormat): SpecCardBody {
  const reader = asyncApiReader(reading);
  const { root } = reading;
  const info: AsyncApiFollowed = { value: root.info, path: ['info'] };
  const title = text(own(root.info, 'title'));
  const subtitle = text(own(root.info, 'version'));
  const titleAt = title !== undefined ? writtenAt(reading, info, 'title') : undefined;
  const subtitleAt = subtitle !== undefined ? writtenAt(reading, info, 'version') : undefined;
  const known = [...namedParty(info, 'contact'), ...namedParty(info, 'license')];
  // An entry with no reading as a name reads as the rest of what the head says.
  const read = new Set([...INFO_READ, ...known.map((field) => field.name)]);
  const fields = [
    ...unread(reader, info, read).fields,
    ...known,
    ...unread(reader, { value: root, path: [] }, HEAD_READ).fields,
    ...tagsField(reader, info),
  ];
  return {
    title: title ?? '',
    ...(titleAt !== undefined ? { titleAt } : {}),
    chip: SPEC_FORMAT_LABELS[format],
    deprecated: false,
    ...(subtitle !== undefined ? { subtitle } : {}),
    ...(subtitleAt !== undefined ? { subtitleAt } : {}),
    ...describedAt(reading, info),
    sections: fieldsIfAny(fields),
  };
}

/** The head's card: what it says of itself, then its servers and its operations as names that lead to them. */
export function asyncApiHeadCard(reading: AsyncApiReading, format: SpecFormat): SpecCardBody {
  const facts = asyncApiHeadFacts(reading, format);
  return {
    ...facts,
    sections: [
      ...facts.sections,
      ...(reading.servers.length > 0
        ? [
            linksSection(
              groupHeading('servers', 'servers'),
              reading.servers.map((server): SpecCardLink => {
                const { value } = reading.read(server);
                const detail = [text(own(value, 'host')), text(own(value, 'protocol'))]
                  .filter((said) => said !== undefined)
                  .join(' · ');
                return { label: server.name, outlineKey: server.outlineKey, ...(detail !== '' ? { detail } : {}) };
              }),
              'servers',
            ),
          ]
        : []),
      ...(reading.operations.length > 0
        ? [
            linksSection(
              groupHeading('operations', 'operations'),
              reading.operations.map((operation) => {
                const { value, path } = reading.read(operation);
                const channel = reading.follow(own(value, 'channel'), [...path, 'channel']);
                return operationLink(reading, operation, text(own(channel.value, 'address')));
              }),
              'operations',
            ),
          ]
        : []),
    ],
  };
}

/**
 * The card of the part an outline key is the row of; `base` is what the
 * outline gave it, kept for a row that is no part of the document — a
 * group — and under a reference that leads nowhere in this text.
 */
export function asyncApiPartCard(reading: AsyncApiReading, outlineKey: string, base: SpecCardBody): SpecCardBody {
  const part = reading.partOf(outlineKey);
  if (part === undefined) return base;
  const reader = asyncApiReader(reading);
  const read = reading.read(part);
  const named = { ...base, title: part.name, ...standsFor(reading, read) };
  return isRecord(read.value) ? (PART_CARDS[part.kind] ?? plainCard)(reader, named, part, read) : named;
}
