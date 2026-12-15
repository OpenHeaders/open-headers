/**
 * OpenAPI's cards — what an OpenAPI document says of a part, read
 * through its reader (`openapi-reading`). This is the door of the
 * format's cards: the document's head, and a card a kind of part.
 *
 * An operation, a path item and a callback are
 * `openapi-operation-card`'s; what a request and a response carry —
 * bodies, examples, responses, links, and a content type kept as a
 * reusable part — `openapi-content-card`'s; a
 * parameter and a header `openapi-parameter-card`'s. The cards here are
 * the rest: a server its variables and, where it goes by a name
 * (`openapi-servers`), its URL as its address — and a server of a text
 * that says where it is served in parts what the text says under each
 * of those keywords, of its schemes the one this address is written
 * with, said as its scheme — a tag the tag it stands under, the
 * tags it holds (`openapi-tags`) and the operations that name it,
 * a schema its JSON and its fields, a security scheme its flows, each
 * its own addresses as lines of a label and a value over the scopes it
 * grants — the one flow it says of itself, in a text whose schemes say
 * theirs so, under the name the text writes it by
 * (`@openheaders/core/openapi-sign-in`) — and, where
 * its text's schemes say it (`openapi-security`), that it is no longer to
 * be used, a security
 * requirement the one way to sign in it is (`openapi-security`).
 *
 * The readings every format shares are `spec-reading-card`'s and
 * `spec-schema-card`'s. What a card has no reading of it draws as the
 * document wrote it: a plain value as a field under its own keyword,
 * anything deeper as its own lines of the file. A reference to a part
 * is a name that leads to it; a part written as a reference says the
 * reusable part it stands for.
 */

import { OPENAPI_SCHEMES } from '@openheaders/core/openapi-servers';
import { openApiFlowWritten, openApiSchemeDeprecated, openApiSchemeForm } from '@openheaders/core/openapi-sign-in';
import { OPENAPI_OLDER_VERSION_KEYWORD, OPENAPI_VERSION_KEYWORD } from '@openheaders/core/spec-version';
import {
  authorizationSection,
  deprecatedSaidAt,
  type OpenApiPartCard,
  openApiCardReader,
  usedBySection,
} from './openapi-card-readings';
import { exampleCard, linkCard, mediaTypeCard, requestBodyCard, responseCard } from './openapi-content-card';
import { OPENAPI_DEPRECATED } from './openapi-flags';
import { openApiOperationLink, openApiOperationsTagged } from './openapi-links';
import { callbackCard, operationCard, pathItemCard } from './openapi-operation-card';
import { parameterCard } from './openapi-parameter-card';
import { OPENAPI_COMPONENT_KINDS } from './openapi-part-keys';
import { openApiPartsSection } from './openapi-parts';
import type { OpenApiFollowed, OpenApiPart, OpenApiPartKind, OpenApiReading } from './openapi-reading';
import { openApiSecurityWay } from './openapi-security';
import { OPENAPI_ADDRESS_KEYWORDS, openApiAddressServers, openApiServerName } from './openapi-servers';
import { openApiTagListed, openApiTagsOf } from './openapi-tags';
import {
  fieldsSection,
  linksSection,
  partsSection,
  plainField,
  readingsSection,
  type SpecCardBody,
  type SpecCardField,
  type SpecCardLink,
  type SpecCardSection,
  waysSection,
} from './spec-card-shapes';
import { isRecord, own, pointerOf, text, valueAt } from './spec-doc-values';
import { specJson, wholeSchema } from './spec-json';
import { heldBy, placeUnder } from './spec-reading';
import {
  describedAt,
  fieldsIfAny,
  groupHeading,
  headFacts,
  lineFields,
  linksIfAny,
  plainValueField,
  standsFor,
  unread,
  writtenAt,
} from './spec-reading-card';
import { namedFields, schemaPartCard } from './spec-schema-card';

