/**
 * EmptyBlock — what the sidebar says where there is nothing to list: a
 * title, a sentence, and a button for each thing the person may add,
 * side by side. An open, empty container's row draws it on the whole
 * rows its list gives it; an empty section draws it in place of its list.
 *
 * What does not fit is cut, never wrapped, so the block is as tall as its
 * holder says whatever the sidebar's width.
 */

import { theme } from 'antd';
import type React from 'react';
import { forwardRef } from 'react';

interface EmptyBlockProps {
  title: string;
  message?: string;
  className?: string;
  style?: React.CSSProperties;
  /** The row's id, where the block stands in a list. */
  itemId?: string;
  /** What is drawn under the words: a tree row's indent guides. */
  guides?: React.ReactNode;
  /** The buttons; without them the block has no buttons' line. */
  children?: React.ReactNode;
}

export function EmptyBlock({
  title,
  message,
  className,
  style,
  itemId,
  guides,
  children,
}: EmptyBlockProps): React.ReactElement {
  const { token } = theme.useToken();
  return (
    <div
      className={`rules-sidebar-placeholder${className ? ` ${className}` : ''}`}
      data-item-id={itemId}
      style={{ ...style, color: token.colorTextTertiary }}
    >
      {guides}
      <span className="rules-sidebar-placeholder-title" style={{ color: token.colorTextSecondary }}>
        {title}
      </span>
      {message && (
        <span className="rules-sidebar-placeholder-message" title={message}>
          {message}
        </span>
      )}
      {children && <div className="rules-sidebar-placeholder-actions">{children}</div>}
    </div>
  );
}

interface EmptyBlockButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  icon: React.ReactNode;
  label: string;
}

/** A native button, so it stands alone or as the trigger of a `Dropdown`, whose class and handlers it keeps. */
export const EmptyBlockButton = forwardRef<HTMLButtonElement, EmptyBlockButtonProps>(
  ({ icon, label, className, style, ...rest }, ref) => {
    const { token } = theme.useToken();
    return (
      <button
        type="button"
        className={`rules-sidebar-create-btn${className ? ` ${className}` : ''}`}
        style={{ ...style, color: token.colorText }}
        title={label}
        ref={ref}
        {...rest}
      >
        {icon}
        <span className="rules-sidebar-create-btn-label">{label}</span>
      </button>
    );
  },
);
EmptyBlockButton.displayName = 'EmptyBlockButton';
