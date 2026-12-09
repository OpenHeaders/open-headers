/**
 * ServerIcon — a rack of two units, each with its status light. It stands for a spec's servers, and every group of places a document names. Drawn on a 16x16 grid with 1.5px strokes and wrapped
 * in antd's Icon so it inherits `.anticon` sizing and currentColor like
 * every stock icon.
 */

import Icon from '@ant-design/icons';
import type React from 'react';
import type { GlyphIconProps } from './types';

const ServerSvg: React.FC<React.SVGProps<SVGSVGElement>> = (props) => (
  <svg
    {...props}
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    strokeWidth={1.5}
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M3 2.75h10v4H3zM3 9.25h10v4H3zM5.5 4.75h.01M5.5 11.25h.01" fill="none" />
  </svg>
);

export const ServerIcon: React.FC<GlyphIconProps> = (props) => <Icon component={ServerSvg} {...props} />;
