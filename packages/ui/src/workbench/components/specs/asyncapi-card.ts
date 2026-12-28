/**
 * AsyncAPI's cards — what an AsyncAPI document says of a part, read
 * through its reader (`asyncapi-reading`): a server its host, what a
 * connection must carry, its variables and the channels on it; a
 * channel its address, servers, parameters, operations and messages; an
 * operation its direction, channel, messages and reply; a message its
 * headers, payload and an example; a schema its fields; every reusable
 * part what refers to it.
 *
 * What a text of another version says another way is read by its rule
 * (`asyncapi-rule`): a server its one URL; a channel the address it is
 * written under, its servers by their names, and the operations it
 * writes itself; such an operation the channel it is written in, which
 * it has no reference to and so no place to name another at, the word
 * it is written under as its direction — which says where the operation
 * is written, for a page that writes it under the other — and the
 * messages it writes itself; a server and an operation how a connection
 * may sign in, as ways that name their schemes (`asyncapi-security`);
 * the document its tags beside its info. A tag the document lists as
 * its own says its name — a value of its own, which the parts that say
 * the tag say again — and the parts that say it (`asyncapi-tags`); the
 * document's head lists none of them.
 *
 * A server, a channel and an operation say what they say by lines of
 * its own under headings that are always there: a server its
 * variables, how a connection signs in, its tags, its docs and its
 * bindings; a channel its parameters, tags, docs and bindings; an
 * operation its reply, its sign-in, its tags, its docs and its
 * bindings. Where the part says one, the section says it — its tags as
 * names that lead to the tags the document lists, its docs as plain
 * values written anew, its bindings as their lines of the file. Where
 * it says none and the text takes it (`asyncapi-fields`), the section
 * holds nothing and says what would write its first (`lacks`), in the
 * same place.
 *
 * The readings every format shares are `spec-reading-card`'s. What a
 * card has no reading of it draws as the document wrote it: a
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
 * is not the card's to say (`asyncapi-relations`). The servers a
 * channel is on say where the channel itself stands (`among`): a host
 * that stands a part's fields in place stands them among the channel's.
 *
 * The plain values a card draws as its mark and its box — a server's
 * host, pathname and protocol, a channel's address, an operation's
 * direction, the content type a message writes itself, the type a plain
 * part says — it says as fields too (`lineFields`), for a page that
 * writes one anew. A part's description, and the document's own, says
 * where the text writes it, for a page that writes it anew. A server's
 * variable and a channel's parameter, each an entry its holder writes
 * under a name (`asyncapi-entries`), say where their own values and
 * their description are written too, and where they are written
 * themselves, where the text takes a field under them; any other entry
 * written inside a part — a reply's address — is that entry's field
 * and says no place.
 *
 * A schema the card's part writes itself — a reusable schema, the
 * payload and the headers a message writes in place, those of a
 * channel's own message, the one a parameter says under a key of its
 * own — says where its plain values are written
 * (`schema-fields`): a field's type and what it says beside it, its
 * description where the text writes it as a text, the
 * list that names the fields it requires and the list of the values it
 * allows, where the schema is of the format's own dialect and the text
 * takes a name or a value there; a field of the dialect says where it
 * is written itself, where the text takes a keyword more under it. What a
 * reusable schema says of itself, its type and what it says beside it,
 * the card draws as its mark and its quiet line, and says as fields
 * too. A message an operation lists is its channel's to change.
 *
 * A message a channel or an operation writes in place is no row of a
 * page: its holder's card says it whole under its name, as a reusable
 * message's own card does, the content type it says a mark beside that
 * name and a value among its facts. Under a holder it says its headers,
 * its payload, its tags, its docs and its bindings under headings that
 * are always there, as its holder says its own; what else it can say
 * and does not yet stands among its facts, each a field that says no
 * value (`lacks`), and the description it does not say yet is its
 * entry's (`describes`) — where its holder writes it and the text takes
 * a field under it.
 */

