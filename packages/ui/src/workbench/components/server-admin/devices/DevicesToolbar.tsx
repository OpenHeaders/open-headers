/**
 * What narrows a Paired devices list from the page's header row: a
 * search by label or user, where an editor's own main field sits, and
 * beside it how many of the list's lines are connected now — a press
 * lists those alone, a press again all of them. A list whose lines can
 * no longer connect has no such press.
 */

import { LinkOutlined, SearchOutlined } from '@ant-design/icons';
import { Button, Input, theme } from 'antd';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';

export interface ConnectedFilter {
  /** How many of the list's lines are connected now. */
  count: number;
  /** Whether they alone are listed. */
  only: boolean;
  onOnly: (only: boolean) => void;
}

const DevicesToolbar: React.FC<{
  query: string;
  onQuery: (query: string) => void;
  connected: ConnectedFilter | null;
}> = ({ query, onQuery, connected }) => {
  const t = useT();
  const { token } = theme.useToken();
  return (
    <div style={{ display: 'flex', flex: 1, minWidth: 0, gap: 8 }}>
      <Input
        size="small"
        allowClear
        prefix={<SearchOutlined style={{ color: token.colorTextTertiary }} />}
        placeholder={t('workbench.serverAdmin.devices.searchPlaceholder')}
        value={query}
        onChange={(event) => onQuery(event.target.value)}
        style={{ flex: 1, minWidth: 0 }}
        data-testid="server-admin-devices-search"
      />
      {connected !== null && (
        <Button
          size="small"
          type={connected.only ? 'primary' : 'default'}
          ghost={connected.only}
          icon={<LinkOutlined />}
          style={{ flex: 'none', fontSize: 11 }}
          aria-pressed={connected.only}
          onClick={() => connected.onOnly(!connected.only)}
          data-testid="server-admin-devices-connected"
        >
          {`${t('workbench.serverAdmin.devices.countConnected')} · ${connected.count}`}
        </Button>
      )}
    </div>
  );
};

export default DevicesToolbar;
