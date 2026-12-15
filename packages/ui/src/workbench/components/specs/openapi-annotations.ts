/**
 * OpenAPI field annotations — the curated description catalog behind
 * the spec editor's hover (vendor parity: hovering a field shows the
 * specification's own description of it). Descriptions quote the
 * OpenAPI Specification's field tables; the text stays raw by the
 * parity-vocab rule — spec keywords and their standard docs are
 * technical vocabulary, not UI copy.
 *
 * Matching is a pattern walk over the document path from
 * `spec-doc-path.ts`: root-anchored patterns pin document positions
 * (`info.title`), floating patterns match the path's tail wherever the
 * object appears (`$ref`, parameter fields, response fields). First
 * match wins — the catalog orders specific before generic.
 *
 * A field a later version adds is of the formats whose texts say it,
 * asked of the format's own rule for it by the version
 * (`@openheaders/core/openapi-*`): no entry names a version itself.
 *
 * A text older than 3 says some things under keywords of its own: its
 * version, where it is served, the content types of its bodies and its
 * responses, where it keeps its reusable parts, a parameter's type and
 * a response's schema of themselves, a scheme's one flow. Each is of
 * the formats whose texts say it, by the same rules, and what a newer
 * text says in its place is of the others.
 */

import {
  OPENAPI_CONSUMES,
  OPENAPI_EXAMPLE_SENT_KEYWORD,
  OPENAPI_PRODUCES,
  OPENAPI_REUSABLE_CONTENT_SECTION,
  OPENAPI_WHOLE_QUERY_PLACE,
  openApiBodyRule,
} from '@openheaders/core/openapi-bodies';
import { OPENAPI_ADDITIONAL_OPERATIONS, openApiOperationRule } from '@openheaders/core/openapi-operations';
import { openApiPartRule, openApiPartSection } from '@openheaders/core/openapi-parts';
import { OPENAPI_BASE_PATH, OPENAPI_HOST, OPENAPI_SCHEMES, openApiServerRule } from '@openheaders/core/openapi-servers';
import {
  OPENAPI_DEVICE_FLOW,
  OPENAPI_DEVICE_FLOW_URL,
  OPENAPI_OAUTH_METADATA,
  OPENAPI_OWN_FLOW,
  OPENAPI_SCHEME_DEPRECATED,
  openApiSignInRule,
} from '@openheaders/core/openapi-sign-in';
import { openApiTagRule } from '@openheaders/core/openapi-tags';
import { openApiWordRule } from '@openheaders/core/openapi-words';
import {
  OPENAPI_OLDER_VERSION_KEYWORD,
  OPENAPI_VERSION_KEYWORD,
  openApiVersionKeyword,
  type SpecVersion,
  specVersionAtLeast,
  specVersionBefore,
} from '@openheaders/core/spec-version';
import type { SpecDocSegment } from './spec-doc-path';

/** The formats a spec the catalog annotates is made as (protobuf has none). */
export type AnnotatedSpecMadeAs = 'openapi-3.0' | 'openapi-3.1';

/** The OpenAPI versions the catalog annotates: those a spec is made as, and those a text can declare beside them. */
export type AnnotatedSpecFormat = AnnotatedSpecMadeAs | 'openapi-2.0' | 'openapi-3.2';

/**
 * The catalog's entries for a text by the version it declares: 2.0's
 * for a text older than 3, 3.0's for a 3.0 text, 3.1's for a 3.1 text,
 * 3.2's for every later 3.x — and, where the text declares none of
 * them, those of the format the spec was made as.
 */
export function annotatedFormatOf(declared: SpecVersion | null, madeAs: AnnotatedSpecMadeAs): AnnotatedSpecFormat {
  if (declared !== null && specVersionBefore(declared, 3)) return 'openapi-2.0';
  if (declared === null || declared.major !== 3 || declared.minor === null) return madeAs;
  if (declared.minor === 0) return 'openapi-3.0';
  return declared.minor === 1 ? 'openapi-3.1' : 'openapi-3.2';
}

/** The version each of the catalog's formats is of. */
const VERSIONS: Readonly<Record<AnnotatedSpecFormat, SpecVersion>> = {
  'openapi-2.0': { major: 2, minor: 0, edition: false },
  'openapi-3.0': { major: 3, minor: 0, edition: false },
  'openapi-3.1': { major: 3, minor: 1, edition: false },
  'openapi-3.2': { major: 3, minor: 2, edition: false },
};

