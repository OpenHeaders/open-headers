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
  /** Makes a token for the dialog of a made secret; answers whether it was made. */
  mint: (input: { label?: string; userId?: string }) => Promise<boolean>;
  /** Makes a token for a surface that shows the secret itself; answers it, or null where it was refused. */
  make: (input: { label?: string; userId?: string }) => Promise<string | null>;
  revoke: (tokenId: string, what: 'device' | 'session') => Promise<void>;
  rotate: (row: TokenRow) => Promise<void>;
}

export function useTokenWrites(ledger: TokenLedger): TokenWrites {
  const { message } = AntApp.useApp();
  const t = useT();
  const [made, setMade] = useState<MadeSecret | null>(null);
  const [rotatingId, setRotatingId] = useState<string | null>(null);

  async function makeToken(input: {
    label?: string;
    userId?: string;
  }): Promise<{ secret: string; tokenId: string } | null> {
    const result = await ledger.mint(input);
    if (result.ok) return result;
    message.error(t('workbench.settings.backendTokens.mintFailed', { message: result.error }));
    return null;
  }

  async function mint(input: { label?: string; userId?: string }): Promise<boolean> {
    const result = await makeToken(input);
    if (result === null) return false;
    setMade({ secret: result.secret, tokenId: result.tokenId, rotated: false });
    return true;
  }

  async function make(input: { label?: string; userId?: string }): Promise<string | null> {
    return (await makeToken(input))?.secret ?? null;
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

  return { made, dismissMade: () => setMade(null), rotatingId, mint, make, revoke, rotate };
}
