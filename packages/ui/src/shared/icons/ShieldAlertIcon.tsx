/**
 * ShieldAlertIcon — the app's shield with an exclamation mark inside.
 * It stands for what a device holds back until its person trusts it.
 * Drawn on a 16x16 grid with 1.5px strokes and wrapped in antd's Icon
 * so it inherits `.anticon` sizing and currentColor like every stock
 * icon.
 */

import Icon from '@ant-design/icons';
import type React from 'react';
import type { GlyphIconProps } from './types';

const ShieldAlertSvg: React.FC<React.SVGProps<SVGSVGElement>> = (props) => (
  <svg
    {...props}
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    strokeWidth={1.5}
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M8 1.75l5 1.75v4c0 3.25-2 5.5-5 6.75-3-1.25-5-3.5-5-6.75v-4z" fill="none" />
    <path d="M8 5v3.25M8 10.5v.1" fill="none" />
  </svg>
);

export const ShieldAlertIcon: React.FC<GlyphIconProps> = (props) => <Icon component={ShieldAlertSvg} {...props} />;
