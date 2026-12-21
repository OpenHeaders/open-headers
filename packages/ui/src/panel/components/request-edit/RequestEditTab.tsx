/**
 * RequestEditTab — "Edit and Send again": one listed request opened as a
 * copy to change by hand, in a tab beside the request's own.
 *
 * The copy is read from the host when the tab opens: the request its row
 * would be sent again as, its body whole. A request that cannot be sent
 * again is not handed over, and the tab says why in the copy's place, with
 * the Debug mode control where Debug mode is the way; it is read again when
 * what keeps the tab's requests changes.
 *
 * The form is the request editor's own request half over the details of the
 * request its send made, loaded when a copy first opens so the panel's first
 * paint carries none of it.
 */

import type { RequestToEditAnswer } from '@openheaders/core/request-lifecycle';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { readRequestToEdit } from '../../data/edit-and-send';
import type { RequestEditInspectorTab } from '../../data/inspector-tab';
import { sendAgainWhy } from '../../data/send-again';
import type { SentRequest } from '../../data/sent-request';
import { useTabDebugStanding } from '../../data/tab-debug-standing';
import Skeleton from '../detail/Skeleton';
import type { DrawRequestDetails } from './RequestEditAnswer';

const RequestEditForm = lazy(() => import('./RequestEditForm'));

interface RequestEditTabProps {
  tab: RequestEditInspectorTab;
  /** Mirrors whether the copy holds changes that were not sent (pill dot, close guard). */
  onDirtyChange?: (dirty: boolean) => void;
  /** The listed request a send made; `null` while the list holds none. */
  findSentRequest: (sent: SentRequest) => string | null;
  /** Draws a listed request's details: those of the request a send made. */
  drawRequestDetails: DrawRequestDetails;
}

export function RequestEditTab({ tab, onDirtyChange, findSentRequest, drawRequestDetails }: RequestEditTabProps) {
  const t = useT();
  const standing = useTabDebugStanding();
  const keeping = standing?.keeping ?? null;
  const [read, setRead] = useState<RequestToEditAnswer | null>(null);
  // A copy once read is the person's to change: it is never read over.
  const held = useRef(false);

  // biome-ignore lint/correctness/useExhaustiveDependencies: read again when what keeps the requests changes
  useEffect(() => {
    if (held.current) return;
    let live = true;
    void readRequestToEdit(tab.requestId).then((answer) => {
      if (!live) return;
      held.current = answer.ok;
      setRead(answer);
    });
    return () => {
      live = false;
    };
  }, [tab.requestId, keeping]);

  if (read === null) return <Skeleton />;
  if (!read.ok) {
    const why = sendAgainWhy(t, read.reason, standing);
    return (
      <div className="dt-empty-hero" data-testid="oh-request-edit-cannot-open">
        <strong>{why.sentence}</strong>
        {why.control != null && <span className="dt-again-way">{why.control}</span>}
      </div>
    );
  }
  return (
    <Suspense fallback={<Skeleton />}>
      <RequestEditForm
        requestId={tab.requestId}
        request={read.request}
        onDirtyChange={onDirtyChange}
        findSentRequest={findSentRequest}
        drawRequestDetails={drawRequestDetails}
      />
    </Suspense>
  );
}
