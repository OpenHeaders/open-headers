/**
 * `@openheaders/core/openapi-servers` — where an OpenAPI document says
 * it is served, and the name each server of it goes by, by the version
 * its text declares. Said once, for the import that reports the servers
 * and for every reader that lists them.
 */

export {
  OPENAPI_BASE_PATH,
  OPENAPI_HOST,
  OPENAPI_SCHEMES,
  type OpenApiAddresses,
  openApiAddresses,
} from './server-address';
export {
  type OpenApiServerFault,
  type OpenApiServerNameWritten,
  type OpenApiServers,
  openApiServerNamesWritten,
  openApiServers,
} from './server-names';
export { OPENAPI_NEWEST_SERVER_RULE, type OpenApiServerRule, openApiServerRule } from './server-rule';
