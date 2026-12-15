/**
 * What a call carries, as a document says it whose operations say
 * their body among their parameters (`body-rule`). Each part is read
 * where the text writes it and given in the form every newer text
 * writes it in, so one reader takes a body of any version.
 *
 * An operation's body is one parameter that is the whole of it (`in:
 * body`), which says its schema; or the fields of a form (`in:
 * formData`), each a parameter that says its type of itself. The
 * content types a body is sent in are listed beside it (`consumes`),
 * and those a response comes in likewise (`produces`): the operation's
 * own list, which stands for the document's wherever it writes one —
 * an empty one too.
 *
 * A body whose content types nothing lists is read by the format's
 * plain reading of each: a whole body as JSON, a form as a form — in
 * parts where a field is a file, which no other form carries. Which of
 * the two it was is said, so a reader can say what the text left out.
 *
 * A parameter that is no body, a header and an item of either say
 * their type of themselves, under the keywords a schema says its own.
 * A file is a text of bytes.
 *
 * A response says its schema of itself, and an example of it under
 * each content type it gives one for. One that says no schema returns
 * nothing but what its examples show. One whose content types nothing
 * lists comes in any.
 *
 * A call has one body. The format has an operation say no second whole
 * body, and none beside a field of a form. One that does is said to be
 * wrong there, and is read all the same: the first whole body stands.
 */

import type { OpenApiBodyRule } from './body-rule';

/** The place a parameter says it is carried in where it is the whole body of a call. */
export const OPENAPI_BODY_PLACE = 'body';
/** The place a parameter says it is carried in where it is a field of a form. */
export const OPENAPI_FORM_PLACE = 'formData';

/** The keyword the content types a body is sent in are listed under, by an operation and by the document. */
export const OPENAPI_CONSUMES = 'consumes';
/** The keyword the content types a response comes in are listed under, by an operation and by the document. */
export const OPENAPI_PRODUCES = 'produces';

const JSON_MEDIA_TYPE = 'application/json';
const FORM_MEDIA_TYPE = 'application/x-www-form-urlencoded';
const PARTS_MEDIA_TYPE = 'multipart/form-data';
const ANY_MEDIA_TYPE = '*/*';

/** The type a parameter says where it is a file. */
const FILE_TYPE = 'file';

/** The keywords a parameter, a header and an item say their type by, each as a schema says its own. */
const TYPE_KEYWORDS = [
  'type',
  'format',
  'items',
  'default',
  'enum',
  'maximum',
  'exclusiveMaximum',
  'minimum',
  'exclusiveMinimum',
  'maxLength',
  'minLength',
  'pattern',
  'maxItems',
  'minItems',
  'uniqueItems',
  'multipleOf',
] as const;

type Written = Record<string, unknown>;

function written(value: unknown): Written | undefined {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return undefined;
  const says: Written = { ...value };
  return says;
}

function isForm(mediaType: string): boolean {
  const type = mediaType.toLowerCase();
  return type === FORM_MEDIA_TYPE || type === PARTS_MEDIA_TYPE;
}

/**
 * How a parameter is of its call's body, by its document's rule: the
 * whole of it, a field of its form, or — null — no part of it.
 */
export function openApiBodyParameter(rule: OpenApiBodyRule, parameter: unknown): 'whole' | 'field' | null {
  if (!rule.byParameters) return null;
  const place = written(parameter)?.in;
  if (place === OPENAPI_BODY_PLACE) return 'whole';
  return place === OPENAPI_FORM_PLACE ? 'field' : null;
}

/**
 * The content types an operation's bodies are sent in or its responses
 * come in: its own list (`own`), which stands for the document's
 * (`shared`) wherever it writes one.
 */
export function openApiContentTypesListed(own: unknown, shared: unknown): string[] {
  const listed = Array.isArray(own) ? own : Array.isArray(shared) ? shared : [];
  return [...new Set(listed.filter((type): type is string => typeof type === 'string' && type !== ''))];
}

/** What a holder says under the keywords of a type, as it writes it. */
function typeSaid(holder: Written): Written {
  const said: Written = {};
  for (const keyword of TYPE_KEYWORDS) {
    if (holder[keyword] !== undefined) said[keyword] = holder[keyword];
  }
  return said;
}

