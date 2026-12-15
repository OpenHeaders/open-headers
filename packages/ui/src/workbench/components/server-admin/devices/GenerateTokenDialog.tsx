/**
 * The dialog that makes a token, in the order the work goes: who the
 * token is for and its name, then the token itself with the steps that
 * put it to use. It stays on a token that was refused; once a token is
 * shown, only its own button closes the dialog, because the token is
 * not shown again.
 */

import { Button, Form, Modal, theme } from 'antd';
import { useState } from 'react';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { type DeviceOwners, isServiceOwner, NOBODY, userIdOf } from './device-owner';
import MadeTokenSteps, { type MadeToken } from './MadeTokenSteps';
import NewDeviceFields, { type NewDeviceValues } from './NewDeviceFields';

const GenerateTokenDialog: React.FC<{
  open: boolean;
  owners: DeviceOwners;
  /** Makes the token; answers its secret, or null where it was refused. */
  onGenerate: (input: { label: string; userId?: string }) => Promise<string | null>;
  onClose: () => void;
}> = ({ open, owners, onGenerate, onClose }) => {
  const t = useT();
  const { token } = theme.useToken();
  const [form] = Form.useForm<NewDeviceValues>();
  const [generating, setGenerating] = useState(false);
  const [made, setMade] = useState<MadeToken | null>(null);

  function close(): void {
    form.resetFields();
    setMade(null);
    onClose();
  }

  async function handleFinish(values: NewDeviceValues): Promise<void> {
    setGenerating(true);
    try {
      const name = values.name.trim();
      const secret = await onGenerate({ label: name, userId: userIdOf(values.owner) });
      if (secret === null) return;
      setMade({ secret, name, forScript: values.owner === NOBODY || isServiceOwner(owners, values.owner) });
    } finally {
      setGenerating(false);
    }
  }

  const shown = made !== null;

  return (
    <Modal
      open={open}
      title={shown ? t('workbench.settings.backendTokens.secretTitle') : t('workbench.settings.backendTokens.generate')}
      width={480}
      onCancel={close}
      closable={!shown}
      mask={{ closable: !shown }}
      keyboard={!shown}
      footer={
        shown
          ? [
              <Button key="done" type="primary" onClick={close} data-testid="server-admin-generate-saved">
                {t('workbench.settings.backendTokens.secretSaved')}
              </Button>,
            ]
          : [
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
            ]
      }
      destroyOnHidden
    >
      {made === null ? (
        <>
          <div style={{ fontSize: 12, color: token.colorTextTertiary, margin: '4px 0 14px' }}>
            {t('workbench.serverAdmin.devices.generateSays')}
          </div>
          <Form
            form={form}
            layout="vertical"
            requiredMark={false}
            onFinish={handleFinish}
            initialValues={{ name: '' }}
            disabled={generating}
          >
            <NewDeviceFields
              form={form}
              owners={owners}
              namePlaceholder={t('workbench.serverAdmin.devices.generateNamePlaceholder')}
              testId="server-admin-generate"
            />
          </Form>
        </>
      ) : (
        <MadeTokenSteps made={made} />
      )}
    </Modal>
  );
};

export default GenerateTokenDialog;
