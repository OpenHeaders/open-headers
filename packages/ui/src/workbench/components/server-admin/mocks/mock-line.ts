/**
 * A line of the Administration Mocks list: a mock that runs on the
 * server, the workspace it belongs to as the server's projection names
 * it, and the user whose values it answers with as the directory has
 * them today.
 */

import type { ServerRunningMockWire } from '@openheaders/core/bridge';
import type { Translate } from '@openheaders/ui/context/LocaleContext';
import type { DirectoryUser, ServerWorkspace } from '../use-server-directory';

export interface MockLine {
  mock: ServerRunningMockWire;
  workspace: ServerWorkspace;
  /** Undefined where no person was named, and where the directory holds no record of the one who was. */
  user: DirectoryUser | undefined;
}

/** A mock is its workspace's: two workspaces may each run one of the same id. */
export const lineIdOf = (line: MockLine): string => `${line.mock.workspaceId} ${line.mock.mockUid}`;

/** Whose values a line answers with, as its cell says it: the reader, the person's name, the ID of one the directory does not hold; none where no person was named. */
export function valuesByName(line: MockLine, t: Translate): string | null {
  const { valuesBy } = line.mock;
  if (valuesBy === undefined) return null;
  if (valuesBy.you) return t('workbench.serverAdmin.users.youMark');
  return line.user?.displayName ?? valuesBy.userId;
}
