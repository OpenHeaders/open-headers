/**
 * What the Changes card says while the remote's history was rewritten
 * under the workspace: Pull and Push wait, and the three answers stand
 * here — abandon the local work, rescue it to a branch, or apply it again.
 */

import { Alert, Button, Popconfirm, theme } from 'antd';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import type { ForcePushGesture } from '../../git/gestures/use-force-push';
import { shortSha } from '../../panels/git/short-sha';
import { CONFIRM_LOOK } from '../OpenCard';

const ForcePushNotice: React.FC<{ lastSyncedSha: string; gesture: ForcePushGesture }> = ({
  lastSyncedSha,
  gesture,
}) => {
  const t = useT();
  const { token } = theme.useToken();
  const { resolving, error, resolve } = gesture;
  return (
    <Alert
      type="error"
      showIcon
      style={{ margin: '3px 0 10px' }}
      data-testid="git-pane-force-push-alert"
      title={<span style={{ fontSize: 12 }}>{t('workbench.settings.gitPane.git.forcePush.title')}</span>}
      description={
        <div style={{ fontSize: 11.5 }}>
          <p style={{ margin: '0 0 8px' }}>
            {t('workbench.settings.gitPane.git.forcePush.body', { sha: shortSha(lastSyncedSha) })}
          </p>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <Popconfirm
              title={t('workbench.settings.gitPane.git.forcePush.abandonConfirm.title')}
              description={t('workbench.settings.gitPane.git.forcePush.abandonConfirm.body')}
              okText={t('workbench.settings.gitPane.git.forcePush.abandonConfirm.ok')}
              okButtonProps={{ danger: true }}
              styles={CONFIRM_LOOK}
              onConfirm={() => void resolve('abandon')}
            >
              <Button
                danger
                size="small"
                loading={resolving === 'abandon'}
                disabled={resolving !== null && resolving !== 'abandon'}
                data-testid="git-pane-force-push-abandon"
              >
                {t('workbench.settings.gitPane.git.forcePush.abandon')}
              </Button>
            </Popconfirm>
            <Button
              size="small"
              loading={resolving === 'rescue'}
              disabled={resolving !== null && resolving !== 'rescue'}
              onClick={() => void resolve('rescue')}
              data-testid="git-pane-force-push-rescue"
            >
              {t('workbench.settings.gitPane.git.forcePush.rescue')}
            </Button>
            <Button
              size="small"
              loading={resolving === 'reapply'}
              disabled={resolving !== null && resolving !== 'reapply'}
              onClick={() => void resolve('reapply')}
              data-testid="git-pane-force-push-reapply"
            >
              {t('workbench.settings.gitPane.git.forcePush.reapply')}
            </Button>
          </div>
          {error !== null && <div style={{ marginTop: 6, color: token.colorError }}>{error}</div>}
        </div>
      }
    />
  );
};

export default ForcePushNotice;
