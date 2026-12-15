/**
 * The marks on a row's line of a spec's page that say what kind of part
 * it is before its row is opened (`spec-visual.css`): an operation's
 * direction, as a word in a wash of its tone — what is sent, what
 * arrives — the text's own word where it writes one (`said`); that an
 * operation says what answers it; and a server's
 * protocol, in the colour the app gives the requests that speak it, and
 * in the line's quiet words where the app sends none of its kind.
 */

import type { AsyncApiOperationAction } from '@openheaders/core/asyncapi';
import { useT } from '@openheaders/ui/context/LocaleContext';
import type React from 'react';
import { REQUEST_KIND_COLORS } from '../../sidebar/icons';
import { specOutlineActionMark } from '../../sidebar/spec-outline-rows';
import { isMqttProtocol, isWsProtocol } from '../ws-collection-plan';
import './spec-visual.css';

export const DirectionMark: React.FC<{ action: AsyncApiOperationAction; said?: string }> = ({ action, said }) => {
  const t = useT();
  return (
    <span
      className={`oh-spec-visual-mark oh-spec-visual-mark-${action}`}
      data-testid="spec-visual-row-action"
      data-action={action}
    >
      {said ?? specOutlineActionMark(action, t).label}
    </span>
  );
};

export const ReplyMark: React.FC = () => {
  const t = useT();
  return (
    <span className="oh-spec-visual-mark oh-spec-visual-mark-reply" data-testid="spec-visual-row-reply">
      {t('workbench.editors.spec.visual.reply')}
    </span>
  );
};

/** The colour of the requests that speak a protocol; none for one the app sends no request of. */
function protocolColor(protocol: string): string | undefined {
  if (isWsProtocol(protocol)) return REQUEST_KIND_COLORS.websocket;
  if (isMqttProtocol(protocol)) return REQUEST_KIND_COLORS.mqtt;
  return undefined;
}

export const ProtocolMark: React.FC<{ protocol: string }> = ({ protocol }) => (
  <span
    className="oh-spec-visual-mark oh-spec-visual-mark-protocol"
    style={{ color: protocolColor(protocol) }}
    data-testid="spec-visual-row-protocol"
  >
    {protocol}
  </span>
);
