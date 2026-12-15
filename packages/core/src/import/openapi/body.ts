/**
 * `requestBody` → the request's body. One media type imports (a body
 * has one shape); the preference order favors what the editor
 * round-trips best: JSON, then XML, then structured form/multipart,
 * then plain text. When several media types are declared, the choice
 * is recorded — never silent. Concrete examples win; a schema-only
 * JSON body synthesizes a placeholder scaffold (`schema-scaffold.ts`)
 * with a transform note naming the synthesis. A body that is a sequence
 * of JSON texts, where the document's bodies can be one
 * (`openapi-bodies`), is a text body of them, sent under the content
 * type the document names.
 *
 * A holder's content types are read before one is picked
 * (`readContent`): where the document keeps content types as reusable
 * parts, one a holder writes as a reference is what that part says.
 */

import { placeholderFileRef } from '../../files';
import {
  type OpenApiBodyRule,
  openApiContentReference,
  openApiExampleSaid,
  openApiExampleValue,
  openApiJsonSequence,
  openApiJsonSequenceExample,
  openApiJsonSequenceText,
} from '../../openapi-bodies';
import type { FormField, MultipartPart, RequestBody } from '../../types/request';
import { generateUid } from '../../utils/workspace';
import { isRecord } from '../data-scan/json';
import { type ImportReport, recordDrop, recordTransform } from '../report';
import { type RefResolver, type Resolved, refDropReason } from './ref';
import { synthesizeSchemaScaffold } from './schema-scaffold';

export interface MediaTypeChoice {
  mediaType: string;
  entry: Record<string, unknown>;
}

/** Preference buckets, most-preferred first. */
function mediaTypeRank(mediaType: string): number {
  const mt = mediaType.toLowerCase();
  if (mt === 'application/json' || mt.endsWith('+json')) return 0;
  if (mt === 'application/xml' || mt === 'text/xml' || mt.endsWith('+xml')) return 1;
  if (mt === 'application/x-www-form-urlencoded') return 2;
  if (mt === 'multipart/form-data') return 3;
  if (mt.startsWith('text/')) return 4;
  return 5;
}

/**
 * What a holder writes under a content type, as the document says it:
 * one written as a reference to a reusable content type is read through
 * it, where the document's content types can be reusable
 * (`openapi-bodies`); any other is what is written.
 */
export function resolveMediaType(written: unknown, resolver: RefResolver, rule: OpenApiBodyRule): Resolved {
  return openApiContentReference(rule, written) === undefined
    ? { ok: true, value: written }
    : resolver.resolve(written);
}

export interface OpenApiContentRead {
  /** The content types the holder is offered in, each as the document says it, under its name. */
  offered: Record<string, Record<string, unknown>>;
  /** Whether one is written as a reference that cannot be followed: said in the report, and none the holder is offered in. */
  unfollowed: boolean;
}

/**
 * The content types a holder — written at `holderPath` — is offered in
 * (`resolveMediaType`). One whose reference cannot be followed drops
 * with the reason, never silently; what is no content type is none.
 */
export function readContent(
  content: unknown,
  holderPath: string,
  resolver: RefResolver,
  report: ImportReport,
  rule: OpenApiBodyRule,
): OpenApiContentRead {
  const read: OpenApiContentRead = { offered: {}, unfollowed: false };
  if (!isRecord(content)) return read;
  for (const [mediaType, written] of Object.entries(content)) {
    const resolved = resolveMediaType(written, resolver, rule);
    if (!resolved.ok) {
      recordDrop(report, { path: `${holderPath}.content['${mediaType}']`, reason: refDropReason(resolved.failure) });
      read.unfollowed = true;
    } else if (isRecord(resolved.value)) {
      read.offered[mediaType] = resolved.value;
    }
  }
  return read;
}

