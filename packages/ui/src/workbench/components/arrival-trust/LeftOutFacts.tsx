/**
 * LeftOutFacts — the body of the strip's "Not trusted" box: what the
 * send went without, a row each (a script not run, a reference, the
 * OAuth 2.0 token, a vault entry a setting named), and under it what
 * the person can do now. The rows are the send's own (`left-out.ts`); the foot is the
 * leaf's standing now (`LeafStanding`), for the request the response
 * answers for: while its leaf is still held, the one press that trusts
 * it; once trusted, a checked line that says so, since the response on
 * the page is still the one that went without. A surface that knows no
 * request passes no standing and draws the rows alone. Under a session
 * that is still open (`stillOpen`) the foot says to start it again: a
 * session reads its trust once, where it connects.
 */

import { CheckCircleFilled } from '@ant-design/icons';
import { Typography, theme } from 'antd';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import type { ResponseLeaf } from '../../hooks/ResponseLeafContext';
import { scriptLevelLabel } from '../request-editor/response/ScriptChainTag';
import { useScriptExecutionMode } from '../request-editor/use-script-execution-mode';
import { SCRIPT_SLOT_BY_KIND } from '../script-editor/script-slots';
import ArrivalTrustPress from './ArrivalTrustPress';
import DeveloperModeLine from './DeveloperModeLine';
import type { LeftOut } from './left-out';
import type { TrustTarget } from './trust-target';

const { Text } = Typography;

const ROW: React.CSSProperties = { display: 'contents' };

/**
 * The request a response answers for and what holds it on this device
 * now (`useHeldTarget`): a target while it is held, `null` once it is
 * trusted, `undefined` until the record is read.
 */
export interface LeafStanding {
  leaf: ResponseLeaf;
  target: TrustTarget | null | undefined;
}

/** A vault entry a setting named and the send did not read: the setting's name, then the entry's. */
const EntryRow: React.FC<{ testId: string; notRead: string; setting: string; entry: string }> = ({
  testId,
  notRead,
  setting,
  entry,
}) => (
  <div data-testid={testId} style={ROW}>
    <Text type="secondary" style={{ fontSize: 12 }}>
      {notRead}
    </Text>
    <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 6 }}>
      <Text style={{ fontSize: 12 }}>{setting}</Text>
      <Text code style={{ fontSize: 12, wordBreak: 'break-all' }}>
        {entry}
      </Text>
    </div>
  </div>
);

const LeftOutFoot: React.FC<{ standing: LeafStanding; stillOpen: boolean }> = ({ standing, stillOpen }) => {
  const { token } = theme.useToken();
  const t = useT();
  const { leaf, target } = standing;
  const control = useScriptExecutionMode(leaf.workspaceId);

  if (target === undefined) return null;
  if (target === null) {
    return (
      <div data-testid="oh-left-out-trusted" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <CheckCircleFilled aria-hidden style={{ color: token.colorSuccess, fontSize: 14 }} />
        <Text style={{ fontSize: 12, lineHeight: 1.4 }}>
          {t(
            stillOpen
              ? 'workbench.editors.request.arrivalTrust.trustedNowStart'
              : 'workbench.editors.request.arrivalTrust.trustedNow',
          )}
        </Text>
      </div>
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

const LeftOutFacts: React.FC<{ leftOut: LeftOut; stillOpen?: boolean; standing?: LeafStanding }> = ({
  leftOut,
  stillOpen = false,
  standing,
}) => {
  const { token } = theme.useToken();
  const t = useT();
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
        {leftOut.clientCertificate !== undefined && (
          <EntryRow
            testId="oh-left-out-certificate"
            notRead={notRead}
            setting={t('workbench.editors.request.arrivalTrust.clientCertificate')}
            entry={leftOut.clientCertificate}
          />
        )}
        {leftOut.proxyCredential !== undefined && (
          <EntryRow
            testId="oh-left-out-proxy-credential"
            notRead={notRead}
            setting={t('workbench.editors.request.arrivalTrust.proxyCredentials')}
            entry={leftOut.proxyCredential}
          />
        )}
      </div>
      {standing !== undefined && <LeftOutFoot standing={standing} stillOpen={stillOpen} />}
    </div>
  );
};

export default LeftOutFacts;
