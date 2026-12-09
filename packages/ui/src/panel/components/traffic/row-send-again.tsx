/**
 * "Send again" from a row of the list, where no line about the request
 * stands to hold what comes back.
 *
 *   - The send itself: a refusal is said in a short message.
 *   - The question for a request that may change something: the row's menu
 *     has closed at the press, so the question opens in the menu's place.
 */

import { useT } from '@openheaders/ui/context/LocaleContext';
import { App } from 'antd';
import { useCallback } from 'react';
import { cannotSendAgainMessage, type SendAgainQuestion, sendRequestAgain } from '../../data/send-again';
import { SendAgainAsk } from '../SendAgainAsk';

export function useRowSendAgain(): (requestId: string, confirmed: boolean) => void {
  const t = useT();
  const { message } = App.useApp();
  return useCallback(
    (requestId, confirmed) => {
      void sendRequestAgain(requestId, confirmed).then((answer) => {
        if (!answer.ok) message.error(cannotSendAgainMessage(t, answer.reason));
      });
    },
    [t, message],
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
