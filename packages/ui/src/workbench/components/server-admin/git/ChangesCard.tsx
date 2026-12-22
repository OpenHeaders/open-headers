/**
 * The work that waits on a workspace's repository, and where it goes:
 * how much is uncommitted with the Commit gesture under it, then how
 * the branch stands against its remote with Pull and Push. What holds
 * either back is said here — a remote whose history was rewritten, a
 * push that did not land, an auto-commit that waits.
 */

import type { WorkspaceTreeGitStatusWire } from '@openheaders/core/bridge';
import { Button, Input, theme } from 'antd';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import type { GitSeat } from '../../git/gestures/seat';
import { useCommit } from '../../git/gestures/use-commit';
import { useForcePush } from '../../git/gestures/use-force-push';
import type { LocalWork } from '../../git/gestures/use-local-work';
import { useRemote } from '../../git/gestures/use-remote';
import OpenCard from '../OpenCard';
import ForcePushNotice from './ForcePushNotice';
import PushRefusedNotice from './PushRefusedNotice';

const ChangesCard: React.FC<{ seat: GitSeat; status: WorkspaceTreeGitStatusWire; work: LocalWork }> = ({
  seat,
  status,
  work,
}) => {
  const t = useT();
  const { token } = theme.useToken();
  const commit = useCommit(seat);
  const remote = useRemote(seat, work);
  const forcePush = useForcePush(seat, work);
  const dirty = status.dirtyFiles ?? 0;
  const held = status.forcePush !== null;
  const quiet = { fontSize: 12, color: token.colorTextSecondary };

  return (
    <OpenCard title={t('workbench.serverAdmin.git.columnChanges')}>
      {status.forcePush !== null && (
        <ForcePushNotice lastSyncedSha={status.forcePush.lastSyncedSha} gesture={forcePush} />
      )}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          minHeight: 30,
          color: dirty > 0 ? token.colorText : token.colorTextSecondary,
        }}
        data-testid="git-pane-dirty-count"
      >
        {dirty > 0
          ? t('workbench.settings.gitPane.git.dirtyCount', { count: dirty })
          : t('workbench.settings.gitPane.git.clean')}
      </div>
      {status.userIndexBusy && (
        <div style={{ ...quiet, marginBottom: 6 }} data-testid="git-pane-index-busy">
          {t('workbench.settings.gitPane.git.indexBusy')}
        </div>
      )}
      <div style={{ display: 'flex', gap: 8 }}>
        <Input
          size="small"
          value={commit.message}
          onChange={(event) => commit.setMessage(event.target.value)}
          placeholder={status.suggestedMessage || t('workbench.settings.gitPane.git.messagePlaceholder')}
          style={{ flex: 1, minWidth: 0 }}
          data-testid="git-pane-commit-message"
        />
        <Button
          type="primary"
          size="small"
          loading={commit.committing}
          disabled={dirty === 0}
          onClick={() => void commit.commit()}
          data-testid="git-pane-commit-button"
        >
          {t('workbench.settings.gitPane.git.commitButton')}
        </Button>
      </div>
      {commit.error !== null && (
        <div style={{ marginTop: 6, fontSize: 12, color: token.colorError }} data-testid="git-pane-commit-error">
          {commit.error}
        </div>
      )}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 10 }}>
        <span style={{ flex: 1, minWidth: 0, color: token.colorTextSecondary }} data-testid="git-pane-remote-line">
          {status.upstream === null
            ? t('workbench.settings.gitPane.git.noUpstream')
            : (status.ahead ?? 0) === 0 && (status.behind ?? 0) === 0
              ? t('workbench.settings.gitPane.git.remoteInSync', { upstream: status.upstream })
              : t('workbench.settings.gitPane.git.remoteStatus', {
                  upstream: status.upstream,
                  ahead: status.ahead ?? 0,
                  behind: status.behind ?? 0,
                })}
        </span>
        <Button
          size="small"
          loading={remote.pulling}
          disabled={status.upstream === null || held}
          onClick={() => void remote.pull()}
          data-testid="git-pane-pull-button"
        >
          {t('workbench.settings.gitPane.git.pullButton')}
        </Button>
        <Button
          size="small"
          loading={remote.pushing}
          disabled={held}
          onClick={() => void remote.push()}
          data-testid="git-pane-push-button"
        >
          {t('workbench.settings.gitPane.git.pushButton')}
        </Button>
      </div>
      {remote.pullError !== null && (
        <div style={{ marginTop: 6, fontSize: 12, color: token.colorError }} data-testid="git-pane-pull-error">
          {remote.pullError}
        </div>
      )}
      <PushRefusedNotice remote={remote} />
    </OpenCard>
  );
};

export default ChangesCard;
