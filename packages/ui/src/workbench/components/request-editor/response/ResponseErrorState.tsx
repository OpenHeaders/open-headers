/**
 * Error state for a failed send — there is no wire response to tab
 * through, so the pane explains the failure instead of mounting an
 * empty Body/Headers tab set with the error crammed into the header.
 * Mirrors ResponseEmptyState's centered grey-icon layout so the two
 * placeholder states read as one family.
 *
 * Certificate rejections additionally render the runtime's remedy:
 * the browser's `open-in-tab` hint gets the CertTrustSteps walkthrough
 * — open in tab → accept warning → resend — laid out to match the
 * pane's shape (a stacked editor split gives a wide pane, steps in a
 * row; a side-by-side split a narrow one, steps stacked); the node
 * runtime's `trust-certificate` hint gets the TrustCertificateOffer —
 * the presented chain and the pin-on-device / add-to-workspace gesture.
 *
 * A send that went without something because this device held its leaf
 * back (trust at arrival) is not the send the person wrote, so where
 * its request is known the transport's advice gives way to the hold's
 * own sentence and the press that trusts the leaf; once trusted, a
 * checked line and a press that sends again (`HeldFailure`).
 */

import { DisconnectOutlined } from '@ant-design/icons';
import type { ExecutedHeldBack, ExecutedRequestErrorHint, SentAsWrittenReference } from '@openheaders/core/types';
import { Button, Typography, theme } from 'antd';
import type React from 'react';
import { useMemo } from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { type ResponseLeaf, useResponseLeaf } from '../../../hooks/ResponseLeafContext';
import ArrivalTrustPress from '../../arrival-trust/ArrivalTrustPress';
import DeveloperModeLine from '../../arrival-trust/DeveloperModeLine';
import { leftOutOf } from '../../arrival-trust/left-out';
import TrustedNowLine from '../../arrival-trust/TrustedNowLine';
import { useHeldTarget } from '../../arrival-trust/useHeldTarget';
import PeerExecuteDisabledNotice, { peerExecuteRefusalKind } from '../../shared/PeerExecuteDisabledNotice';
import type { RequestEditorLayout } from '../useRequestEditorLayout';
import { useScriptExecutionMode } from '../use-script-execution-mode';
import CertTrustSteps from './CertTrustSteps';
import TrustCertificateOffer from './TrustCertificateOffer';

const { Text } = Typography;

const FACT_COLUMN: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  gap: 2,
  maxWidth: 460,
};

/**
 * The fact in the text tone, the advice — what to check — under it in
 * the secondary tone; one test id over both so a reader of the error
 * state gets the whole line.
 */
const FactAndAdvice: React.FC<{ error: string; advice: string | undefined }> = ({ error, advice }) => (
  <div data-testid="oh-response-error" style={FACT_COLUMN}>
    <Text style={{ fontSize: 12 }}>{error}</Text>
    {advice !== undefined && (
      <Text type="secondary" style={{ fontSize: 12 }} data-testid="oh-response-error-advice">
        {advice}
      </Text>
    )}
  </div>
);

/**
 * The failure of a send that went without something, for the request
 * it answers for, read live off this device's record: while the leaf is
 * held, the hold's sentence under the fact and the press that trusts
 * it; once trusted, a checked line and the press that sends again.
 * Until the record is read it draws as any failure does.
 */
