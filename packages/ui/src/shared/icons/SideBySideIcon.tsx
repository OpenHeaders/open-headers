/**
 * SideBySideIcon — a frame split by one upright rule: two panes side by
 * side, the diff viewer's first way of showing a pair. Drawn on a 16x16
 * grid with 1.5px strokes and wrapped in antd's Icon like every shared
 * glyph. UnifiedViewIcon is the same frame with no rule.
 */

import Icon from '@ant-design/icons';
import type React from 'react';
import type { GlyphIconProps } from './types';

const SideBySideSvg: React.FC<React.SVGProps<SVGSVGElement>> = (props) => (
  <svg
    {...props}
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    strokeWidth={1.5}
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M3.5 3h9a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1h-9a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM8 3v10" fill="none" />
  </svg>
);

export const SideBySideIcon: React.FC<GlyphIconProps> = (props) => <Icon component={SideBySideSvg} {...props} />;