import {
  ASYNCAPI_CHANNEL_SERVERS,
  ASYNCAPI_OPERATION_ID,
  ASYNCAPI_OPERATION_MESSAGE,
  type AsyncApiChannelOperation,
  type AsyncApiRule,
  asyncApiChannelListsServers,
  asyncApiChannelOperationKeys,
  synthesizeExamplePayload,
} from '@openheaders/core/asyncapi';
import { asyncApiAllowsAt, asyncApiEntryKindAt } from './asyncapi-entries';
import { asyncApiLackedFields } from './asyncapi-fields';
import { actionOf, addressOf, operationLink, operationsOn } from './asyncapi-links';
import { type AsyncApiComponentKind, asyncApiComponentGroupKey } from './asyncapi-part-keys';
import type { AsyncApiFollowed, AsyncApiPart, AsyncApiReading } from './asyncapi-reading';
import {
  asyncApiSchemaHeld,
  asyncApiSchemaPlace,
  asyncApiSchemaReadAt,
  asyncApiSchemaRequiresAt,
} from './asyncapi-schemas';
import { asyncApiSignIn } from './asyncapi-security';
import { asyncApiTagUsers } from './asyncapi-tags';
import { joinedTypes, type SchemaDialect, schemaFields } from './schema-fields';
import { SCHEMA_FACTS } from './schema-keywords';
import {
  factsSection,
  fieldsSection,
  lackedSection,
  linesSection,
  linksSection,
  partsSection,
  plainField,
  type SpecCardBody,
  type SpecCardField,
  type SpecCardHeading,
  type SpecCardLink,
  type SpecCardSection,
  type SpecCardTypePart,
  waysSection,
} from './spec-card-shapes';
import { isLocalRef, isRecord, type Json, list, own, pointerSegments, refOf, text, valueAt } from './spec-doc-values';
import type { SpecPartField } from './spec-insertion';
import { heldBy, placeUnder, writesItself } from './spec-reading';
import {
  described,
  describedAt,
  fieldsIfAny,
  groupHeading,
  headFacts,
  lineFields,
  linksIfAny,
  listedAt,
  namedLinks,
  namedPart,
  namePart,
  plainValueField,
  standsFor,
  unread,
} from './spec-reading-card';
import { namedFields, schemaKeyField, schemaPartCard } from './spec-schema-card';

/** The entries of each kind of part a card reads another way than as the document wrote them. */
interface Reads {
  head: ReadonlySet<string>;
  info: ReadonlySet<string>;
  server: ReadonlySet<string>;
  channel: ReadonlySet<string>;
  operation: ReadonlySet<string>;
}

interface Reader {
  reading: AsyncApiReading;
  dialect: SchemaDialect;
  reads: Reads;
}

type PartCard = (reader: Reader, base: SpecCardBody, part: AsyncApiPart, read: AsyncApiFollowed) => SpecCardBody;

const DESCRIBED: ReadonlySet<string> = new Set(['description']);
const HEAD_READ = ['asyncapi', 'info', 'servers', 'channels', 'operations', 'components'];
const INFO_READ = ['title', 'version', 'description'];
const DOCS = 'externalDocs';
const BINDINGS = 'bindings';
const SERVER_READ = ['description', 'protocol', 'security', 'tags', 'variables', DOCS, BINDINGS];
const CHANNEL_READ = ['description', 'servers', 'parameters', 'tags', DOCS, BINDINGS];
const OPERATION_READ = ['description', 'security', 'tags', 'traits', DOCS, BINDINGS];
/** What a channel and an operation say of each other where the operations are a section of their own. */
const CHANNEL_LISTS = ['address', 'messages'];
const OPERATION_NAMES = ['action', 'channel', 'messages', 'reply'];
const TAGS = 'tags';
const TAG_READ: ReadonlySet<string> = new Set(['name', 'description']);
const MESSAGE_READ: ReadonlySet<string> = new Set([
  'description',
  'contentType',
  'headers',
  'payload',
  'examples',
  'tags',
  'traits',
]);
/** The same of a message its holder's card says, whose docs and bindings have sections of their own. */
const HELD_MESSAGE_READ: ReadonlySet<string> = new Set([...MESSAGE_READ, DOCS, BINDINGS]);
/** What such a message says under a heading that is always there. */
const MESSAGE_HEADED: ReadonlySet<string> = new Set(['headers', 'payload', TAGS, DOCS, BINDINGS]);
/** The order what such a message does not say yet stands in among its facts: what names it first. */
const MESSAGE_UNSAID: readonly string[] = ['messageId', 'name', 'title', 'summary', 'contentType', 'correlationId'];
const DESCRIPTION = 'description';

/** The entries a card reads another way, by how the text writes its parts. */
function readsOf(rule: AsyncApiRule): Reads {
  const tagsAtRoot = rule.ownFacts.length === 0;
  return {
    head: new Set(tagsAtRoot ? [...HEAD_READ, TAGS] : HEAD_READ),
    info: new Set(tagsAtRoot ? INFO_READ : [...INFO_READ, TAGS]),
    server: new Set([...SERVER_READ, rule.serverHost, ...(rule.serverPath !== null ? [rule.serverPath] : [])]),
    channel: new Set([...CHANNEL_READ, ...(rule.inChannels ? asyncApiChannelOperationKeys(rule) : CHANNEL_LISTS)]),
    operation: new Set([
      ...OPERATION_READ,
      ...(rule.inChannels ? [ASYNCAPI_OPERATION_ID, ASYNCAPI_OPERATION_MESSAGE] : OPERATION_NAMES),
    ]),
  };
}

