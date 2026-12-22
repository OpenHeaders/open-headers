/**
 * A workspace's newest commits, a line each. "Show more" reads the log
 * and lists it with each commit's files, a file leading to its own
 * history; a press again goes back to the newest few.
 */

import type { WorkspaceTreeLogEntryWire } from '@openheaders/core/bridge';
import { Button, theme } from 'antd';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import type { GitSeat } from '../../git/gestures/seat';
import { useHistory } from '../../git/gestures/use-history';
import OpenCard from '../OpenCard';
import CommitLine from './CommitLine';
import FileHistoryModal from './FileHistoryModal';
import { RECENT_COMMITS } from './use-git-workspaces';

const RecentCommitsCard: React.FC<{ seat: GitSeat; commits: readonly WorkspaceTreeLogEntryWire[] }> = ({
  seat,
  commits,
}) => {
  const t = useT();
  const { token } = theme.useToken();
  const history = useHistory(seat);
  const listed = history.open ? history.entries : commits;

  return (
    <OpenCard title={t('workbench.serverAdmin.git.recentCommits')}>
      {listed.length === 0 ? (
        <div
          style={{ display: 'flex', alignItems: 'center', minHeight: 30, color: token.colorTextSecondary }}
          data-testid="git-pane-history-empty"
        >
          {t('workbench.settings.gitPane.git.history.empty')}
        </div>
      ) : (
        <ul style={{ listStyle: 'none', margin: 0, padding: 0 }} data-testid="git-pane-history-list">
          {listed.map((entry) => (
            <CommitLine
              key={entry.sha}
              entry={entry}
              files={
                history.open
                  ? { loadingPath: history.fileHistoryLoading, onOpen: (path) => void history.openFileHistory(path) }
                  : undefined
              }
            />
          ))}
        </ul>
      )}
      {history.error !== null && (
        <div style={{ marginTop: 6, fontSize: 12, color: token.colorError }} data-testid="git-pane-history-error">
          {history.error}
        </div>
      )}
      {(history.open || commits.length >= RECENT_COMMITS) && (
        <Button
          type="link"
          size="small"
          loading={history.loading}
          onClick={() => void history.toggle()}
          style={{ paddingInline: 0, marginTop: 2 }}
          data-testid="git-pane-history-toggle"
        >
          {history.open ? t('workbench.serverAdmin.git.showFewer') : t('workbench.serverAdmin.git.showMore')}
        </Button>
      )}
      <FileHistoryModal history={history.fileHistory} onClose={() => history.setFileHistory(null)} />
    </OpenCard>
  );
};

export default RecentCommitsCard;
