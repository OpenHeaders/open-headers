/**
 * SendAgainMenu — "Send again ▾" at the end of a request's row of sections,
 * left of "Create API request": the two ways a listed request is made again
 * by its page, in the header sections' `Copy ▾` format.
 *
 *   - "Edit and Send again" opens the request's copy in a tab of its own.
 *   - "Send only" has the page make the request again as it was. One that
 *     may change something asks first, from the button; a refusal is said
 *     in a short message, as from a row's menu.
 *
 * A request that cannot be sent again keeps the button, grey: a press
 * opens the card a row's greyed menu item opens, with the sentence that
 * says why and the Debug mode control where Debug mode is the way.
 */

import { CaretRightOutlined } from '@ant-design/icons';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { useState } from 'react';
import { type SendAgainOffer, sendAgainWhy } from '../../data/send-again';
import { useSendAgainAsking } from '../../data/send-again-asking';
import { useTabDebugStanding } from '../../data/tab-debug-standing';
import { SendAgainAsk } from '../SendAgainAsk';
import { useRowSendAgain } from '../traffic/row-send-again';
import { ACTION_LABEL_CLASS } from './use-labels-fit';

interface SendAgainMenuProps {
  offer: SendAgainOffer;
  onEditAndSend: (requestId: string) => void;
  /** The button is drawn as its mark alone, and says its name on hover. */
  markOnly?: boolean;
}

export function SendAgainMenu({ offer, onEditAndSend, markOnly = false }: SendAgainMenuProps) {
  const t = useT();
  const standing = useTabDebugStanding();
  const sendAgain = useRowSendAgain();
  const { asks } = useSendAgainAsking();
  const [open, setOpen] = useState(false);
  const [asking, setAsking] = useState(false);
  const why = offer.cannot !== undefined ? sendAgainWhy(t, offer.cannot, standing) : null;
  // A request that may change something goes on the person's yes: given at
  // the question, or once for all by its tick.
  const question = asks ? offer.ask : undefined;

  const trigger = (
    <button
      type="button"
      className={why ? 'dt-btn dt-send-again-cannot' : 'dt-btn'}
      data-testid="send-again-menu"
      aria-expanded={open}
      title={markOnly ? t('panel.inspector.sendAgain.action') : undefined}
      onClick={() => setOpen((v) => !v)}
    >
      <CaretRightOutlined style={{ fontSize: 10, marginRight: 4 }} />
      <span className={ACTION_LABEL_CLASS}>{t('panel.inspector.sendAgain.action')}</span> ▾
    </button>
  );

  return (
    <div className="dt-send-again-menu">
      {question ? (
        // The question opens on "Send only", not on a press of the button.
        <SendAgainAsk
          question={question}
          open={asking}
          onOpenChange={(next) => {
            if (!next) setAsking(false);
          }}
          onConfirm={() => sendAgain(offer.requestId, true)}
        >
          {trigger}
        </SendAgainAsk>
      ) : (
        trigger
      )}
      {open && !why && (
        <div className="dt-header-copy-menu" role="menu">
          <button
            type="button"
            role="menuitem"
            data-testid="send-again-menu-edit"
            onClick={() => {
              setOpen(false);
              onEditAndSend(offer.requestId);
            }}
          >
            {t('panel.inspector.sendAgain.editAndSend')}
          </button>
          <button
            type="button"
            role="menuitem"
            data-testid="send-again-menu-only"
            onClick={() => {
              setOpen(false);
              if (question) setAsking(true);
              else sendAgain(offer.requestId, offer.ask !== undefined);
            }}
          >
            {t('panel.inspector.sendAgain.sendOnly')}
          </button>
        </div>
      )}
      {open && why && (
        <div className="dt-ctx-menu dt-ctx-why dt-send-again-why" data-testid="send-again-menu-why">
          {why.sentence}
          {why.control != null && <div className="dt-ctx-why-way">{why.control}</div>}
        </div>
      )}
    </div>
  );
}
