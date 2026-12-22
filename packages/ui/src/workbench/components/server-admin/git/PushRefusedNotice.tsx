/**
 * What the Changes card says of a Push that did not land: the remote
 * moved first, the server may not push there — with the way out, the
 * work pushed to a new branch — or the host's own word for anything else.
 */

import { Alert, Button, Input, theme } from 'antd';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import type { RemoteGestures } from '../../git/gestures/use-remote';

const PushRefusedNotice: React.FC<{ remote: RemoteGestures }> = ({ remote }) => {
  const t = useT();
  const { token } = theme.useToken();
  const { pushFailure, branchDraft, setBranchDraft, pushingBranch, pushNewBranch } = remote;
  if (pushFailure === null) return null;
  if (pushFailure.reason === 'rejected') {
    return (
      <div style={{ marginTop: 6, fontSize: 11.5, color: token.colorWarningText }} data-testid="git-pane-push-rejected">
        {t('workbench.settings.gitPane.git.pushRejected')}
      </div>
    );
  }
  if (pushFailure.reason !== 'no-permission') {
    return (
      <div style={{ marginTop: 6, fontSize: 12, color: token.colorError }}>
        {t('workbench.settings.gitPane.git.pushFailed', { detail: pushFailure.detail ?? pushFailure.reason })}
      </div>
    );
  }
  return (
    <Alert
      type="warning"
      showIcon
      style={{ marginTop: 8 }}
      data-testid="git-pane-push-no-permission"
      title={<span style={{ fontSize: 12 }}>{t('workbench.settings.gitPane.git.pushNoPermission.title')}</span>}
      description={
        <div style={{ fontSize: 11.5 }}>
          <p style={{ margin: '0 0 8px' }}>{t('workbench.settings.gitPane.git.pushNoPermission.body')}</p>
          <div style={{ display: 'flex', gap: 8 }}>
            <Input
              size="small"
              value={branchDraft}
              onChange={(event) => setBranchDraft(event.target.value)}
              placeholder={t('workbench.settings.gitPane.git.exportBranchPlaceholder')}
              style={{ fontFamily: token.fontFamilyCode, fontSize: 11.5, maxWidth: 260 }}
              data-testid="git-pane-export-branch-input"
            />
            <Button
              size="small"
              loading={pushingBranch}
              disabled={branchDraft.trim() === ''}
              onClick={() => void pushNewBranch()}
              data-testid="git-pane-export-branch-button"
            >
              {t('workbench.settings.gitPane.git.exportBranchButton')}
            </Button>
          </div>
        </div>
      }
    />
  );
};

export default PushRefusedNotice;
