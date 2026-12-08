/**
 * HeldBackTag — the meta-strip tag for what a send went without because
 * this device held its leaf back (trust at arrival), rendered from the
 * snapshot's own `heldBack` and held references: the tag stays on a
 * response sent before its leaf was trusted. The tag counts the scripts
 * of the send's chain that did not run; the box lists each with every
 * secret not read, and offers the trust where the response's request is
 * known (`LeftOutFacts`). Once that request's leaf is trusted, an ended
 * send's tag and title say the past in the neutral tone, since the
 * response on the page is still the one that went without; a session
 * still open keeps saying "Not trusted", for it runs as it started. A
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
import { type ResponseLeaf, useResponseLeaf } from '../../../hooks/ResponseLeafContext';
import LeftOutFacts, { type LeafStanding } from '../../arrival-trust/LeftOutFacts';
import { type LeftOut, leftOutOf } from '../../arrival-trust/left-out';
import { useHeldTarget } from '../../arrival-trust/useHeldTarget';

/** Whether the send earns the tag — the strips gate their separator dot on this. */
export function heldBackHasBadge(
  heldBack: ExecutedHeldBack | undefined,
  sentAsWritten: readonly SentAsWrittenReference[] | undefined,
): boolean {
  return leftOutOf(heldBack, sentAsWritten) !== null;
}

const HeldBackView: React.FC<{
  leftOut: LeftOut;
  stillOpen: boolean;
  /** Absent on a surface that knows no request. */
  standing?: LeafStanding;
}> = ({ leftOut, stillOpen, standing }) => {
  const t = useT();
  const sentBefore = !stillOpen && standing?.target === null;
  const count = leftOut.scripts.length;
  return (
    <InfoPopover
      content={{
        title: t(
          sentBefore
            ? 'workbench.editors.request.arrivalTrust.titleSentBefore'
            : 'workbench.editors.request.arrivalTrust.title',
        ),
        kicker: t('workbench.editors.request.response.meta.kicker'),
        summary: t(
          stillOpen
            ? 'workbench.editors.request.arrivalTrust.leftOutSentenceOpen'
            : 'workbench.editors.request.arrivalTrust.leftOutSentence',
        ),
        description: <LeftOutFacts leftOut={leftOut} stillOpen={stillOpen} standing={standing} />,
        maxWidth: 420,
      }}
      trigger="hover"
    >
      <Tag
        color={sentBefore ? undefined : 'warning'}
        data-testid="oh-response-held-back"
        style={{ marginInlineEnd: 0, cursor: 'help' }}
      >
        {sentBefore
          ? count > 0
            ? t('workbench.editors.request.arrivalTrust.leftOutTagSentBefore', { count })
            : t('workbench.editors.request.arrivalTrust.leftOutTagSentBeforeBare')
          : count > 0
            ? t('workbench.editors.request.arrivalTrust.leftOutTag', { count })
            : t('workbench.editors.request.arrivalTrust.leftOutTagBare')}
      </Tag>
    </InfoPopover>
  );
};

/** The tag where the response's request is known: its leaf's standing is read live off this device's record. */
const HeldBackOfLeaf: React.FC<{ leftOut: LeftOut; stillOpen: boolean; leaf: ResponseLeaf }> = ({
  leftOut,
  stillOpen,
  leaf,
}) => {
  const target = useHeldTarget(leaf.collectionUid);
  return <HeldBackView leftOut={leftOut} stillOpen={stillOpen} standing={{ leaf, target }} />;
};

const HeldBackTag: React.FC<{
  heldBack: ExecutedHeldBack | undefined;
  sentAsWritten: readonly SentAsWrittenReference[] | undefined;
  /** The session or streaming call is still open: a trust reaches it
   *  only when it is started again, and the box says so. */
  stillOpen?: boolean;
}> = ({ heldBack, sentAsWritten, stillOpen = false }) => {
  const leaf = useResponseLeaf();
  const leftOut = useMemo(() => leftOutOf(heldBack, sentAsWritten), [heldBack, sentAsWritten]);
  if (leftOut === null) return null;
  return leaf === null ? (
    <HeldBackView leftOut={leftOut} stillOpen={stillOpen} />
  ) : (
    <HeldBackOfLeaf leftOut={leftOut} stillOpen={stillOpen} leaf={leaf} />
  );
};

export default HeldBackTag;
