/**
 * MockLogFilterBar — the bar over a mock's Log (the mocks plan, ruling
 * 40): a box for a part of the path, then a menu each for the method,
 * the status, when the call came and the headers it carried. The box
 * and the buttons are the timelines' own strip — a small search box, a
 * word with a down arrow — and each menu is the Administration lists'
 * (`ColumnFilterMenu`): what
 * the log holds, each value with how many calls it would list, several
 * picked in one visit, then Clear.
 *
 * A button reads the filter in force: its menu's name while nothing is
 * picked, the one value picked, or its name with how many. A menu the
 * log has nothing to offer for is off. While anything narrows the Log
 * the bar's end says how many calls of the log's are listed.
 *
 * In a pane too narrow for one line the box takes the first and the
 * menus the second (`.oh-mock-log-bar`, the workbench's editor
 * stylesheet).
 */

import { DownOutlined, SearchOutlined } from '@ant-design/icons';
import type { MessageKey } from '@openheaders/i18n';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { Button, Input, theme } from 'antd';
import type React from 'react';
import { TabCount } from '../request-editor/request-tab-items';
import { ColumnFilterMenu } from '../server-admin/ColumnFilterButton';
import {
  isLogFiltered,
  MOCK_LOG_MENUS,
  type MockLogFilter,
  type MockLogMenu,
  type NarrowedMockLog,
} from './mock-log-filter';

const MENU_NAMES: Record<MockLogMenu, MessageKey> = {
  method: 'workbench.editors.mock.route.method',
  status: 'workbench.editors.mock.answer.status',
  time: 'workbench.editors.mock.log.colTime',
  header: 'workbench.editors.mock.when.source.header',
};

interface MockLogFilterBarProps {
  filter: MockLogFilter;
  onChange: (filter: MockLogFilter) => void;
  narrowed: NarrowedMockLog;
  /** How many calls the log holds. */
  total: number;
}

const MockLogFilterBar: React.FC<MockLogFilterBarProps> = ({ filter, onChange, narrowed, total }) => {
  const t = useT();
  const { token } = theme.useToken();
  const filtered = isLogFiltered(filter);

  return (
    <div className="oh-mock-log-bar" data-testid="mock-log-filter" data-filtered={filtered ? 'true' : undefined}>
      <Input
        className="oh-mock-log-bar-path"
        size="small"
        allowClear
        prefix={<SearchOutlined style={{ color: token.colorTextTertiary }} />}
        placeholder={t('workbench.editors.mock.log.filter.path')}
        value={filter.path}
        onChange={(event) => onChange({ ...filter, path: event.target.value })}
        data-testid="mock-log-filter-path"
      />
      {MOCK_LOG_MENUS.map((menu) => {
        const picked = filter.picks[menu] ?? [];
        const name = t(MENU_NAMES[menu]);
        return (
          <ColumnFilterMenu
            key={menu}
            testId={`mock-log-filter-${menu}`}
            filter={{
              picked,
              single: narrowed.single(menu),
              offered: () => narrowed.offered(menu),
              onPick: (values) => onChange({ ...filter, picks: { ...filter.picks, [menu]: values } }),
            }}
            trigger={(ref, on) => (
              <Button
                ref={ref}
                className="oh-mock-log-bar-menu"
                size="small"
                type="text"
                disabled={!narrowed.offers(menu)}
                aria-label={name}
                aria-pressed={on}
                style={on ? { color: token.colorPrimary } : undefined}
                data-testid={`mock-log-filter-${menu}`}
              >
                {picked.length === 1 ? narrowed.labelOf(menu, picked[0]) : name}
                {picked.length > 1 && <TabCount n={picked.length} />}
                <DownOutlined style={{ fontSize: 10, color: token.colorTextTertiary }} />
              </Button>
            )}
          />
        );
      })}
      {filtered && (
        <span className="oh-mock-log-bar-count" data-testid="mock-log-filter-count">
          {t('workbench.serverAdmin.list.countShown', {
            shown: String(narrowed.shown.length),
            total: String(total),
          })}
        </span>
      )}
    </div>
  );
};

export default MockLogFilterBar;
