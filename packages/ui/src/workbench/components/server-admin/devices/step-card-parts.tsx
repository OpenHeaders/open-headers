/**
 * The cards both dialogs share: where the other device's connection is
 * made, and the address typed there. Each names a thing by the words
 * the other device's own screen carries, read from the same keys.
 */

import type React from 'react';
import type { useT } from '@openheaders/ui/context/LocaleContext';
import { OnScreen, type StepCard } from './StepCards';
import ValueBox, { MONOSPACE } from './ValueBox';

type Translate = ReturnType<typeof useT>;

const PLACE: React.CSSProperties = { fontSize: 12, fontWeight: 600 };
const TYPED: React.CSSProperties = { fontFamily: MONOSPACE, fontSize: 12 };

export function openSyncCard(t: Translate): StepCard {
  const sync = t('workbench.settings.category.backendConnections.label');
  return {
    key: 'open',
    title: t('workbench.serverAdmin.devices.cards.open.title', { page: sync }),
    says: (
      <>
        {t('workbench.serverAdmin.devices.cards.open.lead')}{' '}
        <OnScreen>{t('workbench.serverAdmin.devices.steps.settings')}</OnScreen>{' '}
        {t('workbench.serverAdmin.devices.cards.open.tail')}
      </>
    ),
    holds: (
      <ValueBox>
        <span style={PLACE}>{[t('workbench.settings.category.backend.label'), sync].join(' › ')}</span>
      </ValueBox>
    ),
  };
}

export function addressCard(t: Translate, address: string | null): StepCard {
  return {
    key: 'address',
    title: t('workbench.serverAdmin.devices.cards.address.title'),
    says: (
      <>
        {t('workbench.serverAdmin.devices.steps.address.lead')}{' '}
        <OnScreen>{t('workbench.settings.backendPane.signInRow.address.label')}</OnScreen>{' '}
        {t('workbench.serverAdmin.devices.steps.address.tail')}
      </>
    ),
    holds:
      address === null ? (
        <ValueBox>
          <span style={{ fontSize: 12 }}>{t('workbench.serverAdmin.devices.cards.address.unknown')}</span>
        </ValueBox>
      ) : (
        <ValueBox copies={address}>
          <code style={TYPED} data-testid="server-admin-step-address">
            {address}
          </code>
        </ValueBox>
      ),
  };
}

/** The sentence of the card a code or a token goes in: the link on the other device that opens its box, and what goes in it. */
export function offerSays(t: Translate, what: 'code' | 'token'): React.ReactNode {
  return (
    <>
      {t(`workbench.serverAdmin.devices.steps.${what}.lead`)}{' '}
      <OnScreen>{t('workbench.settings.backendPane.signInRow.credential.offer')}</OnScreen>{' '}
      {t(`workbench.serverAdmin.devices.steps.${what}.tail`)}
    </>
  );
}