const INFO_READ: ReadonlySet<string> = new Set(['title', 'version', 'description']);
const HEAD_READ: ReadonlySet<string> = new Set([
  OPENAPI_VERSION_KEYWORD,
  OPENAPI_OLDER_VERSION_KEYWORD,
  'info',
  'servers',
  'tags',
  'paths',
  'webhooks',
  'components',
  'security',
]);
const SERVER_NAME = 'name';
const SERVER_READ: ReadonlySet<string> = new Set(['url', 'description', 'variables']);
const SERVER_NAMED_READ: ReadonlySet<string> = new Set([...SERVER_READ, SERVER_NAME]);
const TAG_PARENT = 'parent';
const TAG_READ: ReadonlySet<string> = new Set(['name', 'description']);
const TAG_NESTED_READ: ReadonlySet<string> = new Set([...TAG_READ, TAG_PARENT]);
const SCHEME_READ: ReadonlySet<string> = new Set(['type', 'description', 'flows']);
const SCHEME_DEPRECATING_READ: ReadonlySet<string> = new Set([...SCHEME_READ, OPENAPI_DEPRECATED]);
const FLOW_READ: ReadonlySet<string> = new Set(['scopes']);
/** What a server's card says the one scheme its own address is written with by: the list's keyword says them all. */
const SERVER_SCHEME = 'scheme';

const serverCard: OpenApiPartCard = ({ reading, dialect }, base, part, read) => {
  // A text whose servers say no name reads the keyword as it reads any it has no reading of.
  const { names } = reading.serverRule;
  const { fields, lines } = unread(reading, read, names ? SERVER_NAMED_READ : SERVER_READ);
  const variables = namedFields(reading, dialect, read, 'variables');
  const url = text(own(read.value, 'url'));
  return {
    ...base,
    // It goes by its URL, or by the name it says, with its URL then the address in its box: each a value of its own.
    ...(openApiServerName(reading, part) !== undefined && url !== undefined ? { url: { path: url } } : {}),
    ...lineFields(reading, read, names ? ['url', SERVER_NAME] : ['url']),
    ...describedAt(reading, read),
    sections: [
      ...fieldsIfAny(fields),
      ...(variables.length > 0 ? [fieldsSection({ kind: 'label', label: 'variables' }, variables)] : []),
      ...lines,
    ],
  };
};

/**
 * A server of a text that says where it is served in parts
 * (`openapi-servers`): its URL as the address in its box and as the
 * line a server's card leads with — read alone, since no place of the
 * text writes it whole — then what the text says under each keyword an
 * address is said by, each a value of its own: of the schemes it lists,
 * the one this address is written with.
 */
function addressCard(reading: OpenApiReading, base: SpecCardBody, part: OpenApiPart): SpecCardBody {
  const root: OpenApiFollowed = { value: reading.root, path: [] };
  const schemeAt = openApiAddressServers(reading.root)[reading.servers.indexOf(part)]?.schemeAt;
  const fields = OPENAPI_ADDRESS_KEYWORDS.flatMap((keyword): SpecCardField[] => {
    if (keyword !== OPENAPI_SCHEMES) {
      const said = text(own(reading.root, keyword));
      return said === undefined ? [] : [plainValueField(reading, root, keyword, said)];
    }
    const scheme = schemeAt === undefined ? undefined : text(valueAt(reading.root, schemeAt));
    if (schemeAt === undefined || scheme === undefined) return [];
    const at = reading.plainKindAt(schemeAt) !== null ? { at: schemeAt } : {};
    return [plainField(SERVER_SCHEME, { type: [{ text: scheme, ...at }] })];
  });
  return {
    ...base,
    url: { path: part.name },
    lineFields: [plainField('url', { type: [{ text: part.name }] })],
    sections: fieldsIfAny(fields),
  };
}

/**
 * The tag a tag says it stands under, as a name that leads to it and
 * says where it is written, for a page that names another in its place
 * (`openApiTagParentsAt`); none for a tag that says no parent.
 */
function tagParent(reading: OpenApiReading, read: OpenApiFollowed): SpecCardField[] {
  const parent = text(own(read.value, TAG_PARENT));
  if (parent === undefined) return [];
  const listed = openApiTagListed(reading, parent);
  const at = writtenAt(reading, read, TAG_PARENT);
  return [
    plainField(TAG_PARENT, {
      type: [
        {
          text: parent,
          ...(listed !== undefined ? { outlineKey: listed.outlineKey } : {}),
          ...(listed?.description !== undefined ? { detail: listed.description } : {}),
          ...(at !== undefined ? { at } : {}),
        },
      ],
    }),
  ];
}

/** The tags a tag holds, each a name that leads to it, its summary beside. */
function tagsHeld(reading: OpenApiReading, tag: string): SpecCardLink[] {
  const tags = openApiTagsOf(reading);
  return (tags.byName.get(tag)?.holds ?? []).flatMap((name): SpecCardLink[] => {
    const listed = openApiTagListed(reading, name);
    if (listed === undefined) return [];
    const detail = tags.byName.get(name)?.summary;
    return [{ label: name, outlineKey: listed.outlineKey, ...(detail !== undefined ? { detail } : {}) }];
  });
}

