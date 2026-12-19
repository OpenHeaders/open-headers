/**
 * DropGuideLine — the landing parent's indent guide on one row while a
 * drop target is live, in the primary.
 */

import type React from 'react';

export function DropGuideLine({ left }: { left: number }): React.ReactElement {
  return <span className="tree-dnd-guide" style={{ left }} aria-hidden />;
}
