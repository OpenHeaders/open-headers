/**
 * What a new token and a pairing both open on: what is being connected,
 * who it is for — with one sentence of what that pick lets the device
 * do — and the name the list will show it by. The kind is asked first
 * and the rest waits for it; who it is for is asked only where the
 * server has a directory to pick from.
 */

import { Form, type FormInstance, Input, theme } from 'antd';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { type DeviceFlow, type DeviceKind, nameExample } from './device-kind';
import DeviceKindTiles from './DeviceKindTiles';
import { type DeviceOwners, hasOwners, NOBODY, ownerOf } from './device-owner';
import OwnerPicker from './OwnerPicker';

export interface NewDeviceValues {
  kind?: DeviceKind;
  owner?: string;
  name: string;
}

const FIELD = { marginBottom: 14 };

const NewDeviceFields: React.FC<{
  form: FormInstance<NewDeviceValues>;
  flow: DeviceFlow;
  owners: DeviceOwners;
  testId: string;
}> = ({ form, flow, owners, testId }) => {
  const t = useT();
  const { token } = theme.useToken();
  const kind = Form.useWatch('kind', form);
  const owner = Form.useWatch('owner', form);
  const picked = ownerOf(owners, owner);
  const says =
    owner === NOBODY
      ? t('workbench.serverAdmin.devices.new.ownerSaysNobody')
      : picked !== null
        ? t('workbench.serverAdmin.devices.new.ownerSaysUser', { name: picked.name })
        : null;
  const waits = kind === undefined;
  const kindLabel = t('workbench.serverAdmin.devices.new.kindLabel');
  const ownerLabel = t('workbench.serverAdmin.devices.new.ownerLabel');

  return (
    <>
      <Form.Item
        name="kind"
        label={kindLabel}
        rules={[{ required: true, message: t('workbench.serverAdmin.devices.new.kindRequired') }]}
        style={{ marginBottom: 16 }}
      >
        <DeviceKindTiles flow={flow} label={kindLabel} testId={`${testId}-kind`} />
      </Form.Item>
      <div
        inert={waits}
        style={waits ? { opacity: 0.45 } : undefined}
        data-testid={`${testId}-rest`}
        data-waits={waits}
      >
        {hasOwners(owners) && (
          <Form.Item
            name="owner"
            label={ownerLabel}
            rules={[{ required: true, message: t('workbench.serverAdmin.devices.new.ownerRequired') }]}
            extra={
              says !== null && (
                <span
                  style={{ color: owner === NOBODY ? token.colorWarningText : token.colorTextTertiary }}
                  data-testid={`${testId}-owner-says`}
                >
                  {says}
                </span>
              )
            }
            style={FIELD}
          >
            <OwnerPicker owners={owners} label={ownerLabel} testId={`${testId}-owner`} />
          </Form.Item>
        )}
        <Form.Item
          name="name"
          label={t('workbench.serverAdmin.devices.new.nameLabel')}
          rules={[{ required: true, whitespace: true, message: t('workbench.serverAdmin.devices.new.nameRequired') }]}
          extra={t('workbench.serverAdmin.devices.new.nameHint')}
          style={FIELD}
        >
          <Input placeholder={t(nameExample(kind))} maxLength={64} data-testid={`${testId}-name`} />
        </Form.Item>
      </div>
    </>
  );
};

export default NewDeviceFields;
