/**
 * The outline keys an OpenAPI document's parts go by — said once, so
 * the outline that lists a part and the reader that names one say the
 * same key. A top section's group goes by the section's own name
 * (`servers`, `tags`, `paths`, `webhooks`, `components`, `security`).
 *
 * A part a list holds — a server, a security requirement — goes by
 * where it stands in its list; a tag by its name, since that is what an
 * operation names it by.
 */

/** The verbs a path item writes an operation under, in the order the format lists them. */
export const OPENAPI_OPERATION_VERBS = ['get', 'put', 'post', 'delete', 'options', 'head', 'patch', 'trace'] as const;

export type OpenApiOperationVerb = (typeof OPENAPI_OPERATION_VERBS)[number];

export function isOpenApiOperationVerb(key: string): key is OpenApiOperationVerb {
  return OPENAPI_OPERATION_VERBS.some((verb) => verb === key);
}

/**
 * Every kind of reusable part, by its section of `components`, in the
 * order the groups are listed: the two a text is first given, then the
 * rest as the format lists them.
 */
export const OPENAPI_COMPONENT_KINDS = [
  'schemas',
  'securitySchemes',
  'responses',
  'parameters',
  'examples',
  'requestBodies',
  'headers',
  'links',
  'callbacks',
  'pathItems',
] as const;

export type OpenApiComponentKind = (typeof OPENAPI_COMPONENT_KINDS)[number];

export function openApiServerKey(index: number): string {
  return `server:${index}`;
}

/** A tag by its name; one that says none by where it stands. */
export function openApiTagKey(name: string | null, index: number): string {
  return `tag:${name ?? index}`;
}

export function openApiPathKey(path: string): string {
  return `path:${path}`;
}

export function openApiOperationKey(path: string, verb: string): string {
  return `operation:${path}:${verb}`;
}

export function openApiWebhookKey(name: string): string {
  return `webhook:${name}`;
}

/** An operation as its webhook lists it. */
export function openApiWebhookOperationKey(webhook: string, verb: string): string {
  return `${openApiWebhookKey(webhook)}:operation:${verb}`;
}

export function openApiComponentGroupKey(kind: OpenApiComponentKind): string {
  return `components:${kind}`;
}

export function openApiComponentKey(kind: OpenApiComponentKind, name: string): string {
  if (kind === 'schemas') return `schema:${name}`;
  if (kind === 'securitySchemes') return `securityScheme:${name}`;
  return `component:${kind}:${name}`;
}

export function openApiSecurityKey(index: number): string {
  return `security:${index}`;
}