const FORMATS = Object.keys(VERSIONS) as AnnotatedSpecFormat[];
const FROM_3_1 = FORMATS.filter((format) => specVersionAtLeast(VERSIONS[format], 3, 1));

/** The formats whose texts say a thing, by the format's rule for it by the version. */
function formatsWhere<Rule>(
  ruleOf: (declared: SpecVersion) => Rule,
  says: (rule: Rule) => boolean,
): AnnotatedSpecFormat[] {
  return FORMATS.filter((format) => says(ruleOf(VERSIONS[format])));
}

const SERVER_NAMES = formatsWhere(openApiServerRule, (rule) => rule.names);
const TAGS_NEST = formatsWhere(openApiTagRule, (rule) => rule.nests);
const EXAMPLE_WAYS = formatsWhere(openApiBodyRule, (rule) => rule.exampleWays);
const SEQUENCES = formatsWhere(openApiBodyRule, (rule) => rule.sequences);
const WHOLE_QUERY = formatsWhere(openApiBodyRule, (rule) => rule.wholeQuery);
const REUSABLE_CONTENT = formatsWhere(openApiBodyRule, (rule) => rule.reusableContent);
const DEVICE_FLOW = formatsWhere(openApiSignInRule, (rule) => rule.deviceFlow);
const SERVER_METADATA = formatsWhere(openApiSignInRule, (rule) => rule.serverMetadata);
const SCHEMES_DEPRECATE = formatsWhere(openApiSignInRule, (rule) => rule.deprecates);
const OWN_ADDRESS = formatsWhere(openApiWordRule, (rule) => rule.ownAddress);
const RESPONSE_SUMMARY = formatsWhere(openApiWordRule, (rule) => rule.responseSummary);
const POSITIONAL_ENCODING = formatsWhere(openApiWordRule, (rule) => rule.positionalEncoding);
const DEFAULT_MAPPING = formatsWhere(openApiWordRule, (rule) => rule.defaultMapping);
const XML_NODE_TYPE = formatsWhere(openApiWordRule, (rule) => rule.xmlNodeType);

/** The formats whose texts declare their version under the older keyword, and those that declare it under the newer. */
const DECLARED_OLDER = FORMATS.filter(
  (format) => openApiVersionKeyword(VERSIONS[format]) === OPENAPI_OLDER_VERSION_KEYWORD,
);
const DECLARED = FORMATS.filter((format) => !DECLARED_OLDER.includes(format));
/** The formats whose texts say where they are served in parts, and those that list their servers. */
const SERVED_IN_PARTS = formatsWhere(openApiServerRule, (rule) => rule.inParts);
const LISTS_SERVERS = formatsWhere(openApiServerRule, (rule) => !rule.inParts);
/** The formats whose texts keep their reusable parts in sections of their root, and those that keep them under one. */
const PARTS_AT_ROOT = formatsWhere(openApiPartRule, (rule) => rule.atRoot);
const PARTS_UNDER_ONE = formatsWhere(openApiPartRule, (rule) => !rule.atRoot);
/** The formats whose operations say their body among their parameters, and those whose bodies stand under a content type. */
const BY_PARAMETERS = formatsWhere(openApiBodyRule, (rule) => rule.byParameters);
const BY_CONTENT = formatsWhere(openApiBodyRule, (rule) => !rule.byParameters);
/** The formats whose schemes name their one flow of themselves, and those whose schemes say each flow under its name. */
const ONE_FLOW = formatsWhere(openApiSignInRule, (rule) => rule.oneFlow);

/** Where a text that keeps its reusable parts in sections of its root keeps a kind; no place for a kind it keeps none of. */
function rootSection(kind: string): string[] {
  const [format] = PARTS_AT_ROOT;
  const section = format === undefined ? null : openApiPartSection(openApiPartRule(VERSIONS[format]), kind);
  return section === null ? [] : [...section];
}

const ROOT_SCHEMES = rootSection('securitySchemes');

interface SpecAnnotation {
  /** Path segments; `'*'` matches any single key or index. */
  pattern: string[];
  /** Match the path's tail instead of anchoring at the root. */
  floating?: boolean;
  /** The formats it is of — absent annotates every one. */
  formats?: AnnotatedSpecFormat[];
  text: string;
}

