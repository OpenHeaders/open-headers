/**
 * What narrows the lists from the page's header row: a search by label
 * or user. It sits where an editor's own main field does.
 */

import { SearchOutlined } from '@ant-design/icons';
import { Input, theme } from 'antd';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';

const DevicesToolbar: React.FC<{ query: string; onQuery: (query: string) => void }> = ({ query, onQuery }) => {
  const t = useT();
  const { token } = theme.useToken();
  return (
    <div style={{ display: 'flex', flex: 1, minWidth: 0 }}>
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
    </div>
  );
};

export default DevicesToolbar;
