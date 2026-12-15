/**
 * What a dialog is making, said once the form is behind it: the kind's
 * mark, the name, one line of what it is and who it is for, and the
 * workspace and role its user gives it.
 */

import { theme } from 'antd';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { type DeviceKind, KIND_NAMES } from './device-kind';
import { type DeviceOwners, NOBODY, ownerOf } from './device-owner';
import KindMark from './KindMark';
import { AccessTag } from './OwnerLine';

export interface NewDevice {
  kind: DeviceKind;
  name: string;
  /** The picked value of "Who is it for?"; none where the server asked nothing. */
  owner: string | undefined;
}

const DeviceSummary: React.FC<{ device: NewDevice; owners: DeviceOwners }> = ({ device, owners }) => {
  const t = useT();
  const { token } = theme.useToken();
  const kind = t(KIND_NAMES[device.kind]);
  const owner = ownerOf(owners, device.owner);
  const says =
    device.owner === NOBODY
      ? t('workbench.serverAdmin.devices.summary.forNobody', { kind })
      : owner !== null
        ? t('workbench.serverAdmin.devices.summary.forUser', { kind, name: owner.name })
        : kind;
  return (
    <div
      style={{ display: 'flex', alignItems: 'center', gap: 10, margin: '4px 0 16px' }}
      data-testid="server-admin-new-device"
    >
      <KindMark kind={device.kind} />
      <div style={{ minWidth: 0, flex: 1 }}>
        <div style={{ fontWeight: 600, lineHeight: '20px', color: token.colorText }}>{device.name}</div>
        <div style={{ fontSize: 12, lineHeight: '18px', color: token.colorTextSecondary }}>{says}</div>
      </div>
      {owner !== null && <AccessTag access={owner.access} />}
    </div>
  );
};

export default DeviceSummary;
