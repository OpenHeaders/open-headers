/**
 * What a row of an Administration list can do, at the row's end. The
 * actions show while the pointer is on the row, while the row holds the
 * keyboard's focus or is open (`.oh-admin-row-actions` in editor.less),
 * and stay while `held` — one of their confirms is asking, or their work
 * is being done. A press on one is its own, not the row's.
 */

import { theme } from 'antd';
import type React from 'react';

const RowActions: React.FC<{ held: boolean; children: React.ReactNode }> = ({ held, children }) => {
  const { token } = theme.useToken();
  return (
    <span
      className="oh-admin-row-actions"
      data-held={held}
      // On the page's own ground, the row's height: in a narrow pane they stand over the end of the cell before them.
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        alignSelf: 'stretch',
        position: 'relative',
        zIndex: 1,
        gap: 2,
        whiteSpace: 'nowrap',
        backgroundColor: token.colorBgContainer,
      }}
      onClick={(event) => event.stopPropagation()}
      onKeyDown={(event) => event.stopPropagation()}
    >
      {children}
    </span>
  );
};

export default RowActions;