function asyncApiReader(reading: AsyncApiReading): Reader {
  return {
    reading,
    reads: readsOf(reading.rule),
    dialect: {
      root: reading.root,
      refPart: (ref) => namePart(reading, ref),
      facts: SCHEMA_FACTS,
      writesAt: (at) => reading.plainKindAt(at) !== null,
      requiresAt: (at) => asyncApiSchemaRequiresAt(reading, at) && reading.takesWordsAt(at),
      allowsAt: (at) => asyncApiAllowsAt(reading, at) && reading.plainItemsAt(at) !== null,
      describesAt: (at) => reading.takesTextAt(at),
      takesAt: (at) => asyncApiSchemaReadAt(reading, at) && reading.takesFieldsAt(at),
      entriesAt: (at) => asyncApiEntryKindAt(at) !== null,
    },
  };
}

const AUTHORIZATION: SpecCardHeading = { kind: 'label', label: 'authorization' };
const VARIABLES_HEADING: SpecCardHeading = { kind: 'label', label: 'variables' };
const REPLY_HEADING: SpecCardHeading = { kind: 'label', label: 'reply' };
const BINDINGS_HEADING: SpecCardHeading = { kind: 'label', label: 'bindings' };
const HEADERS_HEADING: SpecCardHeading = { kind: 'label', label: 'headerParameters' };
const PAYLOAD_HEADING: SpecCardHeading = { kind: 'label', label: 'payload' };
const TAGS_HEADING = groupHeading(TAGS, TAGS);
const DOCS_HEADING = groupHeading(asyncApiComponentGroupKey(DOCS), DOCS);
const PARAMETERS_HEADING = groupHeading(asyncApiComponentGroupKey('parameters'), 'parameters');

/** The keywords a part can say and does not yet, where it writes itself and the text takes a field under it. */
function lackedIn(reader: Reader, read: AsyncApiFollowed): ReadonlySet<string> {
  if (!writesItself(read)) return new Set();
  return new Set(asyncApiLackedFields(reader.reading, read.path).map((field) => field.keyword));
}

/**
 * What a part says under a keyword, as the sections that say it — or,
 * where it says nothing there and lacks the keyword, the section that
 * holds nothing yet, under the same heading and in the same place.
 */
function saidOrLacked(
  lacked: ReadonlySet<string>,
  read: AsyncApiFollowed,
  keyword: string,
  heading: SpecCardHeading,
  said: SpecCardSection[],
): SpecCardSection[] {
  if (said.length > 0 || !lacked.has(keyword)) return said;
  return [lackedSection(heading, { path: read.path, keyword })];
}

/**
 * How a connection may sign in to a part: the ways it names its schemes
 * by, where the text names them so, which say where they are written
 * for a page that changes them; the schemes it writes in place or
 * refers to, where it does not.
 */
function securitySection(reader: Reader, read: AsyncApiFollowed): SpecCardSection[] {
  const { reading } = reader;
  const signIn = asyncApiSignIn(reading, read);
  if (signIn !== null) {
    const { ways, at } = signIn;
    return ways.length === 0 && at === undefined
      ? []
      : [waysSection(AUTHORIZATION, ways, at !== undefined ? { at } : {})];
  }
  const links = namedLinks(reading, own(read.value, 'security'), [...read.path, 'security'], (scheme) => {
    const type = text(own(scheme, 'type'));
    return type !== undefined ? { label: type } : {};
  });
  return linksIfAny(AUTHORIZATION, links);
}

/**
 * The tags a part has, as one field of their names, each saying its
 * description: a reusable tag's leads to it, and one written in place
 * to the tag the document lists by its name, where it lists one.
 */
function tagsField(reader: Reader, read: AsyncApiFollowed): SpecCardField[] {
  const { reading } = reader;
  const links = namedLinks(reading, own(read.value, 'tags'), [...read.path, 'tags'], (tag) => {
    const label = text(own(tag, 'name'));
    const detail = text(own(tag, 'description'));
    return { ...(label !== undefined ? { label } : {}), ...(detail !== undefined ? { detail } : {}) };
  });
  if (links.length === 0) return [];
  const type = links.map(({ label, outlineKey, detail, external }): SpecCardTypePart => {
    const leadsTo = outlineKey ?? reading.tags.find((tag) => tag.name === label)?.outlineKey;
    return {
      text: label,
      ...(leadsTo !== undefined ? { outlineKey: leadsTo } : {}),
      ...(detail !== undefined ? { detail } : {}),
      ...(external === true ? { external } : {}),
    };
  });
  return [plainField('tags', { type, marks: true })];
}

