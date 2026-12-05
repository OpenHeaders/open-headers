/**
 * WorkingLine — a window's ONE sign of work: the pulse a request's
 * Send plays over its response (`SendPulseBar`), along the top edge of
 * the pane under it — while work the window names is out: a git tool
 * window's verb at the host, a read the person pressed Refresh for
 * (the Git window's log, the Commit window's changes, the DevTools
 * panel's Storage window and its documents), or a write they pressed
 * for there. The pulse finishes the pass it is on when the work ends,
 * so work that is over in a tenth of a second still reads as one whole
 * sweep.
 *
 * A read lands on no state of its own, so no line follows it. A write
 * does: with a `landing` the sweep ends in a line of that tone — the
 * write went in, or it failed.
 *
 * It takes no room (the pane does not move when it comes and goes) and
 * no pointer.
 */

import type React from 'react';
import { SendPulseBar } from '../../workbench/components/request-editor/response/SendPulse';
import type { WriteLanding } from './use-asked-write';

export const WorkingLine: React.FC<{ active: boolean; landing?: WriteLanding | null }> = ({
  active,
  landing = null,
}) => (
  <div style={{ position: 'relative', flex: '0 0 auto', height: 0 }}>
    <SendPulseBar inflight={active} landing={landing} axis="x" />
  </div>
);
