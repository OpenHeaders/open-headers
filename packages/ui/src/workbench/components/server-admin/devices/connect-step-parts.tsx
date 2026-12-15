/**
 * The steps both dialogs share: where the other device's connection is
 * made, and the address typed there. Each names a thing by the words
 * the other device's own screen carries, read from the same keys.
 */

import type React from 'react';
import type { useT } from '@openheaders/ui/context/LocaleContext';
import CopyLine from './CopyLine';
import { type ConnectStep, OnScreen } from './ConnectSteps';

type Translate = ReturnType<typeof useT>;

/** `named` says the device in the step itself, where the steps before it are done here. */
export function openSyncStep(t: Translate, named = false): ConnectStep {
  const path = [
    t('workbench.serverAdmin.devices.steps.settings'),
    t('workbench.settings.category.backend.label'),
    t('workbench.settings.category.backendConnections.label'),
  ].join(' › ');
  return {
    key: 'open',
    says: (
      <>
        {t(
          named
            ? 'workbench.serverAdmin.devices.steps.open.leadOnDevice'
            : 'workbench.serverAdmin.devices.steps.open.lead',
        )}{' '}
        <OnScreen>{path}</OnScreen>{' '}
        {t('workbench.serverAdmin.devices.steps.open.tail')}
      </>
    ),
  };
}

export function addressStep(t: Translate, address: string | null): ConnectStep {
  const field = <OnScreen>{t('workbench.settings.backendPane.signInRow.address.label')}</OnScreen>;
  if (address === null) {
    return {
      key: 'address',
      says: (
        <>
          {t('workbench.serverAdmin.devices.steps.addressUnknown.lead')} {field}{' '}
          {t('workbench.serverAdmin.devices.steps.addressUnknown.tail')}
        </>
      ),
    };
  }
  return {
    key: 'address',
    says: (
      <>
        {t('workbench.serverAdmin.devices.steps.address.lead')} {field}{' '}
        {t('workbench.serverAdmin.devices.steps.address.tail')}
      </>
    ),
    holds: <CopyLine value={address} testId="server-admin-step-address" />,
  };
}

/** The link on the other device that opens the box a code or a token goes in. */
export function credentialOffer(t: Translate): React.ReactNode {
  return <OnScreen>{t('workbench.settings.backendPane.signInRow.credential.offer')}</OnScreen>;
}
