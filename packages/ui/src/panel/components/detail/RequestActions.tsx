/**
 * RequestActions — what is done with the request shown, whichever of its
 * sections is open: "Send again ▾" and, right of it, "Create API request".
 * They end the row of sections and stay there while the sections' names
 * scroll in the room they leave.
 *
 * Neither makes a rule: "Create API request" hands off to the API client,
 * under the workbench's API Requests mark, never the rule buttons' "Bi".
 *
 * Where the names and the two labels do not fit side by side the buttons
 * are drawn as their marks alone, and say their names on hover.
 */

import { useT } from '@openheaders/ui/context/LocaleContext';
import type { RefObject } from 'react';
import type { SendAgainOffer } from '../../data/send-again';
import { SendAgainMenu } from './SendAgainMenu';
import { ACTION_LABEL_CLASS, useLabelsFit } from './use-labels-fit';

interface RequestActionsProps {
  /** The request made again by its page; absent on a host that sends nothing again. */
  sendAgain?: SendAgainOffer | null;
  /** Open the request's copy to edit and send; absent on a host that hands no request over for an edit. */
  onEditAndSend?: (requestId: string) => void;
  onCreateApiRequest: () => void;
  /** The sections' names, which the buttons share their row with. */
  namesRef: RefObject<HTMLElement | null>;
  /** What the names read: the fit is read again when it changes. */
  names: string;
}

export function RequestActions({ sendAgain, onEditAndSend, onCreateApiRequest, namesRef, names }: RequestActionsProps) {
  const t = useT();
  const sendsAgain = sendAgain != null && onEditAndSend !== undefined;
  const createLabel = t('panel.inspector.headers.createApiRequest');
  const { ref, fits } = useLabelsFit<HTMLDivElement>(namesRef, `${names}\n${createLabel}\n${sendsAgain}`);

  return (
    <div
      ref={ref}
      className={fits ? 'dt-detail-actions' : 'dt-detail-actions dt-detail-actions--marks'}
      data-testid="request-actions"
    >
      {sendAgain && onEditAndSend && (
        <SendAgainMenu offer={sendAgain} onEditAndSend={onEditAndSend} markOnly={!fits} />
      )}
      <button
        type="button"
        className="dt-btn dt-btn--api dt-create-api"
        onClick={onCreateApiRequest}
        title={t('panel.inspector.headers.createApiRequestTitle')}
      >
        <span className={ACTION_LABEL_CLASS}>{createLabel}</span>
      </button>
    </div>
  );
}
