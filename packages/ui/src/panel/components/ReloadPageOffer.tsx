/**
 * ReloadPageOffer — "Reload page" with its chord drawn under the button,
 * as the empty Network list draws it, for a notice whose way forward is a
 * reload.
 */

import { ShortcutKbd } from '@openheaders/ui/components/ShortcutKbd';
import { useT } from '@openheaders/ui/context/LocaleContext';
import type React from 'react';

interface ReloadPageOfferProps {
  onReload: () => void;
  /** The reload chord as this platform writes it; empty where none is bound. */
  shortcut: string;
}

export const ReloadPageOffer: React.FC<ReloadPageOfferProps> = ({ onReload, shortcut }) => {
  const t = useT();
  return (
    <div className="dt-reload-offer">
      <button type="button" className="dt-btn dt-btn-primary" data-testid="reload-page-offer" onClick={onReload}>
        {t('panel.network.reloadPage')}
      </button>
      {shortcut && <ShortcutKbd label={shortcut} surface="page" size={22} />}
    </div>
  );
};
