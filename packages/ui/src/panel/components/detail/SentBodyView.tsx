import { useT } from '@openheaders/ui/context/LocaleContext';
import type { BodyState } from '../../data/response-body-state';
import { type SentBodyWay, useSentBodyAnswer } from '../../data/sent-body';
import { useTabDebugStanding } from '../../data/tab-debug-standing';
import BodyStateView, { ResponseNotice } from './BodyStateView';
import { sentBodyNotice } from './sent-body-notice';

interface SentBodyViewProps {
  requestId: string;
  way: SentBodyWay;
  /** The Content-Type the request declared. */
  declaredMime: string;
  /** Bottom-toolbar action: the Payload section's override CTAs. */
  toolbarAction?: React.ReactNode;
}

/**
 * The Payload section's body for a row whose record does not hold it: read
 * from the debugger that watched the request while this is shown, and drawn
 * as a response's content is — a text in the viewer, bytes in hex — or one
 * notice of why it is not there.
 */
export default function SentBodyView({ requestId, way, declaredMime, toolbarAction }: SentBodyViewProps) {
  const t = useT();
  const standing = useTabDebugStanding();
  const answer = useSentBodyAnswer(requestId, way === 'ask');
  const notice = sentBodyNotice(t, way, answer, standing);

  if (notice) {
    return (
      <div className="dt-response-view" data-testid="sent-body-notice">
        <div className="dt-response-view-content">
          <ResponseNotice title={notice.title} detail={notice.detail} action={notice.control} />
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
