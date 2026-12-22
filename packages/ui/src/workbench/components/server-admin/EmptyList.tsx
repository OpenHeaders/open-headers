/**
 * What an Administration list says while it holds no line at all: the
 * page's own icon over what the list holds none of and, where there is a
 * way to its first line, one sentence of it. It stands inside the list's
 * table, where the rows would (`AdminTable`'s `none`), so a page with
 * no line keeps the shape of a page with some.
 */

import { Empty, theme } from 'antd';
import type React from 'react';

const SENTENCE_MAX_PX = 640;

const EmptyList: React.FC<{ icon: React.ReactNode; title: string; sentence?: string }> = ({
  icon,
  title,
  sentence,
}) => {
  const { token } = theme.useToken();
  return (
    <div style={{ padding: '8px 0' }} data-testid="server-admin-empty-list">
      <Empty
        image={<span style={{ fontSize: 32, lineHeight: 1, color: token.colorTextQuaternary }}>{icon}</span>}
        imageStyle={{ height: 40 }}
        description={
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
            <span style={{ color: token.colorTextSecondary }}>{title}</span>
            {sentence !== undefined && (
              <span style={{ fontSize: 12, color: token.colorTextTertiary, maxWidth: SENTENCE_MAX_PX }}>
                {sentence}
              </span>
            )}
          </div>
        }
      />
    </div>
  );
};

export default EmptyList;
