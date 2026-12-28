/**
 * The words a spec's card leaves to its view: a fixed heading, a fixed
 * sentence under one, the word for a keyword of the document a part's
 * own fact is written under, where a call carries a parameter, what
 * the key an entry is written under is, the two ways a schema is read,
 * and that a type is each item's of a body that is a sequence.
 *
 * A fixed heading takes the request editor's own word for that part of
 * a request where it has one; a group's name the sidebar's. So does the
 * word for a keyword: the addresses a sign-in flow says read as the
 * request editor's Authorization tab names them, and that a part is
 * required as a field's own word says it.
 */

import type { MessageKey } from '@openheaders/i18n';
import type { Translate } from '@openheaders/ui/context/LocaleContext';
import { specOutlineGroupLabel } from '../../sidebar/spec-outline-rows';
import type { SpecCardHeading, SpecCardHeadingLabel, SpecCardKeyLabel, SpecCardNote } from '../../specs/spec-card';
import type { SpecCardReading } from './spec-card-reading';

const HEADING_KEYS: Record<SpecCardHeadingLabel, MessageKey> = {
  authorization: 'workbench.editors.request.tab.authorization',
  parameters: 'workbench.editors.spec.preview.heading.parameters',
  queryString: 'workbench.editors.spec.preview.heading.queryString',
  headerParameters: 'workbench.editors.request.tab.headers',
  body: 'workbench.editors.request.tab.body',
  schema: 'workbench.editors.spec.preview.heading.schema',
  payload: 'workbench.editors.spec.preview.heading.payload',
  example: 'workbench.editors.spec.preview.heading.example',
  data: 'workbench.editors.spec.preview.heading.data',
  asSent: 'workbench.editors.spec.preview.heading.asSent',
  eachItem: 'workbench.editors.spec.preview.heading.eachItem',
  responses: 'workbench.editors.spec.preview.heading.responses',
  reply: 'workbench.editors.spec.preview.heading.reply',
  operations: 'workbench.editors.spec.outline.groups.operations',
  variables: 'workbench.editors.spec.preview.heading.variables',
  bindings: 'workbench.editors.spec.preview.heading.bindings',
  usedBy: 'workbench.editors.spec.preview.heading.usedBy',
};

const NOTE_KEYS: Record<SpecCardNote, MessageKey> = {
  everyServer: 'workbench.editors.spec.preview.note.everyServer',
  everyMessage: 'workbench.editors.spec.preview.note.everyMessage',
  madeFromSchema: 'workbench.editors.spec.preview.note.madeFromSchema',
  sharedParameters: 'workbench.editors.spec.preview.note.sharedParameters',
  definedByReference: 'workbench.editors.spec.preview.note.definedByReference',
};

/**
 * The words for the document's keywords a part's own facts are written
 * under. A keyword with no word here — an extension, a binding's own —
 * reads as the document wrote it.
 */
