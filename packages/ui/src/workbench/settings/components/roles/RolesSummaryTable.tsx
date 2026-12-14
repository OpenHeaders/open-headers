/**
 * RolesSummaryTable — the Roles and permissions pane's default view: one
 * row a thing, one column a role, a cell saying in words what the role
 * does with the thing. A column of the reader's own carries a faint wash
 * and a "You" tag; where a role does nothing with a thing the cell holds
 * a faint dash.
 *
 * `linkLine` adds a last column, "Anyone with the link". It is no role
 * of the table: it has that one line of its own, on the first row.
 */

import type { Act } from '@openheaders/core/identity';
import type { MessageKey } from '@openheaders/i18n';
import { theme } from 'antd';
import type React from 'react';
import { useLocale } from '@openheaders/ui/context/LocaleContext';
import RoleTag from './RoleTag';
import { RoleDash, useRoleWash } from './role-look';
import type { RolesSummary } from './roles-summary';
import { verbList } from './verb-list';

const THING_COLUMN = '130px';
const ROLE_COLUMN = 'minmax(0, 1fr)';
const LINK_COLUMN = '190px';
const ROW = { display: 'contents' } as const;

interface RolesSummaryTableProps<A extends Act> {
  summary: RolesSummary<A>;
  /** The ids of the columns the reader holds. */
  mine: ReadonlySet<string>;
  /** The one line of the "Anyone with the link" column; without it the column is absent. */
  linkLine?: MessageKey;
  testId: string;
}

function RolesSummaryTable<A extends Act>({
  summary,
  mine,
  linkLine,
  testId,
}: RolesSummaryTableProps<A>): React.ReactElement {
  const { token } = theme.useToken();
  const { t, locale } = useLocale();
  const wash = useRoleWash();
  const washOf = (columnId: string): string | undefined => (mine.has(columnId) ? wash : undefined);
  const head = {
    padding: '4px 8px',
    fontSize: 12,
    color: token.colorTextSecondary,
    borderBottom: `1px solid ${token.colorBorderSecondary}`,
  } as const;
  const dash = <RoleDash />;
  const linkText = linkLine === undefined ? null : t(linkLine);
  const columns = [
    THING_COLUMN,
    ...summary.columns.map(() => ROLE_COLUMN),
    ...(linkText !== null ? [LINK_COLUMN] : []),
  ];

  return (
    <div
      role="table"
      data-testid={testId}
      style={{
        display: 'grid',
        gridTemplateColumns: columns.join(' '),
        maxWidth: linkText !== null ? 1010 : 760,
        fontSize: 13,
        color: token.colorText,
      }}
    >
      <div role="row" style={ROW}>
        <div role="columnheader" style={{ ...head, paddingLeft: 0 }} />
        {summary.columns.map((column) => (
          <div
            key={column.id}
            role="columnheader"
            data-column={column.id}
            data-mine={mine.has(column.id) || undefined}
            style={{ ...head, display: 'flex', alignItems: 'center', gap: 6, background: washOf(column.id) }}
          >
            {t(column.nameKey)}
            {mine.has(column.id) && <RoleTag>{t('workbench.settings.rolesPane.you')}</RoleTag>}
          </div>
        ))}
        {linkText !== null && (
          <div role="columnheader" data-column="link" style={head}>
            {t('workbench.settings.rolesPane.anyoneWithLink')}
          </div>
        )}
      </div>
      {summary.rows.map((row, at) => (
        <div key={row.thing} role="row" data-thing={row.thing} style={ROW}>
          <div role="rowheader" style={{ padding: '5px 0', fontWeight: 600 }}>
            {t(row.nameKey)}
          </div>
          {summary.columns.map((column, columnAt) => {
            const verbs = row.cells[columnAt] ?? [];
            return (
              <div
                key={column.id}
                role="cell"
                data-column={column.id}
                style={{ padding: '5px 8px', background: washOf(column.id) }}
              >
                {verbs.length === 0
                  ? dash
                  : verbList(
                      verbs.map((verb) => t(verb)),
                      locale,
                    )}
              </div>
            );
          })}
          {linkText !== null && (
            <div
              role="cell"
              data-column="link"
              style={{ padding: '5px 8px', fontSize: 12, color: token.colorTextSecondary }}
            >
              {at === 0 ? linkText : dash}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

export default RolesSummaryTable;
