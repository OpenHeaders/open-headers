/**
 * The head of an Administration page: where the page stands in the nav,
 * its name with how many it lists — "3 of 15" while a search or a filter
 * leaves some out, "100+" while the server holds more than were read —
 * one sentence of what it is for, and the page's one main action at the
 * far end.
 */

import { theme } from 'antd';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';

export const AdministrationPageHead: React.FC<{
  /** The nav's way down to this page, the section first. */
  trail: readonly string[];
  title: string;
  count?: number;
  /** How many of them are listed now, where something may narrow the list. */
  shown?: number;
  /** The list is read a part at a time, and the server holds more than the count. */
  more?: boolean;
  description: string;
  action?: React.ReactNode;
}> = ({ trail, title, count, shown = count, more = false, description, action }) => {
  const t = useT();
  const { token } = theme.useToken();
  return (
    <header style={{ marginBottom: 16 }}>
      <div style={{ fontSize: 12, color: token.colorTextTertiary, marginBottom: 6 }}>{trail.join(' › ')}</div>
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 16 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <h2 style={{ margin: 0, fontSize: 20, lineHeight: '28px', fontWeight: 600, color: token.colorText }}>
              {title}
            </h2>
            {count !== undefined && (
              <span
                style={{
                  fontSize: 12,
                  padding: '1px 8px',
                  borderRadius: 10,
                  background: token.colorFillSecondary,
                  color: token.colorTextSecondary,
                }}
                data-testid="administration-page-count"
              >
                {more
                  ? t('workbench.serverAdmin.list.countAndMore', { count: String(count) })
                  : shown === count
                    ? count
                    : t('workbench.serverAdmin.list.countShown', { shown: String(shown), total: String(count) })}
              </span>
            )}
          </div>
          <div style={{ color: token.colorTextSecondary, marginTop: 2 }}>{description}</div>
        </div>
        {action}
      </div>
    </header>
  );
};
