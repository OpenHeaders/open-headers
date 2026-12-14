/**
 * DesktopTeaser — the placeholder body for a desktop-only feature on a
 * host that can't run it (extension / web workbench). Centered
 * explainer + a call to action, so gated tabs and settings categories
 * stay discoverable instead of silently disappearing. What the action
 * does is {@link DesktopTeaserActions}'s.
 */

import { theme } from 'antd';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import DesktopTeaserActions from './DesktopTeaserActions';
import { DESKTOP_TEASER_COPY, type DesktopFeature } from './features';

export interface DesktopTeaserProps {
  feature: DesktopFeature;
  /** Feature glyph, typically the registry entry's own icon. */
  icon?: React.ReactNode;
  /** Inline inside another surface (a settings row) — the same CTA
   *  derivation at a row's scale instead of a pane's. */
  compact?: boolean;
}

const DesktopTeaser: React.FC<DesktopTeaserProps> = ({ feature, icon, compact = false }) => {
  const { token } = theme.useToken();
  const t = useT();
  const copy = DESKTOP_TEASER_COPY[feature];
  const gap = compact ? 6 : 10;

  return (
    <div
      data-testid="desktop-teaser"
      data-teaser-feature={feature}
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
      <div style={{ fontSize: 14, fontWeight: 600, color: token.colorText }}>{t(copy.title)}</div>
      <div style={{ maxWidth: 400, fontSize: 13, lineHeight: 1.6, color: token.colorTextSecondary }}>
        {t(copy.body)}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap, marginTop: 6 }}>
        <DesktopTeaserActions feature={feature} />
      </div>
    </div>
  );
};

export default DesktopTeaser;
