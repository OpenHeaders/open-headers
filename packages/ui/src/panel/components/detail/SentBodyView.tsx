import { useT } from '@openheaders/ui/context/LocaleContext';
import { useBodyCaptureControl } from '../../data/body-capture-control';
import type { BodyState } from '../../data/response-body-state';
import { type SentBodyWay, useSentBodyAnswer } from '../../data/sent-body';
import { useTabDebugStanding } from '../../data/tab-debug-standing';
import { ReloadPageOffer } from '../ReloadPageOffer';
import BodyStateView, { ResponseNotice } from './BodyStateView';
import { sentBodyNotice } from './sent-body-notice';

/** Where the notice of a body nothing kept can lead. */
export interface SentBodyLinks {
  /** Opens a later copy of the request whose body is shown; absent where none is listed. */
  onOpenNewerRequest?: () => void;
  /** The page has loaded again since the request was made. */
  loadedAgain?: boolean;
}

interface SentBodyViewProps {
  requestId: string;
  way: SentBodyWay;
  links?: SentBodyLinks;
  /** The Content-Type the request declared. */
  declaredMime: string;
  /** Bottom-toolbar action: the Payload section's override CTAs. */
  toolbarAction?: React.ReactNode;
}

interface WayForward {
  action?: React.ReactNode;
  /** Said in the place of the notice's own sentence. */
  detail?: string;
}

const NO_WAY: WayForward = {};

/**
 * Where a notice of a body nothing kept leads, as a response's notice does:
 * to a later copy of the request whose body is shown, else to the host's
 * reload — and once the page has loaded again without making the request, a
 * reload would bring nothing: the notice says that, and offers none.
 */
function useWayForward(leadsOn: boolean, links: SentBodyLinks | undefined): WayForward {
  const t = useT();
  const reload = useBodyCaptureControl()?.reload;
  if (!leadsOn) return NO_WAY;
  if (links?.onOpenNewerRequest) {
    return {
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
  if (!reload) return NO_WAY;
  if (links?.loadedAgain) return { detail: t('panel.inspector.bodyState.unavailable.notMadeAgain') };
  return { action: <ReloadPageOffer onReload={reload.onReload} shortcut={reload.shortcut} /> };
}

/**
 * The Payload section's body for a row whose record does not hold it: read
 * from the debugger that watched the request while this is shown, and drawn
 * as a response's content is — a text in the viewer, bytes in hex — or one
 * notice of why it is not there, with the way on where there is one.
 */
export default function SentBodyView({ requestId, way, links, declaredMime, toolbarAction }: SentBodyViewProps) {
  const t = useT();
  const standing = useTabDebugStanding();
  const answer = useSentBodyAnswer(requestId, way === 'ask');
  const notice = sentBodyNotice(t, way, answer, standing);
  const wayForward = useWayForward(notice?.leadsOn === true, links);

  if (notice) {
    return (
      <div className="dt-response-view" data-testid="sent-body-notice">
        <div className="dt-response-view-content">
          <ResponseNotice
            title={notice.title}
            detail={wayForward.detail ?? notice.detail}
            action={notice.control ?? wayForward.action}
          />
        </div>
        {toolbarAction && (
          <div className="dt-response-toolbar">
            <div className="dt-response-toolbar-left">{toolbarAction}</div>
          </div>
        )}
      </div>
    );
  }

  const state: BodyState = !answer?.ok
    ? { kind: 'loading' }
    : answer.body.encoding === 'base64'
      ? { kind: 'binary', base64: answer.body.content }
      : { kind: 'text', content: answer.body.content };
  return <BodyStateView state={state} declaredMime={declaredMime} toolbarAction={toolbarAction} />;
}
