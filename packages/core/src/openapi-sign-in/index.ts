/**
 * `@openheaders/core/openapi-sign-in` — what a security scheme of an
 * OpenAPI document says of itself, by the version its text declares.
 * Said once, for the import that makes a sign-in of a scheme and for
 * every reader that draws one.
 */

export {
  OPENAPI_OWN_FLOW,
  openApiFlowWritten,
  openApiKeyPlaces,
  openApiOwnFlowKeywords,
  openApiOwnFlows,
  openApiSchemeForm,
  openApiSchemeTypes,
} from './scheme-form';
export {
  OPENAPI_DEVICE_FLOW,
  OPENAPI_DEVICE_FLOW_URL,
  OPENAPI_OAUTH_METADATA,
  OPENAPI_SCHEME_DEPRECATED,
  openApiOAuthMetadataUrl,
  openApiSchemeDeprecated,
} from './scheme-said';
export { OPENAPI_NEWEST_SIGN_IN_RULE, type OpenApiSignInRule, openApiSignInRule } from './sign-in-rule';
