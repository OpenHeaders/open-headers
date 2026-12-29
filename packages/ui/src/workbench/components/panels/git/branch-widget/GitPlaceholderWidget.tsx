/**
 * GitPlaceholderWidget — the top bar's git mark where the branch widget
 * has no branch to name: on a git host, a workspace with no folder
 * bound; on a host with no git of its own, every workspace. The branch
 * glyph, "Git" and the caret stand in the branch widget's place and at
 * its size, quieter; a press opens `GitPlaceholderCard`. A git host
 * draws nothing until its binding list has been read, so a bound
 * workspace never shows the placeholder first.
 */

import { DownOutlined } from '@ant-design/icons';
import { hasCapability } from '@openheaders/core/capabilities';
import { Button, Dropdown, theme } from 'antd';
import type React from 'react';
import { useState } from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { BranchIcon } from '@openheaders/ui/shared/icons';
import { useWorkspaceGitListRead, useWorkspaceGitSnapshot } from '../../../../stores/git-status-store';
import GitPlaceholderCard, { type GitPlaceholderCardProps } from './GitPlaceholderCard';

export interface GitPlaceholderWidgetProps extends GitPlaceholderCardProps {
  workspaceId: string | null;
}

const GitPlaceholderWidget: React.FC<GitPlaceholderWidgetProps> = ({ workspaceId, onSetUp, onOpenAdministration }) => {
  const { token } = theme.useToken();
  const t = useT();
  const [open, setOpen] = useState(false);
  const listRead = useWorkspaceGitListRead();
  const { bound } = useWorkspaceGitSnapshot(workspaceId);

  if (workspaceId === null) return null;
  if (hasCapability('workspaceGit') && (!listRead || bound)) return null;

  const closing = (act: () => void) => () => {
    setOpen(false);
    act();
  };

  return (
    <Dropdown
      open={open}
      onOpenChange={setOpen}
      trigger={['click']}
      placement="bottomLeft"
      destroyOnHidden
      popupRender={() => (
        <GitPlaceholderCard onSetUp={closing(onSetUp)} onOpenAdministration={closing(onOpenAdministration)} />
      )}
    >
      <Button
        type="text"
        size="small"
        aria-label={t('workbench.toolWindows.git')}
        data-testid="git-branch-placeholder"
        style={{
          padding: '0 8px',
          height: 28,
          display: 'inline-flex',
          alignItems: 'center',
          gap: 6,
          color: token.colorTextSecondary,
        }}
      >
        <BranchIcon style={{ fontSize: 13, color: token.colorTextTertiary }} />
        <span>{t('workbench.gitBranch.placeholder.label')}</span>
        <DownOutlined style={{ fontSize: 10, color: token.colorTextTertiary }} />
      </Button>
    </Dropdown>
  );
};

export default GitPlaceholderWidget;
