/**
 * One of the page's two lists as a table, a line a token: who or what
 * it is, the user a device is bound to, whether it is connected, when it
 * was last used, and what can be done to it. The columns keep their
 * widths so the two lists stand in line.
 */

import { ConfigProvider, Table } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import DeviceActions from './DeviceActions';
import DeviceCell from './DeviceCell';
import DeviceLastUsed from './DeviceLastUsed';
import DeviceStatus from './DeviceStatus';
import DeviceUser from './DeviceUser';
import type { DeviceEntry, DeviceGroup } from './device-entry';
import { compareLastUsed } from './devices-view';

type RowProps = React.HTMLAttributes<HTMLElement> & { 'data-testid': string };

// The head carries no band and no dividers, as the Users table's.
const TABLE_LOOK = {
  components: { Table: { headerBg: 'transparent', headerSplitColor: 'transparent' } },
};

function rowProps(entry: DeviceEntry): RowProps {
  return { 'data-testid': `server-admin-device-row-${entry.id}` };
}

const DevicesTable: React.FC<{
  group: DeviceGroup;
  entries: readonly DeviceEntry[];
  /** The token a rotation is being made for, if one is. */
  rotatingId: string | null;
  onRotate: (entry: DeviceEntry) => void;
  onRevoke: (entry: DeviceEntry) => void;
}> = ({ group, entries, rotatingId, onRotate, onRevoke }) => {
  const t = useT();
  const heading = (text: string): React.ReactNode => <span style={{ fontWeight: 500 }}>{text}</span>;
  const user = heading(t('workbench.serverAdmin.users.columnUser'));

  const columns: ColumnsType<DeviceEntry> = [
    {
      key: 'entry',
      title: group === 'session' ? user : heading(t('workbench.serverAdmin.devices.columnDevice')),
      render: (_, entry) => <DeviceCell entry={entry} />,
    },
  ];
  if (group === 'device') {
    columns.push({ key: 'user', title: user, width: 150, render: (_, entry) => <DeviceUser entry={entry} /> });
  }
  columns.push(
    {
      key: 'state',
      title: heading(t('workbench.serverAdmin.devices.columnStatus')),
      width: 136,
      render: (_, entry) => <DeviceStatus entry={entry} />,
    },
    {
      key: 'lastUsed',
      title: heading(t('workbench.serverAdmin.devices.columnLastUsed')),
      width: 120,
      sorter: compareLastUsed,
      sortDirections: ['ascend', 'descend'],
      render: (_, entry) => <DeviceLastUsed entry={entry} />,
    },
    {
      key: 'actions',
      title: '',
      width: 180,
      align: 'right',
      render: (_, entry) => (
        <DeviceActions entry={entry} rotating={rotatingId === entry.id} onRotate={onRotate} onRevoke={onRevoke} />
      ),
    },
  );

  return (
    <ConfigProvider theme={TABLE_LOOK}>
      <Table<DeviceEntry>
        size="middle"
        rowKey="id"
        tableLayout="fixed"
        pagination={false}
        dataSource={[...entries]}
        columns={columns}
        onRow={rowProps}
      />
    </ConfigProvider>
  );
};

export default DevicesTable;
