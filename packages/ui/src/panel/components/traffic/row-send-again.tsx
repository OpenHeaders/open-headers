/**
 * "Send again" from a row of the list, where no line about the request
 * stands to hold what comes back.
 *
 *   - The send itself: a refusal is said in a short message, which ends
 *     with how the request a failed send made says it failed.
 *   - The question for a request that may change something: the row's menu
 *     has closed at the press, so the question opens in the menu's place.
 *   - A request that cannot be sent again: the menu's item is grey and
 *     opens a card beside it, as a submenu opens, with the sentence that
 *     says why and the Debug mode control where Debug mode is the way.
 */

import { useT } from '@openheaders/ui/context/LocaleContext';
import { App, ConfigProvider } from 'antd';
import { useCallback, useRef, useState } from 'react';
import {
  pressSendAgain,
  type SendAgainQuestion,
  type SendAgainRefusalReason,
  sendAgainWhy,
} from '../../data/send-again';
import { useListedRequests } from '../../data/sent-request';
import { useTabDebugStanding } from '../../data/tab-debug-standing';
import { SendAgainAsk } from '../SendAgainAsk';

export function useRowSendAgain(): (requestId: string, confirmed: boolean) => void {
  const t = useT();
  const { message } = App.useApp();
  const standing = useTabDebugStanding();
  const listed = useListedRequests();
  return useCallback(
    (requestId, confirmed) => {
      void pressSendAgain(requestId, confirmed, listed).then((refused) => {
        if (refused) message.error(sendAgainWhy(t, refused.reason, standing, refused.refusedWith).sentence);
      });
    },
    [t, message, standing, listed],
  );
}

/**
 * The menu's greyed "Send again". The card's own popups — the question
 * the Debug mode switch asks — open inside the card, so a press on them is
 * a press inside the menu and does not close it; and once something in the
 * card was pressed the card stays while the pointer crosses to that popup.
 */
export function RowSendAgainWhy({ reason }: { reason: SendAgainRefusalReason }) {
  const t = useT();
  const standing = useTabDebugStanding();
  const [open, setOpen] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);
  const why = sendAgainWhy(t, reason, standing);
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: hover card, as the menu's submenus
    <div
      className="dt-ctx-item dt-ctx-sub disabled"
      data-testid="send-again-why-item"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => {
        if (!cardRef.current?.contains(document.activeElement)) setOpen(false);
      }}
    >
      {/* The label alone is disabled: the card's control is not. */}
      <span aria-disabled>
        {t('panel.inspector.sendAgain.action')} {'▸'}
      </span>
      {open && (
        <div ref={cardRef} className="dt-ctx-menu dt-ctx-submenu dt-ctx-why" data-testid="send-again-why">
          {why.sentence}
          {why.control != null && (
            <ConfigProvider getPopupContainer={() => cardRef.current ?? document.body}>
              <div className="dt-ctx-why-way">{why.control}</div>
            </ConfigProvider>
          )}
        </div>
      )}
    </div>
  );
}

export interface RowSendAgainAskState {
  x: number;
  y: number;
  requestId: string;
  question: SendAgainQuestion;
}

interface RowSendAgainAskProps {
  state: RowSendAgainAskState;
  onClose: () => void;
}

export function RowSendAgainAsk({ state, onClose }: RowSendAgainAskProps) {
  const sendAgain = useRowSendAgain();
  return (
    <SendAgainAsk
      question={state.question}
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      onConfirm={() => sendAgain(state.requestId, true)}
    >
      <span className="dt-point-anchor" style={{ left: state.x, top: state.y }} />
    </SendAgainAsk>
  );
}
