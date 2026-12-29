/**
 * DesktopTeaser — the placeholder body for a desktop-only feature on a
 * host that can't run it (extension / web workbench). Centered
 * explainer + a call to action, so gated tabs and settings categories
 * stay discoverable instead of silently disappearing. What the action
 * does is {@link DesktopTeaserActions}'s.
 */

import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import DesktopTeaserActions from './DesktopTeaserActions';
import { DESKTOP_TEASER_COPY, type DesktopFeature } from './features';
import TeaserCard from './TeaserCard';

export interface DesktopTeaserProps {
  feature: DesktopFeature;
  /** Feature glyph, typically the registry entry's own icon. */
  icon?: React.ReactNode;
  /** Inline inside another surface (a settings row) — the same CTA
   *  derivation at a row's scale instead of a pane's. */
  compact?: boolean;
}

const DesktopTeaser: React.FC<DesktopTeaserProps> = ({ feature, icon, compact = false }) => {
  const t = useT();
  const copy = DESKTOP_TEASER_COPY[feature];

  return (
    <TeaserCard
      data-testid="desktop-teaser"
      data-teaser-feature={feature}
      icon={icon}
      title={t(copy.title)}
      body={t(copy.body)}
      compact={compact}
    >
      <DesktopTeaserActions feature={feature} />
    </TeaserCard>
  );
};

export default DesktopTeaser;
