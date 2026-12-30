/**
 * LockIcon — a closed padlock. It stands for a spec's security schemes: the ways a call proves who makes it; and for
 * a channel that is secured (`LockOffIcon` is its other state). Drawn on a 16x16 grid with 1.5px strokes and wrapped
 * in antd's Icon so it inherits `.anticon` sizing and currentColor like
 * every stock icon.
 */

import Icon from '@ant-design/icons';
import type React from 'react';
import type { GlyphIconProps } from './types';

const LockSvg: React.FC<React.SVGProps<SVGSVGElement>> = (props) => (
  <svg
    {...props}
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    strokeWidth={1.5}
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M3.75 7.25h8.5v6h-8.5zM5.5 7.25v-2a2.5 2.5 0 0 1 5 0v2" fill="none" />
  </svg>
);

export const LockIcon: React.FC<GlyphIconProps> = (props) => <Icon component={LockSvg} {...props} />;
