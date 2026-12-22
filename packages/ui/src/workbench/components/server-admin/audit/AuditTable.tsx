/**
 * The audit log, a line a row in the Administration table
 * (`AdminTable`), each row one line of text: when it was written, to the
 * second; whether it was allowed; what it was about; who asked; and in
 * which workspace. The log is the server's to narrow and to order, so a
 * head sorts nothing and its funnel hands the pick to the page: how far
 * back from the When head, as each other head narrows by its own. A press
 * anywhere on a row opens that line under it, and a press again closes
 * it, as a Users row does.
 */

import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import AdminTable, { type AdminRowAttributes } from '../AdminTable';
import type { AdminColumn } from '../admin-columns';
import type { ColumnFilter } from '../list-filter';
import type { DirectoryUser, ServerWorkspace } from '../use-server-directory';
import AuditEvent from './AuditEvent';
import AuditOutcome from './AuditOutcome';
import AuditUser from './AuditUser';
import AuditWhen from './AuditWhen';
import AuditWorkspace from './AuditWorkspace';
import type { AuditLine } from './audit-line';

/** A row's height with its divider: one line of text and the avatar beside a name. */
const AUDIT_ROW_PX = 37;

const lineKey = (line: AuditLine): string => line.id;

const AuditTable: React.FC<{
  lines: readonly AuditLine[];
  userOf: (userId: string) => DirectoryUser | undefined;
  workspaceOf: (workspaceId: string) => ServerWorkspace;
  /** The line that is open, if one is: one at a time. */
  openId: string | null;
  onToggle: (id: string) => void;
  renderOpen: (line: AuditLine) => React.ReactNode;
  filterOf: (column: string) => ColumnFilter | undefined;
  /** Told when a scroll brings the list's end near. */
  onNearEnd: () => void;
  /** What the list says when what it is narrowed by leaves it no line. */
  empty: React.ReactNode;
  /** Given while the log holds no line at all: what it says then. */
  none?: React.ReactNode;
}> = ({ lines, userOf, workspaceOf, openId, onToggle, renderOpen, filterOf, onNearEnd, empty, none }) => {
  const t = useT();

  function rowProps(line: AuditLine): AdminRowAttributes {
    return {
      className: 'oh-admin-row',
      tabIndex: 0,
      'aria-expanded': line.id === openId,
      style: { cursor: 'pointer' },
      onClick: () => onToggle(line.id),
      onKeyDown: (event) => {
        if (event.target !== event.currentTarget) return;
        if (event.key !== 'Enter' && event.key !== ' ') return;
        event.preventDefault();
        onToggle(line.id);
      },
      'data-testid': `server-admin-audit-row-${line.id}`,
    };
  }

  const columns: AdminColumn<AuditLine>[] = [
    {
      key: 'when',
      title: t('workbench.serverAdmin.audit.colWhen'),
      width: 176,
      filter: filterOf('when'),
      render: (line) => <AuditWhen occurredAt={line.occurredAt} />,
    },
    {
      key: 'outcome',
      title: t('workbench.serverAdmin.audit.colOutcome'),
      width: 128,
      filter: filterOf('outcome'),
      render: (line) => <AuditOutcome line={line} />,
    },
    {
      key: 'event',
      title: t('workbench.serverAdmin.audit.colEvent'),
      filter: filterOf('event'),
      render: (line) => <AuditEvent line={line} />,
    },
    {
      key: 'user',
      title: t('workbench.serverAdmin.users.columnUser'),
      width: 160,
      filter: filterOf('user'),
      render: (line) => <AuditUser userId={line.actorUserId} user={userOf(line.actorUserId)} />,
    },
    {
      key: 'workspace',
      title: t('workbench.serverAdmin.audit.colWorkspace'),
      width: 170,
      filter: filterOf('workspace'),
      render: (line) => (
        <AuditWorkspace workspace={line.workspaceId === undefined ? undefined : workspaceOf(line.workspaceId)} />
      ),
    },
  ];

  return (
    <AdminTable<AuditLine>
      rows={lines}
      rowKey={lineKey}
      columns={columns}
      onRow={rowProps}
      openKey={openId !== null && lines.some((line) => line.id === openId) ? openId : null}
      renderOpen={renderOpen}
      empty={empty}
      none={none}
      rowPx={AUDIT_ROW_PX}
      onNearEnd={onNearEnd}
    />
  );
};

export default AuditTable;
