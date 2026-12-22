/**
 * One of the page's lists, a line a token, in the Administration table
 * (`AdminTable`): what it is, the user it is bound to, whether it is
 * connected, when it was last used, and what can be done to it — the
 * same columns at the same widths on every list, a sign-in's as a
 * device's, and each but the last sorts and filters. A press anywhere
 * on a row opens that line under it, and a press again closes it, as a
 * Users row does.
 */

import type React from 'react';
import { useLocale } from '@openheaders/ui/context/LocaleContext';
import AdminTable, { type AdminRowAttributes } from '../AdminTable';
import type { AdminColumn } from '../admin-columns';
import { compareNames } from '../compare-names';
import type { ColumnFilter } from '../list-filter';
import DeviceActions from './DeviceActions';
import DeviceCell from './DeviceCell';
import DeviceLastUsed from './DeviceLastUsed';
import DeviceStatus from './DeviceStatus';
import DeviceUser from './DeviceUser';
import OpenDevice from './OpenDevice';
import type { DeviceEntry } from './device-entry';
import { compareDevice, compareLastUsed, compareState } from './devices-view';

const entryKey = (entry: DeviceEntry): string => entry.id;
const renderOpen = (entry: DeviceEntry): React.ReactNode => <OpenDevice entry={entry} />;

const DevicesTable: React.FC<{
  entries: readonly DeviceEntry[];
  /** The line that is open, if one is: one at a time. */
  openId: string | null;
  onToggle: (id: string) => void;
  /** The token a rotation is being made for, if one is. */
  rotatingId: string | null;
  onRotate: (entry: DeviceEntry) => void;
  onRevoke: (entry: DeviceEntry) => void;
  filterOf: (column: string) => ColumnFilter | undefined;
  /** What the list says when a search or a filter leaves it no line. */
  empty: React.ReactNode;
  /** Given while the list holds no line at all: what it says then. */
  none?: React.ReactNode;
}> = ({ entries, openId, onToggle, rotatingId, onRotate, onRevoke, filterOf, empty, none }) => {
  const { t, locale } = useLocale();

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
      sorter: (a, b) => compareDevice(a, b, t, locale),
      filter: filterOf('entry'),
      render: (entry) => <DeviceCell entry={entry} />,
    },
    {
      key: 'user',
      title: t('workbench.serverAdmin.users.columnUser'),
      width: 150,
      sorter: (a, b) => compareNames(a.userName, b.userName, locale),
      filter: filterOf('user'),
      render: (entry) => <DeviceUser entry={entry} />,
    },
    {
      key: 'state',
      title: t('workbench.serverAdmin.devices.columnStatus'),
      width: 136,
      sorter: compareState,
      filter: filterOf('state'),
      render: (entry) => <DeviceStatus entry={entry} />,
    },
    {
      key: 'lastUsed',
      title: t('workbench.serverAdmin.devices.columnLastUsed'),
      width: 128,
      sorter: compareLastUsed,
      filter: filterOf('lastUsed'),
      render: (entry) => <DeviceLastUsed entry={entry} />,
    },
    {
      key: 'actions',
      title: '',
      width: 180,
      yields: true,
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
      empty={empty}
      none={none}
    />
  );
};

export default DevicesTable;
