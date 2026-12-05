/**
 * PublicShareSection — the public link of one workspace, inside the
 * Members window (the access-foundation plan §8 F5b).
 *
 * Rendered only for an OWNER on a `public`-visibility workspace where
 * the host registers the share plane. The server is the single truth:
 * the section re-reads status after every mutation, and the review
 * modal (the decision-d moment) fronts both the first share and every
 * re-share. Wording law: "Share publicly", never "Publish".
 */

import type { WorkspacePublicShareApi } from '@openheaders/core/capabilities';
import { App as AntApp, Button, Popconfirm, Space, Spin, Typography, theme } from 'antd';
import type React from 'react';
import { useCallback, useEffect, useState } from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import PublicShareReviewModal from './PublicShareReviewModal';

const { Text } = Typography;

interface PublicShareSectionProps {
  api: WorkspacePublicShareApi;
  workspaceId: string;
  workspaceName: string;
}

interface PublicShareState {
  loading: boolean;
  error: string | null;
  enabled: boolean;
  publishedAt: string | null;
  path: string | null;
}

const PUBLIC_SHARE_EMPTY: PublicShareState = {
  loading: true,
  error: null,
  enabled: false,
  publishedAt: null,
  path: null,
};

const PublicShareSection: React.FC<PublicShareSectionProps> = ({ api, workspaceId, workspaceName }) => {
  const t = useT();
  const { token } = theme.useToken();
  const { message } = AntApp.useApp();
  const [state, setState] = useState<PublicShareState>(PUBLIC_SHARE_EMPTY);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setState((prev) => ({ ...prev, loading: true }));
    const result = await api.status(workspaceId).catch(() => null);
    if (!result || !result.ok) {
      setState({ ...PUBLIC_SHARE_EMPTY, loading: false, error: result?.error ?? t('workbench.workspace.publicShare.loadFailed') });
      return;
    }
    setState({
      loading: false,
      error: null,
      enabled: result.enabled === true,
      publishedAt: result.publishedAt ?? null,
      path: result.path ?? null,
    });
  }, [api, workspaceId, t]);

  useEffect(() => {
    setState(PUBLIC_SHARE_EMPTY);
    void load();
  }, [load]);

  const stopSharing = useCallback(async () => {
    setBusy(true);
    try {
      const result = await api.unpublish(workspaceId).catch(() => null);
      if (!result || !result.ok) {
        message.error(result?.error ?? t('workbench.workspace.members.updateFailed'));
        return;
      }
      message.success(t('workbench.workspace.publicShare.stoppedToast'));
      await load();
    } finally {
      setBusy(false);
    }
  }, [api, workspaceId, load, message, t]);

  const isShared = state.publishedAt !== null;
  const url = state.path !== null ? `${window.location.origin}${state.path}` : null;

  const renderBody = (): React.ReactNode => {
    if (state.loading) return <Spin size="small" />;
    if (state.error !== null) return <Text type="danger">{state.error}</Text>;
    if (!state.enabled) {
      return (
        <Text type="secondary" style={{ fontSize: 12 }} data-testid="public-share-disabled-hint">
          {t('workbench.workspace.publicShare.disabledHint')}
        </Text>
      );
    }
    return (
      <>
        {isShared && url !== null ? (
          <>
            <Text type="secondary" style={{ fontSize: 12, display: 'block' }}>
              {t('workbench.workspace.publicShare.sharedAt', {
                when: new Date(state.publishedAt ?? '').toLocaleString(),
              })}
            </Text>
            <Text
              style={{ fontFamily: token.fontFamilyCode, fontSize: 12, display: 'block' }}
              data-testid="public-share-url"
              copyable={{
                text: url,
                tooltips: [t('workbench.workspace.publicShare.copyLink'), t('workbench.workspace.publicShare.copiedToast')],
              }}
            >
              {url}
            </Text>
            <Space style={{ marginTop: 6 }}>
              <Button size="small" disabled={busy} data-testid="public-share-update" onClick={() => setReviewOpen(true)}>
                {t('workbench.workspace.publicShare.updateButton')}
              </Button>
              <Popconfirm
                title={t('workbench.workspace.publicShare.stopConfirm')}
                okText={t('workbench.workspace.publicShare.stopOk')}
                okButtonProps={{ danger: true }}
                onConfirm={() => void stopSharing()}
              >
                <Button size="small" danger disabled={busy} data-testid="public-share-stop">
                  {t('workbench.workspace.publicShare.stopButton')}
                </Button>
              </Popconfirm>
            </Space>
          </>
        ) : (
          <>
            <Text type="secondary" style={{ fontSize: 12, display: 'block' }}>
              {t('workbench.workspace.publicShare.notShared')}
            </Text>
            <Button
              size="small"
              type="primary"
              disabled={busy}
              style={{ marginTop: 6 }}
              data-testid="public-share-open-review"
              onClick={() => setReviewOpen(true)}
            >
              {t('workbench.workspace.publicShare.shareButton')}
            </Button>
          </>
        )}
      </>
    );
  };

  return (
    <div
      data-testid="workspace-public-share"
      style={{
        border: `1px solid ${token.colorBorderSecondary}`,
        borderRadius: token.borderRadius,
        padding: '8px 12px',
        marginBottom: 12,
      }}
    >
      <Text strong style={{ fontSize: 13, display: 'block', marginBottom: 4 }}>
        {t('workbench.workspace.publicShare.heading')}
      </Text>
      {renderBody()}
      <PublicShareReviewModal
        open={reviewOpen}
        workspaceId={workspaceId}
        workspaceName={workspaceName}
        isUpdate={isShared}
        api={api}
        onClose={() => setReviewOpen(false)}
        onShared={() => void load()}
      />
    </div>
  );
};

export default PublicShareSection;
