/**
 * RolesPermissionsTable — the Roles and permissions pane's "Every
 * permission" view: under each thing a row for every permission of it,
 * one column a role, a tick where the role holds the permission and a
 * faint dash where it does not. It is the long view, so its head stays
 * in sight while the rows scroll. A column of the reader's own carries a
 * faint wash and a "You" tag.
 *
 * `linkLine` adds a last column, "Anyone with the link". It is no role
 * of the table: it has that one line of its own, on the first row.
 */

import { CheckOutlined } from '@ant-design/icons';
import type { Act } from '@openheaders/core/identity';
import type { MessageKey } from '@openheaders/i18n';
import { theme } from 'antd';
import type React from 'react';
import { useLocale } from '@openheaders/ui/context/LocaleContext';
import RoleTag from './RoleTag';
import { RoleDash, useRoleWash } from './role-look';
import type { RolesPermissions } from './roles-permissions';
import { raised } from './verb-list';

const PERMISSION_COLUMN = 'minmax(0, 330px)';
const ROLE_COLUMN_BESIDE_LINK = '104px';
const ROLE_COLUMN = '150px';
const LINK_COLUMN = '190px';
const ROW = { display: 'contents' } as const;

interface RolesPermissionsTableProps<A extends Act> {
  permissions: RolesPermissions<A>;
  /** The ids of the columns the reader holds. */
  mine: ReadonlySet<string>;
  /** The one line of the "Anyone with the link" column; without it the column is absent. */
  linkLine?: MessageKey;
  testId: string;
}

function RolesPermissionsTable<A extends Act>({
  permissions,
  mine,
  linkLine,
  testId,
}: RolesPermissionsTableProps<A>): React.ReactElement {
  const { token } = theme.useToken();
  const { t, locale } = useLocale();
  const wash = useRoleWash();
  const washOf = (columnId: string): string | undefined => (mine.has(columnId) ? wash : undefined);
  const head = {
    position: 'sticky',
    top: 0,
    zIndex: 1,
    padding: '4px 8px',
    fontSize: 12,
    color: token.colorTextSecondary,
    background: token.colorBgContainer,
    borderBottom: `1px solid ${token.colorBorderSecondary}`,
  } as const;
  const mark = { padding: '4px 8px', display: 'flex', alignItems: 'center', justifyContent: 'center' } as const;
  const linkText = linkLine === undefined ? null : t(linkLine);
  const roleColumn = linkText !== null ? ROLE_COLUMN_BESIDE_LINK : ROLE_COLUMN;
  const columns = [
    PERMISSION_COLUMN,
    ...permissions.columns.map(() => roleColumn),
    ...(linkText !== null ? [LINK_COLUMN] : []),
  ];

  return (
    <div
      role="table"
      data-testid={testId}
      style={{
        display: 'grid',
        gridTemplateColumns: columns.join(' '),
        width: 'max-content',
        maxWidth: '100%',
        fontSize: 13,
        color: token.colorText,
      }}
    >
      <div role="row" style={ROW}>
        <div role="columnheader" style={{ ...head, paddingLeft: 0 }} />
        {permissions.columns.map((column) => (
          <div
            key={column.id}
            role="columnheader"
            data-column={column.id}
            data-mine={mine.has(column.id) || undefined}
            style={{
              ...head,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexWrap: 'wrap',
              gap: 6,
              backgroundImage: mine.has(column.id) ? `linear-gradient(${wash}, ${wash})` : undefined,
            }}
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
      {permissions.groups.map((group, groupAt) => (
        <div key={group.thing} role="rowgroup" data-thing={group.thing} style={ROW}>
          <div role="row" style={ROW}>
            <div role="rowheader" style={{ padding: '10px 0 2px', fontWeight: 600 }}>
              {t(group.nameKey)}
            </div>
            {permissions.columns.map((column) => (
              <div key={column.id} role="cell" style={{ background: washOf(column.id) }} />
            ))}
            {linkText !== null && <div role="cell" />}
          </div>
          {group.rows.map((row, rowAt) => (
            <div key={row.act} role="row" data-act={row.act} style={ROW}>
              <div role="rowheader" style={{ padding: '4px 0 4px 14px', fontWeight: 400 }}>
                {raised(t(row.phraseKey), locale)}
              </div>
              {permissions.columns.map((column, columnAt) => (
                <div
                  key={column.id}
                  role="cell"
                  data-column={column.id}
                  data-held={row.held[columnAt] === true || undefined}
                  style={{ ...mark, background: washOf(column.id) }}
                >
                  {row.held[columnAt] === true ? (
                    <CheckOutlined
                      aria-label={t('workbench.settings.rolesPane.holds')}
                      style={{ fontSize: 12, color: token.colorText }}
                    />
                  ) : (
                    <RoleDash />
                  )}
                </div>
              ))}
              {linkText !== null && (
                <div
                  role="cell"
                  data-column="link"
                  style={{ padding: '4px 8px', fontSize: 12, color: token.colorTextSecondary }}
                >
                  {groupAt === 0 && rowAt === 0 ? linkText : <RoleDash />}
                </div>
              )}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

export default RolesPermissionsTable;
