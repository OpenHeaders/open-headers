/**
 * A row, open: everything an administrator reads and does on one
 * workspace's repository, as cards in two columns — the work that waits
 * over the newest commits on the left; the branch over the automation on
 * the right — and a foot under both. A workspace bound to no folder
 * opens on the bind form alone, and one whose folder holds no repository
 * to work on says why. The cards press their own gestures; the row lays
 * them out, and holds the one question a pull or a merge may ask first.
 */

import type React from 'react';
import GitIssueList from '../../../settings/components/git/git-issue-list';
import type { GitSeat } from '../../git/gestures/seat';
import { useLocalWork } from '../../git/gestures/use-local-work';
import AutomationCard from './AutomationCard';
import BranchCard from './BranchCard';
import ChangesCard from './ChangesCard';
import FolderCard from './FolderCard';
import { type GitRow, repoOf, rowIdOf } from './git-row';
import OpenWorkspaceFoot from './OpenWorkspaceFoot';
import RecentCommitsCard from './RecentCommitsCard';

const column: React.CSSProperties = { display: 'flex', flexDirection: 'column', gap: 12, minWidth: 0 };

const OpenWorkspace: React.FC<{ row: GitRow; seat: GitSeat }> = ({ row, seat }) => {
  const work = useLocalWork();
  const status = repoOf(row);
  const { folder } = row;

  return (
    <div style={{ padding: '4px 4px 8px', whiteSpace: 'normal' }} data-testid={`server-admin-git-open-${rowIdOf(row)}`}>
      {work.answers.dialogs}
      {folder !== null && folder.issues.length > 0 && <GitIssueList issues={folder.issues} />}
      {folder === null || status === null ? (
        <FolderCard seat={seat} folder={folder} />
      ) : (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)',
            gap: 12,
            alignItems: 'start',
          }}
        >
          <div style={column}>
            <ChangesCard seat={seat} status={status} work={work} />
            {/* A new head lists the newest few again: the longer log read before it is of the old one. */}
            <RecentCommitsCard key={status.headSha ?? ''} seat={seat} commits={folder.commits ?? []} />
          </div>
          <div style={column}>
            <BranchCard seat={seat} status={status} work={work} />
            <AutomationCard seat={seat} status={status} />
          </div>
        </div>
      )}
      {folder !== null && <OpenWorkspaceFoot seat={seat} folder={folder} />}
    </div>
  );
};

export default OpenWorkspace;
