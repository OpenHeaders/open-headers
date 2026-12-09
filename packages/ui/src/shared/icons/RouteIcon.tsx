/**
 * RouteIcon — two points joined by a winding line. It stands for a spec's paths, and every group of things a client calls. Drawn on a 16x16 grid with 1.5px strokes and wrapped
 * in antd's Icon so it inherits `.anticon` sizing and currentColor like
 * every stock icon.
 */

import Icon from '@ant-design/icons';
import type React from 'react';
import type { GlyphIconProps } from './types';

const RouteSvg: React.FC<React.SVGProps<SVGSVGElement>> = (props) => (
  <svg
    {...props}
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    strokeWidth={1.5}
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M5 12.25h4.25a2.125 2.125 0 0 0 0-4.25h-2.5a2.125 2.125 0 0 1 0-4.25H11M5 12.25a1.5 1.5 0 1 1-3 0 1.5 1.5 0 1 1 3 0M14 3.75a1.5 1.5 0 1 1-3 0 1.5 1.5 0 1 1 3 0" fill="none" />
  </svg>
);

export const RouteIcon: React.FC<GlyphIconProps> = (props) => <Icon component={RouteSvg} {...props} />;
