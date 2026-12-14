/**
 * A part of an OpenAPI document as a name that leads to it — said
 * once, for every card that names a part.
 *
 * An operation's own name is what its path item writes it under, so it
 * is drawn by its method and the path or the webhook it is listed
 * under, its summary beside. Any other part is drawn by its name, with the section it is
 * of beside.
 */

import type { OpenApiPart, OpenApiReading } from './openapi-reading';
import type { SpecCardLink } from './spec-card-shapes';
import { list, own, text } from './spec-doc-values';

/** Every operation a path or a webhook lists, in the document's order. */
export function openApiOperations(reading: OpenApiReading): OpenApiPart[] {
  return [...reading.paths, ...reading.webhooks].flatMap((holder) => reading.operationsOf(holder));
}

export function openApiOperationLink(reading: OpenApiReading, operation: OpenApiPart): SpecCardLink {
  const summary = text(own(reading.read(operation).value, 'summary'));
  return {
    label: operation.under?.name ?? operation.name,
    outlineKey: operation.outlineKey,
    ...(operation.method !== undefined ? { method: operation.method } : {}),
    ...(summary !== undefined ? { detail: summary } : {}),
  };
}

export function openApiPartLink(reading: OpenApiReading, part: OpenApiPart): SpecCardLink {
  if (part.kind === 'operations') return openApiOperationLink(reading, part);
  return { label: part.name, outlineKey: part.outlineKey, detail: part.kind };
}

/** The operation that says an id as its own. */
export function openApiOperationOf(reading: OpenApiReading, operationId: string): OpenApiPart | undefined {
  return openApiOperations(reading).find(
    (operation) => text(own(reading.read(operation).value, 'operationId')) === operationId,
  );
}

/** The operations that name a tag. */
export function openApiOperationsTagged(reading: OpenApiReading, tag: string): OpenApiPart[] {
  return openApiOperations(reading).filter((operation) =>
    list(own(reading.read(operation).value, 'tags')).some((name) => text(name) === tag),
  );
}
