/**
 * useViewExpandedKeys — one view's own slice of the expanded keys.
 *
 * The workbench keeps ONE set for every sidebar (`expanded-key-
 * ownership.ts`): a fold in the Rules tree hands every open sidebar
 * another set. A view reads only the keys that are not another view's,
 * and its slice is the same set for as long as those keys are — so a
 * fold elsewhere builds nothing here.
 */

import { sameSet, useSameWhileEqual } from '@openheaders/ui/shared/steady-inputs';
import { useMemo } from 'react';
import { keyOwnerView } from '../expanded-key-ownership';
import type { SidebarView } from '../types';

export function useViewExpandedKeys(expandedKeys: ReadonlySet<string>, view: SidebarView): ReadonlySet<string> {
  const slice = useMemo(() => {
    const own = new Set<string>();
    for (const key of expandedKeys) {
      const owner = keyOwnerView(key);
      if (owner === null || owner === view) own.add(key);
    }
    return own;
  }, [expandedKeys, view]);
  return useSameWhileEqual(slice, sameSet);
}
