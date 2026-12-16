/**
 * One of the page's lists, a line a token, in the Administration table
 * (`AdminTable`): what it is, the user it is bound to, whether it is
 * connected, when it was last used, and what can be done to it — the
 * same columns at the same widths on every list, a sign-in's as a
 * device's. A press anywhere on a row opens that line under it, and a
 * press again closes it, as a Users row does. A list is at most ten
 * rows tall and scrolls inside, and only the rows in view are drawn,
 * however long the ledger grows; a shorter list is as tall as its rows.
 */

import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import AdminTable, { type AdminColumn, type AdminRowAttributes } from '../AdminTable';
import DeviceActions from './DeviceActions';
import DeviceCell from './DeviceCell';
import DeviceLastUsed from './DeviceLastUsed';
import DeviceStatus from './DeviceStatus';
import DeviceUser from './DeviceUser';
import OpenDevice from './OpenDevice';
import type { DeviceEntry } from './device-entry';
import { compareLastUsed } from './devices-view';

/** A list is never taller than this many rows: a longer one scrolls inside its box, its head standing. */
const ROWS_SHOWN = 10;

const entryKey = (entry: DeviceEntry): string => entry.id;
const renderOpen = (entry: DeviceEntry): React.ReactNode => <OpenDevice entry={entry} />;

const DevicesTable: React.FC<{
  entries: readonly DeviceEntry[];
  /** The line that is open, if one is: one at a time on the whole page. */
  openId: string | null;
  onToggle: (id: string) => void;
  /** The token a rotation is being made for, if one is. */
  rotatingId: string | null;
  onRotate: (entry: DeviceEntry) => void;
  onRevoke: (entry: DeviceEntry) => void;
}> = ({ entries, openId, onToggle, rotatingId, onRotate, onRevoke }) => {
  const t = useT();

  function rowProps(entry: DeviceEntry): AdminRowAttributes {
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

  const columns: AdminColumn<DeviceEntry>[] = [
    {
      key: 'entry',
      title: t('workbench.serverAdmin.devices.columnDevice'),
      render: (entry) => <DeviceCell entry={entry} />,
    },
    {
      key: 'user',
      title: t('workbench.serverAdmin.users.columnUser'),
      width: 150,
      render: (entry) => <DeviceUser entry={entry} />,
    },
    {
      key: 'state',
      title: t('workbench.serverAdmin.devices.columnStatus'),
      width: 136,
      render: (entry) => <DeviceStatus entry={entry} />,
    },
    {
      key: 'lastUsed',
      title: t('workbench.serverAdmin.devices.columnLastUsed'),
      width: 120,
      sorter: compareLastUsed,
      render: (entry) => <DeviceLastUsed entry={entry} />,
    },
    {
      key: 'actions',
      title: '',
      width: 180,
      align: 'right',
      render: (entry) => (
        <DeviceActions entry={entry} rotating={rotatingId === entry.id} onRotate={onRotate} onRevoke={onRevoke} />
      ),
    },
  ];

  return (
    <AdminTable<DeviceEntry>
      rows={entries}
      rowKey={entryKey}
      columns={columns}
      onRow={rowProps}
      openKey={openId !== null && entries.some((entry) => entry.id === openId) ? openId : null}
      renderOpen={renderOpen}
      maxRows={ROWS_SHOWN}
    />
  );
};

export default DevicesTable;