/** The schema a holder says of itself: what it says under the keywords of a type, a file as a text of bytes. */
function ownSchema(holder: Written): Written {
  const schema = typeSaid(holder);
  return schema.type === FILE_TYPE ? { ...schema, type: 'string', format: 'binary' } : schema;
}

/**
 * What a parameter or a header says its type by of itself, as it
 * writes it — a file as the word the text has for one — by its
 * document's rule: each under the keyword it is written under, so a
 * reader says where. Undefined in a document whose parameters say
 * their type under `schema`, and for one that says none of itself.
 */
export function openApiTypeSaid(rule: OpenApiBodyRule, holder: unknown): Record<string, unknown> | undefined {
  const says = rule.byParameters ? written(holder) : undefined;
  if (says === undefined) return undefined;
  const said = typeSaid(says);
  return Object.keys(said).length > 0 ? said : undefined;
}

/**
 * The schema a parameter or a header says its value by, by its
 * document's rule: what it says of itself where the document's say
 * their type so, and what it writes under `schema` otherwise.
 * Undefined for one that says none.
 */
export function openApiValueSchema(rule: OpenApiBodyRule, holder: unknown): unknown {
  const says = written(holder);
  if (says === undefined) return undefined;
  if (!rule.byParameters) return says.schema;
  const schema = ownSchema(says);
  return Object.keys(schema).length > 0 ? schema : undefined;
}

export interface OpenApiParameterBody {
  /** The body in the form every newer text writes one in: what it says of itself, and its schema under each content type. */
  readonly said: Record<string, unknown>;
  /** The name the parameter that is the whole body goes by; none for a form. */
  readonly name?: string;
  /** Whether a content type the body is sent in is listed; where none is, the body is read by the format's plain reading. */
  readonly typesListed: boolean;
}

function wholeBody(parameter: Written, consumes: readonly string[]): OpenApiParameterBody {
  const media = parameter.schema !== undefined ? { schema: parameter.schema } : {};
  const types = consumes.length > 0 ? consumes : [JSON_MEDIA_TYPE];
  return {
    said: {
      ...(typeof parameter.description === 'string' ? { description: parameter.description } : {}),
      ...(parameter.required === true ? { required: true } : {}),
      content: Object.fromEntries(types.map((type) => [type, media])),
    },
    ...(typeof parameter.name === 'string' && parameter.name !== '' ? { name: parameter.name } : {}),
    typesListed: consumes.length > 0,
  };
}

function formBody(fields: readonly Written[], consumes: readonly string[]): OpenApiParameterBody {
  const named = fields.filter((field) => typeof field.name === 'string' && field.name !== '');
  const required = named.filter((field) => field.required === true).map((field) => String(field.name));
  const schema = {
    type: 'object',
    properties: Object.fromEntries(named.map((field) => [String(field.name), ownSchema(field)])),
    ...(required.length > 0 ? { required } : {}),
  };
  const listed = consumes.filter(isForm);
  const plain = named.some((field) => field.type === FILE_TYPE) ? PARTS_MEDIA_TYPE : FORM_MEDIA_TYPE;
  const types = listed.length > 0 ? listed : [plain];
  return {
    said: { content: Object.fromEntries(types.map((type) => [type, { schema }])) },
    typesListed: listed.length > 0,
  };
}

/**
 * The body an operation says among its parameters. `parameters` is
 * every parameter a call of it takes — its own and those of its path
 * item — each read through the reference it may be written as;
 * `consumes` the content types its bodies are sent in
 * (`openApiContentTypesListed`). Undefined for an operation none of
 * whose parameters is of a body.
 */
export function openApiParameterBody(
  parameters: readonly unknown[],
  consumes: readonly string[],
): OpenApiParameterBody | undefined {
  const said = parameters.flatMap((parameter): Written[] => {
    const says = written(parameter);
    return says === undefined ? [] : [says];
  });
  const whole = said.find((parameter) => parameter.in === OPENAPI_BODY_PLACE);
  if (whole !== undefined) return wholeBody(whole, consumes);
  const fields = said.filter((parameter) => parameter.in === OPENAPI_FORM_PLACE);
  return fields.length > 0 ? formBody(fields, consumes) : undefined;
}

