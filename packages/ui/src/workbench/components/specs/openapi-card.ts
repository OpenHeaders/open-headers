/**
 * OpenAPI's cards — what an OpenAPI document says of a part, read
 * through its reader (`openapi-reading`). This is the door of the
 * format's cards: the document's head, and a card a kind of part.
 *
 * An operation, a path item and a callback are
 * `openapi-operation-card`'s; what a request and a response carry —
 * bodies, examples, responses, links — `openapi-content-card`'s; a
 * parameter and a header `openapi-parameter-card`'s. The cards here are
 * the rest: a server its variables, a tag the operations that name it,
 * a schema its JSON and its fields, a security scheme its flows, a security
 * requirement the one way to sign in it is (`openapi-security`).
 *
 * The readings every format shares are `spec-reading-card`'s and
 * `spec-schema-card`'s. What a card has no reading of it draws as the
 * document wrote it: a plain value as a field under its own keyword,
 * anything deeper as its own lines of the file. A reference to a part
 * is a name that leads to it; a part written as a reference says the
 * reusable part it stands for.
 */

import type { SpecFormat } from '@openheaders/core/types';
import { authorizationSection, type OpenApiPartCard, openApiCardReader, usedBySection } from './openapi-card-readings';
import { exampleCard, linkCard, requestBodyCard, responseCard } from './openapi-content-card';
import { openApiOperationLink, openApiOperationsTagged } from './openapi-links';
import { callbackCard, operationCard, pathItemCard } from './openapi-operation-card';
import { parameterCard } from './openapi-parameter-card';
import type { OpenApiFollowed, OpenApiPartKind, OpenApiReading } from './openapi-reading';
import { openApiSecurityWay } from './openapi-security';
import {
  fieldsSection,
  linksSection,
  plainField,
  readingsSection,
  type SpecCardBody,
  type SpecCardLink,
  type SpecCardSection,
  waysSection,
} from './spec-card-shapes';
import { isRecord, own, pointerOf, text } from './spec-doc-values';
import { specJson, wholeSchema } from './spec-json';
import { heldBy, placeUnder } from './spec-reading';
import {
  describedAt,
  fieldsIfAny,
  groupHeading,
  headFacts,
  lineFields,
  linksIfAny,
  standsFor,
  unread,
} from './spec-reading-card';
import { namedFields, schemaPartCard } from './spec-schema-card';

const INFO_READ: ReadonlySet<string> = new Set(['title', 'version', 'description']);
const HEAD_READ: ReadonlySet<string> = new Set([
  'openapi',
  'info',
  'servers',
  'tags',
  'paths',
  'webhooks',
  'components',
  'security',
]);
const SERVER_READ: ReadonlySet<string> = new Set(['url', 'description', 'variables']);
const TAG_READ: ReadonlySet<string> = new Set(['name', 'description']);
const SCHEME_READ: ReadonlySet<string> = new Set(['type', 'description', 'flows']);
const FLOW_READ: ReadonlySet<string> = new Set(['scopes']);

const serverCard: OpenApiPartCard = ({ reading, dialect }, base, _part, read) => {
  const { fields, lines } = unread(reading, read, SERVER_READ);
  const variables = namedFields(reading, dialect, read, 'variables');
  return {
    ...base,
    // Its name is its URL: a value of its own.
    ...lineFields(reading, read, ['url']),
    ...describedAt(reading, read),
    sections: [
      ...fieldsIfAny(fields),
      ...(variables.length > 0 ? [fieldsSection({ kind: 'label', label: 'variables' }, variables)] : []),
      ...lines,
    ],
  };
};

const tagCard: OpenApiPartCard = ({ reading }, base, part, read) => {
  const { fields, lines } = unread(reading, read, TAG_READ);
  const operations = openApiOperationsTagged(reading, part.name);
  return {
    ...base,
    // Its name is the one it says: a value of its own, which the operations that list it say again.
    ...lineFields(reading, read, ['name']),
    ...describedAt(reading, read),
    sections: [
      ...fieldsIfAny(fields),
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

/** A flow a scheme offers, under its name: its own addresses, then each scope it grants with what the scope is for. */
function flowSection(reading: OpenApiReading, flow: OpenApiFollowed, name: string): SpecCardSection {
  const scopes = own(flow.value, 'scopes');
  const granted = isRecord(scopes)
    ? Object.keys(scopes).map((scope) => {
        const description = text(own(scopes, scope));
        return plainField(scope, description !== undefined ? { description } : {});
      })
    : [];
  return fieldsSection({ kind: 'text', text: name }, [...unread(reading, flow, FLOW_READ).fields, ...granted]);
}

const securitySchemeCard: OpenApiPartCard = ({ reading }, base, _part, read) => {
  const chip = text(own(read.value, 'type'));
  const { fields, lines } = unread(reading, read, SCHEME_READ);
  const flows = own(read.value, 'flows');
  return {
    ...base,
    ...(chip !== undefined ? { chip } : {}),
    ...lineFields(reading, read, ['type']),
    ...describedAt(reading, read),
    sections: [
      ...fieldsIfAny(fields),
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
};

/** What the document's head says of itself (`headFacts`). */
export function openApiHeadFacts(reading: OpenApiReading, format: SpecFormat): SpecCardBody {
  return headFacts(reading, format, { info: INFO_READ, root: HEAD_READ });
}

/**
 * The head's card: what the document says of itself, then its servers
 * as names that lead to them and the ways every call may sign in.
 */
export function openApiHeadCard(reading: OpenApiReading, format: SpecFormat): SpecCardBody {
  const facts = openApiHeadFacts(reading, format);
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
  return isRecord(read.value) ? PART_CARDS[part.kind](openApiCardReader(reading), named, part, read) : named;
}
