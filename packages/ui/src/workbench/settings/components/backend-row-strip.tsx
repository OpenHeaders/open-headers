/**
 * The strip under a row of "Synced with" — what the row has to say, set
 * in under its name: lines of a tone mark, a title, a detail and at most
 * one small action. The row in progress says there what its address
 * answered and how a try ended (`backend-draft-row.tsx`); a row that
 * just landed says what joining brought, until it is dismissed.
 */

import {
  CheckCircleFilled,
  CloseCircleFilled,
  CloseOutlined,
  ExclamationCircleFilled,
  InfoCircleFilled,
  LoadingOutlined,
} from '@ant-design/icons';
import { type ProvidingBackendKind, wsUrlToHttpOrigin } from '@openheaders/core/identity';
import type { BackendConnection } from '@openheaders/core/types';
import { Button, Typography, theme } from 'antd';
import type React from 'react';
import type { ReactNode } from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { useIdentitySnapshot } from '../../../shared/hooks/useIdentitySnapshot';
import { useWorkspaces } from '../../../shared/hooks/readers/useWorkspaces';
import { openServerPage } from '../../../shared/workspace-org/server-page';
import { useWorkbenchEditingScopeWorkspaceId } from '../../hooks/EditingScopeWorkspaceContext';
import { dismissRowLanding, type RowLanding, signOutRowLanding, useRowInProgress } from './backend-row-in-progress';
import { landedPlace } from './backend-row-landing';

/** Where a strip's lines start: under the row's glyph, so their text falls under its name. */
const STRIP_INDENT = 48;

/** `looking` is a question still out; `quiet` is a line with no verdict to mark. */
export type StatusTone = 'success' | 'info' | 'warning' | 'error' | 'looking' | 'quiet';

export const RowStrip: React.FC<{ children: ReactNode }> = ({ children }) => {
  const { token } = theme.useToken();
  return (
    <div
      style={{
        padding: `2px 12px 10px ${STRIP_INDENT}px`,
        borderTop: `1px solid ${token.colorBorderSecondary}`,
        background: token.colorFillQuaternary,
      }}
    >
      {children}
    </div>
  );
};

const ToneMark: React.FC<{ tone: StatusTone }> = ({ tone }) => {
  const { token } = theme.useToken();
  const style: React.CSSProperties = { flex: 'none', fontSize: 14, marginTop: 3 };
  switch (tone) {
    case 'success':
      return <CheckCircleFilled style={{ ...style, color: token.colorSuccess }} />;
    case 'info':
      return <InfoCircleFilled style={{ ...style, color: token.colorInfo }} />;
    case 'warning':
      return <ExclamationCircleFilled style={{ ...style, color: token.colorWarning }} />;
    case 'error':
      return <CloseCircleFilled style={{ ...style, color: token.colorError }} />;
    case 'looking':
      return <LoadingOutlined style={{ ...style, color: token.colorPrimary }} />;
    case 'quiet':
      return null;
  }
};

export const StatusLine: React.FC<{
  tone: StatusTone;
  title: ReactNode;
  detail?: ReactNode;
  action?: ReactNode;
}> = ({ tone, title, detail, action }) => {
  const { token } = theme.useToken();
  const settled = tone !== 'looking' && tone !== 'quiet';
  return (
    <div
      role={tone === 'error' || tone === 'warning' ? 'alert' : 'status'}
      style={{ display: 'flex', alignItems: 'flex-start', gap: 8, marginTop: 8, fontSize: 12.5 }}
    >
      <ToneMark tone={tone} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ color: settled ? token.colorText : token.colorTextSecondary }}>{title}</div>
        {detail && <div style={{ color: token.colorTextSecondary }}>{detail}</div>}
        {action && <div style={{ marginTop: 6 }}>{action}</div>}
      </div>
    </div>
  );
};

/** Sentences set on one line; each is a message of its own. */
function sentences(...parts: readonly (string | null)[]): string {
  return parts.filter((part) => part !== null).join(' ');
}

/**
 * What joining a place brought, under the row that just landed: how many
 * workspaces synced and which one this surface is on, or that none are
 * shared yet with the way to the server's page. Read live — the count is
 * the list's own, not a number taken at the landing. The desktop app
 * has no administrator to grant a workspace and no page to open: its
 * strip is the count and the open workspace alone.
 *
 * A row whose sign-in was repaired says who is signed in again, and
 * nothing of what joining brought: that was said the first time. Where
 * the strip names a person whose session this row's own sign-in minted,
 * "Not you?" signs it out and opens the sign-in again on the row.
 */
export const LandedStrip: React.FC<{
  record: BackendConnection;
  landing: RowLanding;
  kind: ProvidingBackendKind;
  placeText: string;
}> = ({ record, landing, kind, placeText }) => {
  const t = useT();
  const identity = useIdentitySnapshot();
  const { workspaces } = useWorkspaces();
  const surfaceWorkspaceId = useWorkbenchEditingScopeWorkspaceId();
  const landed = landedPlace(record.id, identity, workspaces, surfaceWorkspaceId);
  const page = wsUrlToHttpOrigin(record.url);
  const rowOpen = useRowInProgress().row !== null;
  const signedInAs =
    landing.person === null
      ? null
      : t('workbench.settings.backendPane.signInRow.landed.signedInAs', { person: landing.person });
  const notYou = landing.person !== null && landing.ownSession && (
    <Typography.Link
      disabled={rowOpen}
      style={{ marginLeft: 6, fontSize: 'inherit' }}
      onClick={() => signOutRowLanding(record.id)}
    >
      {t('workbench.settings.backendPane.signInRow.landed.notYou')}
    </Typography.Link>
  );

  return (
    <RowStrip>
      <div data-testid="synced-row-landed" style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          {kind === 'server' && landing.repaired && landing.person !== null ? (
            <StatusLine
              tone="success"
              title={
                <>
                  {t('workbench.settings.backendPane.signInRow.landed.signedInAgainAs', { person: landing.person })}
                  {notYou}
                </>
              }
            />
          ) : kind === 'server' && landed.workspaces === 0 ? (
            <StatusLine
              tone="info"
              title={t('workbench.settings.backendPane.signInRow.landed.none.title')}
              detail={
                <>
                  {sentences(t('workbench.settings.backendPane.signInRow.landed.none.detail'), signedInAs)}
                  {notYou}
                </>
              }
              action={
                page !== null && (
                  <Button size="small" onClick={() => openServerPage(page)}>
                    {t('workbench.settings.backendPane.signInRow.openPlace', { place: placeText })}
                  </Button>
                )
              }
            />
          ) : (
            <StatusLine
              tone="success"
              title={sentences(
                t('workbench.settings.backendPane.signInRow.landed.synced', { count: landed.workspaces }),
                landed.open === null
                  ? null
                  : t('workbench.settings.backendPane.signInRow.landed.open', { name: landed.open }),
              )}
              detail={
                signedInAs !== null && (
                  <>
                    {signedInAs}
                    {notYou}
                  </>
                )
              }
            />
          )}
        </div>
        <Button
          size="small"
          type="text"
          icon={<CloseOutlined />}
          style={{ flex: 'none', marginTop: 6 }}
          aria-label={t('workbench.settings.backendPane.signInRow.landed.dismiss')}
          onClick={() => dismissRowLanding(record.id)}
        />
      </div>
    </RowStrip>
  );
};
