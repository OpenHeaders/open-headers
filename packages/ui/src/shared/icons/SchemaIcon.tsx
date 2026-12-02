/**
 * SchemaIcon — a pair of braces. It stands for a spec's schemas, and every group of definitions. Drawn on a 16x16 grid with 1.5px strokes and wrapped
 * in antd's Icon so it inherits `.anticon` sizing and currentColor like
 * every stock icon.
 */

import Icon from '@ant-design/icons';
import type React from 'react';
import type { GlyphIconProps } from './types';

const SchemaSvg: React.FC<React.SVGProps<SVGSVGElement>> = (props) => (
  <svg
    {...props}
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    strokeWidth={1.5}
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M5.75 2.25c-1.5 0-2 .75-2 2V6c0 1-.5 1.75-1.5 2 1 .25 1.5 1 1.5 2v1.75c0 1.25.5 2 2 2M10.25 2.25c1.5 0 2 .75 2 2V6c0 1 .5 1.75 1.5 2-1 .25-1.5 1-1.5 2v1.75c0 1.25-.5 2-2 2" fill="none" />
  </svg>
);

export const SchemaIcon: React.FC<GlyphIconProps> = (props) => <Icon component={SchemaSvg} {...props} />;
