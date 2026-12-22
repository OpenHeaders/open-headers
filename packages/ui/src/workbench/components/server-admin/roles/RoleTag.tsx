/**
 * RoleTag — the small plain tag the Roles and permissions pane says a
 * role with: the reader's own role on the first line, "You" on a column.
 */

import { Tag } from 'antd';
import type React from 'react';
import type { ReactNode } from 'react';

const RoleTag: React.FC<{ children: ReactNode }> = ({ children }) => (
  <Tag style={{ margin: 0, fontSize: 11, lineHeight: '18px', paddingInline: 6 }}>{children}</Tag>
);

export default RoleTag;
