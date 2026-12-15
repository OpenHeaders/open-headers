/**
 * The two fields a new token and a pairing both open on: who it is for,
 * with one sentence of what that pick lets the device do, and the name
 * the list will show it by. The first is asked only where the server
 * has a directory to pick from.
 */

import { Form, type FormInstance, Input, Select, theme } from 'antd';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { type DeviceOwners, hasOwners, NOBODY, ownerNameOf } from './device-owner';

export interface NewDeviceValues {
  owner?: string;
  name: string;
}

const FIELD = { marginBottom: 14 };

const NewDeviceFields: React.FC<{
  form: FormInstance<NewDeviceValues>;
  owners: DeviceOwners;
  namePlaceholder: string;
  testId: string;
}> = ({ form, owners, namePlaceholder, testId }) => {
  const t = useT();
  const { token } = theme.useToken();
  const owner = Form.useWatch('owner', form);
  const ownerName = ownerNameOf(owners, owner);
  const says =
    owner === NOBODY
      ? t('workbench.serverAdmin.devices.new.ownerSaysNobody')
      : ownerName !== null
        ? t('workbench.serverAdmin.devices.new.ownerSaysUser', { name: ownerName })
        : null;

  return (
    <>
      {hasOwners(owners) && (
        <Form.Item
          name="owner"
          label={t('workbench.serverAdmin.devices.new.ownerLabel')}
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
          <Select
            placeholder={t('workbench.serverAdmin.devices.new.ownerPlaceholder')}
            showSearch
            optionFilterProp="label"
            options={[
              ...(owners.people.length > 0
                ? [
                    {
                      label: t('workbench.serverAdmin.devices.new.ownerPeople'),
                      options: owners.people.map((option) => ({ value: option.userId, label: option.name })),
                    },
                  ]
                : []),
              ...(owners.services.length > 0
                ? [
                    {
                      label: t('workbench.serverAdmin.devices.new.ownerServices'),
                      options: owners.services.map((option) => ({ value: option.userId, label: option.name })),
                    },
                  ]
                : []),
              {
                label: t('workbench.serverAdmin.devices.new.ownerNobodyGroup'),
                options: [{ value: NOBODY, label: t('workbench.serverAdmin.devices.new.ownerNobody') }],
              },
            ]}
            data-testid={`${testId}-owner`}
          />
        </Form.Item>
      )}
      <Form.Item
        name="name"
        label={t('workbench.serverAdmin.devices.new.nameLabel')}
        rules={[{ required: true, whitespace: true, message: t('workbench.serverAdmin.devices.new.nameRequired') }]}
        extra={t('workbench.serverAdmin.devices.new.nameHint')}
        style={FIELD}
      >
        <Input placeholder={namePlaceholder} maxLength={64} data-testid={`${testId}-name`} />
      </Form.Item>
    </>
  );
};

export default NewDeviceFields;
