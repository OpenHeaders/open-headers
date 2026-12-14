/**
 * `@openheaders/core/openapi-operations` — the operations a path item
 * of an OpenAPI document writes, by the version its text declares. Said
 * once, for the import that makes requests of them and for every reader
 * that lists them.
 */

export { type OpenApiOperationPlace, openApiOperationPlaces, openApiOperationStep } from './operation-places';
export {
  OPENAPI_ADDITIONAL_OPERATIONS,
  OPENAPI_NEWEST_OPERATION_RULE,
  type OpenApiOperationRule,
  openApiOperationRule,
} from './operation-rule';
