/**
 * The head of an Administration page: where the page stands in the nav,
 * its name with how many it lists, one sentence of what it is for, and
 * the page's one main action at the far end.
 */

import { theme } from 'antd';
import type React from 'react';

export const AdministrationPageHead: React.FC<{
  /** The nav's way down to this page, the section first. */
  trail: readonly string[];
  title: string;
  count?: number;
  description: string;
  action?: React.ReactNode;
}> = ({ trail, title, count, description, action }) => {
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
                {count}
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
