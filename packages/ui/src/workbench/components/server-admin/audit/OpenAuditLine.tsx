/**
 * A line of the audit log, open: what was asked and how it was answered
 * beside who asked, where and when — a term a fact, in the cards an open
 * user's parts sit in — and under them the line as the export writes it,
 * with the button that copies it. The server's own codes stand here
 * whole: the capability, the act, a reason's code after its words, the
 * IDs.
 */

import type React from 'react';
import { getDateTimeFormat } from '@openheaders/i18n';
import { useLocale } from '@openheaders/ui/context/LocaleContext';
import CopyLine from '../devices/CopyLine';
import FactLines, { type Fact } from '../FactLines';
import OpenCard from '../OpenCard';
import type { DirectoryUser, ServerWorkspace } from '../use-server-directory';
import WorkspaceLabel from '../WorkspaceLabel';
import { auditJsonLine } from './audit-export';
import { type AuditLine, outcomeOf } from './audit-line';
import { MONO } from './audit-type';
import { eventName, OUTCOME_WORDS, reasonWords } from './audit-words';

const Code: React.FC<{ children: string }> = ({ children }) => (
  <span style={{ fontFamily: MONO, fontSize: 12 }}>{children}</span>
);

const OpenAuditLine: React.FC<{
  line: AuditLine;
  user: DirectoryUser | undefined;
  /** The workspace the line was about, where it was about one. */
  workspace: ServerWorkspace | undefined;
}> = ({ line, user, workspace }) => {
  const { t, locale } = useLocale();
  const { reason } = line.decision;
  const testIdOf = (factId: string): string => `server-admin-audit-fact-${factId}`;

  const asked: Fact[] = [
    { id: 'event', term: t('workbench.serverAdmin.audit.colEvent'), value: eventName(line, t) },
    { id: 'capability', term: t('workbench.serverAdmin.audit.colCapability'), value: <Code>{line.capability}</Code> },
    ...(line.act === undefined
      ? []
      : [{ id: 'act', term: t('workbench.serverAdmin.audit.factPermission'), value: <Code>{line.act}</Code> }]),
    {
      id: 'outcome',
      term: t('workbench.serverAdmin.audit.colOutcome'),
      value: t(OUTCOME_WORDS[outcomeOf(line)]),
    },
    ...(reason === undefined
      ? []
      : [
          {
            id: 'reason',
            term: t('workbench.serverAdmin.audit.factReason'),
            value: (
              <>
                {reasonWords(reason, t)} <Code>{`(${reason})`}</Code>
              </>
            ),
          },
        ]),
  ];

  const who: Fact[] = [
    {
      id: 'user',
      term: t('workbench.serverAdmin.users.columnUser'),
      value: user?.displayName ?? t('workbench.serverAdmin.audit.noSuchUser'),
    },
    { id: 'user-id', term: t('workbench.serverAdmin.audit.factUserId'), value: <Code>{line.actorUserId}</Code> },
    ...(workspace === undefined
      ? []
      : [
          {
            id: 'workspace',
            term: t('workbench.serverAdmin.audit.colWorkspace'),
            value: <WorkspaceLabel workspace={workspace} size={14} />,
          },
          {
            id: 'workspace-id',
            term: t('workbench.serverAdmin.audit.factWorkspaceId'),
            value: <Code>{workspace.id}</Code>,
          },
        ]),
    {
      id: 'when',
      term: t('workbench.serverAdmin.audit.colWhen'),
      value: getDateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'medium' }).format(new Date(line.occurredAt)),
    },
  ];

  return (
    <div style={{ display: 'grid', gap: 12, padding: '4px 4px 8px' }} data-testid="server-admin-audit-open">
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, alignItems: 'start' }}>
        <OpenCard title={t('workbench.serverAdmin.audit.openAsked')}>
          <FactLines facts={asked} testIdOf={testIdOf} />
        </OpenCard>
        <OpenCard title={t('workbench.serverAdmin.audit.openWho')}>
          <FactLines facts={who} testIdOf={testIdOf} />
        </OpenCard>
      </div>
      <OpenCard title={t('workbench.serverAdmin.audit.openLine')}>
        <CopyLine value={auditJsonLine(line)} testId="server-admin-audit-line-json" />
      </OpenCard>
    </div>
  );
};

export default OpenAuditLine;
