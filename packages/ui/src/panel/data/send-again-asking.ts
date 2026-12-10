/**
 * Whether "Send again" asks before a request that may change something.
 *
 * It asks by default. The question's own tick stops it — only together
 * with the yes — and from then on such a request is sent at the press, on
 * the person's standing yes. Whether it asks is the
 * `devpanelNetwork.askBeforeSendAgain` setting; its row in Settings is the
 * way back.
 */

import '@openheaders/ui/workbench/settings/schema/devpanel-network';
import { useSetting } from '@openheaders/ui/workbench/settings/hooks';
import { useCallback } from 'react';

export interface SendAgainAsking {
  /** A request that may change something is asked about first. */
  asks: boolean;
  /** The question's tick, given with the yes: nothing is asked from now on. */
  stopAsking: () => void;
}

export function useSendAgainAsking(): SendAgainAsking {
  const [asks, setAsks] = useSetting('devpanelNetwork.askBeforeSendAgain');
  const stopAsking = useCallback(() => setAsks(false), [setAsks]);
  return { asks, stopAsking };
}
