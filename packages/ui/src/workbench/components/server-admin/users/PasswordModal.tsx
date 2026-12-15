import { Button, Input, Modal, Typography } from 'antd';
import { useState } from 'react';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import type { DirectoryUser } from '../use-server-directory';

/**
 * Set / reset / remove a directory user's local-login password. The
 * password is sent once over the admin plane and hashed daemon-side;
 * removing it only blocks NEW password logins — live sessions are
 * revoked from the tokens section like any other.
 */
const PasswordModal: React.FC<{
  user: DirectoryUser;
  onClose: () => void;
  onSetPassword: (userId: string, password: string | null) => Promise<void>;
}> = ({ user, onClose, onSetPassword }) => {
  const t = useT();
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  async function apply(next: string | null): Promise<void> {
    setBusy(true);
    try {
      await onSetPassword(user.userId, next);
      onClose();
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      open
      title={
        user.hasPassword
          ? t('workbench.serverAdmin.password.resetTitle', { name: user.displayName })
          : t('workbench.serverAdmin.password.setTitle', { name: user.displayName })
      }
      onCancel={onClose}
      footer={[
        <Button key="cancel" onClick={onClose} disabled={busy}>
          {t('workbench.serverAdmin.cancel')}
        </Button>,
        <Button
          key="save"
          type="primary"
          disabled={password.length < 8}
          loading={busy}
          onClick={() => void apply(password)}
          data-testid="server-admin-password-save"
        >
          {user.hasPassword ? t('workbench.serverAdmin.password.resetCta') : t('workbench.serverAdmin.password.setCta')}
        </Button>,
      ]}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <Typography.Text type="secondary" style={{ fontSize: 12 }}>
          {t('workbench.serverAdmin.password.explainer')}
        </Typography.Text>
        <Input.Password
          autoFocus
          placeholder={t('workbench.serverAdmin.password.placeholder')}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          onPressEnter={() => {
            if (password.length >= 8 && !busy) void apply(password);
          }}
          disabled={busy}
          data-testid="server-admin-password-input"
        />
        {user.hasPassword && (
          <Button danger size="small" style={{ alignSelf: 'flex-start' }} disabled={busy} onClick={() => void apply(null)}>
            {t('workbench.serverAdmin.password.removeCta')}
          </Button>
        )}
      </div>
    </Modal>
  );
};

export default PasswordModal;
