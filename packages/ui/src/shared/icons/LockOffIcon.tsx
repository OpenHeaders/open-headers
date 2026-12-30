/**
 * LockOffIcon — the closed padlock of `LockIcon` cut by a line from
 * corner to corner, the lock left open where the line crosses it: a
 * channel that is not secured. Drawn on a 16x16 grid with 1.5px strokes
 * and wrapped in antd's Icon so it inherits `.anticon` sizing and
 * currentColor like every stock icon.
 */

import Icon from '@ant-design/icons';
import type React from 'react';
import { useId } from 'react';
import type { GlyphIconProps } from './types';

const LockOffSvg: React.FC<React.SVGProps<SVGSVGElement>> = (props) => {
  // The gap beside the line is a mask of the lock alone; its id is this drawing's own.
  const gap = useId();
  return (
    <svg
      {...props}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <mask id={gap} maskUnits="userSpaceOnUse" x="0" y="0" width="16" height="16">
        <rect width="16" height="16" fill="#fff" stroke="none" />
        <path d="M1.2 3.3l11.5 11.5" stroke="#000" strokeWidth={1.9} />
      </mask>
      <path d="M3.75 7.25h8.5v6h-8.5zM5.5 7.25v-2a2.5 2.5 0 0 1 5 0v2" fill="none" mask={`url(#${gap})`} />
      <path d="M2.25 2.25l11.5 11.5" fill="none" />
    </svg>
  );
};

export const LockOffIcon: React.FC<GlyphIconProps> = (props) => <Icon component={LockOffSvg} {...props} />;
