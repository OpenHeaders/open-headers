/**
 * useContainerSlots — the slot reader a tree is ordered by, over the
 * tree's two container mirrors.
 *
 * A container's children are one order — folders and leaves interleaved
 * — which the stored lists keep apart, so a tree reads each container's
 * slots off its collection and folder mirrors. The reader handed back
 * is the tree's input for that order: it is another function once a
 * slot moved and the same one until then, so a tree memoized on it is
 * made again when its order may have changed and at no other render.
 * A mirror that tells of fifty rows before the next render moves the
 * reader fifty times and the tree once.
 */

import { useEffect, useMemo, useState } from 'react';
import { type ContainerSlotReader, mirrorSlotReader, type SlotMirror } from '../../shared/local-tree-builder';

/** A container mirror as a tree reads it: its slots, and a word when any entry of it changed. */
export interface ContainerMirror extends SlotMirror {
  subscribeAny(listener: () => void): () => void;
}

/** No mirrors, so no slot source: a tree falls back on the order its lists are stored in. */
const NO_SLOTS: ContainerSlotReader = () => null;

interface Moved {
  /** The read this was made over — it is of the mirrors shown now only while they are the same. */
  readonly read: ContainerSlotReader;
  readonly slotsOf: ContainerSlotReader;
}

export function useContainerSlots(
  collections: ContainerMirror | null,
  folders: ContainerMirror | null,
  childrenPath: string,
  itemsPath: string,
): ContainerSlotReader {
  const read = useMemo(
    () => (collections && folders ? mirrorSlotReader(collections, folders, childrenPath, itemsPath) : NO_SLOTS),
    [collections, folders, childrenPath, itemsPath],
  );
  const [moved, setMoved] = useState<Moved | null>(null);

  useEffect(() => {
    if (!collections || !folders) return;
    const tell = (): void => setMoved({ read, slotsOf: (parent) => read(parent) });
    const unsubscribeCollections = collections.subscribeAny(tell);
    const unsubscribeFolders = folders.subscribeAny(tell);
    // Subscribed, then told once: a slot that moved between the render
    // and this subscription is read again rather than missed.
    tell();
    return () => {
      unsubscribeCollections();
      unsubscribeFolders();
    };
  }, [collections, folders, read]);

  return moved?.read === read ? moved.slotsOf : read;
}
