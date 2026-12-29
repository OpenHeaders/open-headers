/**
 * UnifiedViewIcon — one undivided frame: the diff viewer's single pane
 * that holds both sides. SideBySideIcon is the same frame split in two.
 */

import Icon from '@ant-design/icons';
import type React from 'react';
import type { GlyphIconProps } from './types';

const UnifiedViewSvg: React.FC<React.SVGProps<SVGSVGElement>> = (props) => (
  <svg
    {...props}
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    strokeWidth={1.5}
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M4 3h8a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z" fill="none" />
  </svg>
);

export const UnifiedViewIcon: React.FC<GlyphIconProps> = (props) => <Icon component={UnifiedViewSvg} {...props} />;
