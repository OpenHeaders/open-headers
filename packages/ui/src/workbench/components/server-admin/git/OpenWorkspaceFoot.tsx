/**
 * The foot of an open workspace: the folder it is bound to, said whole,
 * and the git found beside it, with the one gesture that lets the
 * folder go at the far end.
 */

import { Button, Popconfirm, theme } from 'antd';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import type { GitSeat } from '../../git/gestures/seat';
import { useBinding } from '../../git/gestures/use-binding';
import { CONFIRM_LOOK } from '../OpenCard';
import type { GitFolder } from './git-row';

const OpenWorkspaceFoot: React.FC<{ seat: GitSeat; folder: GitFolder }> = ({ seat, folder }) => {
  const t = useT();
  const { token } = theme.useToken();
  const binding = useBinding(seat);
  const git = folder.status?.git;
  const facts = [
    folder.rootDir,
    ...(git?.available ? [t('workbench.settings.gitPane.git.available', { version: git.version })] : []),
  ];

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, minHeight: 24, marginTop: 10, padding: '0 2px' }}>
      <span
        title={folder.rootDir}
        style={{
          flex: 1,
          minWidth: 0,
          fontSize: 12,
          color: token.colorTextTertiary,
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
        }}
        data-testid="git-pane-git-available"
      >
        {facts.join(' · ')}
      </span>
      <Popconfirm
        title={t('workbench.settings.gitPane.unbindConfirm.title')}
        description={t('workbench.settings.gitPane.unbindConfirm.body')}
        okText={t('workbench.settings.gitPane.unbindConfirm.ok')}
        okButtonProps={{ danger: true }}
        styles={CONFIRM_LOOK}
        placement="topRight"
        onConfirm={() => void binding.unbind()}
      >
        <Button danger size="small" data-testid="git-pane-unbind-button">
          {t('workbench.settings.gitPane.unbindButton')}
        </Button>
      </Popconfirm>
    </div>
  );
};

export default OpenWorkspaceFoot;
