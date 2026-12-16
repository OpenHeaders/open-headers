/**
 * KeyIcon — a key lying flat: a ring, a shaft and two teeth. It stands
 * for a token a browser was handed by its own machine. Drawn on a 16x16
 * grid with heavy parts so it still reads as a key at 10 px, where a
 * finer key reads as a magnifier; wrapped in antd's Icon so it inherits
 * `.anticon` sizing and currentColor like every stock icon.
 */

import Icon from '@ant-design/icons';
import type React from 'react';
import type { GlyphIconProps } from './types';

const KeySvg: React.FC<React.SVGProps<SVGSVGElement>> = (props) => (
  <svg {...props} viewBox="0 0 16 16" fill="currentColor">
    <circle cx={5} cy={8} r={3.2} fill="none" stroke="currentColor" strokeWidth={2.2} />
    <path d="M8.2 6.95h7.3v2.1H8.2zM11.9 9h1.7v2.4h-1.7zM13.8 9h1.7v3h-1.7z" />
  </svg>
);

export const KeyIcon: React.FC<GlyphIconProps> = (props) => <Icon component={KeySvg} {...props} />;
