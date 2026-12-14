/**
 * DesktopAppBadge — the mark on what the desktop app runs: a nav
 * section whose pages lead to it, and the title of a page that says so.
 */

import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { useUiTheme } from '@openheaders/ui/context/ui-theme';

const DesktopAppBadge: React.FC<{
  /** Beside a section heading's small capitals the badge is a size down. */
  compact?: boolean;
}> = ({ compact = false }) => {
  const t = useT();
  const { saveAccent } = useUiTheme();
  const tone = saveAccent;
  return (
    <span
      data-testid="desktop-app-badge"
      style={{
        flex: 'none',
        padding: '0 7px',
        border: `1px solid ${tone}`,
        borderRadius: 10,
        color: tone,
        fontSize: compact ? 10 : 11,
        fontWeight: 400,
        lineHeight: compact ? '15px' : '17px',
        letterSpacing: 0,
        textTransform: 'none',
        whiteSpace: 'nowrap',
      }}
    >
      {t('shared.desktopTeaser.badge')}
    </span>
  );
};

export default DesktopAppBadge;
