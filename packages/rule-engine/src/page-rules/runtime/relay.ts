/** The page's script's own end of what it has with the relay. */

import { PAGE_REPORT, type PageReport, PORT_OFFERED, RELAY_HERE } from '../relay';
import type { PageRuleList } from '../types';

export interface Relay {
  /**
   * Both run before the page's own code, in an order the browser does not
   * promise: the relay takes the port, or says it is there and is offered it
   * then. The copy of the rules comes by it where one is waited for.
   */
  meet(isCopyWanted: () => boolean, take: (copy: PageRuleList) => void): void;
  /** Without a relay there is no one to tell. */
  tell(report: PageReport): void;
  isThere(): boolean;
}

export function createRelay(): Relay {
  let say: ((report: PageReport) => void) | undefined;
  return {
    meet(isCopyWanted, take) {
      const { port1, port2 } = new MessageChannel();
      port1.onmessage = ({ data }) => take(data);
      const offer = (): void => {
        const offered = new MessageEvent(PORT_OFFERED, { cancelable: true, data: isCopyWanted(), ports: [port2] });
        if (window.dispatchEvent(offered)) return;
        // Both kept now: what a page puts in their place later is not handed
        // the reports.
        const Told = MessageEvent;
        const dispatch = port2.dispatchEvent.bind(port2);
        say = (report) => dispatch(new Told(PAGE_REPORT, { data: report }));
      };
      offer();
      if (say) return;
      const onRelay = (event: Event): void => {
        event.stopImmediatePropagation();
        offer();
      };
      window.addEventListener(RELAY_HERE, onRelay, { once: true });
    },
    tell: (report) => say?.(report),
    isThere: () => say !== undefined,
  };
}
