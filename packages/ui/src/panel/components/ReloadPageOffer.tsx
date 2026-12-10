/**
 * ReloadPageOffer — "Reload page" as a button, for the empty Network list
 * and a notice whose way forward is a reload. Its chord is said on hover,
 * as the toolbar's own reload button says it.
 */

import { ShortcutHintTitle } from '@openheaders/ui/components/ShortcutKbd';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { Tooltip } from 'antd';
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
  const label = t('panel.network.reloadPage');
  const button = (
    <button
      type="button"
      className={plain ? 'dt-btn' : 'dt-btn dt-btn-primary'}
      data-testid="reload-page-offer"
      onClick={onReload}
    >
      {label}
    </button>
  );
  if (!shortcut) return button;
  // Under the button: over it, the hint would lie on the sentence that leads to the button.
  return (
    <Tooltip placement="bottom" title={<ShortcutHintTitle label={shortcut}>{label}</ShortcutHintTitle>}>
      {button}
    </Tooltip>
  );
};
