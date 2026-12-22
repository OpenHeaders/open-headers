/**
 * The workspace's public link, for an owner: none while the workspace
 * is not public; then whether a snapshot is shared, when, the link with
 * its copy mark where the host says its address, and the presses that share it, update it and take it
 * down. A share and an update go through the review of what the
 * snapshot holds (`PublicShareReviewModal`). Wording law: "Share
 * publicly", never "Publish".
 */

import type { WorkspacePublicShareApi } from '@openheaders/core/capabilities';
import { App as AntApp, Button, Popconfirm, Spin, Typography, theme } from 'antd';
import { useState } from 'react';
import type React from 'react';
import { useLocale } from '@openheaders/ui/context/LocaleContext';
import PublicShareReviewModal from '../../workspace/PublicShareReviewModal';
import NamedLine from '../NamedLine';
import OpenCard, { CONFIRM_LOOK } from '../OpenCard';
import { formatDayTime } from '../section-chrome';
import { usePublicLink } from './use-public-link';

const PublicLinkCard: React.FC<{
  api: WorkspacePublicShareApi;
  workspaceId: string;
  workspaceName: string;
  /** The workspace is public: only then has it a link. */
  isPublic: boolean;
}> = ({ api, workspaceId, workspaceName, isPublic }) => {
  const { t, locale } = useLocale();
  const { token } = theme.useToken();
  const { message } = AntApp.useApp();
  const link = usePublicLink(api, workspaceId, isPublic);
  const [reviewing, setReviewing] = useState(false);
  const shared = link.sharedAt !== null;

  function body(): React.ReactNode {
    if (!isPublic) {
      return (
        <NamedLine
          name={t('workbench.serverAdmin.access.linkNone')}
          says={t('workbench.serverAdmin.access.linkNoneSays')}
        >
          {null}
        </NamedLine>
      );
    }
    if (!link.read) return <Spin size="small" />;
    if (link.failed) {
      return (
        <div role="alert" style={{ color: token.colorError }}>
          {link.error ?? t('workbench.workspace.publicShare.loadFailed')}
        </div>
      );
    }
    if (!link.served) {
      return (
        <div style={{ fontSize: 12, color: token.colorTextSecondary }} data-testid="public-share-disabled-hint">
          {t('workbench.workspace.publicShare.disabledHint')}
        </div>
      );
    }
    if (!shared) {
      return (
        <NamedLine
          name={t('workbench.serverAdmin.access.linkNotShared')}
          says={t('workbench.workspace.publicShare.notShared')}
        >
          <Button
            size="small"
            type="primary"
            style={{ flex: 'none' }}
            onClick={() => setReviewing(true)}
            data-testid="public-share-open-review"
          >
            {t('workbench.workspace.publicShare.shareButton')}
          </Button>
        </NamedLine>
      );
    }
    return (
      <>
        <NamedLine
          name={t('workbench.serverAdmin.access.linkShared')}
          says={t('workbench.workspace.publicShare.sharedAt', {
            when: formatDayTime(locale, Date.parse(link.sharedAt ?? '')),
          })}
        >
          <span style={{ display: 'inline-flex', flex: 'none', gap: 8 }}>
            <Button
              size="small"
              disabled={link.stopping}
              onClick={() => setReviewing(true)}
              data-testid="public-share-update"
            >
              {t('workbench.workspace.publicShare.updateButton')}
            </Button>
            <Popconfirm
              title={t('workbench.workspace.publicShare.stopConfirm')}
              okText={t('workbench.workspace.publicShare.stopOk')}
              cancelText={t('shared.action.cancel')}
              okButtonProps={{ danger: true }}
              placement="topRight"
              styles={CONFIRM_LOOK}
              onConfirm={() =>
                void link.stop().then((result) => {
                  if (result.ok) message.success(t('workbench.workspace.publicShare.stoppedToast'));
                  else message.error(result.error ?? t('workbench.workspace.members.updateFailed'));
                })
              }
            >
              <Button size="small" danger loading={link.stopping} data-testid="public-share-stop">
                {t('workbench.workspace.publicShare.stopButton')}
              </Button>
            </Popconfirm>
          </span>
        </NamedLine>
        {link.address !== null && (
          <Typography.Text
            style={{ fontFamily: token.fontFamilyCode, fontSize: 12 }}
            copyable={{
              text: link.address,
              tooltips: [
                t('workbench.workspace.publicShare.copyLink'),
                t('workbench.workspace.publicShare.copiedToast'),
              ],
            }}
            data-testid="public-share-url"
          >
            {link.address}
          </Typography.Text>
        )}
      </>
    );
  }

  return (
    <div data-testid="workspace-public-share">
      <OpenCard title={t('workbench.workspace.publicShare.heading')}>{body()}</OpenCard>
      <PublicShareReviewModal
        open={reviewing}
        workspaceId={workspaceId}
        workspaceName={workspaceName}
        isUpdate={shared}
        api={api}
        onClose={() => setReviewing(false)}
        onShared={() => void link.reread()}
      />
    </div>
  );
};

export default PublicLinkCard;