/**
 * The tags a part has, a section of their own: each a name that leads
 * to the tag the document lists by it — a reusable one to its part —
 * with what the tag says it is for beside it.
 */
function tagsSection(reader: Reader, read: AsyncApiFollowed): SpecCardSection[] {
  const { reading } = reader;
  const links = namedLinks(reading, own(read.value, TAGS), [...read.path, TAGS], (tag) => {
    const label = text(own(tag, 'name'));
    const detail = text(own(tag, 'description'));
    return { ...(label !== undefined ? { label } : {}), ...(detail !== undefined ? { detail } : {}) };
  }).map((link): SpecCardLink => {
    const leadsTo = link.outlineKey ?? reading.tags.find((tag) => tag.name === link.label)?.outlineKey;
    return leadsTo !== undefined ? { ...link, outlineKey: leadsTo } : link;
  });
  return linksIfAny(TAGS_HEADING, links);
}

/** A part another names by a reference under a keyword, as the one name of a section: the link that leads to it. */
function namedSection(reader: Reader, heading: SpecCardHeading, ref: string): SpecCardSection {
  const { text: label, outlineKey, external } = namePart(reader.reading, ref);
  const link: SpecCardLink = {
    label,
    ...(outlineKey !== undefined ? { outlineKey } : {}),
    ...(external === true ? { external } : {}),
  };
  return linksSection(heading, [link]);
}

/**
 * Where more is written of a part, a section of its own: each plain
 * value it says a fact under its keyword, which says where the part
 * writes it itself; one written as a reference, the name it stands for.
 */
function docsSection(reader: Reader, read: AsyncApiFollowed): SpecCardSection[] {
  const { reading } = reader;
  const docs = heldBy(read, reading.follow(own(read.value, DOCS), [...read.path, DOCS]));
  if (docs.ref !== undefined) return [namedSection(reader, DOCS_HEADING, docs.ref)];
  if (!isRecord(docs.value)) return [];
  const fields = Object.entries(docs.value).flatMap(([keyword, entry]) => {
    const said = text(entry);
    return said === undefined ? [] : [plainValueField(reading, docs, keyword, said)];
  });
  return fields.length > 0 ? [factsSection(DOCS_HEADING, fields)] : [];
}

/** What a part sets for its protocols, a section of its own: the lines the file writes them in. */
function bindingsSection(reader: Reader, read: AsyncApiFollowed): SpecCardSection[] {
  const { reading } = reader;
  const bindings = reading.follow(own(read.value, BINDINGS), [...read.path, BINDINGS]);
  if (bindings.ref !== undefined) return [namedSection(reader, BINDINGS_HEADING, bindings.ref)];
  if (!isRecord(bindings.value)) return [];
  const written = reading.linesAt(bindings.path);
  return written !== undefined && written !== '' ? [linesSection(BINDINGS_HEADING, written)] : [];
}

/** A part's tags, its docs and its bindings, each under a heading that is always there. */
function closingSections(reader: Reader, read: AsyncApiFollowed, lacked: ReadonlySet<string>): SpecCardSection[] {
  return [
    ...saidOrLacked(lacked, read, TAGS, TAGS_HEADING, tagsSection(reader, read)),
    ...saidOrLacked(lacked, read, DOCS, DOCS_HEADING, docsSection(reader, read)),
    ...saidOrLacked(lacked, read, BINDINGS, BINDINGS_HEADING, bindingsSection(reader, read)),
  ];
}

function traitsSection(reader: Reader, read: AsyncApiFollowed, kind: AsyncApiComponentKind): SpecCardSection[] {
  const links = namedLinks(reader.reading, own(read.value, 'traits'), [...read.path, 'traits'], () => ({}));
  const at = listedAt(reader.reading, read, 'traits');
  if (links.length === 0 && at === undefined) return [];
  return [linksSection(groupHeading(asyncApiComponentGroupKey(kind), 'traits'), links, undefined, at)];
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
  const held = asyncApiSchemaHeld(reader.reading.rule, schema.value);
  const at = written && schema.ref === undefined ? asyncApiSchemaPlace(held, schema.path) : undefined;
  return fieldsSection(heading, schemaFields(reader.dialect, held.schema, at), {
    of: schema.ref !== undefined ? [namePart(reader.reading, schema.ref)] : [],
  });
}

