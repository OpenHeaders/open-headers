/**
 * `@openheaders/core/openapi-tags` — where the tags of an OpenAPI
 * document stand among one another, by the version its text declares.
 * Said once, for the import that files requests by them and for every
 * reader that lists them.
 */

export {
  type OpenApiTagFault,
  type OpenApiTagPlace,
  type OpenApiTags,
  type OpenApiTagWritten,
  openApiGroupingTag,
  openApiTagGroupedUnder,
  openApiTagGroups,
  openApiTags,
  openApiTagsUnder,
  openApiTagsWritten,
} from './tag-places';
export { OPENAPI_NEWEST_TAG_RULE, type OpenApiTagRule, openApiTagRule } from './tag-rule';
