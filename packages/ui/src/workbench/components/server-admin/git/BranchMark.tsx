/** The mark a branch's name is led by, in the Branch column and in its funnel. */

import { BranchesOutlined } from '@ant-design/icons';
import { theme } from 'antd';
import type React from 'react';

const BranchMark: React.FC = () => {
  const { token } = theme.useToken();
  return <BranchesOutlined style={{ color: token.colorTextTertiary }} />;
};

export const branchMark = (): React.ReactNode => <BranchMark />;

export default BranchMark;
