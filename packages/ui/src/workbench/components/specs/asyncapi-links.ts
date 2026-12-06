/**
 * A part of an AsyncAPI document as a name that leads to it — said
 * once, for the card that names a part and the page that lists one.
 */

import type { AsyncApiOperationAction } from '@openheaders/core/asyncapi';
import type { AsyncApiPart, AsyncApiReading } from './asyncapi-reading';
import type { SpecCardLink, SpecCardTypePart } from './spec-card-shapes';
import { isLocalRef, own, pointerSegments, refOf } from './spec-doc-values';

/** The operations that name a channel. */
export function operationsOn(reading: AsyncApiReading, channel: AsyncApiPart): AsyncApiPart[] {
  return reading.operations.filter((operation) => {
    const ref = refOf(own(reading.read(operation).value, 'channel'));
    return ref !== undefined && isLocalRef(ref) && reading.partAt(pointerSegments(ref)) === channel;
  });
}

/** A reference as a name, leading to its part where the text holds one. */
export function namePart(reading: AsyncApiReading, ref: string): SpecCardTypePart {
  if (!isLocalRef(ref)) return { text: ref, external: true };
  const path = pointerSegments(ref);
  const part = reading.partAt(path);
  const name = path[path.length - 1] ?? ref;
  return part !== undefined ? { text: name, outlineKey: part.outlineKey } : { text: name };
}

export function actionOf(value: unknown): AsyncApiOperationAction | undefined {
  const action = own(value, 'action');
  return action === 'send' || action === 'receive' ? action : undefined;
}

export function operationLink(reading: AsyncApiReading, part: AsyncApiPart, detail: string | undefined): SpecCardLink {
  const action = actionOf(reading.read(part).value);
  return {
    label: part.name,
    outlineKey: part.outlineKey,
    ...(action !== undefined ? { action } : {}),
    ...(detail !== undefined ? { detail } : {}),
  };
}
