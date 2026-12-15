/**
 * The dialog that pairs a device, in the order the work goes: what is
 * being connected, who it is for and its name; then the steps to do on
 * it while its code waits; then how it ended — on the line the list now
 * holds for it. The code is asked for only once the first part is
 * filled, so a pairing always carries its user and its name. A waiting
 * code is not lost to a stray press: only the dialog's own buttons
 * close it.
 */

import { Alert, Button, Form, Modal, theme } from 'antd';
import { useEffect, useState } from 'react';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import DeviceSummary, { type NewDevice } from './DeviceSummary';
import DialogOutcome from './DialogOutcome';
import type { DeviceEntry } from './device-entry';
import { type DeviceOwners, userIdOf } from './device-owner';
import NewDeviceFields, { type NewDeviceValues } from './NewDeviceFields';
import NewDeviceRow from './NewDeviceRow';
import PairingSteps from './PairingSteps';
import { usePairing } from './use-pairing';

export const NEW_DEVICE_DIALOG_WIDTH = 660;

const PairDeviceDialog: React.FC<{
  open: boolean;
  owners: DeviceOwners;
  /** The page's lines: the dialog ends on the one it added. */
  entries: readonly DeviceEntry[] | null;
  /** A device was just added to the list, so the list is read again. */
  onPaired: () => void;
  onClose: () => void;
}> = ({ open, owners, entries, onPaired, onClose }) => {
  const t = useT();
  const { token } = theme.useToken();
  const [form] = Form.useForm<NewDeviceValues>();
  const { state, now, start, end } = usePairing();
  const [device, setDevice] = useState<NewDevice | null>(null);

  const paired = state.status === 'paired';
  // biome-ignore lint/correctness/useExhaustiveDependencies: the list is read again once, at the moment the device is paired
  useEffect(() => {
    if (paired) onPaired();
  }, [paired]);

  function close(): void {
    end();
    setDevice(null);
    form.resetFields();
    onClose();
  }

  function begin(next: NewDevice): void {
    void start({ deviceLabel: next.name, userId: userIdOf(next.owner) });
  }

  function handleFinish(values: NewDeviceValues): void {
    if (values.kind === undefined) return;
    const next = { kind: values.kind, name: values.name.trim(), owner: values.owner };
    setDevice(next);
    begin(next);
  }

  const cancel = (
    <Button key="cancel" onClick={close}>
      {t('workbench.serverAdmin.cancel')}
    </Button>
  );
  /** A code for the same device again: after one ran out, or after the server gave none. */
  const again = (label: string) => (
    <Button
      key="again"
      type="primary"
      onClick={() => device !== null && begin(device)}
      data-testid="server-admin-pair-again"
    >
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
  const added = state.status === 'paired' ? (entries?.find((entry) => entry.id === state.tokenId) ?? null) : null;

  return (
    <Modal
      open={open}
      title={t('workbench.settings.backendTokens.pairDevice')}
      width={NEW_DEVICE_DIALOG_WIDTH}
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
            <NewDeviceFields form={form} flow="pair" owners={owners} testId="server-admin-pair" />
          </Form>
        </>
      )}
      {state.status === 'waiting' && device !== null && (
        <>
          <DeviceSummary device={device} owners={owners} />
          <PairingSteps pairing={state.pairing} now={now} />
        </>
      )}
      {state.status === 'paired' && device !== null && (
        <DialogOutcome
          tone="success"
          kind={device.kind}
          title={t('workbench.serverAdmin.devices.pair.pairedTitle', { name: device.name })}
          says={t('workbench.serverAdmin.devices.pair.pairedSays')}
          testId="server-admin-pair-paired"
        >
          {added !== null && <NewDeviceRow entry={added} />}
        </DialogOutcome>
      )}
      {state.status === 'expired' && device !== null && (
        <DialogOutcome
          tone="warning"
          kind={device.kind}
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