export function pickMediaType(content: Record<string, unknown>): MediaTypeChoice | undefined {
  let best: MediaTypeChoice | undefined;
  let bestRank = Number.POSITIVE_INFINITY;
  for (const [mediaType, entry] of Object.entries(content)) {
    if (!isRecord(entry)) continue;
    const rank = mediaTypeRank(mediaType);
    if (rank < bestRank) {
      best = { mediaType, entry };
      bestRank = rank;
    }
  }
  return best;
}

/**
 * The concrete example authored for a media type: `example`, else the
 * first entry of `examples` that gives a value (Example Objects resolve
 * through `$ref`) — the one value an example gives by the document's
 * rule (`openapi-bodies`), what it says as sent among them where the
 * body it becomes is a text (`text`). Returns `undefined` when nothing
 * concrete is authored.
 */
export function mediaTypeExample(
  entry: Record<string, unknown>,
  resolver: RefResolver,
  rule: OpenApiBodyRule,
  text: boolean,
): unknown {
  if (entry.example !== undefined) return entry.example;
  if (isRecord(entry.examples)) {
    for (const candidate of Object.values(entry.examples)) {
      const resolved = resolver.resolve(candidate);
      const value = resolved.ok ? openApiExampleValue(rule, resolved.value, text) : undefined;
      if (value !== undefined) return value;
    }
  }
  return undefined;
}

/**
 * The text a media type's examples give a body that is a sequence of
 * JSON texts (`openapi-bodies`): its `example`, else the first entry of
 * `examples` that gives one — what it says as sent, else its data
 * written item by item. Returns `undefined` when none gives a text.
 */
function sequenceExampleText(
  mediaType: string,
  entry: Record<string, unknown>,
  resolver: RefResolver,
  rule: OpenApiBodyRule,
): string | undefined {
  if (entry.example !== undefined) return openApiJsonSequenceText(mediaType, entry.example);
  if (isRecord(entry.examples)) {
    for (const candidate of Object.values(entry.examples)) {
      const resolved = resolver.resolve(candidate);
      const text = resolved.ok
        ? openApiJsonSequenceExample(mediaType, openApiExampleSaid(rule, resolved.value))
        : undefined;
      if (text !== undefined) return text;
    }
  }
  return undefined;
}

function asBodyText(value: unknown): string {
  if (typeof value === 'string') return value;
  try {
    return JSON.stringify(value, null, 2) ?? '';
  } catch {
    return '';
  }
}

/** Where a body is written, as a report says it: the body itself, and what it says under a content type. */
export interface OpenApiBodyPlace {
  readonly body: string;
  contentType(mediaType: string): string;
}

/** The place of a body that writes what it carries under each content type. */
export function contentPlace(body: string): OpenApiBodyPlace {
  return { body, contentType: (mediaType) => `${body}.content['${mediaType}']` };
}

/** The place of a body said among its operation's parameters: the list is where all of it is written. */
export function parametersPlace(list: string): OpenApiBodyPlace {
  return { body: list, contentType: () => list };
}

export interface OpenApiBodyRead {
  body: RequestBody;
  /**
   * The content type the document names, where the body's own kind is
   * sent as another: a header of the request says it.
   */
  contentType?: string;
}

/**
 * Build the request body from a body as every 3.x text writes one — a
 * resolved `requestBody` object, or the body an older text says among
 * its parameters, given in that form (`openapi-bodies`) — written at
 * `place`. Media types beyond the imported one are named in a
 * transform; unmappable media types drop with the type named.
 */
