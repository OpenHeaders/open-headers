/**
 * A made token's secret, shown exactly once. The dialog is deliberately
 * styled so the admin can't dismiss it accidentally; once closed, only
 * the hash remains on disk.
 */

import { App as AntApp, Button, Input, Modal, Typography } from 'antd';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';

export interface MadeSecret {
  /** The raw secret returned when the token was made. */
  secret: string;
  tokenId: string;
  /** Distinguishes a fresh token from a rotation in the dialog copy. */
  rotated: boolean;
}

const TokenSecretModal: React.FC<{ made: MadeSecret | null; onClose: () => void }> = ({ made, onClose }) => {
  const { message } = AntApp.useApp();
  const t = useT();
  const secret = made?.secret ?? '';
  const rotated = made?.rotated ?? false;

  async function copySecret(): Promise<void> {
    try {
      await navigator.clipboard.writeText(secret);
      message.success(t('shared.toast.copiedToClipboard'));
    } catch {
      message.error(t('shared.toast.copyFailed'));
    }
  }

  return (
    <Modal
      open={made !== null}
      title={
        rotated
          ? t('workbench.settings.backendTokens.secretTitleRotated')
          : t('workbench.settings.backendTokens.secretTitle')
      }
      closable={false}
      mask={{ closable: false }}
      keyboard={false}
      onCancel={onClose}
      footer={[
        <Button key="copy" type="default" onClick={copySecret}>
          {t('shared.action.copy')}
        </Button>,
        <Button key="done" type="primary" onClick={onClose} data-testid="backend-tokens-secret-saved">
          {t('workbench.settings.backendTokens.secretSaved')}
        </Button>,
      ]}
      width={520}
    >
      <Typography.Paragraph>
        {rotated
          ? t('workbench.settings.backendTokens.secretBodyRotated')
          : t('workbench.settings.backendTokens.secretBody')}
      </Typography.Paragraph>
      <Input.TextArea
        value={secret}
        readOnly
        autoSize
        style={{ fontFamily: 'monospace', fontSize: 12 }}
        onFocus={(e) => e.currentTarget.select()}
        data-testid="backend-tokens-secret"
      />
    </Modal>
  );
};

export default TokenSecretModal;
