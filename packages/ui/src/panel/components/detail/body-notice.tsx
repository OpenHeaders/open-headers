/**
 * What a Response or Preview notice says under its title, and the one act
 * it offers — shared by both tabs, which differ only in their titles.
 *
 *   - A WebSocket or an event stream has no body to show: the notice names
 *     the tab that lists its frames or events, and opens it.
 *   - A request whose content nothing kept: a later request to the same
 *     address is the one to read, where one is listed; a page that has
 *     loaded again without making the request has nothing a reload would
 *     bring; otherwise the host's way to have the next one kept — and where
 *     that way is a reload, the request's own "Send again" before it. A
 *     "Send again" that cannot for want of the request's body says
 *     nothing there: the notice has said the request was not kept.
 */

import type { MessageKey } from '@openheaders/i18n';
import { useT } from '@openheaders/ui/context/LocaleContext';
import type React from 'react';
import { useBodyCaptureControl } from '../../data/body-capture-control';
import {
  type BodyState,
  isUnkeptBody,
  type NotApplicableReason,
  notApplicableMessage,
  unavailableMessage,
} from '../../data/response-body-state';
import { addsToUnkeptNotice, type SendAgainOffer } from '../../data/send-again';
import { RequestAgainActions } from './RequestAgainActions';

export interface BodyNoticeLinks {
  /** Opens the row's Messages or EventStream tab. */
  onOpenStreamTab?: () => void;
  /** Opens a later request to the same address whose content is not lost; absent where none is listed. */
  onOpenNewerRequest?: () => void;
  /** That later request shares the path alone: its query differs. */
  newerQueryDiffers?: boolean;
  /** The page has loaded again since the request was made. */
  loadedAgain?: boolean;
  /** The request's own "Send again"; absent where it is not offered. */
  sendAgain?: SendAgainOffer | null;
}

export interface BodyNotice {
  detail: string;
  action?: React.ReactNode;
}

const STREAM_TAB_LABEL: Partial<Record<NotApplicableReason, MessageKey>> = {
  websocket: 'panel.inspector.bodyState.openMessages',
  'event-stream': 'panel.inspector.bodyState.openEventStream',
};

const NO_LINKS: BodyNoticeLinks = {};

/** The notice of a body that is not shown; `null` for a state that shows one or has its own fixed notice. */
export function useBodyNotice(state: BodyState, links: BodyNoticeLinks = NO_LINKS): BodyNotice | null {
  const t = useT();
  const captureOffer = useBodyCaptureControl();

  if (state.kind === 'not-applicable') {
    const streamTabLabel = STREAM_TAB_LABEL[state.reason];
    return {
      detail: notApplicableMessage(t, state.reason),
      action:
        streamTabLabel && links.onOpenStreamTab ? (
          <button
            type="button"
            className="dt-btn dt-btn-primary"
            data-testid="open-stream-tab"
            onClick={links.onOpenStreamTab}
          >
            {t(streamTabLabel)}
          </button>
        ) : undefined,
    };
  }
  if (state.kind !== 'unavailable') return null;
  if (!isUnkeptBody(state.reason)) return { detail: unavailableMessage(t, state.reason) };
  if (links.onOpenNewerRequest) {
    return {
      detail: t(
        links.newerQueryDiffers
          ? 'panel.inspector.bodyState.unavailable.newerOtherQuery'
          : 'panel.inspector.bodyState.unavailable.newerListed',
      ),
      action: (
        <button
          type="button"
          className="dt-btn dt-btn-primary"
          data-testid="open-newer-request"
          onClick={links.onOpenNewerRequest}
        >
          {t('panel.inspector.bodyState.openNewerRequest')}
        </button>
      ),
    };
  }
  if (links.loadedAgain && captureOffer?.reload) {
    return { detail: t('panel.inspector.bodyState.unavailable.notMadeAgain') };
  }
  return {
    detail: (state.reason === 'feed-closed' && captureOffer?.detail) || unavailableMessage(t, state.reason),
    action: captureOffer?.reload ? (
      <RequestAgainActions
        sendAgain={links.sendAgain && addsToUnkeptNotice(links.sendAgain) ? links.sendAgain : null}
        reload={captureOffer.reload}
      />
    ) : (
      captureOffer?.control
    ),
  };
}