/**
 * What a response carries under each content type, by its document's
 * rule: what it writes under `content`, or — where the document's
 * responses say their body of themselves — its schema under every
 * content type it comes in, with the example it gives for each.
 * `produces` is the content types its operation's responses come in
 * (`openApiContentTypesListed`).
 */
export function openApiResponseContent(
  rule: OpenApiBodyRule,
  response: unknown,
  produces: readonly string[],
): Record<string, unknown> {
  const says = written(response);
  if (says === undefined) return {};
  if (!rule.byParameters) return written(says.content) ?? {};
  const examples = written(says.examples) ?? {};
  const shown = Object.keys(examples);
  if (says.schema === undefined) {
    return Object.fromEntries(shown.map((type) => [type, { example: examples[type] }]));
  }
  const listed = [...new Set([...produces, ...shown])];
  return Object.fromEntries(
    (listed.length > 0 ? listed : [ANY_MEDIA_TYPE]).map((type) => [
      type,
      { schema: says.schema, ...(Object.hasOwn(examples, type) ? { example: examples[type] } : {}) },
    ]),
  );
}

/** What the parameters of a call say of its body that the format has them not. */
export type OpenApiParameterBodyFault =
  /** A whole body stands before this one: a call has one. */
  | { kind: 'more-than-one'; at: number; name?: string }
  /**
   * A whole body stands beside these fields of a form. With no `at` it
   * is the one the list's path item shares, and the fields are the
   * list's own.
   */
  | { kind: 'beside-form'; at?: number; name?: string; fields: string[] };

function identity({ name, in: place }: Written): string | undefined {
  return typeof name === 'string' && typeof place === 'string' ? `${place}\0${name}` : undefined;
}

function named({ name }: Written): { name?: string } {
  return typeof name === 'string' && name !== '' ? { name } : {};
}

/**
 * What a list of parameters says of its call's body that the format
 * has it not, by the document's rule. `own` is the list, each item read
 * through the reference it may be written as and undefined where that
 * leads nowhere; `shared` the list of the path item an operation's list
 * is of. A fault says which item of `own` it is of (`at`); one of a
 * whole body the path item shares is said where the list itself writes
 * the fields that stand beside it.
 */
export function openApiParameterBodyFaults(
  rule: OpenApiBodyRule,
  own: readonly unknown[],
  shared: readonly unknown[] = [],
): OpenApiParameterBodyFault[] {
  if (!rule.byParameters) return [];
  const said = own.map(written);
  const again = new Set(said.flatMap((parameter) => (parameter !== undefined ? [identity(parameter)] : [])));
  // What the path item shares, less what the list says again by name and place.
  const taken = shared.flatMap((raw): Written[] => {
    const parameter = written(raw);
    if (parameter === undefined) return [];
    const one = identity(parameter);
    return one !== undefined && again.has(one) ? [] : [parameter];
  });
  const isWhole = (parameter: Written | undefined): parameter is Written => parameter?.in === OPENAPI_BODY_PLACE;
  const fieldNames = (parameters: readonly (Written | undefined)[]) =>
    parameters.flatMap((parameter) =>
      parameter?.in === OPENAPI_FORM_PLACE && typeof parameter.name === 'string' ? [parameter.name] : [],
    );
  const sharedWhole = taken.filter(isWhole);
  const ownFields = fieldNames(said);
  const fields = [...fieldNames(taken), ...ownFields];
  const faults: OpenApiParameterBodyFault[] = [];
  let before = sharedWhole.length;
  said.forEach((parameter, at) => {
    if (!isWhole(parameter)) return;
    if (before > 0) faults.push({ kind: 'more-than-one', at, ...named(parameter) });
    before++;
    if (fields.length > 0) faults.push({ kind: 'beside-form', at, ...named(parameter), fields });
  });
  if (ownFields.length > 0) {
    for (const parameter of sharedWhole) faults.push({ kind: 'beside-form', ...named(parameter), fields: ownFields });
  }
  return faults;
}
