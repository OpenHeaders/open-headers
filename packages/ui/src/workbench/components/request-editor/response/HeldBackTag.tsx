/**
 * HeldBackTag — the meta-strip tag for what a send went without because
 * this device held its leaf back (trust at arrival), rendered from the
 * snapshot's own `heldBack` and held references, never from the record
 * as it stands now: the tag stays on a response sent before its leaf
 * was trusted. The tag counts the scripts of the send's chain that did
 * not run; the box lists each with every secret not read, and offers
 * the trust where the response's request is known (`LeftOutFacts`). A
 * send that went without nothing renders nothing. Shared by the HTTP
 * strip, a failed send's header and the WS / MQTT / gRPC strips, beside
 * the as-written tag; a session's or a streaming call's strip mounts it
 * while still open too, off the frame that opened it (`stillOpen`).
 */

import type { ExecutedHeldBack, SentAsWrittenReference } from '@openheaders/core/types';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { InfoPopover } from '@openheaders/ui/shared/info-popover';
import { Tag } from 'antd';
import type React from 'react';
import { useMemo } from 'react';
import LeftOutFacts from '../../arrival-trust/LeftOutFacts';
import { leftOutOf } from '../../arrival-trust/left-out';

/** Whether the send earns the tag — the strips gate their separator dot on this. */
export function heldBackHasBadge(
  heldBack: ExecutedHeldBack | undefined,
  sentAsWritten: readonly SentAsWrittenReference[] | undefined,
): boolean {
  return leftOutOf(heldBack, sentAsWritten) !== null;
}

const HeldBackTag: React.FC<{
  heldBack: ExecutedHeldBack | undefined;
  sentAsWritten: readonly SentAsWrittenReference[] | undefined;
  /** The session or streaming call is still open: a trust reaches it
   *  only when it is started again, and the box says so. */
  stillOpen?: boolean;
}> = ({ heldBack, sentAsWritten, stillOpen = false }) => {
  const t = useT();
  const leftOut = useMemo(() => leftOutOf(heldBack, sentAsWritten), [heldBack, sentAsWritten]);
  if (leftOut === null) return null;
  return (
    <InfoPopover
      content={{
        title: t('workbench.editors.request.arrivalTrust.title'),
        kicker: t('workbench.editors.request.response.meta.kicker'),
        summary: t(
          stillOpen
            ? 'workbench.editors.request.arrivalTrust.leftOutSentenceOpen'
            : 'workbench.editors.request.arrivalTrust.leftOutSentence',
        ),
        description: <LeftOutFacts leftOut={leftOut} stillOpen={stillOpen} />,
        maxWidth: 420,
      }}
      trigger="hover"
    >
      <Tag color="warning" data-testid="oh-response-held-back" style={{ marginInlineEnd: 0, cursor: 'help' }}>
        {leftOut.scripts.length > 0
          ? t('workbench.editors.request.arrivalTrust.leftOutTag', { count: leftOut.scripts.length })
          : t('workbench.editors.request.arrivalTrust.leftOutTagBare')}
      </Tag>
    </InfoPopover>
  );
};

export default HeldBackTag;
