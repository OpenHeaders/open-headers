/**
 * useStopTrusting — the take-back of a trust: one press holds a
 * collection or a workspace again on this device. It asks nothing first,
 * since one press of Trust undoes it. The record's own subscription
 * redraws whoever shows it, so a press that was kept says nothing; one
 * that was not says so in the words the trust's own failure has.
 */

import { useT } from '@openheaders/ui/context/LocaleContext';
import { App } from 'antd';
import { useCallback } from 'react';
import { holdTarget, type TrustTarget } from './trust-target';

export function useStopTrusting(): (target: TrustTarget) => void {
  const { message } = App.useApp();
  const t = useT();
  return useCallback(
    (target: TrustTarget) => {
      void holdTarget(target).then((kept) => {
        if (!kept) message.error(t('workbench.editors.request.arrivalTrust.failed'));
      });
    },
    [message, t],
  );
}