const HeldFailure: React.FC<{
  error: string;
  advice: string | undefined;
  leaf: ResponseLeaf;
  onResend: (() => void) | undefined;
}> = ({ error, advice, leaf, onResend }) => {
  const t = useT();
  const target = useHeldTarget(leaf.collectionUid);
  const control = useScriptExecutionMode(leaf.workspaceId);

  if (target === undefined) return <FactAndAdvice error={error} advice={advice} />;
  if (target === null) {
    return (
      <>
        <div data-testid="oh-response-error" style={FACT_COLUMN}>
          <Text style={{ fontSize: 12 }}>{error}</Text>
          <TrustedNowLine testId="oh-response-error-trusted" />
        </div>
        {onResend !== undefined && (
          <Button type="primary" size="small" onClick={onResend} data-testid="oh-response-error-send-again">
            {t('workbench.editors.request.arrivalTrust.sendAgain')}
          </Button>
        )}
      </>
    );
  }
  return (
    <>
      <div data-testid="oh-response-error" style={FACT_COLUMN}>
        <Text style={{ fontSize: 12 }}>{error}</Text>
        <Text type="secondary" style={{ fontSize: 12 }} data-testid="oh-response-error-held">
          {t('workbench.editors.request.arrivalTrust.leftOutSentence')}
        </Text>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, maxWidth: 460 }}>
        {control.available && control.mode === 'developer' && <DeveloperModeLine />}
        <ArrivalTrustPress target={target} />
      </div>
    </>
  );
};

const ResponseErrorState: React.FC<{
  error: string;
  /** The classified failure's advice — what to check — painted in the
   *  secondary tone under the fact, never as part of it. */
  advice?: string;
  hint?: ExecutedRequestErrorHint;
  /** What the send's own snapshot says it went without (trust at arrival). */
  heldBack?: ExecutedHeldBack;
  sentAsWritten?: readonly SentAsWrittenReference[];
  layout: RequestEditorLayout;
  /** Resend after a trust gesture (the node remedy, a held send once trusted). */
  onResend?: () => void;
  /** What the editor knows of this failure, under the fact — a mock that is not running. */
  note?: React.ReactNode;
}> = ({ error, advice, hint, heldBack, sentAsWritten, layout, onResend, note }) => {
  const { token } = theme.useToken();
  const t = useT();
  const leaf = useResponseLeaf();
  const wentWithout = useMemo(() => leftOutOf(heldBack, sentAsWritten) !== null, [heldBack, sentAsWritten]);
  const refusalKind = peerExecuteRefusalKind(error);
  return (
    <div
      className="rules-thin-scrollbar"
      style={{
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        minHeight: 0,
        padding: 24,
        textAlign: 'center',
        overflowY: 'auto',
      }}
    >
      <DisconnectOutlined style={{ fontSize: 20, color: token.colorTextQuaternary }} />
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 6 }}>
        <Text strong style={{ fontSize: 12 }}>
          {t('workbench.editors.request.response.error.title')}
        </Text>
        {hint?.netError !== undefined && (
          <Text
            type="secondary"
            style={{
              fontSize: 11,
              fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
            }}
          >
            {`(${hint.netError})`}
          </Text>
        )}
      </div>
      {refusalKind !== null ? (
        // The peer-plane opt-in refusal (a forwarded send) renders the
        // host-aware notice instead of the raw wire text.
        <PeerExecuteDisabledNotice kind={refusalKind} />
      ) : hint?.certificate ? (
        // Certificate rejection (wire-confirmed or heuristic): the
        // prose collapses to one actionable line — the steps below
        // carry the walkthrough, the code (when recovered) rides
        // beside the title.
        <Text type="secondary" style={{ fontSize: 12 }} data-testid="oh-response-error">
          {t('workbench.editors.request.response.error.certSteps.summary')}
        </Text>
      ) : wentWithout && leaf !== null ? (
        <HeldFailure error={error} advice={advice} leaf={leaf} onResend={onResend} />
      ) : (
        <FactAndAdvice error={error} advice={advice} />
      )}
      {note}
      {hint?.kind === 'open-in-tab' && (
        // Split vocabulary: layout 'vertical' stacks the panes, so the
        // response pane spans the editor's width → steps fit in a row;
        // 'horizontal' puts the panes side-by-side → stack the steps.
        <CertTrustSteps url={hint.url} direction={layout === 'vertical' ? 'horizontal' : 'vertical'} />
      )}
      {hint?.kind === 'trust-certificate' && <TrustCertificateOffer hint={hint} onResend={onResend} />}
    </div>
  );
};

export default ResponseErrorState;
