/**
 * `@openheaders/core/spec-version` — the version a spec's text declares.
 * A spec's record names its family; which version of it a text is
 * written in is the text's own to say, and is read from it wherever it
 * is said or acted on. Pure over a text, and cheap: no document is
 * parsed.
 */

export {
  OPENAPI_OLDER_VERSION_KEYWORD,
  OPENAPI_VERSION_KEYWORD,
  openApiVersionKeyword,
  readDeclaredSpecVersion,
} from './read-declared-version';
export { type SpecFamily, specFamilyOf } from './spec-family';
export {
  numberedSpecVersion,
  type SpecVersion,
  sameSpecVersion,
  specVersionAtLeast,
  specVersionBefore,
  specVersionText,
} from './spec-version';
