/**
 * RequestEditAnswer — the lower half of a request's copy: the details of the
 * request its last send made, drawn as that request's own tab draws them.
 *
 * Before a send it says where the answer will show. Once the page sent the
 * copy it draws the new request as soon as the list holds it, and goes on
 * drawing it as its answer fills in. A send that was refused and made no
 * request: the half says why in its place, with the Debug mode control where
 * Debug mode is the way. One the page's own `fetch` failed on after it made a
 * request: that request's details, under one line that says the refusal and
 * ends with how the request says it failed.
 */

import { useT } from '@openheaders/ui/context/LocaleContext';
import { useState } from 'react';
import { type SendEditedRefusal, sendEditedWhy } from '../../data/edit-and-send';
import type { DetailSection } from '../../data/inspector-tab';
import type { RefusedSend, SentRequest } from '../../data/sent-request';
import { useTabDebugStanding } from '../../data/tab-debug-standing';
import Skeleton from '../detail/Skeleton';
import { RefusedSendLine } from '../RefusedSendLine';

/** Draws a listed request's details at the section asked for: the panel's own view of a request. */
export type DrawRequestDetails = (
  requestId: string,
  section: DetailSection,
  onSectionChange: (section: DetailSection) => void,
) => React.ReactNode;

/**
 * How the copy's last send went: what went out, or why nothing did — with
 * the request the page's own `fetch` made before it failed, where it made one.
 */
export type SendOutcome =
  | { readonly ok: true; readonly sent: SentRequest }
  | { readonly ok: false; readonly refusal: SendEditedRefusal; readonly made: RefusedSend | null };

interface RequestEditAnswerProps {
  /** A send is on its way and has not answered. */
  sending: boolean;
  /** `null` before the first send. */
  outcome: SendOutcome | null;
  /** The listed request a send made; `null` while the list holds none. */
  findSentRequest: (sent: SentRequest) => string | null;
  drawRequestDetails: DrawRequestDetails;
}

export function RequestEditAnswer({ sending, outcome, findSentRequest, drawRequestDetails }: RequestEditAnswerProps) {
  const t = useT();
  const standing = useTabDebugStanding();
  // The section stays the person's choice from one send to the next.
  const [section, setSection] = useState<DetailSection>('headers');

  if (sending) return <Skeleton />;
  if (outcome === null) {
    return (
      <div className="dt-editor-empty" data-testid="oh-request-edit-answer-empty">
        {t('panel.inspector.requestEdit.responseHere')}
      </div>
    );
  }
  if (!outcome.ok) {
    const why = sendEditedWhy(t, outcome.refusal, standing, outcome.made?.words);
    if (outcome.made) {
      return (
        <div className="dt-request-edit-answer" data-testid="oh-request-edit-refused">
          <div className="dt-pending-override">
            <RefusedSendLine sentence={why.sentence} />
          </div>
          {drawRequestDetails(outcome.made.requestId, section, setSection)}
        </div>
      );
    }
    return (
      <div className="dt-empty-hero" role="alert" data-testid="oh-request-edit-cannot">
        <strong>{why.sentence}</strong>
        {why.control != null && <span className="dt-again-way">{why.control}</span>}
      </div>
    );
  }
  const requestId = findSentRequest(outcome.sent);
  if (requestId === null) return <Skeleton />;
  return (
    <div className="dt-request-edit-answer" data-testid="oh-request-edit-answer">
      {drawRequestDetails(requestId, section, setSection)}
    </div>
  );
}
