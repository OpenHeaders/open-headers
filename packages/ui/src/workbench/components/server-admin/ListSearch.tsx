/**
 * The search over an Administration list, at the head of the page's
 * header row, where an editor's own main field stands. What narrows the
 * list by a column is in that column's head.
 */

import { SearchOutlined } from '@ant-design/icons';
import { Input, theme } from 'antd';
import type React from 'react';

const ListSearch: React.FC<{
  query: string;
  onQuery: (query: string) => void;
  placeholder: string;
  testId: string;
}> = ({ query, onQuery, placeholder, testId }) => {
  const { token } = theme.useToken();
  return (
    <Input
      size="small"
      allowClear
      prefix={<SearchOutlined style={{ color: token.colorTextTertiary }} />}
      placeholder={placeholder}
      value={query}
      onChange={(event) => onQuery(event.target.value)}
      style={{ flex: 1, minWidth: 0 }}
      data-testid={testId}
    />
  );
};

export default ListSearch;
