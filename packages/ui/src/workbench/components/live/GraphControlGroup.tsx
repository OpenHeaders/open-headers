/**
 * GraphControlGroup — one box of the workflow graph's own controls: the
 * buttons that belong together, side by side, or one over the other.
 */

import { theme } from 'antd';
import type React from 'react';
import type { Size } from './graph-minimap';

/** A graph control's side, and the box's edge on both sides of the row. */
const BUTTON = 24;
const BOX_EDGE = 2;

/** The side of a control of the pane's own group — Re-center, Auto-arrange — and of its icon: a size up. */
export const LARGE_CONTROL = { button: 28, icon: 16 } as const;

/** The box of a group of that many buttons, each `side` wide. */
export function controlGroupSize(buttons: number, side: number = BUTTON): Size {
  return { width: buttons * side + BOX_EDGE, height: side + BOX_EDGE };
}

/** The box of a group whose buttons stand one over the other. */
export function stackedGroupSize(buttons: number): Size {
  return { width: BUTTON + BOX_EDGE, height: buttons * BUTTON + BOX_EDGE };
}

/** The class of a control that rests dim over the graph and is whole under the pointer (the editor stylesheet). */
export const GRAPH_CHROME_CLASS = 'oh-wf-graph-chrome';

const GraphControlGroup: React.FC<{
  stacked?: boolean;
  /** The group is one of the pane's own, standing over the graph: it rests dim. */
  resting?: boolean;
  children: React.ReactNode;
}> = ({ stacked = false, resting = false, children }) => {
  const { token } = theme.useToken();
  return (
    <div
      className={resting ? GRAPH_CHROME_CLASS : undefined}
      style={{
        display: 'flex',
        flexDirection: stacked ? 'column' : 'row',
        borderRadius: 6,
        border: `1px solid ${token.colorBorderSecondary}`,
        background: token.colorBgElevated,
        boxShadow: token.boxShadowTertiary,
        overflow: 'hidden',
      }}
    >
      {children}
    </div>
  );
};

export default GraphControlGroup;
