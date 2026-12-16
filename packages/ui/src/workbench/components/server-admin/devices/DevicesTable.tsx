/**
 * One of the page's two lists as a table, a line a token: who or what
 * it is, the user a device is bound to, whether it is connected, when it
 * was last used, and what can be done to it. A press anywhere on a row
 * opens that line under it, and a press again closes it, as a Users row
 * does. The columns keep their widths so the lists stand in line. A list
 * is at most ten rows tall and scrolls inside, and only the rows in view
 * are drawn, however long the ledger grows; a shorter list is as tall as
 * its rows.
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
import OpenDevice from './OpenDevice';
import type { DeviceEntry, DeviceGroup } from './device-entry';
import { compareLastUsed } from './devices-view';

type RowProps = React.HTMLAttributes<HTMLElement> & { 'data-testid': string };

/** A list is never taller than this many rows: a longer one scrolls inside its box, its head standing. */
const ROWS_SHOWN = 10;
/** A line's height, a mark and two lines of text with the table's padding: the box is ten of them tall. */
const ROW_HEIGHT = 66;

// The head carries no band and no dividers, as the Users table's.
const TABLE_LOOK = {
  components: { Table: { headerBg: 'transparent', headerSplitColor: 'transparent' } },
};

const DevicesTable: React.FC<{
  group: DeviceGroup;
  entries: readonly DeviceEntry[];
  /** The line that is open, if one is: one at a time on the whole page. */
  openId: string | null;
  onToggle: (id: string) => void;
  /** The token a rotation is being made for, if one is. */
  rotatingId: string | null;
  onRotate: (entry: DeviceEntry) => void;
  onRevoke: (entry: DeviceEntry) => void;
}> = ({ group, entries, openId, onToggle, rotatingId, onRotate, onRevoke }) => {
  const t = useT();

  function rowProps(entry: DeviceEntry): RowProps {
    return {
      className: 'oh-admin-row oh-device-row',
      tabIndex: 0,
      'aria-expanded': entry.id === openId,
      style: { cursor: 'pointer' },
      onClick: () => onToggle(entry.id),
      onKeyDown: (event) => {
        if (event.target !== event.currentTarget) return;
        if (event.key !== 'Enter' && event.key !== ' ') return;
        event.preventDefault();
        onToggle(entry.id);
      },
      'data-testid': `server-admin-device-row-${entry.id}`,
    };
  }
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
        rowHoverable={false}
        pagination={false}
        virtual
        scroll={{ y: ROWS_SHOWN * ROW_HEIGHT }}
        dataSource={[...entries]}
        columns={columns}
        onRow={rowProps}
        expandable={{
          showExpandColumn: false,
          expandedRowKeys: openId !== null && entries.some((entry) => entry.id === openId) ? [openId] : [],
          expandedRowRender: (entry) => <OpenDevice entry={entry} />,
        }}
      />
    </ConfigProvider>
  );
};

export default DevicesTable;
