/**
 * The outline keys an AsyncAPI document's parts go by — said once, so
 * the outline that lists a part and the reader that names one say the
 * same key. A top section's group goes by the section's own name
 * (`servers`, `channels`, `operations`, `components`), and so does the
 * group of the document's own tags (`tags`).
 */

import { ASYNCAPI_NAMED_COMPONENT_KINDS, type AsyncApiNamedComponentKind } from '@openheaders/core/asyncapi';

/** Every kind of reusable part, by its section of `components`, in the order the groups are listed. */
export const ASYNCAPI_COMPONENT_KINDS = ['schemas', 'messages', ...ASYNCAPI_NAMED_COMPONENT_KINDS] as const;

export type AsyncApiComponentKind = 'schemas' | 'messages' | AsyncApiNamedComponentKind;

export function asyncApiServerKey(name: string): string {
  return `server:${name}`;
}

export function asyncApiChannelKey(name: string): string {
  return `channel:${name}`;
}

/** A message as its channel lists it. */
export function asyncApiChannelMessageKey(channel: string, message: string): string {
  return `${asyncApiChannelKey(channel)}:message:${message}`;
}

export function asyncApiOperationKey(name: string): string {
  return `asyncOperation:${name}`;
}

/** A tag the document lists as its own, by its name; one that says none by where it stands. */
export function asyncApiTagKey(name: string | null, index: number): string {
  return `tag:${name ?? index}`;
}

export function asyncApiComponentGroupKey(kind: AsyncApiComponentKind): string {
  return `components:${kind}`;
}

export function asyncApiComponentKey(kind: AsyncApiComponentKind, name: string): string {
  if (kind === 'schemas') return `schema:${name}`;
  if (kind === 'messages') return `message:${name}`;
  return `component:${kind}:${name}`;
}
