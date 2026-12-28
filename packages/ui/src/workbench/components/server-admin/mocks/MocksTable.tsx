/**
 * The mocks that run on the server in the Administration table
 * (`AdminTable`), one line a mock and every fact a column: the mock, the
 * workspace it belongs to, the address it answers at, whose values it
 * answers with, when it was started, the calls it took since, and Stop
 * at the line's end. Each column but the last sorts; the workspace, the
 * person and the start filter. A line says everything it has, so none
 * opens.
 */

import { theme } from 'antd';
import type React from 'react';
import { getNumberFormat } from '@openheaders/i18n';
import { useLocale } from '@openheaders/ui/context/LocaleContext';
import { formatAgo } from '../../../../shared/awareness/format-ago';
import AdminTable, { type AdminRowAttributes } from '../AdminTable';
import type { AdminColumn } from '../admin-columns';
import type { ColumnFilter } from '../list-filter';
import { formatDayTime } from '../section-chrome';
import WorkspaceLabel from '../WorkspaceLabel';
import MockAddressCell from './MockAddressCell';
import MockStop from './MockStop';
import MockValuesBy from './MockValuesBy';
import { lineIdOf, type MockLine } from './mock-line';
import {
  compareAddress,
  compareCalls,
  compareMock,
  compareStarted,
  compareValuesBy,
  compareWorkspace,
} from './mocks-view';

/** A row's height with its divider: one line of text and the avatar beside a name. */
const MOCK_ROW_PX = 37;

const ONE_LINE: React.CSSProperties = {
  minWidth: 0,
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
};

const nothingOpens = (): React.ReactNode => null;

function rowProps(line: MockLine): AdminRowAttributes {
  return { className: 'oh-admin-row', 'data-testid': `server-admin-mock-row-${lineIdOf(line)}` };
}

const MocksTable: React.FC<{
  lines: readonly MockLine[];
  /** The line a stop is being made for, if one is. */
  stoppingId: string | null;
  onStop: (line: MockLine) => void;
  filterOf: (column: string) => ColumnFilter | undefined;
  /** What the list says when a search or a filter leaves it no line. */
  empty: React.ReactNode;
  /** Given while no mock runs at all: what the list says then. */
  none?: React.ReactNode;
}> = ({ lines, stoppingId, onStop, filterOf, empty, none }) => {
  const { t, locale } = useLocale();
  const { token } = theme.useToken();
  const now = Date.now();

  const columns: AdminColumn<MockLine>[] = [
    {
      key: 'mock',
      title: t('workbench.serverAdmin.mocks.columnMock'),
      width: 150,
      sorter: (a, b) => compareMock(a, b, locale),
      render: (line) => (
        <span title={line.mock.name} style={{ ...ONE_LINE, fontWeight: 500, color: token.colorText }}>
          {line.mock.name}
        </span>
      ),
    },
    {
      key: 'workspace',
      title: t('workbench.serverAdmin.audit.colWorkspace'),
      width: 130,
      sorter: (a, b) => compareWorkspace(a, b, locale),
      filter: filterOf('workspace'),
      render: (line) => <WorkspaceLabel workspace={line.workspace} size={14} />,
    },
    {
      key: 'address',
      title: t('workbench.serverAdmin.mocks.columnAddress'),
      sorter: (a, b) => compareAddress(a, b, locale),
      render: (line) => <MockAddressCell line={line} />,
    },
    {
      key: 'valuesBy',
      title: t('workbench.serverAdmin.mocks.columnValues'),
      width: 150,
      sorter: (a, b) => compareValuesBy(a, b, t, locale),
      filter: filterOf('valuesBy'),
      render: (line) => <MockValuesBy line={line} />,
    },
    {
      key: 'started',
      title: t('workbench.serverAdmin.mocks.columnStarted'),
      width: 100,
      sorter: compareStarted,
      filter: filterOf('started'),
      render: (line) => (
        <span title={formatDayTime(locale, line.mock.startedAt)} style={{ color: token.colorTextSecondary }}>
          {formatAgo(now - line.mock.startedAt, locale)}
        </span>
      ),
    },
    {
      key: 'calls',
      title: t('workbench.serverAdmin.mocks.columnCalls'),
      width: 80,
      sorter: compareCalls,
      render: (line) => <span>{getNumberFormat(locale).format(line.mock.calls)}</span>,
    },
    {
      key: 'actions',
      title: '',
      width: 84,
      yields: true,
      align: 'right',
      render: (line) => <MockStop line={line} stopping={stoppingId === lineIdOf(line)} onStop={onStop} />,
    },
  ];

  return (
    <AdminTable<MockLine>
      rows={lines}
      rowKey={lineIdOf}
      columns={columns}
      onRow={rowProps}
      openKey={null}
      renderOpen={nothingOpens}
      empty={empty}
      none={none}
      rowPx={MOCK_ROW_PX}
    />
  );
};

export default MocksTable;