/** What an operation says of itself, by its keyword. */
const OPERATION_FIELDS: readonly (readonly [keyword: string, text: string])[] = [
  ['summary', 'A short summary of what the operation does.'],
  ['description', 'A verbose explanation of the operation behavior. CommonMark syntax MAY be used.'],
  ['operationId', 'A unique string used to identify the operation. MUST be unique among all operations in the API.'],
  ['tags', 'A list of tags for API documentation control.'],
  ['deprecated', 'Declares this operation to be deprecated.'],
  ['security', 'A declaration of which security mechanisms can be used for this operation.'],
];

/**
 * A path's operations, each in the formats whose path items write it
 * (`openapi-operations`): one under each verb, and under each method of
 * `additionalOperations`.
 */
function operationEntries(): SpecAnnotation[] {
  const additional = formatsWhere(openApiOperationRule, (rule) => rule.additional);
  const other = ['paths', '*', OPENAPI_ADDITIONAL_OPERATIONS];
  return [
    ...openApiOperationRule(null).verbs.map((verb) => ({
      pattern: ['paths', '*', verb],
      formats: formatsWhere(openApiOperationRule, (rule) => rule.verbs.includes(verb)),
      text: `A definition of a ${verb.toUpperCase()} operation on this path.`,
    })),
    {
      pattern: other,
      formats: additional,
      text: 'A map of any additional operations on this path. The map key is the HTTP method with the same capitalization that is to be sent in the request.',
    },
    {
      pattern: [...other, '*'],
      formats: additional,
      text: 'A definition of an operation of this method on this path.',
    },
    {
      pattern: ['paths', '*', '*', OPENAPI_CONSUMES],
      formats: BY_PARAMETERS,
      text: 'A list of MIME types the operation can consume. This overrides the consumes definition at the root of the document. An empty value MAY be used to clear the global definition.',
    },
    {
      pattern: ['paths', '*', '*', OPENAPI_PRODUCES],
      formats: BY_PARAMETERS,
      text: 'A list of MIME types the operation can produce. This overrides the produces definition at the root of the document. An empty value MAY be used to clear the global definition.',
    },
    {
      pattern: ['paths', '*', '*', OPENAPI_SCHEMES],
      formats: SERVED_IN_PARTS,
      text: 'The transfer protocol for the operation. Values MUST be from the list: "http", "https", "ws", "wss". The value overrides the schemes definition at the root of the document.',
    },
    ...OPERATION_FIELDS.map(([keyword, text]) => ({ pattern: ['paths', '*', '*', keyword], text })),
    ...OPERATION_FIELDS.map(([keyword, text]) => ({ pattern: [...other, '*', keyword], formats: additional, text })),
  ];
}

