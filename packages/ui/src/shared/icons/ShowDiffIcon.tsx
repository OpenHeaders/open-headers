/**
 * ShowDiffIcon — two arrows that pass each other, one coming in from the
 * top right and one going out from the bottom left, each on a bent
 * shaft: one text set against another. It stands on every act that
 * shows a diff or a comparison, and on a diff's own tab. Drawn on a
 * 16x16 grid with 1.5px strokes and wrapped in antd's Icon so it
 * inherits `.anticon` sizing and currentColor like every stock icon.
 */

import Icon from '@ant-design/icons';
import type React from 'react';
import type { GlyphIconProps } from './types';

const ShowDiffSvg: React.FC<React.SVGProps<SVGSVGElement>> = (props) => (
  <svg
    {...props}
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    strokeWidth={1.5}
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path
      d="M13.5 2.5V4a1 1 0 0 1-1 1h-5M9.5 3l-2 2 2 2M2.5 13.5V12a1 1 0 0 1 1-1h5M6.5 9l2 2-2 2"
      fill="none"
    />
  </svg>
);

export const ShowDiffIcon: React.FC<GlyphIconProps> = (props) => <Icon component={ShowDiffSvg} {...props} />;