const tagCard: OpenApiPartCard = ({ reading }, base, part, read) => {
  // A text whose tags say no parent reads the keyword as it reads any it has no reading of.
  const { nests } = reading.tagRule;
  const { fields, lines } = unread(reading, read, nests ? TAG_NESTED_READ : TAG_READ);
  const operations = openApiOperationsTagged(reading, part.name);
  return {
    ...base,
    // Its name is the one it says: a value of its own, which the operations that list it say again.
    ...lineFields(reading, read, ['name']),
    ...describedAt(reading, read),
    sections: [
      ...fieldsIfAny([...(nests ? tagParent(reading, read) : []), ...fields]),
      ...linksIfAny(groupHeading('tags', 'tags'), tagsHeld(reading, part.name)),
      ...linksIfAny(
        { kind: 'label', label: 'operations' },
        operations.map((operation) => openApiOperationLink(reading, operation)),
      ),
      ...lines,
    ],
  };
};

/**
 * A reusable schema's card: the schema read two ways — its JSON, whole,
 * and what its card reads of it, its fields — then what refers to it.
 * A reference back to the schema itself stays as written in its JSON.
 */
const schemaCard: OpenApiPartCard = (reader, base, part, read) => {
  const card = schemaPartCard(reader.reading, reader.dialect, base, part, read);
  const json = specJson(wholeSchema(reader.reading.root, read.value, [pointerOf(part.path)]));
  const said = json !== undefined ? [readingsSection(null, json, card.sections)] : card.sections;
  return { ...card, sections: [...said, usedBySection(reader, part)] };
};

/**
 * A flow a scheme offers, under its name: what it says of itself — its
 * addresses — each a line of a label and a value, then each scope it
 * grants, by its name, with what the scope is for.
 */
function flowSection(reading: OpenApiReading, flow: OpenApiFollowed, name: string): SpecCardSection {
  const scopes = own(flow.value, 'scopes');
  const granted = isRecord(scopes)
    ? Object.keys(scopes).map((scope) => {
        const description = text(own(scopes, scope));
        return plainField(scope, description !== undefined ? { description } : {});
      })
    : [];
  return partsSection({ kind: 'text', text: name }, [
    ...fieldsIfAny(unread(reading, flow, FLOW_READ).fields),
    ...(granted.length > 0 ? [fieldsSection(null, granted)] : []),
  ]);
}

/**
 * The one flow a scheme says of itself, in a text whose schemes say
 * theirs so: the flow as a scheme of a newer text says one — read where
 * the scheme writes it, at the scheme's own place — the name the text
 * writes it by, and the keywords of the scheme that say it. Null for a
 * scheme that says no flow so.
 */
function flowOfItself(
  reading: OpenApiReading,
  read: OpenApiFollowed,
): { flow: OpenApiFollowed; name: string; keywords: string[] } | null {
  const rule = reading.signInRule;
  if (!rule.oneFlow || !isRecord(read.value)) return null;
  const form = openApiSchemeForm(rule, read.value);
  const flows = own(form, 'flows');
  const [name] = isRecord(flows) ? Object.keys(flows) : [];
  if (name === undefined) return null;
  return {
    flow: heldBy(read, { value: own(flows, name), path: read.path }),
    name: openApiFlowWritten(rule, name),
    // What the scheme says that it does not say in the newer form is what says its flow.
    keywords: Object.keys(read.value).filter((keyword) => !Object.hasOwn(isRecord(form) ? form : {}, keyword)),
  };
}

