/** What a cell shows where its line has no repository to say anything of. */

import { theme } from 'antd';
import type React from 'react';

const NoFact: React.FC = () => {
  const { token } = theme.useToken();
  return <span style={{ color: token.colorTextQuaternary }}>—</span>;
};

export default NoFact;
