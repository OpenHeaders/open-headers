/**
 * The words a part of an OpenAPI document says that no reader reads
 * apart from any other value, by the version the document's text
 * declares — said for what names a text's keywords to a person: the
 * hover over one, and the fields a part is offered.
 *
 * A 3.2 text has the document say its own address (`$self`), a response
 * a short summary beside its description (`summary`), a cookie's value
 * written out the cookie's own way (`style: cookie`), the parts of a
 * body encoded by their position (`prefixEncoding`, `itemEncoding`), a
 * discriminator the schema it falls back to (`defaultMapping`) and a
 * schema the kind of XML node it is (`nodeType`). A text of an older
 * version has none of them.
 *
 * A text from 3.1 on writes its schemas in JSON Schema's own dialect,
 * where a schema says one value (`const`) and a list of examples
 * (`examples`). An older text's dialect has neither.
 *
 * A text that declares no version is read by the newest rule: nothing
 * says it is an older one's.
 */

import { type SpecVersion, specVersionAtLeast } from '../spec-version';

export interface OpenApiWordRule {
  /** Whether the document says its own address. */
  readonly ownAddress: boolean;
  /** Whether a response says a short summary beside its description. */
  readonly responseSummary: boolean;
  /** Whether a cookie's value is written out the cookie's own way too. */
  readonly cookieStyle: boolean;
  /** Whether the parts of a body are encoded by their position. */
  readonly positionalEncoding: boolean;
  /** Whether a discriminator says the schema it falls back to. */
  readonly defaultMapping: boolean;
  /** Whether a schema says the kind of XML node it is. */
  readonly xmlNodeType: boolean;
  /** Whether a schema is written in JSON Schema's own dialect: one value and a list of examples among what it says. */
  readonly ownDialect: boolean;
}

const BEFORE_3_1: OpenApiWordRule = {
  ownAddress: false,
  responseSummary: false,
  cookieStyle: false,
  positionalEncoding: false,
  defaultMapping: false,
  xmlNodeType: false,
  ownDialect: false,
};

const BEFORE_3_2: OpenApiWordRule = { ...BEFORE_3_1, ownDialect: true };

/** Every such word a text of any version says. */
export const OPENAPI_NEWEST_WORD_RULE: OpenApiWordRule = {
  ownAddress: true,
  responseSummary: true,
  cookieStyle: true,
  positionalEncoding: true,
  defaultMapping: true,
  xmlNodeType: true,
  ownDialect: true,
};

export function openApiWordRule(declared: SpecVersion | null): OpenApiWordRule {
  if (declared === null || specVersionAtLeast(declared, 3, 2)) return OPENAPI_NEWEST_WORD_RULE;
  return specVersionAtLeast(declared, 3, 1) ? BEFORE_3_2 : BEFORE_3_1;
}

/** The keywords a schema says in JSON Schema's own dialect alone: one value, and a list of examples. */
const OWN_DIALECT_KEYWORDS: readonly string[] = ['const', 'examples'];

/** Whether a schema of a document says a keyword, by its rule: any but one its dialect lacks. */
export function openApiSchemaSays(rule: OpenApiWordRule, keyword: string): boolean {
  return rule.ownDialect || !OWN_DIALECT_KEYWORDS.includes(keyword);
}

/** The way a cookie's value is written out that is the cookie's own. */
export const OPENAPI_COOKIE_STYLE = 'cookie';

/**
 * The ways the value of a parameter carried in a cookie is written out,
 * the format's own for the place first: one before the rule has a
 * cookie written its own way, which leaves none to pick.
 */
export function openApiCookieStyles(rule: OpenApiWordRule): readonly string[] {
  return rule.cookieStyle ? ['form', OPENAPI_COOKIE_STYLE] : ['form'];
}
