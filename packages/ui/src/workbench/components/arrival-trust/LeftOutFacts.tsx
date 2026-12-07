/**
 * LeftOutFacts — the body of the strip's "Not trusted" box: what the
 * send went without, a row each, and under it what the person can do
 * now. The rows are the send's own (`left-out.ts`); the foot is read
 * live, for the request the response answers for: while its leaf is
 * still held, the one press that trusts it; once trusted, a line that
 * says so, since the response on the page is still the one that went
 * without. A surface that knows no request (no `ResponseLeafProvider`)
 * draws the rows alone. Under a session that is still open (`stillOpen`)
 * the foot says to start it again: a session reads its trust once, where
 * it connects.
 */

import { Typography, theme } from 'antd';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { type ResponseLeaf, useResponseLeaf } from '../../hooks/ResponseLeafContext';
import { scriptLevelLabel } from '../request-editor/response/ScriptChainTag';
import { useScriptExecutionMode } from '../request-editor/use-script-execution-mode';
import { SCRIPT_SLOT_BY_KIND } from '../script-editor/script-slots';
import ArrivalTrustPress from './ArrivalTrustPress';
import DeveloperModeLine from './DeveloperModeLine';
import type { LeftOut } from './left-out';
import { useHeldTarget } from './useHeldTarget';

const { Text } = Typography;

const ROW: React.CSSProperties = { display: 'contents' };

const LeftOutFoot: React.FC<{ leaf: ResponseLeaf; stillOpen: boolean }> = ({ leaf, stillOpen }) => {
  const t = useT();
  const target = useHeldTarget(leaf.collectionUid);
  const control = useScriptExecutionMode(leaf.workspaceId);

  if (target === undefined) return null;
  if (target === null) {
    return (
      <Text type="secondary" data-testid="oh-left-out-trusted" style={{ fontSize: 11, lineHeight: 1.4 }}>
        {t(
          stillOpen
            ? 'workbench.editors.request.arrivalTrust.trustedNowStart'
            : 'workbench.editors.request.arrivalTrust.trustedNow',
        )}
      </Text>
    );
  }
  return (
    <>
      {control.available && control.mode === 'developer' && <DeveloperModeLine />}
      <ArrivalTrustPress
        target={target}
        note={t(
          stillOpen
            ? 'workbench.editors.request.arrivalTrust.trustThenStart'
            : 'workbench.editors.request.arrivalTrust.trustThenTry',
        )}
      />
    </>
  );
};

const LeftOutFacts: React.FC<{ leftOut: LeftOut; stillOpen?: boolean }> = ({ leftOut, stillOpen = false }) => {
  const { token } = theme.useToken();
  const t = useT();
  const leaf = useResponseLeaf();
  const notRun = t('workbench.editors.request.arrivalTrust.notRun');
  const notRead = t('workbench.editors.request.arrivalTrust.notRead');

  return (
    <div data-testid="oh-left-out-box" style={{ display: 'flex', flexDirection: 'column', gap: 8, minWidth: 260 }}>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'auto 1fr',
          gap: '2px 12px',
          padding: '10px 12px',
          borderRadius: token.borderRadiusLG,
          border: `1px solid ${token.colorBorderSecondary}`,
        }}
      >
        {leftOut.scripts.map((script) => (
          <div key={`${script.kind}:${script.level}:${script.uid}`} data-testid="oh-left-out-script" style={ROW}>
            <Text type="secondary" style={{ fontSize: 12 }}>
              {notRun}
            </Text>
            <Text style={{ fontSize: 12 }}>
              {`${t(SCRIPT_SLOT_BY_KIND[script.kind].labelKey)} · ${scriptLevelLabel(script, t)}`}
            </Text>
          </div>
        ))}
        {leftOut.references.map((reference) => (
          <div key={reference} data-testid="oh-left-out-reference" style={ROW}>
            <Text type="secondary" style={{ fontSize: 12 }}>
              {notRead}
            </Text>
            <Text code style={{ fontSize: 12, justifySelf: 'start', wordBreak: 'break-all' }}>
              {`{{${reference}}}`}
            </Text>
          </div>
        ))}
        {leftOut.oauthToken && (
          <div data-testid="oh-left-out-token" style={ROW}>
            <Text type="secondary" style={{ fontSize: 12 }}>
              {notRead}
            </Text>
            <Text style={{ fontSize: 12 }}>{t('workbench.editors.request.arrivalTrust.oauthToken')}</Text>
          </div>
        )}
      </div>
      {leaf !== null && <LeftOutFoot leaf={leaf} stillOpen={stillOpen} />}
    </div>
  );
};

export default LeftOutFacts;
