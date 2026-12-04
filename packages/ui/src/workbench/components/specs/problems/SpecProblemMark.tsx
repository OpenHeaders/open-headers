/**
 * The mark of a problem's grade — one glyph a grade, gravest loudest:
 * an error and a warning in their own colours, an information finding
 * in the colour of its underline, a hint in the quiet grey.
 */

import { BulbOutlined, CloseCircleOutlined, InfoCircleOutlined, WarningOutlined } from '@ant-design/icons';
import type { SpecProblemSeverity } from '@openheaders/core/spec-problems';
import { theme } from 'antd';
import type React from 'react';

const SpecProblemMark: React.FC<{ severity: SpecProblemSeverity }> = ({ severity }) => {
  const { token } = theme.useToken();
  switch (severity) {
    case 'error':
      return <CloseCircleOutlined style={{ color: token.colorError }} />;
    case 'warning':
      return <WarningOutlined style={{ color: token.colorWarning }} />;
    case 'information':
      return <InfoCircleOutlined style={{ color: token.colorInfo }} />;
    case 'hint':
      return <BulbOutlined style={{ color: token.colorTextTertiary }} />;
  }
};

export default SpecProblemMark;
