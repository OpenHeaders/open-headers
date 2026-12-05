/**
 * WorkingLine — a window's ONE sign of work: the pulse a request's
 * Send plays over its response (`SendPulseBar`), along the top edge of
 * the pane under it — while work the window names is out: a git tool
 * window's verb at the host, or a read the person pressed Refresh for
 * (the Git window's log, the Commit window's changes, the DevTools
 * panel's Storage window and its documents). The pulse finishes the
 * pass it is on when the work ends, so work that is over in a tenth of
 * a second still reads as one whole sweep; it lands on no state of its
 * own, so no line follows it.
 *
 * It takes no room (the pane does not move when it comes and goes) and
 * no pointer.
 */

import type React from 'react';
import { SendPulseBar } from '../../workbench/components/request-editor/response/SendPulse';

export const WorkingLine: React.FC<{ active: boolean }> = ({ active }) => (
  <div style={{ position: 'relative', flex: '0 0 auto', height: 0 }}>
    <SendPulseBar inflight={active} landing={null} axis="x" />
  </div>
);