export function buildOpenApiBody(
  requestBody: Record<string, unknown>,
  place: OpenApiBodyPlace,
  resolver: RefResolver,
  report: ImportReport,
  rule: OpenApiBodyRule,
): OpenApiBodyRead {
  const content = isRecord(requestBody.content) ? requestBody.content : {};
  const { offered, unfollowed } = readContent(content, place.body, resolver, report, rule);
  const choice = pickMediaType(offered);
  if (choice === undefined) {
    // A content type whose reference cannot be followed is said already: the body declares one.
    if (!unfollowed) {
      recordDrop(report, {
        path: place.body,
        reason: 'Request body declares no media types — imported without a body.',
      });
    }
    return { body: { type: 'none' } };
  }

  const otherTypes = Object.keys(content).filter((mt) => mt !== choice.mediaType);
  if (otherTypes.length > 0) {
    recordTransform(report, {
      path: place.body,
      from: `${Object.keys(content).length} media types`,
      to: choice.mediaType,
      reason: `A request body has one shape — ${choice.mediaType} was imported; also declared: ${otherTypes.join(', ')}.`,
    });
  }

  const mt = choice.mediaType.toLowerCase();
  const bodyPath = place.contentType(choice.mediaType);
  if (mt === 'application/json' || mt.endsWith('+json')) {
    return { body: jsonBody(choice.entry, bodyPath, resolver, report, rule) };
  }
  if (mt === 'application/xml' || mt === 'text/xml' || mt.endsWith('+xml')) {
    return { body: xmlBody(choice.entry, bodyPath, resolver, report, rule) };
  }
  if (mt === 'application/x-www-form-urlencoded') {
    return { body: formBody(choice.entry, resolver, rule) };
  }
  if (mt === 'multipart/form-data') {
    return { body: multipartBody(choice.entry, bodyPath, resolver, report) };
  }
  if (mt.startsWith('text/')) {
    const example = mediaTypeExample(choice.entry, resolver, rule, true);
    return { body: { type: 'text', content: example !== undefined ? asBodyText(example) : '' } };
  }
  if (openApiJsonSequence(rule, choice.mediaType)) {
    return sequenceBody(choice, bodyPath, resolver, report, rule);
  }
  recordDrop(report, {
    path: bodyPath,
    reason: `Request body media type "${choice.mediaType}" has no counterpart — imported without a body; author it in the editor.`,
    tracking: 'PERMANENT: body-type picklist',
  });
  return { body: { type: 'none' } };
}

/**
 * A sequence of JSON texts: a text body of what its examples give
 * (`sequenceExampleText`), empty where none gives a text. A text body
 * is sent as plain text, so the content type the document names is the
 * request's own header to say — recorded, never silent.
 */
function sequenceBody(
  { mediaType, entry }: MediaTypeChoice,
  bodyPath: string,
  resolver: RefResolver,
  report: ImportReport,
  rule: OpenApiBodyRule,
): OpenApiBodyRead {
  recordTransform(report, {
    path: bodyPath,
    from: `${mediaType} body`,
    to: 'text body with a Content-Type header',
    reason: `A body of items, one after another, has no body type of its own — imported as a text body, with a Content-Type header that names ${mediaType}.`,
  });
  return {
    body: { type: 'text', content: sequenceExampleText(mediaType, entry, resolver, rule) ?? '' },
    contentType: mediaType,
  };
}

function jsonBody(
  entry: Record<string, unknown>,
  bodyPath: string,
  resolver: RefResolver,
  report: ImportReport,
  rule: OpenApiBodyRule,
): RequestBody {
  const example = mediaTypeExample(entry, resolver, rule, true);
  if (example !== undefined) return { type: 'json', content: asBodyText(example) };
  if (entry.schema === undefined) return { type: 'json', content: '' };
  const scaffold = synthesizeSchemaScaffold(entry.schema, resolver);
  recordTransform(report, {
    path: bodyPath,
    from: 'schema without a concrete example',
    to: 'synthesized placeholder body',
    reason:
      'The body declares a schema but no example — a placeholder JSON body was synthesized from the schema; replace the values before sending.',
  });
  return { type: 'json', content: asBodyText(scaffold) };
}

