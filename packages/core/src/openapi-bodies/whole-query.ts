/**
 * A parameter that is the whole query string of a call, as an OpenAPI
 * document says one.
 *
 * A parameter says where a call carries it (`in`). Where its text's
 * parameters can be the whole query string (`body-rule`) one says so by
 * a place of its own: it is then no name and value among the query's,
 * but all of the query, and it says its value as a body does — under
 * the one content type it is offered in. The name it goes by is no part
 * of what a call carries.
 *
 * A call has one query string, said one way. The format has an
 * operation say no second one, none beside a parameter carried in the
 * query by its name, and none that says its value a named parameter's
 * way: by a schema of its own, or by how the value is written out. One
 * that does is said to be wrong there, and is read all the same.
 *
 * An operation is called with the parameters of its path item too, each
 * unless it says one of the same name and place itself: what is wrong
 * is said of the list it is asked of, for what that list writes.
 *
 * A query is names and values where its content type is a form's: its
 * fields are then what the rows of a request's query are.
 */

import type { OpenApiBodyRule } from './body-rule';

/** The place a parameter says it is carried in where it is the whole query string. */
export const OPENAPI_WHOLE_QUERY_PLACE = 'querystring';

/** The place a parameter carried in the query by its name says. */
const QUERY_PLACE = 'query';

/** The content type whose body is names and values. */
const FORM_MEDIA_TYPE = 'application/x-www-form-urlencoded';

/** What a parameter writes that is read here, each under the format's keyword for it. */
interface Written {
  name?: unknown;
  in?: unknown;
  content?: unknown;
  schema?: unknown;
  style?: unknown;
  explode?: unknown;
  allowReserved?: unknown;
}

/** The keywords a named parameter says its value by, which the format has a whole query string not say. */
const NAMED_ONLY = ['schema', 'style', 'explode', 'allowReserved'] as const;

function written(parameter: unknown): Written | undefined {
  if (typeof parameter !== 'object' || parameter === null) return undefined;
  const says: Written = parameter;
  return says;
}

/** Whether a place a parameter says it is carried in is the whole query string's, by its document's rule. */
export function openApiWholeQueryPlace(rule: OpenApiBodyRule, place: string | undefined): boolean {
  return rule.wholeQuery && place === OPENAPI_WHOLE_QUERY_PLACE;
}

/** Whether a parameter is the whole query string of a call, by its document's rule. */
export function openApiWholeQuery(rule: OpenApiBodyRule, parameter: unknown): boolean {
  return rule.wholeQuery && written(parameter)?.in === OPENAPI_WHOLE_QUERY_PLACE;
}

export interface OpenApiWholeQueryContent {
  mediaType: string;
  /** What the parameter writes under the content type, as written. */
  entry: unknown;
}

/** The content type a whole query string says its value in: the first it is offered in; none where it says none. */
export function openApiWholeQueryContent(parameter: unknown): OpenApiWholeQueryContent | undefined {
  const content = written(parameter)?.content;
  if (typeof content !== 'object' || content === null) return undefined;
  const [first] = Object.entries(content);
  return first !== undefined ? { mediaType: first[0], entry: first[1] } : undefined;
}

/** Whether a query said in a content type is names and values, each a row of a request's query. */
export function openApiQueryIsForm(mediaType: string): boolean {
  return mediaType.toLowerCase() === FORM_MEDIA_TYPE;
}

/** What a whole query string says that the format has it not. */
export type OpenApiWholeQueryFault =
  /** It says its value a named parameter's way too, under these keywords. */
  | { kind: 'said-with'; at: number; name?: string; keywords: string[] }
  /** Another stands before it: a call has one. */
  | { kind: 'more-than-one'; at: number; name?: string }
  /**
   * It stands beside parameters carried in the query by these names.
   * With no `at` it is the one the list's path item shares, and the
   * names are the list's own.
   */
  | { kind: 'beside-query'; at?: number; name?: string; beside: string[] };

/** The name and place a parameter is one of a call's by; none for one that says no name. */
function identity({ name, in: place }: Written): string | undefined {
  return typeof name === 'string' && typeof place === 'string' ? `${place}\0${name}` : undefined;
}

function named({ name }: Written): { name?: string } {
  return typeof name === 'string' && name !== '' ? { name } : {};
}

/**
 * What the whole query strings of a list of parameters say that the
 * format has them not, by the document's rule. `own` is the list, each
 * item read through the reference it may be written as and undefined
 * where that leads nowhere; `shared` the list of the path item an
 * operation's list is of. A fault says which item of `own` it is of
 * (`at`); one of a whole query string the path item shares is said
 * where the list itself writes what stands beside it.
 */
export function openApiWholeQueryFaults(
  rule: OpenApiBodyRule,
  own: readonly unknown[],
  shared: readonly unknown[] = [],
): OpenApiWholeQueryFault[] {
  if (!rule.wholeQuery) return [];
  const said = own.map(written);
  const again = new Set(said.flatMap((parameter) => (parameter !== undefined ? [identity(parameter)] : [])));
  // What the path item shares, less what the list says again by name and place.
  const taken = shared.flatMap((raw): Written[] => {
    const parameter = written(raw);
    if (parameter === undefined) return [];
    const one = identity(parameter);
    return one !== undefined && again.has(one) ? [] : [parameter];
  });
  const isWhole = (parameter: Written | undefined): parameter is Written => parameter?.in === OPENAPI_WHOLE_QUERY_PLACE;
  const queryNames = (parameters: readonly (Written | undefined)[]) =>
    parameters.flatMap((parameter) =>
      parameter?.in === QUERY_PLACE && typeof parameter.name === 'string' ? [parameter.name] : [],
    );
  const sharedWhole = taken.filter(isWhole);
  const ownQuery = queryNames(said);
  const beside = [...queryNames(taken), ...ownQuery];
  const faults: OpenApiWholeQueryFault[] = [];
  let before = sharedWhole.length;
  said.forEach((parameter, at) => {
    if (!isWhole(parameter)) return;
    const keywords = NAMED_ONLY.filter((keyword) => parameter[keyword] !== undefined);
    if (keywords.length > 0) faults.push({ kind: 'said-with', at, ...named(parameter), keywords });
    if (before > 0) faults.push({ kind: 'more-than-one', at, ...named(parameter) });
    before++;
    if (beside.length > 0) faults.push({ kind: 'beside-query', at, ...named(parameter), beside });
  });
  if (ownQuery.length > 0) {
    for (const parameter of sharedWhole) faults.push({ kind: 'beside-query', ...named(parameter), beside: ownQuery });
  }
  return faults;
}
