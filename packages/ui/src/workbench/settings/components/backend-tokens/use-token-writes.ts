/**
 * The ledger's three writes as a surface runs them: what a write says
 * when it lands or is refused, the made secret held for the dialog that
 * shows it once, and which token a rotation is being made for. One for
 * the Settings row and Administration's page, so both say the same.
 */

import { useT } from '@openheaders/ui/context/LocaleContext';
import { App as AntApp } from 'antd';
import { useState } from 'react';
import type { MadeSecret } from './TokenSecretModal';
import type { TokenLedger, TokenRow } from './use-token-ledger';

export interface TokenWrites {
  /** The secret a write just made, until its dialog is closed. */
  made: MadeSecret | null;
  dismissMade: () => void;
  /** The token a rotation is being made for, if one is. */
  rotatingId: string | null;
  /** Makes a token; answers whether it was made. */
  mint: (input: { label?: string; userId?: string }) => Promise<boolean>;
  revoke: (tokenId: string, what: 'device' | 'session') => Promise<void>;
  rotate: (row: TokenRow) => Promise<void>;
}

export function useTokenWrites(ledger: TokenLedger): TokenWrites {
  const { message } = AntApp.useApp();
  const t = useT();
  const [made, setMade] = useState<MadeSecret | null>(null);
  const [rotatingId, setRotatingId] = useState<string | null>(null);

  async function mint(input: { label?: string; userId?: string }): Promise<boolean> {
    const result = await ledger.mint(input);
    if (!result.ok) {
      message.error(t('workbench.settings.backendTokens.mintFailed', { message: result.error }));
      return false;
    }
    setMade({ secret: result.secret, tokenId: result.tokenId, rotated: false });
    return true;
  }

  async function revoke(tokenId: string, what: 'device' | 'session'): Promise<void> {
    const result = await ledger.revoke(tokenId);
    if (!result.ok) {
      message.error(t('workbench.settings.backendTokens.revokeFailed', { message: result.error }));
      return;
    }
    message.success(
      t(
        what === 'session'
          ? 'workbench.settings.backendTokens.revokedSession'
          : 'workbench.settings.backendTokens.revokedDevice',
      ),
    );
  }

  async function rotate(row: TokenRow): Promise<void> {
    setRotatingId(row.id);
    try {
      const result = await ledger.rotate(row);
      if (result.ok) setMade({ secret: result.secret, tokenId: result.tokenId, rotated: true });
      else message.error(t('workbench.settings.backendTokens.rotateFailed', { message: result.error }));
    } finally {
      setRotatingId(null);
    }
  }

  return { made, dismissMade: () => setMade(null), rotatingId, mint, revoke, rotate };
}
