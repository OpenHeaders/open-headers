/**
 * Which face a mock's tab shows of what the mock answers — its routes
 * and settings as a page (Visual) or the mock's file (Code).
 *
 * A mock opens on Visual. The face a person picks is kept by mock uid
 * for as long as the page lives, so a tab closed and opened again, or
 * left and come back to, shows the face it had. Nothing is stored.
 */

import { useSyncExternalStore } from 'react';
import type { EditorFace } from '../shared/FaceSwitch';

let faces: ReadonlyMap<string, EditorFace> = new Map();
const listeners = new Set<() => void>();

export function setMockFace(mockUid: string, face: EditorFace): void {
  if ((faces.get(mockUid) ?? 'visual') === face) return;
  const next = new Map(faces);
  if (face === 'visual') next.delete(mockUid);
  else next.set(mockUid, face);
  faces = next;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useMockFace(mockUid: string): EditorFace {
  return useSyncExternalStore(subscribe, () => faces.get(mockUid) ?? 'visual');
}

export function __resetMockFacesForTests(): void {
  faces = new Map();
  listeners.clear();
}
