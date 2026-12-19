/**
 * useWorkspaceRecords — the stored lists of the workspace a surface
 * shows, as state.
 *
 * The host re-makes each list once per applied batch and writes it under
 * its own key; a page reads the keys and hears each write. This holds
 * what was read and heard and nothing made from it: an event sets its
 * own list and leaves the others the objects they were, so whatever is
 * derived from the lists is derived at the render that reads it, once
 * for however many events landed before that render.
 *
 * What it hands back is always of the workspace asked for:
 *   - every key is subscribed before the first read sets out, and a key
 *     an event wrote while that read was out keeps the written value —
 *     the event is the newer word;
 *   - an answer for a workspace no longer shown is dropped;
 *   - until the shown workspace's first read is in, the lists are the
 *     empty ones and `ready` is false, whatever was held for another.
 */

import { hostStorage, type StorageKey } from '@openheaders/core/storage';
import { useEffect, useState } from 'react';

/** The storage key of each list, under the list's own name. */
export type ListKeys<Lists> = { readonly [Name in keyof Lists]: StorageKey<Lists[Name]> };

export interface WorkspaceRecords<Lists> {
  /** The shown workspace's first read is in — or no workspace is shown, and there is nothing to read. */
  readonly ready: boolean;
  readonly lists: Lists;
}

interface Held<Lists> extends WorkspaceRecords<Lists> {
  readonly workspaceId: string;
}

/**
 * `workspaceId`: the workspace shown; `null` when the surface shows
 * none (ready, with nothing); `undefined` when the surface does not read
 * its lists this way (never ready). `empty` and `keysOf` are constants
 * of the caller's module: `empty` names the lists and is what an absent
 * key reads as.
 */
export function useWorkspaceRecords<Lists extends { [Name in keyof Lists]: unknown[] }>(
  workspaceId: string | null | undefined,
  empty: Lists,
  keysOf: (workspaceId: string) => ListKeys<Lists>,
): WorkspaceRecords<Lists> {
  const [held, setHeld] = useState<Held<Lists> | null>(null);

  useEffect(() => {
    if (!workspaceId) return;
    const keys = keysOf(workspaceId);
    let shown = true;
    const written = new Set<string>();
    const found = { ...empty };
    const listsOf = (prev: Held<Lists> | null): Lists => (prev?.workspaceId === workspaceId ? prev.lists : empty);

    const unsubscribes: Array<() => void> = [];
    const reads: Array<Promise<void>> = [];
    for (const name in empty) {
      unsubscribes.push(
        hostStorage.subscribe(keys[name], (list) => {
          written.add(name);
          setHeld((prev) => ({
            workspaceId,
            ready: prev?.workspaceId === workspaceId && prev.ready,
            lists: { ...listsOf(prev), [name]: list ?? empty[name] },
          }));
        }),
      );
      reads.push(
        hostStorage.get(keys[name]).then((list) => {
          if (list !== undefined) found[name] = list;
        }),
      );
    }

    void Promise.all(reads).then(() => {
      if (!shown) return;
      setHeld((prev) => {
        const lists = { ...listsOf(prev) };
        for (const name in empty) {
          if (!written.has(name)) lists[name] = found[name];
        }
        return { workspaceId, ready: true, lists };
      });
    });

    return () => {
      shown = false;
      for (const unsubscribe of unsubscribes) unsubscribe();
    };
  }, [workspaceId, empty, keysOf]);

  if (workspaceId === null) return { ready: true, lists: empty };
  if (workspaceId === undefined || held?.workspaceId !== workspaceId) return { ready: false, lists: empty };
  return held;
}
