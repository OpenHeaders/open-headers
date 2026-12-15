/**
 * What narrows the table: a search by name or email, and which kind of
 * record is shown. It sits at the head of the page's header row, where
 * an editor's own main field does.
 */

import { SearchOutlined } from '@ant-design/icons';
import { Input, Select, theme } from 'antd';
import type React from 'react';
import type { MessageKey } from '@openheaders/i18n';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { isUsersShown, USERS_SHOWN, type UsersShown } from './users-view';

const SHOWN_LABELS: Record<UsersShown, MessageKey> = {
  everyone: 'workbench.serverAdmin.users.shownEveryone',
  people: 'workbench.serverAdmin.users.shownPeople',
  services: 'workbench.serverAdmin.users.shownServices',
  deactivated: 'workbench.serverAdmin.users.shownDeactivated',
};

const UsersToolbar: React.FC<{
  query: string;
  shown: UsersShown;
  onQuery: (query: string) => void;
  onShown: (shown: UsersShown) => void;
}> = ({ query, shown, onQuery, onShown }) => {
  const t = useT();
  const { token } = theme.useToken();
  return (
    <div style={{ display: 'flex', flex: 1, minWidth: 0, gap: 8 }}>
      <Input
        size="small"
        allowClear
        prefix={<SearchOutlined style={{ color: token.colorTextTertiary }} />}
        placeholder={t('workbench.serverAdmin.users.searchPlaceholder')}
        value={query}
        onChange={(event) => onQuery(event.target.value)}
        style={{ flex: 1, minWidth: 0 }}
        data-testid="server-admin-users-search"
      />
      <Select<string>
        size="small"
        value={shown}
        options={USERS_SHOWN.map((value) => ({ value, label: t(SHOWN_LABELS[value]) }))}
        onChange={(next) => {
          if (isUsersShown(next)) onShown(next);
        }}
        style={{ width: 160 }}
        data-testid="server-admin-users-shown"
      />
    </div>
  );
};

export default UsersToolbar;