function xmlBody(
  entry: Record<string, unknown>,
  bodyPath: string,
  resolver: RefResolver,
  report: ImportReport,
  rule: OpenApiBodyRule,
): RequestBody {
  const example = mediaTypeExample(entry, resolver, rule, true);
  if (typeof example === 'string') return { type: 'xml', content: example };
  recordTransform(report, {
    path: bodyPath,
    from: example !== undefined ? 'structured XML example' : 'schema without a concrete example',
    to: 'empty XML body',
    reason:
      'Only literal XML examples import — the scaffold synthesizer emits JSON, not XML; author the XML body in the editor.',
  });
  return { type: 'xml', content: '' };
}

/**
 * Urlencoded: a concrete example object becomes rows verbatim;
 * otherwise the schema's properties scaffold one row each (structured
 * property values JSON-encode — they'd be encoded on the wire too).
 * The rows are an example's data: what it says as sent is one text,
 * and no rows.
 */
function formBody(entry: Record<string, unknown>, resolver: RefResolver, rule: OpenApiBodyRule): RequestBody {
  const example = mediaTypeExample(entry, resolver, rule, false);
  const formParts: FormField[] = formFields(example, entry.schema, resolver).map(([key, value]) => ({
    uid: generateUid(),
    key,
    value,
  }));
  return formParts.length > 0 ? { type: 'form', formParts } : { type: 'form', formParts: [] };
}

/**
 * The fields a form says, each a name and the text of its value: those
 * of a concrete example object, verbatim; otherwise one for each
 * property of the schema.
 */
export function formFields(example: unknown, schema: unknown, resolver: RefResolver): Array<[string, string]> {
  const source = isRecord(example) ? example : scaffoldObject(schema, resolver);
  return Object.entries(source).map(([key, value]) => [key, fieldText(value)]);
}

/**
 * Multipart: schema properties become parts — binary-marked strings
 * (`format: binary` / 3.1 `contentMediaType`) become placeholder file
 * parts (no bytes travel in a spec), everything else a text part.
 */
function multipartBody(
  entry: Record<string, unknown>,
  bodyPath: string,
  resolver: RefResolver,
  report: ImportReport,
): RequestBody {
  const schema = resolver.resolve(entry.schema);
  const properties =
    schema.ok && isRecord(schema.value) && isRecord(schema.value.properties) ? schema.value.properties : {};
  const parts: MultipartPart[] = [];
  let fileParts = 0;
  for (const [name, rawProp] of Object.entries(properties)) {
    const resolvedProp = resolver.resolve(rawProp);
    const prop = resolvedProp.ok && isRecord(resolvedProp.value) ? resolvedProp.value : {};
    if (isBinaryProperty(prop)) {
      parts.push({ kind: 'file', uid: generateUid(), name, fileRefs: [placeholderFileRef({ filename: name })] });
      fileParts++;
      continue;
    }
    parts.push({ kind: 'text', uid: generateUid(), name, value: fieldText(synthesizeSchemaScaffold(prop, resolver)) });
  }
  if (fileParts > 0) {
    recordTransform(report, {
      path: bodyPath,
      from: `multipart (${fileParts} file part${fileParts === 1 ? '' : 's'})`,
      to: 'multipart with placeholder FileRefs',
      reason:
        "Specs don't carry file bytes. File parts imported as placeholders — open the request editor's Body tab to upload the real files.",
      tracking: '#todo-file-blobs',
    });
  }
  return { type: 'multipart', multipartParts: parts };
}

function isBinaryProperty(prop: Record<string, unknown>): boolean {
  if (prop.format === 'binary' || prop.format === 'base64') return true;
  if (typeof prop.contentMediaType === 'string') return true;
  return prop.contentEncoding === 'base64' || prop.contentEncoding === 'binary';
}

function scaffoldObject(schema: unknown, resolver: RefResolver): Record<string, unknown> {
  const scaffold = synthesizeSchemaScaffold(schema, resolver);
  return isRecord(scaffold) ? scaffold : {};
}

function fieldText(value: unknown): string {
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (value === null || value === undefined) return '';
  try {
    return JSON.stringify(value) ?? '';
  } catch {
    return '';
  }
}
