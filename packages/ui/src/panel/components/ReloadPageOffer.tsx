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
  /** Another act leads beside it, and the reload is the plain button. */
  plain?: boolean;
}

export const ReloadPageOffer: React.FC<ReloadPageOfferProps> = ({ onReload, shortcut, plain }) => {
  const t = useT();
  return (
    <div className="dt-reload-offer">
      <button
        type="button"
        className={plain ? 'dt-btn' : 'dt-btn dt-btn-primary'}
        data-testid="reload-page-offer"
        onClick={onReload}
      >
        {t('panel.network.reloadPage')}
      </button>
      {shortcut && <ShortcutKbd label={shortcut} surface="page" size={22} />}
    </div>
  );
};