/** Root-anchored entries — document positions. */
const ANCHORED: SpecAnnotation[] = [
  {
    pattern: [OPENAPI_VERSION_KEYWORD],
    formats: DECLARED,
    text: 'The version number of the OpenAPI Specification that this document uses.',
  },
  {
    pattern: [OPENAPI_OLDER_VERSION_KEYWORD],
    formats: DECLARED_OLDER,
    text: 'The version of the specification that this document uses. The value MUST be "2.0".',
  },
  {
    pattern: [OPENAPI_HOST],
    formats: SERVED_IN_PARTS,
    text: 'The host (name or IP) serving the API. This MUST be the host only and does not include the scheme nor sub-paths. It MAY include a port.',
  },
  {
    pattern: [OPENAPI_BASE_PATH],
    formats: SERVED_IN_PARTS,
    text: 'The base path on which the API is served, which is relative to the host. The value MUST start with a leading slash (/).',
  },
  {
    pattern: [OPENAPI_SCHEMES],
    formats: SERVED_IN_PARTS,
    text: 'The transfer protocol of the API. Values MUST be from the list: "http", "https", "ws", "wss".',
  },
  {
    pattern: [OPENAPI_CONSUMES],
    formats: BY_PARAMETERS,
    text: 'A list of MIME types the APIs can consume. This is global to all APIs but can be overridden on specific API calls.',
  },
  {
    pattern: [OPENAPI_PRODUCES],
    formats: BY_PARAMETERS,
    text: 'A list of MIME types the APIs can produce. This is global to all APIs but can be overridden on specific API calls.',
  },
  {
    pattern: rootSection('schemas'),
    formats: PARTS_AT_ROOT,
    text: 'An object to hold data types produced and consumed by operations.',
  },
  {
    pattern: rootSection('parameters'),
    formats: PARTS_AT_ROOT,
    text: 'An object to hold parameters that can be used across operations. This property does not define global parameters for all operations.',
  },
  {
    pattern: rootSection('responses'),
    formats: PARTS_AT_ROOT,
    text: 'An object to hold responses that can be used across operations. This property does not define global responses for all operations.',
  },
  {
    pattern: ROOT_SCHEMES,
    formats: PARTS_AT_ROOT,
    text: 'Security scheme definitions that can be used across the specification.',
  },
  {
    pattern: [...ROOT_SCHEMES, '*', 'type'],
    formats: ONE_FLOW,
    text: 'The type of the security scheme. Valid values are "basic", "apiKey" or "oauth2".',
  },
  {
    pattern: [...ROOT_SCHEMES, '*', 'name'],
    formats: ONE_FLOW,
    text: 'The name of the header or query parameter to be used.',
  },
  {
    pattern: [...ROOT_SCHEMES, '*', 'in'],
    formats: ONE_FLOW,
    text: 'The location of the API key. Valid values are "query" or "header".',
  },
  {
    pattern: [...ROOT_SCHEMES, '*', OPENAPI_OWN_FLOW],
    formats: ONE_FLOW,
    text: 'The flow used by the OAuth2 security scheme. Valid values are "implicit", "password", "application" or "accessCode".',
  },
  {
    pattern: [...ROOT_SCHEMES, '*', 'authorizationUrl'],
    formats: ONE_FLOW,
    text: 'The authorization URL to be used for this flow. This SHOULD be in the form of a URL.',
  },
  {
    pattern: [...ROOT_SCHEMES, '*', 'tokenUrl'],
    formats: ONE_FLOW,
    text: 'The token URL to be used for this flow. This SHOULD be in the form of a URL.',
  },
  {
    pattern: [...ROOT_SCHEMES, '*', 'scopes'],
    formats: ONE_FLOW,
    text: 'The available scopes for the OAuth2 security scheme.',
  },
  {
    pattern: ['$self'],
    formats: OWN_ADDRESS,
    text: 'The self-assigned URI of this document, which also serves as its base URI. MUST be in the form of a URI reference.',
  },
  { pattern: ['info'], text: 'Metadata about the API, available for tooling and display.' },
  { pattern: ['info', 'title'], text: 'The title of the API.' },
  { pattern: ['info', 'summary'], formats: FROM_3_1, text: 'A short summary of the API.' },
  { pattern: ['info', 'description'], text: 'A description of the API. CommonMark syntax MAY be used.' },
  {
    pattern: ['info', 'termsOfService'],
    text: 'A URL to the Terms of Service for the API. MUST be in the format of a URL.',
  },
  { pattern: ['info', 'contact'], text: 'The contact information for the exposed API.' },
  { pattern: ['info', 'contact', 'name'], text: 'The identifying name of the contact person or organization.' },
  { pattern: ['info', 'contact', 'url'], text: 'The URL pointing to the contact information.' },
  { pattern: ['info', 'contact', 'email'], text: 'The email address of the contact person or organization.' },
  { pattern: ['info', 'license'], text: 'The license information for the exposed API.' },
  { pattern: ['info', 'license', 'name'], text: 'The license name used for the API.' },
  {
    pattern: ['info', 'license', 'identifier'],
    formats: FROM_3_1,
    text: 'An SPDX license expression for the API. Mutually exclusive with the url field.',
  },
  { pattern: ['info', 'license', 'url'], text: 'The URL pointing to the license.' },
  { pattern: ['info', 'version'], text: 'The version of this OpenAPI document, distinct from the API version.' },
  {
    pattern: ['jsonSchemaDialect'],
    formats: FROM_3_1,
    text: 'The default value for the $schema keyword within Schema Objects in this document.',
  },
  {
    pattern: ['servers'],
    formats: LISTS_SERVERS,
    text: 'An array of Server Objects providing connectivity information to a target server.',
  },
  {
    pattern: ['servers', '*', 'url'],
    formats: LISTS_SERVERS,
    text: 'A URL to the target host. Supports server variables.',
  },
  {
    pattern: ['servers', '*', 'description'],
    formats: LISTS_SERVERS,
    text: 'An optional string describing the host designated by the URL.',
  },
  {
    pattern: ['servers', '*', 'name'],
    formats: SERVER_NAMES,
    text: 'An optional unique string to refer to the host designated by the URL.',
  },
  {
    pattern: ['servers', '*', 'variables'],
    formats: LISTS_SERVERS,
    text: 'A map of variables for substitution in the server URL template.',
  },
  { pattern: ['paths'], text: 'The available paths and operations for the API.' },
  { pattern: ['paths', '*'], text: 'A relative path to an individual endpoint, appended to the server URL.' },
  ...operationEntries(),
  {
    pattern: ['paths', '*', 'parameters'],
    text: 'A list of parameters applicable to every operation described under this path.',
  },
  {
    pattern: ['webhooks'],
    formats: FROM_3_1,
    text: 'Incoming webhooks the API consumer may receive, described as Path Item Objects.',
  },
  {
    pattern: ['components'],
    formats: PARTS_UNDER_ONE,
    text: 'An element to hold various reusable objects for the specification.',
  },
  {
    pattern: ['components', 'schemas'],
    formats: PARTS_UNDER_ONE,
    text: 'An object to hold reusable Schema Objects.',
  },
  {
    pattern: ['components', 'responses'],
    formats: PARTS_UNDER_ONE,
    text: 'An object to hold reusable Response Objects.',
  },
  {
    pattern: ['components', 'parameters'],
    formats: PARTS_UNDER_ONE,
    text: 'An object to hold reusable Parameter Objects.',
  },
  {
    pattern: ['components', 'examples'],
    formats: PARTS_UNDER_ONE,
    text: 'An object to hold reusable Example Objects.',
  },
  {
    pattern: ['components', 'requestBodies'],
    formats: PARTS_UNDER_ONE,
    text: 'An object to hold reusable Request Body Objects.',
  },
  {
    pattern: ['components', 'headers'],
    formats: PARTS_UNDER_ONE,
    text: 'An object to hold reusable Header Objects.',
  },
  {
    pattern: ['components', 'securitySchemes'],
    formats: PARTS_UNDER_ONE,
    text: 'An object to hold reusable Security Scheme Objects.',
  },
  {
    pattern: ['components', 'links'],
    formats: PARTS_UNDER_ONE,
    text: 'An object to hold reusable Link Objects.',
  },
  {
    pattern: ['components', 'callbacks'],
    formats: PARTS_UNDER_ONE,
    text: 'An object to hold reusable Callback Objects.',
  },
  {
    pattern: ['components', 'pathItems'],
    formats: FROM_3_1,
    text: 'An object to hold reusable Path Item Objects.',
  },
  {
    pattern: ['components', OPENAPI_REUSABLE_CONTENT_SECTION],
    formats: REUSABLE_CONTENT,
    text: 'An object to hold reusable Media Type Objects.',
  },
  {
    pattern: ['components', OPENAPI_REUSABLE_CONTENT_SECTION, '*', 'schema'],
    formats: REUSABLE_CONTENT,
    text: 'The schema defining the content of the request, response, or parameter.',
  },
  {
    pattern: ['components', OPENAPI_REUSABLE_CONTENT_SECTION, '*', 'itemSchema'],
    formats: REUSABLE_CONTENT,
    text: 'A schema describing each item within a sequential media type.',
  },
  {
    pattern: ['security'],
    text: 'A declaration of which security mechanisms can be used across the API. Individual operations can override it.',
  },
  { pattern: ['tags'], text: 'A list of tags used by the document with additional metadata.' },
  { pattern: ['tags', '*', 'name'], text: 'The name of the tag.' },
  { pattern: ['tags', '*', 'description'], text: 'A description for the tag. CommonMark syntax MAY be used.' },
  {
    pattern: ['tags', '*', 'summary'],
    formats: TAGS_NEST,
    text: 'A short summary of the tag, used for display purposes.',
  },
  {
    pattern: ['tags', '*', 'parent'],
    formats: TAGS_NEST,
    text: 'The name of a tag that this tag is nested under. The named tag MUST exist in the API description.',
  },
  {
    pattern: ['tags', '*', 'kind'],
    formats: TAGS_NEST,
    text: 'A machine-readable string to categorize what sort of tag it is. Common uses are "nav", "badge" and "audience".',
  },
  { pattern: ['externalDocs'], text: 'Additional external documentation.' },
];

