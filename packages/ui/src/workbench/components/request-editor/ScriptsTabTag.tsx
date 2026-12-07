/**
 * ScriptsTabTag — the one chip every Scripts tab's label carries: a
 * request's of each kind, and a collection's or folder's. While this
 * device holds the leaf back (its workspace, or the collection it lives
 * in) the chip is the grant's, on every host that keeps trust; otherwise
 * it is the script mode's, where a script mode is said. The trust is
 * read for the workspace the page shows, never the host's active one in
 * its place; until that read lands the tab draws as it did before.
 */

import type React from 'react';
import ArrivalTrustTag from '../arrival-trust/ArrivalTrustTag';
import { useHeldTarget } from '../arrival-trust/useHeldTarget';
import ScriptModeTag from './ScriptModeTag';
import { useScriptExecutionMode } from './use-script-execution-mode';

interface ScriptsTabTagProps {
  /** The script mode's workspace; `null` resolves the host's active one. */
  workspaceId: string | null;
  /** The collection the leaf is or lives in, off the tree; `undefined` for a scratch draft. */
  collectionUid: string | undefined;
}

const ScriptsTabTag: React.FC<ScriptsTabTagProps> = ({ workspaceId, collectionUid }) => {
  const target = useHeldTarget(collectionUid);
  const control = useScriptExecutionMode(workspaceId);

  if (target !== undefined && target !== null) {
    return <ArrivalTrustTag target={target} developerMode={control.available && control.mode === 'developer'} />;
  }
  return <ScriptModeTag workspaceId={workspaceId} />;
};

export default ScriptsTabTag;
