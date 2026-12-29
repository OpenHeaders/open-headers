/**
 * GitPlaceholderCard — what the top bar's git placeholder opens, on the
 * branch popup's own surface: the Git window's name, one sentence, and
 * the way to a repository from this host. A git host binds a folder in
 * the Version Control window; a host with no git of its own leads to
 * the desktop app with the teaser's actions, and for a server's
 * administrator to Administration › Git first.
 */

import { hasCapability } from '@openheaders/core/capabilities';
import { Button, theme } from 'antd';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { DesktopTeaserActions, openDesktopDownload, TeaserCard } from '@openheaders/ui/shared/desktop-teaser';
import { BranchIcon } from '@openheaders/ui/shared/icons';
import { useServerAdminStatus } from '../../../server-admin/use-server-admin-status';

export interface GitPlaceholderCardProps {
  /** Reveal the Version Control window, whose body is the bind form. */
  onSetUp: () => void;
  onOpenAdministration: () => void;
}

const LocalCard: React.FC<Pick<GitPlaceholderCardProps, 'onSetUp'>> = ({ onSetUp }) => {
  const t = useT();
  return (
    <TeaserCard
      compact
      icon={<BranchIcon />}
      title={t('workbench.toolWindows.git')}
      body={t('workbench.gitBranch.placeholder.local.body')}
    >
      <Button type="primary" size="small" onClick={onSetUp} data-testid="git-branch-placeholder-set-up">
        {t('workbench.gitBranch.placeholder.local.action')}
      </Button>
    </TeaserCard>
  );
};

const ElsewhereCard: React.FC<Pick<GitPlaceholderCardProps, 'onOpenAdministration'>> = ({ onOpenAdministration }) => {
  const t = useT();
  const administrator = useServerAdminStatus() === 'admin';
  if (!administrator) {
    return (
      <TeaserCard
        compact
        icon={<BranchIcon />}
        title={t('workbench.toolWindows.git')}
        body={t('workbench.gitBranch.placeholder.desktop.body')}
      >
        <DesktopTeaserActions feature="git" />
      </TeaserCard>
    );
  }
  return (
    <TeaserCard
      compact
      icon={<BranchIcon />}
      title={t('workbench.toolWindows.git')}
      body={t('workbench.gitBranch.placeholder.server.body')}
    >
      <Button type="primary" onClick={onOpenAdministration} data-testid="git-branch-placeholder-administration">
        {t('workbench.gitBranch.placeholder.server.action')}
      </Button>
      <Button
        type="link"
        size="small"
        onClick={() => openDesktopDownload()}
        style={{ fontSize: 12, padding: 0, height: 'auto' }}
      >
        {t('shared.desktopTeaser.cta')}
      </Button>
    </TeaserCard>
  );
};

const GitPlaceholderCard: React.FC<GitPlaceholderCardProps> = ({ onSetUp, onOpenAdministration }) => {
  const { token } = theme.useToken();
  return (
    <div
      data-testid="git-branch-placeholder-card"
      style={{
        background: token.colorBgElevated,
        borderRadius: token.borderRadiusLG,
        boxShadow: token.boxShadowSecondary,
        padding: '6px 4px',
        width: 380,
      }}
    >
      {hasCapability('workspaceGit') ? (
        <LocalCard onSetUp={onSetUp} />
      ) : (
        <ElsewhereCard onOpenAdministration={onOpenAdministration} />
      )}
    </div>
  );
};

export default GitPlaceholderCard;
