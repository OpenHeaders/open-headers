/**
 * `@openheaders/core/openapi-bodies` — what a body of an OpenAPI
 * document says beside its schema, by the version its text declares.
 * Said once, for the import that takes a request's body and a
 * response's examples from it and for every reader that draws them.
 */

export { OPENAPI_NEWEST_BODY_RULE, type OpenApiBodyRule, openApiBodyRule } from './body-rule';
export {
  OPENAPI_BODY_SCHEMA_KEYWORD,
  OPENAPI_ITEM_SCHEMA_KEYWORD,
  type OpenApiBodySchemas,
  openApiBodySchemaKeywords,
  openApiBodySchemas,
  openApiJsonSequence,
  openApiJsonSequenceExample,
  openApiJsonSequenceText,
} from './body-sequence';
export {
  OPENAPI_EXAMPLE_DATA_KEYWORDS,
  OPENAPI_EXAMPLE_SENT_KEYWORD,
  type OpenApiExampleDataKeyword,
  type OpenApiExampleFault,
  type OpenApiExampleSaid,
  openApiExampleFaults,
  openApiExampleSaid,
  openApiExampleTakes,
  openApiExampleValue,
} from './example-value';
export {
  OPENAPI_BODY_PLACE,
  OPENAPI_CONSUMES,
  OPENAPI_FORM_PLACE,
  OPENAPI_PRODUCES,
  type OpenApiParameterBody,
  type OpenApiParameterBodyFault,
  openApiBodyParameter,
  openApiContentTypesListed,
  openApiParameterBody,
  openApiParameterBodyFaults,
  openApiResponseContent,
  openApiTypeSaid,
  openApiValueSchema,
} from './parameter-bodies';
export { openApiOwnTypes, openApiParameterPlaces } from './parameter-places';
export { OPENAPI_REUSABLE_CONTENT_SECTION, openApiContentReference } from './reusable-content';
export {
  OPENAPI_WHOLE_QUERY_PLACE,
  type OpenApiWholeQueryContent,
  type OpenApiWholeQueryFault,
  openApiQueryIsForm,
  openApiWholeQuery,
  openApiWholeQueryContent,
  openApiWholeQueryFaults,
  openApiWholeQueryPlace,
} from './whole-query';
