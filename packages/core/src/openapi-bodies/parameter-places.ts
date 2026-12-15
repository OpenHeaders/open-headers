/**
 * Where a parameter of an OpenAPI document says a call carries it, and
 * what a parameter that says its type of itself says it is, by what the
 * document's bodies say (`body-rule`).
 *
 * Every text has a parameter carried in the path, in the query or in a
 * header. A 3.x text has one carried in a cookie too, and a 3.2 text
 * has one be the whole query string (`whole-query`). A 2.0 text has no
 * cookie: its other two places are those of a call's body, a field of a
 * form and the whole of it (`parameter-bodies`).
 *
 * A parameter or a header that says its type of itself says one of
 * five. A field of a form says a sixth: it can be a file.
 */

import type { OpenApiBodyRule } from './body-rule';
import { OPENAPI_BODY_PLACE, OPENAPI_FORM_PLACE } from './parameter-bodies';
import { OPENAPI_WHOLE_QUERY_PLACE } from './whole-query';

const PATH_PLACE = 'path';
const QUERY_PLACE = 'query';
const HEADER_PLACE = 'header';
const COOKIE_PLACE = 'cookie';

/**
 * The places a parameter says it is carried in, by its document's rule:
 * the whole query string after the place it stands for, the places of
 * a body last.
 */
export function openApiParameterPlaces(rule: OpenApiBodyRule): readonly string[] {
  if (rule.byParameters) return [PATH_PLACE, QUERY_PLACE, HEADER_PLACE, OPENAPI_FORM_PLACE, OPENAPI_BODY_PLACE];
  return rule.wholeQuery
    ? [PATH_PLACE, QUERY_PLACE, OPENAPI_WHOLE_QUERY_PLACE, HEADER_PLACE, COOKIE_PLACE]
    : [PATH_PLACE, QUERY_PLACE, HEADER_PLACE, COOKIE_PLACE];
}

const OWN_TYPES: readonly string[] = ['string', 'number', 'integer', 'boolean', 'array'];
const FORM_TYPES: readonly string[] = [...OWN_TYPES, 'file'];

/**
 * The types a parameter or a header says of itself, by the place it is
 * carried in: a file for a field of a form alone. `place` is undefined
 * for a header, which says none.
 */
export function openApiOwnTypes(place: string | undefined): readonly string[] {
  return place === OPENAPI_FORM_PLACE ? FORM_TYPES : OWN_TYPES;
}
