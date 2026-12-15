/**
 * The dialog that makes a token, in the order the work goes: what the
 * token connects, who it is for and its name; then the token itself
 * with the steps that put it to use. It stays on a token that was
 * refused; once a token is shown, only its own button closes the
 * dialog, because the token is not shown again.
 */

import { Button, Form, Modal, theme } from 'antd';
import { useState } from 'react';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import DeviceSummary, { type NewDevice } from './DeviceSummary';
import { type DeviceOwners, userIdOf } from './device-owner';
import MadeTokenSteps from './MadeTokenSteps';
import NewDeviceFields, { type NewDeviceValues } from './NewDeviceFields';
import { NEW_DEVICE_DIALOG_WIDTH } from './PairDeviceDialog';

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
  const [made, setMade] = useState<{ device: NewDevice; secret: string } | null>(null);

  function close(): void {
    form.resetFields();
    setMade(null);
    onClose();
  }

  async function handleFinish(values: NewDeviceValues): Promise<void> {
    if (values.kind === undefined) return;
    const device = { kind: values.kind, name: values.name.trim(), owner: values.owner };
    setGenerating(true);
    try {
      const secret = await onGenerate({ label: device.name, userId: userIdOf(device.owner) });
      if (secret !== null) setMade({ device, secret });
    } finally {
      setGenerating(false);
    }
  }

  const shown = made !== null;

  return (
    <Modal
      open={open}
      title={shown ? t('workbench.settings.backendTokens.secretTitle') : t('workbench.settings.backendTokens.generate')}
      width={NEW_DEVICE_DIALOG_WIDTH}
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
            <NewDeviceFields form={form} flow="token" owners={owners} testId="server-admin-generate" />
          </Form>
        </>
      ) : (
        <>
          <DeviceSummary device={made.device} owners={owners} />
          <MadeTokenSteps secret={made.secret} kind={made.device.kind} />
        </>
      )}
    </Modal>
  );
};

export default GenerateTokenDialog;
