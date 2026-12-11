/**
 * SendMessageSection — the body of a socket's "Send message" section, and of
 * an event stream's "Send event": which of the two, the draft says.
 *
 * A message is passed on by the debugger on the tab. Where none is on it the
 * section says so in the composer's place, with the control that brings
 * Debug mode; what was typed is kept by the view and is there again once the
 * composer is. The composer itself — the workbench's editor — is loaded when
 * the section first opens, so the panel's first paint carries none of it.
 */

import type { RequestLifecycle } from '@openheaders/core/request-lifecycle';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { lazy, Suspense } from 'react';
import { type MessageDraft, readStreamSend } from '../../../data/stream-send';
import { useTabDebugStanding } from '../../../data/tab-debug-standing';
import Skeleton from '../Skeleton';

const MessageComposer = lazy(() => import('./MessageComposer'));

interface SendMessageSectionProps {
  lifecycle: RequestLifecycle;
  draft: MessageDraft;
  onDraftChange: (changed: Partial<MessageDraft>) => void;
  /** Counts the asks to write: each puts the cursor in the editor. */
  focusAt: number;
}

export default function SendMessageSection({ lifecycle, draft, onDraftChange, focusAt }: SendMessageSectionProps) {
  const t = useT();
  const standing = useTabDebugStanding();
  const cannot = readStreamSend(lifecycle, standing?.keeping ?? null);
  if (cannot === 'debugger-off') {
    const paused = standing?.keeping === 'paused';
    return (
      <div className="dt-empty-hero dt-stream-send-needs" data-testid="stream-send-needs-debug">
        <strong>
          {paused
            ? t('shared.chrome.debug.pausedOnTab')
            : draft.event !== undefined
              ? t('panel.inspector.sse.send.needsDebugMode')
              : t('panel.inspector.messages.send.needsDebugMode')}
        </strong>
        {standing?.control != null && <span className="dt-again-way">{standing.control}</span>}
      </div>
    );
  }
  return (
    <Suspense fallback={<Skeleton />}>
      <MessageComposer
        requestId={lifecycle.requestId}
        draft={draft}
        onDraftChange={onDraftChange}
        cannot={cannot}
        focusAt={focusAt}
      />
    </Suspense>
  );
}