/** Floating entries — objects that appear at many document positions.
 *  Ordered longest-tail first so the specific object wins over the
 *  generic keyword. */
const FLOATING: SpecAnnotation[] = [
  {
    pattern: ['parameters', '*', 'name'],
    floating: true,
    text: 'The name of the parameter. Parameter names are case sensitive.',
  },
  {
    pattern: ['parameters', '*', 'in'],
    floating: true,
    formats: BY_PARAMETERS,
    text: 'The location of the parameter. Possible values are "query", "header", "path", "formData" or "body".',
  },
  {
    pattern: ['parameters', '*', 'in'],
    floating: true,
    formats: WHOLE_QUERY,
    text: `The location of the parameter. Possible values are "query", "${OPENAPI_WHOLE_QUERY_PLACE}", "header", "path" or "cookie".`,
  },
  {
    pattern: ['parameters', '*', 'in'],
    floating: true,
    text: 'The location of the parameter. Possible values are "query", "header", "path" or "cookie".',
  },
  {
    pattern: ['parameters', '*', 'required'],
    floating: true,
    text: 'Determines whether this parameter is mandatory. For path parameters this MUST be true.',
  },
  {
    pattern: ['parameters', '*', 'schema'],
    floating: true,
    formats: BY_PARAMETERS,
    text: 'The schema defining the type used for the body parameter.',
  },
  {
    pattern: ['parameters', '*', 'schema'],
    floating: true,
    text: 'The schema defining the type used for the parameter.',
  },
  {
    pattern: ['parameters', '*', 'type'],
    floating: true,
    formats: BY_PARAMETERS,
    text: 'The type of the parameter. The value MUST be one of "string", "number", "integer", "boolean", "array" or "file".',
  },
  {
    pattern: ['parameters', '*', 'items'],
    floating: true,
    formats: BY_PARAMETERS,
    text: 'Describes the type of items in the array.',
  },
  {
    pattern: ['parameters', '*', 'collectionFormat'],
    floating: true,
    formats: BY_PARAMETERS,
    text: 'Determines the format of the array if type array is used. Possible values are "csv", "ssv", "tsv", "pipes" and "multi". Default value is "csv".',
  },
  {
    pattern: ['parameters', '*', 'allowEmptyValue'],
    floating: true,
    formats: BY_PARAMETERS,
    text: 'Sets the ability to pass empty-valued parameters. This is valid only for either query or formData parameters.',
  },
  {
    pattern: ['headers', '*', 'type'],
    floating: true,
    formats: BY_PARAMETERS,
    text: 'The type of the object. The value MUST be one of "string", "number", "integer", "boolean", or "array".',
  },
  {
    pattern: ['parameters', '*', 'description'],
    floating: true,
    text: 'A brief description of the parameter. CommonMark syntax MAY be used.',
  },
  {
    pattern: ['parameters', '*', 'deprecated'],
    floating: true,
    text: 'Specifies that a parameter is deprecated and SHOULD be transitioned out of usage.',
  },
  {
    pattern: ['securitySchemes', '*', 'type'],
    floating: true,
    formats: PARTS_UNDER_ONE,
    text: 'The type of the security scheme. Valid values are "apiKey", "http", "mutualTLS", "oauth2", "openIdConnect".',
  },
  {
    pattern: ['securitySchemes', '*', 'name'],
    floating: true,
    formats: PARTS_UNDER_ONE,
    text: 'The name of the header, query or cookie parameter to be used.',
  },
  {
    pattern: ['securitySchemes', '*', 'in'],
    floating: true,
    formats: PARTS_UNDER_ONE,
    text: 'The location of the API key. Valid values are "query", "header" or "cookie".',
  },
  {
    pattern: ['securitySchemes', '*', 'scheme'],
    floating: true,
    formats: PARTS_UNDER_ONE,
    text: 'The name of the HTTP Authorization scheme to be used, as defined in RFC 7235.',
  },
  {
    pattern: ['securitySchemes', '*', 'bearerFormat'],
    floating: true,
    formats: PARTS_UNDER_ONE,
    text: 'A hint to the client to identify how the bearer token is formatted.',
  },
  {
    pattern: ['securitySchemes', '*', 'flows'],
    floating: true,
    formats: PARTS_UNDER_ONE,
    text: 'Configuration information for the flow types supported by the OAuth scheme.',
  },
  {
    pattern: ['securitySchemes', '*', 'openIdConnectUrl'],
    floating: true,
    formats: PARTS_UNDER_ONE,
    text: 'A URL to discover OpenID Connect configuration values. MUST be in the form of a URL.',
  },
  {
    pattern: ['securitySchemes', '*', OPENAPI_OAUTH_METADATA],
    floating: true,
    formats: SERVER_METADATA,
    text: 'URL to the OAuth2 authorization server metadata (RFC 8414). TLS is required.',
  },
  {
    pattern: ['securitySchemes', '*', OPENAPI_SCHEME_DEPRECATED],
    floating: true,
    formats: SCHEMES_DEPRECATE,
    text: 'Declares this security scheme to be deprecated. Consumers SHOULD refrain from usage of the declared scheme.',
  },
  {
    pattern: ['securitySchemes', '*', 'flows', OPENAPI_DEVICE_FLOW],
    floating: true,
    formats: DEVICE_FLOW,
    text: 'Configuration for the OAuth Device Authorization flow.',
  },
  {
    pattern: ['securitySchemes', '*', 'flows', OPENAPI_DEVICE_FLOW, OPENAPI_DEVICE_FLOW_URL],
    floating: true,
    formats: DEVICE_FLOW,
    text: 'The device authorization URL to be used for this flow. This MUST be in the form of a URL.',
  },
  {
    pattern: ['responses', '*', 'summary'],
    floating: true,
    formats: RESPONSE_SUMMARY,
    text: 'A short summary of the meaning of the response.',
  },
  {
    pattern: ['responses', '*', 'description'],
    floating: true,
    text: 'A description of the response. CommonMark syntax MAY be used.',
  },
  {
    pattern: ['responses', '*', 'content'],
    floating: true,
    formats: BY_CONTENT,
    text: 'A map containing descriptions of potential response payloads, keyed by media type.',
  },
  { pattern: ['responses', '*', 'headers'], floating: true, text: 'Maps a header name to its definition.' },
  {
    pattern: ['responses', '*', 'schema'],
    floating: true,
    formats: BY_PARAMETERS,
    text: 'A definition of the response structure. It can be a primitive, an array or an object. If this field does not exist, it means no content is returned as part of the response.',
  },
  {
    pattern: ['responses', '*', 'examples'],
    floating: true,
    formats: BY_PARAMETERS,
    text: 'An example of the response message.',
  },
  {
    pattern: ['requestBody', 'description'],
    floating: true,
    formats: BY_CONTENT,
    text: 'A brief description of the request body. CommonMark syntax MAY be used.',
  },
  {
    pattern: ['requestBody', 'content'],
    floating: true,
    formats: BY_CONTENT,
    text: 'The content of the request body, keyed by media type.',
  },
  {
    pattern: ['requestBody', 'required'],
    floating: true,
    formats: BY_CONTENT,
    text: 'Determines if the request body is required in the request.',
  },
  {
    pattern: ['content', '*', 'schema'],
    floating: true,
    formats: BY_CONTENT,
    text: 'The schema defining the content of the request, response, or parameter.',
  },
  {
    pattern: ['content', '*', 'example'],
    floating: true,
    formats: BY_CONTENT,
    text: 'An example of the media type in the media type format.',
  },
  {
    pattern: ['content', '*', 'examples'],
    floating: true,
    formats: BY_CONTENT,
    text: 'Examples of the media type, keyed by name.',
  },
  {
    pattern: ['content', '*', 'itemSchema'],
    floating: true,
    formats: SEQUENCES,
    text: 'A schema describing each item within a sequential media type.',
  },
  {
    pattern: ['content', '*', 'prefixEncoding'],
    floating: true,
    formats: POSITIONAL_ENCODING,
    text: 'An array of positional encoding information. Applies only when the media type is multipart.',
  },
  {
    pattern: ['content', '*', 'itemEncoding'],
    floating: true,
    formats: POSITIONAL_ENCODING,
    text: 'A single Encoding Object that provides encoding information for multiple array items. Applies only when the media type is multipart.',
  },
  {
    pattern: ['examples', '*', 'dataValue'],
    floating: true,
    formats: EXAMPLE_WAYS,
    text: 'An example of the data structure that MUST be valid according to the relevant Schema Object.',
  },
  {
    pattern: ['examples', '*', OPENAPI_EXAMPLE_SENT_KEYWORD],
    floating: true,
    formats: EXAMPLE_WAYS,
    text: 'An example of the serialized form of the value, including encoding and escaping.',
  },
  {
    pattern: ['discriminator', 'defaultMapping'],
    floating: true,
    formats: DEFAULT_MAPPING,
    text: 'The schema name or URI reference to a schema that is expected to validate the structure of the model when the discriminating property is not present.',
  },
  {
    pattern: ['xml', 'nodeType'],
    floating: true,
    formats: XML_NODE_TYPE,
    text: 'One of element, attribute, text, cdata, or none, as explained under XML Node Types.',
  },
  {
    pattern: ['collectionFormat'],
    floating: true,
    formats: BY_PARAMETERS,
    text: 'Determines the format of the array if type array is used. Possible values are "csv", "ssv", "tsv" and "pipes". Default value is "csv".',
  },
  {
    pattern: ['discriminator'],
    floating: true,
    formats: DECLARED_OLDER,
    text: 'Adds support for polymorphism. The discriminator is the schema property name that is used to differentiate between other schema that inherit this schema.',
  },
  { pattern: ['responses'], floating: true, text: 'The possible responses returned from executing this operation.' },
  {
    pattern: ['requestBody'],
    floating: true,
    formats: BY_CONTENT,
    text: 'The request body applicable for this operation.',
  },
  { pattern: ['$ref'], floating: true, text: 'The reference string.' },
  { pattern: ['type'], floating: true, text: 'The data type of the schema.' },
  { pattern: ['format'], floating: true, text: 'The extending format for the data type.' },
  { pattern: ['properties'], floating: true, text: 'The properties of the object schema, keyed by name.' },
  { pattern: ['required'], floating: true, text: 'The list of properties an instance of this schema must carry.' },
  { pattern: ['enum'], floating: true, text: 'An enumeration of the values this element allows.' },
  { pattern: ['items'], floating: true, text: 'The schema describing the items of the array.' },
  { pattern: ['allOf'], floating: true, text: 'The instance must validate against all of these schemas.' },
  { pattern: ['anyOf'], floating: true, text: 'The instance must validate against at least one of these schemas.' },
  { pattern: ['oneOf'], floating: true, text: 'The instance must validate against exactly one of these schemas.' },
  {
    pattern: ['nullable'],
    floating: true,
    formats: ['openapi-3.0'],
    text: 'Allows sending a null value for the defined schema.',
  },
  { pattern: ['externalDocs'], floating: true, text: 'Additional external documentation for this element.' },
  { pattern: ['summary'], floating: true, text: 'A short summary of this element.' },
  {
    pattern: ['description'],
    floating: true,
    text: 'A description of this element. CommonMark syntax MAY be used for rich text representation.',
  },
];

const CATALOG: SpecAnnotation[] = [...ANCHORED, ...FLOATING];

function segmentMatches(patternSegment: string, segment: SpecDocSegment): boolean {
  return patternSegment === '*' || patternSegment === String(segment);
}

function patternMatches(entry: SpecAnnotation, path: SpecDocSegment[]): boolean {
  const { pattern } = entry;
  if (entry.floating === true) {
    if (path.length < pattern.length) return false;
    const tail = path.slice(path.length - pattern.length);
    return pattern.every((segment, i) => segmentMatches(segment, tail[i]));
  }
  return pattern.length === path.length && pattern.every((segment, i) => segmentMatches(segment, path[i]));
}

/**
 * The specification's description for the field at `path`, or null
 * when the catalog has no opinion. Anchored entries win over floating;
 * within each list, source order is specificity order.
 */
export function lookupSpecAnnotation(path: SpecDocSegment[], format: AnnotatedSpecFormat): string | null {
  if (path.length === 0) return null;
  for (const entry of CATALOG) {
    if (entry.formats !== undefined && !entry.formats.includes(format)) continue;
    if (patternMatches(entry, path)) return entry.text;
  }
  return null;
}
