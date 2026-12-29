/**
 * TeaserCard — the centered explainer a feature is introduced with: its
 * glyph, its name, one sentence, and the actions beneath. Pure layout;
 * what the actions do is the caller's.
 */

import { theme } from 'antd';
import type React from 'react';

export interface TeaserCardProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'title'> {
  /** Feature glyph, typically the registry entry's own icon. */
  icon?: React.ReactNode;
  title: React.ReactNode;
  body: React.ReactNode;
  /** Inline inside another surface (a settings row, a popup) — a row's scale instead of a pane's. */
  compact?: boolean;
  children: React.ReactNode;
}

const TeaserCard: React.FC<TeaserCardProps> = ({ icon, title, body, compact = false, children, ...rest }) => {
  const { token } = theme.useToken();
  const gap = compact ? 6 : 10;

  return (
    <div
      {...rest}
      style={{
        height: compact ? undefined : '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap,
        padding: compact ? '12px 8px' : '32px 24px',
        textAlign: 'center',
        overflow: 'auto',
      }}
    >
      {icon != null && <div style={{ fontSize: 28, color: token.colorTextQuaternary, lineHeight: 1 }}>{icon}</div>}
      <div style={{ fontSize: 14, fontWeight: 600, color: token.colorText }}>{title}</div>
      <div style={{ maxWidth: 400, fontSize: 13, lineHeight: 1.6, color: token.colorTextSecondary }}>{body}</div>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap, marginTop: 6 }}>
        {children}
      </div>
    </div>
  );
};

export default TeaserCard;