const FACT_KEYS: ReadonlyMap<string, MessageKey> = new Map<string, MessageKey>([
  ['termsOfService', 'workbench.editors.spec.preview.fact.termsOfService'],
  ['contact', 'workbench.editors.spec.preview.fact.contact'],
  ['license', 'workbench.editors.spec.preview.fact.license'],
  ['externalDocs', 'workbench.editors.spec.preview.fact.externalDocs'],
  ['id', 'workbench.editors.spec.preview.fact.id'],
  ['messageId', 'workbench.editors.spec.preview.fact.id'],
  ['operationId', 'workbench.editors.spec.preview.fact.operationId'],
  ['defaultContentType', 'workbench.editors.spec.preview.fact.defaultContentType'],
  ['contentType', 'workbench.editors.spec.preview.fact.contentType'],
  ['tags', 'workbench.editors.spec.preview.fact.tags'],
  ['title', 'workbench.editors.spec.preview.fact.title'],
  ['description', 'workbench.editors.spec.preview.fact.description'],
  ['summary', 'workbench.editors.spec.preview.fact.summary'],
  ['host', 'workbench.editors.spec.preview.fact.host'],
  ['basePath', 'workbench.editors.spec.preview.fact.basePath'],
  ['schemes', 'workbench.editors.spec.preview.fact.schemes'],
  ['consumes', 'workbench.editors.spec.preview.fact.consumes'],
  ['produces', 'workbench.editors.spec.preview.fact.produces'],
  ['pathname', 'workbench.editors.spec.preview.fact.pathname'],
  ['protocol', 'workbench.editors.spec.preview.fact.protocol'],
  ['protocolVersion', 'workbench.editors.spec.preview.fact.protocolVersion'],
  ['address', 'workbench.editors.spec.preview.fact.address'],
  ['action', 'workbench.editors.spec.preview.fact.action'],
  ['direction', 'workbench.editors.spec.preview.fact.direction'],
  ['channel', 'workbench.editors.spec.preview.fact.channel'],
  ['servers', 'workbench.editors.spec.outline.groups.servers'],
  ['messages', 'workbench.editors.spec.preview.fact.messages'],
  ['name', 'workbench.editors.spec.preview.fact.name'],
  ['location', 'workbench.editors.spec.preview.fact.location'],
  ['in', 'workbench.editors.spec.preview.fact.location'],
  ['required', 'workbench.editors.spec.preview.required'],
  ['type', 'workbench.editors.spec.preview.fact.type'],
  ['scheme', 'workbench.editors.spec.preview.fact.scheme'],
  ['bearerFormat', 'workbench.editors.spec.preview.fact.bearerFormat'],
  ['openIdConnectUrl', 'workbench.editors.spec.preview.fact.openIdConnectUrl'],
  ['authorizationUrl', 'workbench.editors.request.oauth.authUrl'],
  ['tokenUrl', 'workbench.editors.request.oauth.accessTokenUrl'],
  ['refreshUrl', 'workbench.editors.request.oauth.refreshTokenUrl'],
  ['deviceAuthorizationUrl', 'workbench.editors.request.oauth.deviceAuthUrl'],
  ['url', 'workbench.editors.spec.preview.fact.url'],
  ['correlationId', 'workbench.editors.spec.preview.fact.correlationId'],
  ['scopes', 'workbench.editors.spec.preview.fact.scopes'],
  ['format', 'workbench.editors.spec.preview.fact.format'],
  ['const', 'workbench.editors.spec.preview.fact.const'],
  ['default', 'workbench.editors.spec.preview.fact.default'],
  ['enum', 'workbench.editors.spec.preview.fact.enum'],
  ['minimum', 'workbench.editors.spec.preview.fact.minimum'],
  ['maximum', 'workbench.editors.spec.preview.fact.maximum'],
  ['minLength', 'workbench.editors.spec.preview.fact.minLength'],
  ['maxLength', 'workbench.editors.spec.preview.fact.maxLength'],
  ['pattern', 'workbench.editors.spec.preview.fact.pattern'],
  ['examples', 'workbench.editors.spec.preview.fact.examples'],
  ['deprecated', 'workbench.editors.spec.preview.fact.deprecated'],
  ['items', 'workbench.editors.spec.preview.fact.items'],
]);

/** The places the format names a parameter is carried in, each with its own words. */
const PLACE_KEYS: ReadonlyMap<string, MessageKey> = new Map<string, MessageKey>([
  ['path', 'workbench.editors.spec.preview.place.path'],
  ['query', 'workbench.editors.spec.preview.place.query'],
  ['cookie', 'workbench.editors.spec.preview.place.cookie'],
]);

const KEY_LABEL_KEYS: Record<SpecCardKeyLabel, MessageKey> = {
  statusCode: 'workbench.editors.spec.preview.key.statusCode',
};

const READING_KEYS: Record<SpecCardReading, MessageKey> = {
  json: 'workbench.editors.spec.preview.reading.json',
  fields: 'workbench.editors.spec.preview.reading.fields',
};

export function headingText(heading: SpecCardHeading, t: Translate): string {
  if (heading.kind === 'label') return t(HEADING_KEYS[heading.label]);
  if (heading.kind === 'group') return specOutlineGroupLabel(heading.outlineKey, t) ?? heading.text;
  if (heading.kind === 'names') return heading.names.join(', ');
  return heading.text;
}

/** The type a section's schema is of, as a view sets it beside the heading: said to be each item's where it is. */
export function typedText(typed: string, each: boolean, t: Translate): string {
  return each ? t('workbench.editors.spec.preview.typedEach', { type: typed }) : typed;
}

export function noteText(note: SpecCardNote, t: Translate): string {
  return t(NOTE_KEYS[note]);
}

/** The word for a keyword a fact is written under; null for one that reads as the document wrote it. */
export function factWord(keyword: string, t: Translate): string | null {
  const key = FACT_KEYS.get(keyword);
  return key !== undefined ? t(key) : null;
}

/** The word for a part's description, which is no fact of its card: said where a host stands one not written yet. */
export function descriptionWord(t: Translate): string {
  return t('workbench.editors.spec.preview.fact.description');
}

/** Where a call carries a field, in words; a place the format does not name reads as the document wrote it. */
export function placeText(place: string, t: Translate): string {
  const key = PLACE_KEYS.get(place);
  return key !== undefined ? t(key) : t('workbench.editors.spec.preview.place.other', { place });
}

export function keyLabelText(label: SpecCardKeyLabel, t: Translate): string {
  return t(KEY_LABEL_KEYS[label]);
}

export function readingText(reading: SpecCardReading, t: Translate): string {
  return t(READING_KEYS[reading]);
}
