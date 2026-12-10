/**
 * The frame a store's document is read and written through.
 *
 * A document is its store's, not a frame's (`inspector-tab.ts`): its
 * tab carries the frame its row was last opened through, and that frame
 * can go (a reload makes the page's frames again under new ids) or come
 * to hold another origin (the tab went to another site). The host says
 * when a frame did not answer for the store (`StoreRead`); the page is
 * then asked for its stores, and when this one is read through another
 * frame now, the document reads through that one from then on.
 *
 * A read that reaches no frame of the store says nothing of the entry:
 * only a frame that answered for the store says an entry is gone.
 */

import { useState } from 'react';
import type { StorageInspectorHost, StoreRead } from './storage-inspector-host';
import { storeFrameId, storeKeyParts } from './storage-stores';
import { SCOPES_POLL_MS } from './use-storage-scopes';

type StoreLister = Pick<StorageInspectorHost, 'listScopes'>;

/** One read of the entry through a frame, for the store of `origin`. */
type FrameRead<T> = (frameId: number, origin: string) => Promise<StoreRead<T>>;

/** A page that is loading makes its frames within moments, so the first
 *  catch-ups that reach no frame each ask the page for its stores; after
 *  them it is asked no more often than the Storage window lists them. */
const EAGER_LOOKUPS = 3;

export interface StoreFrame {
  /** The store's origin: a read or a write through `current()` names
   *  it, so a frame that holds another origin by now does neither. */
  origin: string;
  /** The frame to read and write through now. */
  current: () => number;
  /** The tab hands a frame (its row was opened again): whether it is
   *  another than the one the document reads through. */
  handed: (frameId: number) => boolean;
  /** A read the document waits on: one that reaches no frame asks the
   *  page for its stores, and reads through the store's frame of now. */
  read: <T>(host: StoreLister, tabId: number, through: FrameRead<T>) => Promise<StoreRead<T>>;
  /** A catch-up's read, as `read` — it runs on a timer, so while the
   *  store stays out of reach the page is asked for its stores at a
   *  pace. The pace sets when the page is asked, never what is said. */
  catchUp: <T>(host: StoreLister, tabId: number, through: FrameRead<T>) => Promise<StoreRead<T>>;
}

export function createStoreFrame(storeKey: string, frameId: number): StoreFrame {
  const { origin } = storeKeyParts(storeKey);
  let frame = frameId;
  // Of the reads in a row that reached no frame: any that does clears them.
  let lookups = 0;
  let lookedAt = 0;

  async function ask<T>(through: FrameRead<T>): Promise<StoreRead<T>> {
    const answer = await through(frame, origin);
    if (answer.reached) lookups = 0;
    return answer;
  }

  /** Ask the page for its stores; read through this one's frame when it
   *  is another than `asked`, else `unanswered` stands. */
  async function lookUp<T>(
    host: StoreLister,
    tabId: number,
    through: FrameRead<T>,
    asked: number,
    unanswered: StoreRead<T>,
  ): Promise<StoreRead<T>> {
    lookups += 1;
    lookedAt = Date.now();
    const scopes = await host.listScopes(tabId);
    const found = scopes === null ? null : storeFrameId(scopes, storeKey);
    if (found === null || found === asked) return unanswered;
    frame = found;
    return ask(through);
  }

  return {
    origin,
    current: () => frame,
    handed(next) {
      if (next === frame) return false;
      frame = next;
      lookups = 0;
      return true;
    },
    async read(host, tabId, through) {
      const asked = frame;
      const answer = await ask(through);
      return answer.reached ? answer : lookUp(host, tabId, through, asked, answer);
    },
    async catchUp(host, tabId, through) {
      const asked = frame;
      const answer = await ask(through);
      if (answer.reached) return answer;
      if (lookups >= EAGER_LOOKUPS && Date.now() - lookedAt < SCOPES_POLL_MS) return answer;
      return lookUp(host, tabId, through, asked, answer);
    },
  };
}

/** One document's frame, for as long as it is mounted — seeded from the
 *  frame its tab carries. */
export function useStoreFrame(storeKey: string, frameId: number): StoreFrame {
  const [frame] = useState(() => createStoreFrame(storeKey, frameId));
  return frame;
}
