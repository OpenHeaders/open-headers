/**
 * HeldWindowWaiting — what the Network list says while the Inspect window
 * holds no tab: it waits for a web page to come in front. It stands in place
 * of the list's own empty words, which offer to reload a page that is not
 * there.
 */

import { useT } from '@openheaders/ui/context/LocaleContext';
import type React from 'react';

export const HeldWindowWaiting: React.FC = () => {
  const t = useT();
  return (
    <div className="dt-empty-hero" data-testid="held-window-waiting">
      <strong>{t('panel.heldWindow.waiting')}</strong>
      <span className="dt-empty-hero-sub">{t('panel.heldWindow.waitingHint')}</span>
    </div>
  );
};
