/**
 * `@openheaders/core/openapi-parts` — where an OpenAPI document keeps
 * its reusable parts, by the version its text declares. Said once, for
 * the import that reads a part where it is kept and for every reader
 * that lists one.
 */

export {
  OPENAPI_NEWEST_PART_RULE,
  OPENAPI_PART_RULES,
  OPENAPI_PARTS_SECTION,
  type OpenApiPartRule,
  type OpenApiPartsPlace,
  openApiPartRule,
  openApiPartSection,
  openApiPartsPlace,
} from './part-rule';