/** A message's example: the first the document wrote with a payload, or one made from the payload's schema. */
function exampleSection(reader: Reader, message: unknown, payload: AsyncApiFollowed): SpecCardSection[] {
  const heading: SpecCardHeading = { kind: 'label', label: 'example' };
  const written = list(own(message, 'examples'))
    .map((example) => own(example, 'payload'))
    .find((example) => example !== undefined);
  if (written !== undefined) return [linesSection(heading, JSON.stringify(written, null, 2))];
  const { rule, root } = reader.reading;
  const made = synthesizeExamplePayload(asyncApiSchemaHeld(rule, payload.value).schema, schemaBodies(root));
  return made === null
    ? []
    : [{ ...linesSection(heading, JSON.stringify(made.value, null, 2)), note: 'madeFromSchema' }];
}

/**
 * What a message says under its name, before what refers to it: its
 * own plain facts — `first` leading them — its tags, its traits, its
 * headers and its payload as fields, an example, then what the card has
 * no reading of. A schema it writes itself says where its values are
 * written; under a message that is another part's to change none does.
 *
 * `lacks` where a holder's card says the message: what it can say and
 * does not yet, none where it is another part's to change. Its headers
 * and its payload then stand under headings that are always there, and
 * so do its tags, its docs and its bindings, sections of their own as
 * its holder's are; what else it lacks, but for its description, stands
 * after its facts, each a field that says no value.
 */
function messageSections(
  reader: Reader,
  read: AsyncApiFollowed,
  first: SpecCardField[] = [],
  lacks?: readonly SpecPartField[],
): SpecCardSection[] {
  const { reading } = reader;
  const { value } = read;
  const held = lacks !== undefined;
  const { fields, lines } = unread(reading, read, held ? HELD_MESSAGE_READ : MESSAGE_READ);
  const headers = reading.follow(own(value, 'headers'), [...read.path, 'headers']);
  const payload = reading.follow(own(value, 'payload'), [...read.path, 'payload']);
  const said = (schema: AsyncApiFollowed) => schema.ref !== undefined || schema.value !== undefined;
  const written = writesItself(read);
  const lacked = new Set((lacks ?? []).map((field) => field.keyword));
  const rank = (keyword: string) => MESSAGE_UNSAID.indexOf(keyword) + 1 || MESSAGE_UNSAID.length + 1;
  const unsaid = (lacks ?? [])
    .filter(({ keyword }) => !MESSAGE_HEADED.has(keyword) && keyword !== DESCRIPTION)
    .sort((one, other) => rank(one.keyword) - rank(other.keyword))
    .map((field) => plainField(field.keyword, { lacks: field }));
  return [
    ...fieldsIfAny([...first, ...fields, ...(held ? [] : tagsField(reader, read)), ...unsaid]),
    ...traitsSection(reader, read, 'messageTraits'),
    ...saidOrLacked(
      lacked,
      read,
      'headers',
      HEADERS_HEADING,
      said(headers) ? [schemaSection(reader, HEADERS_HEADING, headers, written)] : [],
    ),
    ...saidOrLacked(
      lacked,
      read,
      'payload',
      PAYLOAD_HEADING,
      said(payload) ? [schemaSection(reader, PAYLOAD_HEADING, payload, written)] : [],
    ),
    ...exampleSection(reader, value, payload),
    ...(held ? closingSections(reader, read, lacked) : []),
    ...lines,
  ];
}

function schemaBodies(root: Json): { name: string; body: unknown }[] {
  const schemas = own(root.components, 'schemas');
  return isRecord(schemas) ? Object.entries(schemas).map(([name, body]) => ({ name, body })) : [];
}

/**
 * A message as a channel or an operation lists it, under its name, the
 * content type it says a mark beside it. One written in place says all
 * a message says (`messageSections`), the content type it writes first
 * among its facts, and what it can say and does not yet, each in the
 * place it would stand. One written as a reference says
 * the reusable message it stands for, its one line and its payload's
 * fields: the rest is that part's to say. `listed` says the card's part
 * writes the list's messages itself, as a channel does its own; an
 * operation names its channel's, which are the channel's to change.
 */
function messageSection(reader: Reader, name: string, path: readonly string[], listed: boolean): SpecCardSection {
  const { reading } = reader;
  const followed = reading.follow(valueAt(reading.root, path), path);
  const message: AsyncApiFollowed = listed ? followed : { ...followed, ofAnother: true };
  const part = reading.partAt(path);
  const contentType = text(own(message.value, 'contentType'));
  const heading: SpecCardHeading = { kind: 'text', text: name };
  const marked = {
    chips: contentType !== undefined ? [contentType] : [],
    ...(part !== undefined ? { headingKey: part.outlineKey } : {}),
  };
  if (message.ref !== undefined) {
    const payload = reading.follow(own(message.value, 'payload'), [...message.path, 'payload']);
    const summary = text(own(message.value, 'summary'));
    return {
      ...schemaSection(reader, heading, payload, false),
      ...marked,
      ...standsFor(reading, message),
      ...(summary !== undefined ? { summary } : {}),
    };
  }
  const at = placeUnder(message);
  const lacks = at !== undefined ? asyncApiLackedFields(reading, at) : [];
  const describes = lacks.find((field) => field.keyword === DESCRIPTION);
  const typed = lineFields(reading, message, ['contentType']).lineFields ?? [];
  return {
    ...partsSection(heading, messageSections(reader, message, typed, lacks), {
      ...describedAt(reading, message),
      ...(describes !== undefined ? { describes } : {}),
    }),
    ...marked,
  };
}

