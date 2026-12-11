/**
 * SendAgainMenu — "Send again ▾" on the General summary, left of "Create
 * API request": the two ways a listed request is made again by its page,
 * in the header sections' `Copy ▾` format.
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
import { type SendAgainOffer, sendAgainWhy } from '../../../data/send-again';
import { useSendAgainAsking } from '../../../data/send-again-asking';
import { useTabDebugStanding } from '../../../data/tab-debug-standing';
import { SendAgainAsk } from '../../SendAgainAsk';
import { useRowSendAgain } from '../../traffic/row-send-again';

interface SendAgainMenuProps {
  offer: SendAgainOffer;
  onEditAndSend: (requestId: string) => void;
}

export function SendAgainMenu({ offer, onEditAndSend }: SendAgainMenuProps) {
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
      className={why ? 'dt-btn dt-header-send-again-cannot' : 'dt-btn'}
      data-testid="send-again-menu"
      aria-expanded={open}
      /* The trigger sits inside a <details> summary — preventDefault
       * stops the disclosure toggle. */
      onClick={(e) => {
        e.preventDefault();
        setOpen((v) => !v);
      }}
    >
      <CaretRightOutlined style={{ fontSize: 10, marginRight: 4 }} />
      {t('panel.inspector.sendAgain.action')} ▾
    </button>
  );

  return (
    <div className="dt-header-cta-dropdown dt-header-send-again">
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
            onClick={(e) => {
              e.preventDefault();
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
            onClick={(e) => {
              e.preventDefault();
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
        // biome-ignore lint/a11y/noStaticElementInteractions: a press in the card must not fold the section
        <div
          className="dt-ctx-menu dt-ctx-why dt-header-send-again-why"
          data-testid="send-again-menu-why"
          onClick={(e) => e.preventDefault()}
        >
          {why.sentence}
          {why.control != null && <div className="dt-ctx-why-way">{why.control}</div>}
        </div>
      )}
    </div>
  );
}
