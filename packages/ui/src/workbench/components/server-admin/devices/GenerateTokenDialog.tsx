/**
 * The dialog that makes a token: a label, the user it binds to, and one
 * sentence of what Generate does. The user field appears once the
 * directory has active users. It closes on a token that was made — the
 * secret's own dialog follows — and stays on one that was refused.
 */

import { Button, Form, Input, Modal, Select, theme } from 'antd';
import { useState } from 'react';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import type { BindableUser } from '../../../settings/components/backend-tokens/use-token-ledger';

interface GenerateValues {
  label: string;
  userId?: string;
}

const FIELD = { marginBottom: 12 };

const GenerateTokenDialog: React.FC<{
  open: boolean;
  bindableUsers: readonly BindableUser[];
  /** Makes the token; answers whether it was made. */
  onGenerate: (input: { label?: string; userId?: string }) => Promise<boolean>;
  onUsersOpen: () => void;
  onClose: () => void;
}> = ({ open, bindableUsers, onGenerate, onUsersOpen, onClose }) => {
  const t = useT();
  const { token } = theme.useToken();
  const [form] = Form.useForm<GenerateValues>();
  const [generating, setGenerating] = useState(false);

  function close(): void {
    form.resetFields();
    onClose();
  }

  async function handleFinish(values: GenerateValues): Promise<void> {
    setGenerating(true);
    try {
      const made = await onGenerate({ label: values.label?.trim() || undefined, userId: values.userId || undefined });
      if (made) close();
    } finally {
      setGenerating(false);
    }
  }

  return (
    <Modal
      open={open}
      title={t('workbench.settings.backendTokens.generate')}
      width={460}
      onCancel={close}
      footer={[
        <Button key="cancel" onClick={close} disabled={generating}>
          {t('workbench.serverAdmin.cancel')}
        </Button>,
        <Button
          key="generate"
          type="primary"
          loading={generating}
          onClick={() => form.submit()}
          data-testid="server-admin-generate-submit"
        >
          {t('workbench.settings.backendTokens.generate')}
        </Button>,
      ]}
    >
      <div style={{ fontSize: 12, color: token.colorTextTertiary, margin: '4px 0 12px' }}>
        {t('workbench.serverAdmin.devices.generateSays')}
      </div>
      <Form form={form} layout="vertical" onFinish={handleFinish} initialValues={{ label: '' }}>
        <Form.Item name="label" style={FIELD}>
          <Input
            placeholder={t('workbench.settings.backendTokens.labelPlaceholder')}
            maxLength={64}
            data-testid="server-admin-generate-label"
          />
        </Form.Item>
        {bindableUsers.length > 0 && (
          <Form.Item name="userId" style={FIELD}>
            <Select
              placeholder={t('workbench.settings.backendTokens.bindUserPlaceholder')}
              allowClear
              showSearch
              optionFilterProp="label"
              options={bindableUsers.map((user) => ({ value: user.userId, label: user.displayName }))}
              onOpenChange={(opened) => {
                if (opened) onUsersOpen();
              }}
              data-testid="server-admin-generate-user"
            />
          </Form.Item>
        )}
      </Form>
    </Modal>
  );
};

export default GenerateTokenDialog;
