/**
 * The branch a workspace's repository is on, and the three gestures on
 * it: switch to another, create one and switch to it, and merge another
 * — or the branch it tracks — into it.
 */

import type { WorkspaceTreeGitStatusWire } from '@openheaders/core/bridge';
import { Button, Input, Select, theme } from 'antd';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import type { GitSeat } from '../../git/gestures/seat';
import { useBranches } from '../../git/gestures/use-branches';
import type { LocalWork } from '../../git/gestures/use-local-work';
import OpenCard from '../OpenCard';
import CardLine from './CardLine';
import SwitchDirtyModal from './SwitchDirtyModal';

const BranchCard: React.FC<{ seat: GitSeat; status: WorkspaceTreeGitStatusWire; work: LocalWork }> = ({
  seat,
  status,
  work,
}) => {
  const t = useT();
  const { token } = theme.useToken();
  const branches = useBranches(seat, work);
  const mergeable = [
    ...status.branches.filter((name) => name !== status.branch),
    ...(status.upstream !== null ? [status.upstream] : []),
  ];

  return (
    <OpenCard title={t('workbench.serverAdmin.git.columnBranch')}>
      {status.branch === null ? (
        <div
          style={{ display: 'flex', alignItems: 'center', minHeight: 32, color: token.colorTextSecondary }}
          data-testid="git-pane-branch-current"
        >
          {t('workbench.settings.gitPane.git.branch.detached')}
        </div>
      ) : (
        <CardLine label={t('workbench.serverAdmin.git.onBranch')}>
          <Select
            size="small"
            value={status.branch}
            disabled={branches.switching}
            onChange={(value) => {
              if (value !== status.branch) void branches.switchBranch(value);
            }}
            style={{ width: 200 }}
            options={status.branches.map((name) => ({ value: name, label: name }))}
            data-testid="git-pane-branch-select"
          />
        </CardLine>
      )}
      <div style={{ display: 'flex', gap: 8, padding: '4px 0' }}>
        <Input
          size="small"
          value={branches.createDraft}
          onChange={(event) => branches.setCreateDraft(event.target.value)}
          placeholder={t('workbench.settings.gitPane.git.branch.createPlaceholder')}
          style={{ flex: 1, minWidth: 0, fontFamily: token.fontFamilyCode, fontSize: 11.5 }}
          data-testid="git-pane-branch-create-input"
        />
        <Button
          size="small"
          loading={branches.creating}
          disabled={branches.createDraft.trim() === ''}
          onClick={() => void branches.createBranch()}
          data-testid="git-pane-branch-create-button"
        >
          {t('workbench.settings.gitPane.git.branch.createButton')}
        </Button>
      </div>
      {mergeable.length > 0 && (
        <CardLine label={t('workbench.settings.gitPane.git.branch.mergeLabel')}>
          <Select
            size="small"
            value={branches.mergeRef}
            disabled={branches.merging}
            onChange={(value) => branches.setMergeRef(value)}
            placeholder={t('workbench.serverAdmin.git.pickBranch')}
            style={{ width: 150 }}
            options={mergeable.map((name) => ({ value: name, label: name }))}
            data-testid="git-pane-merge-select"
          />
          <Button
            size="small"
            loading={branches.merging}
            disabled={branches.mergeRef === null || status.forcePush !== null}
            onClick={() => void branches.mergeBranch()}
            data-testid="git-pane-merge-button"
          >
            {t('workbench.settings.gitPane.git.branch.mergeButton')}
          </Button>
        </CardLine>
      )}
      {branches.error !== null && (
        <div style={{ marginTop: 6, fontSize: 12, color: token.colorError }} data-testid="git-pane-branch-error">
          {branches.error}
        </div>
      )}
      <SwitchDirtyModal branches={branches} />
    </OpenCard>
  );
};

export default BranchCard;
