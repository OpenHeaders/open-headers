/**
 * `@openheaders/core/openapi-servers` — the name each server of an
 * OpenAPI document goes by, by the version its text declares. Said
 * once, for the import that reports the servers and for every reader
 * that lists them.
 */

export {
  type OpenApiServerFault,
  type OpenApiServerNameWritten,
  type OpenApiServers,
  openApiServerNamesWritten,
  openApiServers,
} from './server-names';
export { OPENAPI_NEWEST_SERVER_RULE, type OpenApiServerRule, openApiServerRule } from './server-rule';