const securitySchemeCard: OpenApiPartCard = (reader, base, _part, read) => {
  const { reading } = reader;
  const chip = text(own(read.value, 'type'));
  // A text whose schemes do not say they are no longer to be used reads the keyword as it reads any it has no reading of.
  const { deprecates } = reading.signInRule;
  const ofItself = flowOfItself(reading, read);
  const schemeRead = deprecates ? SCHEME_DEPRECATING_READ : SCHEME_READ;
  const { fields, lines } = unread(
    reading,
    read,
    ofItself !== null ? new Set([...schemeRead, ...ofItself.keywords]) : schemeRead,
  );
  const flows = own(read.value, 'flows');
  return {
    ...base,
    ...(chip !== undefined ? { chip } : {}),
    ...(deprecates
      ? { deprecated: openApiSchemeDeprecated(reading.signInRule, read.value), ...deprecatedSaidAt(reader, read) }
      : {}),
    ...lineFields(reading, read, ['type']),
    ...describedAt(reading, read),
    sections: [
      ...fieldsIfAny(fields),
      ...(ofItself !== null ? [flowSection(reading, ofItself.flow, ofItself.name)] : []),
      ...(isRecord(flows)
        ? Object.keys(flows).flatMap((name) => {
            const flow = heldBy(read, { value: own(flows, name), path: [...read.path, 'flows', name] });
            return isRecord(flow.value) ? [flowSection(reading, flow, name)] : [];
          })
        : []),
      ...lines,
    ],
  };
};

/**
 * A requirement is one way to sign in: the schemes it needs together,
 * or none where it accepts a call with no sign-in. It says where it is
 * written, for a page that changes its schemes.
 */
const requirementCard: OpenApiPartCard = ({ reading }, base, _part, read) => ({
  ...base,
  sections: isRecord(read.value)
    ? [waysSection(null, [openApiSecurityWay(reading, read.value, placeUnder(read))])]
    : [],
});

const PART_CARDS: Record<OpenApiPartKind, OpenApiPartCard> = {
  servers: serverCard,
  tags: tagCard,
  paths: pathItemCard,
  webhooks: pathItemCard,
  operations: operationCard,
  security: requirementCard,
  schemas: schemaCard,
  securitySchemes: securitySchemeCard,
  responses: responseCard,
  parameters: parameterCard,
  examples: exampleCard,
  requestBodies: requestBodyCard,
  headers: parameterCard,
  links: linkCard,
  callbacks: callbackCard,
  pathItems: pathItemCard,
  mediaTypes: mediaTypeCard,
};

/**
 * What the head reads another way than as a fact of the document: its
 * sections — each section of its root a text keeps a kind of reusable
 * part under (`openapi-parts`) among them — and, where the text has a
 * server by what it says of where it is served in parts, the keywords
 * that say it (`openapi-servers`).
 */
function headRead(reading: OpenApiReading): ReadonlySet<string> {
  const sections = OPENAPI_COMPONENT_KINDS.flatMap((kind) => {
    const at = openApiPartsSection(reading, kind);
    return at !== null && at.length === 1 ? [...at] : [];
  });
  const address = reading.serverRule.inParts && reading.servers.length > 0 ? OPENAPI_ADDRESS_KEYWORDS : [];
  return sections.length + address.length === 0 ? HEAD_READ : new Set([...HEAD_READ, ...sections, ...address]);
}

/** What the document's head says of itself (`headFacts`). */
export function openApiHeadFacts(reading: OpenApiReading, label: string): SpecCardBody {
  return headFacts(reading, label, { info: INFO_READ, root: headRead(reading) });
}

/**
 * The head's card: what the document says of itself, then its servers
 * as names that lead to them and the ways every call may sign in.
 */
export function openApiHeadCard(reading: OpenApiReading, label: string): SpecCardBody {
  const facts = openApiHeadFacts(reading, label);
  return {
    ...facts,
    sections: [
      ...facts.sections,
      ...(reading.servers.length > 0
        ? [
            linksSection(
              groupHeading('servers', 'servers'),
              reading.servers.map((server): SpecCardLink => {
                const detail = text(own(reading.read(server).value, 'description'));
                return {
                  label: server.name,
                  outlineKey: server.outlineKey,
                  ...(detail !== undefined ? { detail } : {}),
                };
              }),
              'servers',
            ),
          ]
        : []),
      ...authorizationSection(openApiCardReader(reading), reading.root.security),
    ],
  };
}

/**
 * The card of the part an outline key is the row of; `base` is what the
 * outline gave it, kept for a row that is no part of the document — a
 * group — and under a reference that leads nowhere in this text.
 */
export function openApiPartCard(reading: OpenApiReading, outlineKey: string, base: SpecCardBody): SpecCardBody {
  const part = reading.partOf(outlineKey);
  if (part === undefined) return base;
  const read = reading.read(part);
  const named = { ...base, ...standsFor(reading, read) };
  if (part.kind === 'servers' && reading.serverRule.inParts) return addressCard(reading, named, part);
  return isRecord(read.value) ? PART_CARDS[part.kind](openApiCardReader(reading), named, part, read) : named;
}
