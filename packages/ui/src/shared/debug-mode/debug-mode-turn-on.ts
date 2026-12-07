/**
 * Turning Debug mode on — the one way every surface's press goes.
 *
 * The browser answers an attached tab with its "started debugging this
 * browser" banner on every tab, so the press is asked first: a card hung
 * from the control shows that banner and waits for the word
 * ({@link DebugModeAsk}). Whether it asks is the
 * `inspection.cdpAskBeforeEnable` setting; the card's own tick turns it
 * off, and from then on a press turns Debug mode on at once.
 *
 * Turning Debug mode off is never asked.
 *
 * A press that goes on to something of its own reads `asks`: where nothing
 * is asked it does that act alone and leaves Debug mode as it stands.
 */

import { useSetting } from '@openheaders/ui/workbench/settings/hooks';
import { useCallback, useState } from 'react';

export interface DebugModeTurnOn {
  /** Debug mode is off, and a press that wants it on is asked first. */
  asks: boolean;
  /** The card is open, waiting for the word. */
  asking: boolean;
  /** A press that wants Debug mode on. A second press takes the ask back. */
  request: () => void;
  /** The word: turn it on. `stopAsking` is the card's tick. */
  confirm: (stopAsking: boolean) => void;
  /** No word: everything stays as it was. */
  cancel: () => void;
}

export function useDebugModeTurnOn(): DebugModeTurnOn {
  const [enabled, setEnabled] = useSetting('inspection.cdpEnabled');
  const [askFirst, setAskFirst] = useSetting('inspection.cdpAskBeforeEnable');
  const [asking, setAsking] = useState(false);

  // Turned on from somewhere else while the card waits: nothing is left to ask.
  if (asking && enabled) setAsking(false);

  const request = useCallback(() => {
    if (asking) setAsking(false);
    else if (askFirst) setAsking(true);
    else setEnabled(true);
  }, [asking, askFirst, setEnabled]);

  const confirm = useCallback(
    (stopAsking: boolean) => {
      setAsking(false);
      if (stopAsking) setAskFirst(false);
      setEnabled(true);
    },
    [setAskFirst, setEnabled],
  );

  const cancel = useCallback(() => setAsking(false), []);

  return { asks: !enabled && askFirst, asking, request, confirm, cancel };
}
