/**
 * ResponseLeafContext — the request a response pane answers for, as its
 * editor knows it: the workspace its script mode is read for and the
 * collection it lives in. A response's strip reads it to offer the
 * trust of a held leaf (`HeldBackTag`) without a prop through every
 * pane and strip.
 *
 * Mounted by each request editor around its response side. A surface
 * that shows a response with no editor around it (a workflow run's
 * step) mounts none: consumers receive `null` and only say.
 */

import type React from 'react';
import { createContext, useContext, useMemo } from 'react';

export interface ResponseLeaf {
  /** The script mode's workspace; `null` resolves the host's active one. */
  workspaceId: string | null;
  /** The collection the request lives in, off the tree; `undefined` for a scratch draft. */
  collectionUid: string | undefined;
}

const ResponseLeafContext = createContext<ResponseLeaf | null>(null);

export const ResponseLeafProvider: React.FC<ResponseLeaf & { children: React.ReactNode }> = ({
  workspaceId,
  collectionUid,
  children,
}) => {
  const leaf = useMemo(() => ({ workspaceId, collectionUid }), [workspaceId, collectionUid]);
  return <ResponseLeafContext.Provider value={leaf}>{children}</ResponseLeafContext.Provider>;
};

export function useResponseLeaf(): ResponseLeaf | null {
  return useContext(ResponseLeafContext);
}