/**
 * The section a part is listed under: the one it is written in, but for
 * an operation its channel writes and a tag of the document's own,
 * which a text keeps where its version does.
 */
function sectionOf(part: AsyncApiPart): string {
  if (part.written !== undefined) return part.kind;
  if (part.path[0] === 'components') return part.path[1];
  return part.kind === 'tags' ? part.kind : part.path[0];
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

/** A channel as a name that leads to it, its address beside it where that is not its name. */
function channelLink(reading: AsyncApiReading, part: AsyncApiPart): SpecCardLink {
  const address = addressOf(reading, part);
  const detail = address !== part.name ? address : undefined;
  return { label: part.name, outlineKey: part.outlineKey, ...(detail !== undefined ? { detail } : {}) };
}

/** Whether a list names the part: by its name where the text names so, by a reference to it where not. */
function names(reading: AsyncApiReading, refs: unknown, part: AsyncApiPart): boolean {
  return list(refs).some((entry) => {
    if (reading.rule.byName) return entry === part.name;
    const ref = refOf(entry);
    return ref !== undefined && isLocalRef(ref) && reading.partAt(pointerSegments(ref)) === part;
  });
}

const serverCard: PartCard = (reader, base, part, read) => {
  const { reading } = reader;
  const { value } = read;
  const { serverHost, serverPath } = reading.rule;
  const host = text(own(value, serverHost));
  const pathname = serverPath !== null ? text(own(value, serverPath)) : undefined;
  const protocol = text(own(value, 'protocol'));
  const { fields, lines } = unread(reader.reading, read, reader.reads.server);
  const variables = namedFields(reading, reader.dialect, read, 'variables');
  const lacked = lackedIn(reader, read);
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
    ...(host !== undefined ? { url: { path: `${host}${pathname ?? ''}` } } : {}),
    ...lineFields(reader.reading, read, [serverHost, ...(serverPath !== null ? [serverPath] : []), 'protocol']),
    ...describedAt(reading, read),
    sections: [
      ...fieldsIfAny(fields),
      ...saidOrLacked(
        lacked,
        read,
        'variables',
        VARIABLES_HEADING,
        variables.length > 0 ? [fieldsSection(VARIABLES_HEADING, variables)] : [],
      ),
      ...saidOrLacked(lacked, read, 'security', AUTHORIZATION, securitySection(reader, read)),
      ...closingSections(reader, read, lacked),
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

/**
 * Where a channel writes the servers it lists by their names, for a
 * page to tick them: a list of words, where the channel writes itself,
 * the text takes a word there, and its version has the list — or the
 * channel writes one already.
 */
function namedServersAt(reading: AsyncApiReading, read: AsyncApiFollowed): readonly string[] | undefined {
  const at = [...read.path, ASYNCAPI_CHANNEL_SERVERS];
  const lists =
    own(read.value, ASYNCAPI_CHANNEL_SERVERS) !== undefined || asyncApiChannelListsServers(reading.declared);
  return lists && writesItself(read) && reading.takesWordsAt(at) ? at : undefined;
}

function channelServersSection(reader: Reader, read: AsyncApiFollowed): SpecCardSection[] {
  const { reading } = reader;
  if (reading.servers.length === 0) return [];
  const said = own(read.value, ASYNCAPI_CHANNEL_SERVERS);
  const links = reading.rule.byName
    ? list(said).flatMap((name): SpecCardLink[] => {
        if (typeof name !== 'string') return [];
        const server = reading.partAt(['servers', name]);
        return [{ label: name, ...(server !== undefined ? { outlineKey: server.outlineKey } : {}) }];
      })
    : namedLinks(reading, said, [...read.path, ASYNCAPI_CHANNEL_SERVERS], () => ({}));
  const at = reading.rule.byName ? namedServersAt(reading, read) : listedAt(reading, read, ASYNCAPI_CHANNEL_SERVERS);
  const section = linksSection(groupHeading('servers', 'servers'), links, 'servers', at, true);
  return [links.length === 0 ? { ...section, note: 'everyServer' } : section];
}

const channelCard: PartCard = (reader, base, part, read) => {
  const { reading } = reader;
  const address = addressOf(reading, part);
  const { fields, lines } = unread(reader.reading, read, reader.reads.channel);
  const parameters = namedFields(reading, reader.dialect, read, 'parameters', reading.rule.parameterSchema);
  const operations = operationsOn(reading, part);
  const lacked = lackedIn(reader, read);
  return {
    ...base,
    ...(address !== undefined ? { url: { path: address } } : {}),
    // An address a channel is written under is its name, which is no value of its own.
    ...lineFields(reader.reading, read, reading.rule.inChannels ? [] : ['address']),
    ...describedAt(reading, read),
    sections: [
      ...fieldsIfAny(fields),
      ...channelServersSection(reader, read),
      ...saidOrLacked(
        lacked,
        read,
        'parameters',
        PARAMETERS_HEADING,
        parameters.length > 0 ? [fieldsSection(PARAMETERS_HEADING, parameters)] : [],
      ),
      ...reading
        .messagesOf(read)
        .map((message) => messageSection(reader, message.name, message.path, read.ref === undefined)),
      ...closingSections(reader, read, lacked),
      ...lines,
      // Who is on the channel stands after what the channel itself says.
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
  return [
    {
      // What an operation read through a reference says of its reply is that operation's to change.
      ...factsSection(REPLY_HEADING, replyFields(reader, heldBy(read, reply))),
      ...standsFor(reader.reading, reply),
    },
  ];
}

/**
 * The channel an operation is on, as a field: the one it is written
 * in, a name that leads there; or the one it names by a reference,
 * which says where the reference is written and the channel's address
 * beside its name.
 */
function channelField(reader: Reader, part: AsyncApiPart, read: AsyncApiFollowed): SpecCardField[] {
  const { reading } = reader;
  if (part.under !== undefined) {
    return [plainField('channel', { type: [{ text: part.under.name, outlineKey: part.under.outlineKey }] })];
  }
  const channelRef = refOf(own(read.value, 'channel'));
  if (channelRef === undefined) return [];
  const channel = reading.follow(own(read.value, 'channel'), [...read.path, 'channel']);
  const address = text(own(channel.value, 'address'));
  return [
    plainField('channel', {
      type: [namedPart(reading, read, 'channel', channelRef)],
      facts: address !== undefined ? [{ text: address }] : [],
    }),
  ];
}

/**
 * The direction of an operation its channel writes, as a field: the
 * word it is written under, which is the key of the operation's own
 * entry and says where that is, where the operation writes itself.
 */
function directionField(written: AsyncApiChannelOperation, read: AsyncApiFollowed): SpecCardField {
  const run: SpecCardTypePart = { text: written.key, ...(writesItself(read) ? { keyAt: read.path } : {}) };
  return plainField('direction', { type: [run], unkeyed: true });
}

const operationCard: PartCard = (reader, base, part, read) => {
  const { reading } = reader;
  const { value } = read;
  const action = actionOf(reading, part);
  const channel = reading.follow(own(value, 'channel'), [...read.path, 'channel']);
  const address = part.under !== undefined ? addressOf(reading, part.under) : text(own(channel.value, 'address'));
  const { fields, lines } = unread(reader.reading, read, reader.reads.operation);
  const named = channelField(reader, part, read);
  // An operation its channel writes is of the messages it writes itself, each its own to change.
  const messages =
    part.under !== undefined
      ? reading
          .messagesIn(part)
          .map((message) => messageSection(reader, message.name, message.path, read.ref === undefined))
      : operationMessages(reader, read, channel);
  const lacked = lackedIn(reader, read);
  return {
    ...base,
    ...(action !== undefined ? { action } : {}),
    ...(address !== undefined ? { url: { path: address } } : {}),
    // The box is the channel's address, which is the channel's to say: the operation lists its direction alone.
    ...(part.written !== undefined
      ? { lineFields: [directionField(part.written, read)] }
      : lineFields(reader.reading, read, ['action'])),
    ...describedAt(reading, read),
    sections: [
      ...fieldsIfAny([...named, ...fields]),
      ...messages,
      // A reply is said where the operations are a section of their own.
      ...(part.under === undefined
        ? saidOrLacked(lacked, read, 'reply', REPLY_HEADING, replySection(reader, read))
        : []),
      ...saidOrLacked(lacked, read, 'security', AUTHORIZATION, securitySection(reader, read)),
      ...traitsSection(reader, read, 'operationTraits'),
      ...closingSections(reader, read, lacked),
      ...lines,
      ...usedByIfNamed(reader, part),
    ],
  };
};

const messageCard: PartCard = (reader, base, part, read) => {
  const { reading } = reader;
  const contentType = text(own(read.value, 'contentType')) ?? text(reading.root.defaultContentType);
  return {
    ...base,
    ...(contentType !== undefined ? { chip: contentType } : {}),
    // The document's default is the head's to say: the message lists the content type it writes itself.
    ...lineFields(reader.reading, read, ['contentType']),
    ...describedAt(reading, read),
    sections: [...messageSections(reader, read), ...usedByIfNamed(reader, part)],
  };
};

const schemaCard: PartCard = (reader, base, part, read) => {
  const card = schemaPartCard(reader.reading, reader.dialect, base, part, read);
  return { ...card, sections: [...card.sections, usedBySection(reader, part)] };
};

const replyCard: PartCard = (reader, base, part, read) => ({
  ...base,
  ...describedAt(reader.reading, read),
  sections: [...fieldsIfAny(replyFields(reader, read)), usedBySection(reader, part)],
});

/** A reusable part with no reading of its own: what it says, as the document wrote it; a type it says is its mark. */
const plainCard: PartCard = (reader, base, part, read) => {
  const chip = text(own(read.value, 'type'));
  const { fields, lines } = unread(
    reader.reading,
    read,
    chip !== undefined ? new Set([...DESCRIBED, 'type']) : DESCRIBED,
  );
  return {
    ...base,
    ...(chip !== undefined ? { chip } : {}),
    ...lineFields(reader.reading, read, ['type']),
    ...describedAt(reader.reading, read),
    sections: [...fieldsIfAny(fields), ...lines, usedBySection(reader, part)],
  };
};

/**
 * A reusable parameter: a plain part, but for the schema it says under
 * a key of its own in a text whose parameters say one — its type and
 * what it says beside it, one field under that key.
 */
const parameterCard: PartCard = (reader, base, part, read) => {
  const { reading, dialect } = reader;
  const key = reading.rule.parameterSchema;
  if (key === null) return plainCard(reader, base, part, read);
  const { fields, lines } = unread(reading, read, new Set([...DESCRIBED, key]));
  return {
    ...base,
    ...describedAt(reading, read),
    sections: [
      ...fieldsIfAny([...schemaKeyField(reading, dialect, read, key), ...fields]),
      ...lines,
      usedBySection(reader, part),
    ],
  };
};

/**
 * A tag: one the document lists as its own says its name, what else it
 * says as the document wrote it, and the parts that say it. A reusable
 * one is a plain part, which references name.
 */
const tagCard: PartCard = (reader, base, part, read) => {
  const { reading } = reader;
  if (!reading.tags.includes(part)) return plainCard(reader, base, part, read);
  const { fields, lines } = unread(reading, read, TAG_READ);
  const users = asyncApiTagUsers(reading, part.name).map(
    (user): SpecCardLink => ({ label: user.name, outlineKey: user.outlineKey, detail: sectionOf(user) }),
  );
  return {
    ...base,
    ...lineFields(reading, read, ['name']),
    ...describedAt(reading, read),
    sections: [...fieldsIfAny(fields), ...lines, linksSection({ kind: 'label', label: 'usedBy' }, users)],
  };
};

const PART_CARDS: Partial<Record<AsyncApiComponentKind, PartCard>> = {
  servers: serverCard,
  channels: channelCard,
  operations: operationCard,
  messages: messageCard,
  schemas: schemaCard,
  replies: replyCard,
  parameters: parameterCard,
  tags: tagCard,
};

/** What the document's head says of itself (`headFacts`): its tags are parts of their own. */
export function asyncApiHeadFacts(reading: AsyncApiReading, label: string): SpecCardBody {
  const { reads } = asyncApiReader(reading);
  return headFacts(reading, label, { info: reads.info, root: reads.head });
}

/** The head's card: what it says of itself, then its servers, its operations and its tags as names that lead to them. */
export function asyncApiHeadCard(reading: AsyncApiReading, label: string): SpecCardBody {
  const facts = asyncApiHeadFacts(reading, label);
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
                const detail = [text(own(value, reading.rule.serverHost)), text(own(value, 'protocol'))]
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
                if (operation.under !== undefined) {
                  return operationLink(reading, operation, addressOf(reading, operation.under));
                }
                const { value, path } = reading.read(operation);
                const channel = reading.follow(own(value, 'channel'), [...path, 'channel']);
                return operationLink(reading, operation, text(own(channel.value, 'address')));
              }),
              'operations',
            ),
          ]
        : []),
      ...(reading.tags.length > 0
        ? [
            linksSection(
              groupHeading('tags', 'tags'),
              reading.tags.map((tag): SpecCardLink => {
                const detail = text(own(reading.read(tag).value, 'description'));
                return { label: tag.name, outlineKey: tag.outlineKey, ...(detail !== undefined ? { detail } : {}) };
              }),
              'tags',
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
