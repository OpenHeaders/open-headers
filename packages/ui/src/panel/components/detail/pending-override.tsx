/**
 * What the Response, Preview and Payload tabs draw around a comparison made
 * ahead of time — a request's own body beside the body a rule would hand
 * the page, or send in its place, on the next one — shared by the three.
 *
 *   - The line over the comparison says the rule applies from the next
 *     request and offers the ways to have it made again: the request's own
 *     "Send again", then the host's reload. Once the page has made the
 *     request again with the rule applied, it leads to that request, where
 *     the comparison is the real one.
 *   - A body a script works out cannot be shown ahead of time: its side
 *     says so.
 */

import { useT } from '@openheaders/ui/context/LocaleContext';
import { usePageReloadOffer } from '../../data/page-reload-offer';
import type { SendAgainOffer } from '../../data/send-again';
import { RequestAgainActions } from './RequestAgainActions';

export interface PendingOverrideLinks {
  /** Opens a later request the rule fired on; absent where none is listed. */
  onOpenNewerRequest?: () => void;
  /** That later request shares the path alone: its query differs. */
  newerQueryDiffers?: boolean;
  /** The request's own "Send again"; absent where it is not offered. */
  sendAgain?: SendAgainOffer | null;
}

interface PendingOverrideLineProps {
  ruleName: string;
  links?: PendingOverrideLinks;
}

export function PendingOverrideLine({ ruleName, links }: PendingOverrideLineProps) {
  const t = useT();
  const reloadOffer = usePageReloadOffer();
  const onOpenNewerRequest = links?.onOpenNewerRequest;
  return (
    <div className="dt-pending-override" data-testid="pending-override-line">
      {onOpenNewerRequest ? (
        <>
          <span>
            {t(
              links?.newerQueryDiffers
                ? 'panel.inspector.pendingOverride.madeAgainOtherQuery'
                : 'panel.inspector.pendingOverride.madeAgain',
            )}
          </span>
          <button
            type="button"
            className="dt-btn dt-btn-primary"
            data-testid="open-overridden-request"
            onClick={onOpenNewerRequest}
          >
            {t('panel.inspector.bodyState.openNewerRequest')}
          </button>
        </>
      ) : (
        <>
          <span>{t('panel.inspector.pendingOverride.appliesNext', { name: ruleName })}</span>
          <RequestAgainActions sendAgain={links?.sendAgain} reload={reloadOffer} />
        </>
      )}
    </div>
  );
}

/** The rule's side of the comparison where its body is a script: a response's, or the body a request sends. */
export function PendingScriptBody({ of = 'response' }: { of?: 'response' | 'request-body' }) {
  const t = useT();
  return (
    <div className="dt-response-view">
      <div className="dt-response-view-content">
        <div className="dt-response-notice">
          <strong>{t('panel.inspector.pendingOverride.scriptTitle')}</strong>
          <span className="dt-col-muted">
            {t(
              of === 'response'
                ? 'panel.inspector.pendingOverride.scriptDetail'
                : 'panel.inspector.pendingOverride.scriptRequestBodyDetail',
            )}
          </span>
        </div>
      </div>
    </div>
  );
}
