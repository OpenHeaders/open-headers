/**
 * The ways to have one request made again, drawn where a line about that
 * request leads on: its own "Send again" first, then the host's reload of
 * the whole page.
 *
 *   - A request that can be sent again: "Send again" is the filled button
 *     and the reload stands plain beside it. One that may change something
 *     asks first, from the button, unless the question's tick has stopped
 *     it. A press that sent nothing puts the button back with the reason
 *     beside it — and where the page's own `fetch` failed, on a line of its
 *     own under the buttons, after the mark a failed request's row carries
 *     and ending with how the request that `fetch` made says it failed.
 *   - One that cannot — as the panel reads it, or as the host answered a
 *     press: a sentence says why in the button's place, with the Debug mode
 *     control beside it where Debug mode is the way, and the reload after.
 *   - One "Send again" was never the way for — an image, a document: the
 *     reload alone.
 */

import { CaretRightOutlined } from '@ant-design/icons';
import { useT } from '@openheaders/ui/context/LocaleContext';
import type { PageReloadOffer } from '../../data/page-reload-offer';
import { type SendAgainOffer, saidInLine, sendAgainWhy, useSendAgainPress } from '../../data/send-again';
import { useSendAgainAsking } from '../../data/send-again-asking';
import { useTabDebugStanding } from '../../data/tab-debug-standing';
import { RefusedSendLine } from '../RefusedSendLine';
import { ReloadPageOffer } from '../ReloadPageOffer';
import { SendAgainAsk } from '../SendAgainAsk';

interface RequestAgainActionsProps {
  sendAgain?: SendAgainOffer | null;
  /** The host's reload of the page; `null` where it has none. */
  reload: PageReloadOffer | null;
}

export function RequestAgainActions({ sendAgain, reload }: RequestAgainActionsProps) {
  if (sendAgain && saidInLine(sendAgain)) {
    return <SendAgainFirst key={sendAgain.requestId} offer={sendAgain} reload={reload} />;
  }
  return reload ? <ReloadPageOffer onReload={reload.onReload} shortcut={reload.shortcut} /> : null;
}

function SendAgainFirst({ offer, reload }: { offer: SendAgainOffer; reload: PageReloadOffer | null }) {
  const t = useT();
  const standing = useTabDebugStanding();
  const { sending, refusal, refusedWith, settled, send } = useSendAgainPress(offer.requestId);
  const reason = offer.cannot ?? refusal;
  const why = reason != null ? sendAgainWhy(t, reason, standing, refusedWith) : null;
  const pageRefused = reason === 'page-refused';
  const canSend = offer.cannot === undefined && !settled;
  // A request that may change something goes on the person's yes: given at
  // the question, or once for all by its tick.
  const { asks } = useSendAgainAsking();
  const question = asks ? offer.ask : undefined;
  const button = (
    <button
      type="button"
      className="dt-btn dt-btn-primary"
      data-testid="send-again"
      disabled={sending}
      onClick={question ? undefined : () => send(offer.ask !== undefined)}
    >
      <CaretRightOutlined style={{ fontSize: 10, marginRight: 4 }} />
      {t('panel.inspector.sendAgain.action')}
    </button>
  );
  return (
    <>
      <div className="dt-again-actions">
        {canSend &&
          (question ? (
            <SendAgainAsk question={question} onConfirm={() => send(true)}>
              {button}
            </SendAgainAsk>
          ) : (
            button
          ))}
        {why && !pageRefused && (
          <span className="dt-again-cannot dt-col-muted" data-testid="send-again-cannot">
            {why.sentence}
          </span>
        )}
        {why?.control != null && (
          <span className="dt-again-way" data-testid="send-again-way">
            {why.control}
          </span>
        )}
        {reload && <ReloadPageOffer onReload={reload.onReload} shortcut={reload.shortcut} plain={canSend} />}
      </div>
      {why && pageRefused && <RefusedSendLine sentence={why.sentence} muted />}
    </>
  );
}
