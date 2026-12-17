/** The page's script asks the relay for the rules kept on disk. */

import { COPY_ASKED, RELAY_HERE } from '../copy';
import type { PageRuleList } from '../types';

/**
 * Both run before the page's own code, in an order the browser does not promise:
 * the relay hears the question, or says it is there and is asked then. The list
 * comes by the question's own port.
 */
export function askForCopy(isWanted: () => boolean, take: (list: PageRuleList) => void): void {
  const { port1, port2 } = new MessageChannel();
  port1.onmessage = ({ data }) => {
    port1.close();
    take(data);
  };
  /** Whether the relay took the question. */
  const ask = (): boolean => !window.dispatchEvent(new MessageEvent(COPY_ASKED, { cancelable: true, ports: [port2] }));
  if (ask()) return;
  const onRelay = (event: Event): void => {
    event.stopImmediatePropagation();
    if (isWanted()) ask();
  };
  window.addEventListener(RELAY_HERE, onRelay, { once: true });
}
