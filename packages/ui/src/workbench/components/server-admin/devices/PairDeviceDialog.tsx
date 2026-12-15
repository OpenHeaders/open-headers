/**
 * The dialog that pairs a device, in the order the work goes: who the
 * device is for and its name, then the steps to do on it while its code
 * waits, then how it ended. The code is asked for only once the first
 * part is filled, so a pairing always carries its user and its name.
 * A waiting code is not lost to a stray press: only the dialog's own
 * buttons close it.
 */

import { CheckCircleFilled, ClockCircleOutlined } from '@ant-design/icons';
import { Alert, Button, Form, Modal, theme } from 'antd';
import { useState } from 'react';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import DialogOutcome from './DialogOutcome';
import { type DeviceOwners, userIdOf } from './device-owner';
import NewDeviceFields, { type NewDeviceValues } from './NewDeviceFields';
import PairingSteps from './PairingSteps';
import { type PairingAsk, usePairing } from './use-pairing';

const PairDeviceDialog: React.FC<{
  open: boolean;
  owners: DeviceOwners;
  onClose: () => void;
}> = ({ open, owners, onClose }) => {
  const t = useT();
  const { token } = theme.useToken();
  const [form] = Form.useForm<NewDeviceValues>();
  const { state, now, start, end } = usePairing();
  const [ask, setAsk] = useState<PairingAsk | null>(null);

  function close(): void {
    end();
    setAsk(null);
    form.resetFields();
    onClose();
  }

  function handleFinish(values: NewDeviceValues): void {
    const next = { deviceLabel: values.name.trim(), userId: userIdOf(values.owner) };
    setAsk(next);
    void start(next);
  }

  const cancel = (
    <Button key="cancel" onClick={close}>
      {t('workbench.serverAdmin.cancel')}
    </Button>
  );
  /** A code for the same device again: after one ran out, or after the server gave none. */
  function startAgain(): void {
    if (ask !== null) void start(ask);
  }
  const again = (label: string) => (
    <Button key="again" type="primary" onClick={startAgain} data-testid="server-admin-pair-again">
      {label}
    </Button>
  );
  const footer =
    state.status === 'idle' || state.status === 'starting'
      ? [
          cancel,
          <Button
            key="start"
            type="primary"
            loading={state.status === 'starting'}
            onClick={() => form.submit()}
            data-testid="server-admin-pair-start"
          >
            {t('workbench.serverAdmin.devices.pair.start')}
          </Button>,
        ]
      : state.status === 'waiting'
        ? [cancel]
        : state.status === 'paired'
          ? [
              <Button key="done" type="primary" onClick={close} data-testid="server-admin-pair-done">
                {t('workbench.settings.backendTokens.pairModal.done')}
              </Button>,
            ]
          : state.status === 'expired'
            ? [cancel, again(t('workbench.serverAdmin.devices.pair.again'))]
            : [cancel, again(t('workbench.settings.backendPane.signInRow.tryAgain'))];

  const settingUp = state.status === 'idle' || state.status === 'starting';

  return (
    <Modal
      open={open}
      title={t('workbench.settings.backendTokens.pairDevice')}
      width={480}
      onCancel={close}
      mask={{ closable: settingUp }}
      keyboard={settingUp}
      footer={footer}
      destroyOnHidden
    >
      {settingUp && (
        <>
          <div style={{ fontSize: 12, color: token.colorTextTertiary, margin: '4px 0 14px' }}>
            {t('workbench.serverAdmin.devices.pair.says')}
          </div>
          <Form
            form={form}
            layout="vertical"
            requiredMark={false}
            onFinish={handleFinish}
            initialValues={{ name: '' }}
            disabled={state.status === 'starting'}
          >
            <NewDeviceFields
              form={form}
              owners={owners}
              namePlaceholder={t('workbench.serverAdmin.devices.pair.namePlaceholder')}
              testId="server-admin-pair"
            />
          </Form>
        </>
      )}
      {state.status === 'waiting' && ask !== null && (
        <PairingSteps pairing={state.pairing} deviceName={ask.deviceLabel} now={now} />
      )}
      {state.status === 'paired' && ask !== null && (
        <DialogOutcome
          tone="success"
          icon={<CheckCircleFilled />}
          title={t('workbench.serverAdmin.devices.pair.pairedTitle', { name: ask.deviceLabel })}
          says={t('workbench.serverAdmin.devices.pair.pairedSays')}
          testId="server-admin-pair-paired"
        />
      )}
      {state.status === 'expired' && (
        <DialogOutcome
          tone="warning"
          icon={<ClockCircleOutlined />}
          title={t('workbench.serverAdmin.devices.pair.expiredTitle')}
          says={t('workbench.serverAdmin.devices.pair.expiredSays')}
          testId="server-admin-pair-expired"
        />
      )}
      {state.status === 'refused' && (
        <Alert
          type="error"
          showIcon
          title={t('workbench.settings.backendTokens.pairModal.startFailed')}
          description={state.message}
        />
      )}
    </Modal>
  );
};

export default PairDeviceDialog;
