/**
 * ActionRow — one gesture of a starting list: an icon, a name and, where
 * hints are shown, one line under it. The editor's landing with no open
 * tab lists its create gestures in these rows, and a workflow with no
 * step its ways to begin.
 *
 * A native button, so it works both standalone (`onClick`) and as the
 * trigger of an Ant `Dropdown` or `Popover` (ref + injected handlers flow
 * through `...rest`).
 */

import { RightOutlined } from '@ant-design/icons';
import { Typography } from 'antd';
import type React from 'react';
import { forwardRef } from 'react';

const { Text } = Typography;

interface ActionRowProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  icon: React.ReactNode;
  label: string;
  description: string;
  showDescription: boolean;
  hasMenu?: boolean;
}

const ActionRow = forwardRef<HTMLButtonElement, ActionRowProps>(
  ({ icon, label, description, showDescription, hasMenu, className, ...rest }, ref) => (
    // `className` is merged, not overwritten — when this row is an Ant
    // `Dropdown` trigger, Ant clones it with its own `ant-dropdown-trigger`
    // class; dropping `oh-empty-action` here would strip the flex layout.
    <button type="button" className={`oh-empty-action${className ? ` ${className}` : ''}`} ref={ref} {...rest}>
      <span className="oh-empty-action-icon">{icon}</span>
      <span className="oh-empty-action-text">
        <span className="oh-empty-action-label">{label}</span>
        {showDescription && (
          <Text type="secondary" className="oh-empty-action-desc">
            {description}
          </Text>
        )}
      </span>
      {hasMenu && <RightOutlined className="oh-empty-action-chevron" aria-hidden="true" />}
    </button>
  ),
);
ActionRow.displayName = 'ActionRow';

export default ActionRow;
