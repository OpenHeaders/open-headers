/**
 * RollforwardIcon — `RollbackIcon` turned to face the other way: a
 * right-pointing arrowhead whose shaft runs left and hooks back under
 * itself in a half-turn. What was taken back goes forward again — redo
 * beside an undo that wears the rollback. Drawn on the same 16x16 grid
 * with 1.5px strokes and wrapped in antd's Icon.
 */

import Icon from '@ant-design/icons';
import type React from 'react';
import type { GlyphIconProps } from './types';

const RollforwardSvg: React.FC<React.SVGProps<SVGSVGElement>> = (props) => (
  <svg
    {...props}
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    strokeWidth={1.5}
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M10.5 3 13.5 6l-3 3M13.5 6H6a3.5 3.5 0 0 0 0 7h4.5" fill="none" />
  </svg>
);

export const RollforwardIcon: React.FC<GlyphIconProps> = (props) => <Icon component={RollforwardSvg} {...props} />;
