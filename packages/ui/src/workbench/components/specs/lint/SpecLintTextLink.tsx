/**
 * A press of the Lint panel that reads as part of the sentence it stands
 * beside: a link in the sentence's own size and line, with no box of its
 * own.
 */

import { Button } from 'antd';
import type React from 'react';

interface SpecLintTextLinkProps {
  onClick: () => void;
  testId: string;
  style?: React.CSSProperties;
  children: React.ReactNode;
}

const TEXT_LINK_STYLE: React.CSSProperties = { height: 'auto', padding: 0, fontSize: 'inherit', lineHeight: 'inherit' };

const SpecLintTextLink: React.FC<SpecLintTextLinkProps> = ({ onClick, testId, style, children }) => (
  <Button type="link" size="small" style={{ ...TEXT_LINK_STYLE, ...style }} onClick={onClick} data-testid={testId}>
    {children}
  </Button>
);

export default SpecLintTextLink;
