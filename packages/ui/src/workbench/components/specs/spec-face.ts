/**
 * Which face a spec's tab shows — its text (Code) or the text read as a
 * page (Visual).
 *
 * A spec opens on Code. The face a person picks is kept by spec uid for
 * as long as the page lives, so a tab closed and opened again, or left
 * and come back to, shows the face it had. Nothing is stored.
 */

import type { SpecFormat } from '@openheaders/core/types';
import { useSyncExternalStore } from 'react';

export type SpecFace = 'code' | 'visual';

/** Whether a format's text has a page to read: AsyncAPI's and OpenAPI's have. */
export function specFormatHasVisual(format: SpecFormat): boolean {
  return format === 'asyncapi' || format === 'openapi-3.0' || format === 'openapi-3.1';
}

let faces: ReadonlyMap<string, SpecFace> = new Map();
const listeners = new Set<() => void>();

export function setSpecFace(specUid: string, face: SpecFace): void {
  if ((faces.get(specUid) ?? 'code') === face) return;
  const next = new Map(faces);
  if (face === 'code') next.delete(specUid);
  else next.set(specUid, face);
  faces = next;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** The face a spec's tab shows; Code for a format with no page. */
export function useSpecFace(specUid: string, format: SpecFormat): SpecFace {
  const picked = useSyncExternalStore(subscribe, () => faces.get(specUid) ?? 'code');
  return specFormatHasVisual(format) ? picked : 'code';
}

export function __resetSpecFacesForTests(): void {
  faces = new Map();
  listeners.clear();
}
