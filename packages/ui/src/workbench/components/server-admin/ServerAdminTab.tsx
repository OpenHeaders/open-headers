/**
 * The Administration tab — the one page the panel's nav names. A
 * workspace page speaks of the shown workspace. A server domain's page
 * is the slim per-domain surface it has always been (one row → one
 * domain, never an everything-page): the admin-status gate renders
 * honesty only; the server re-gates every call as the caller per frame,
 * so a revoked admin sees in-band errors here, never a bypass.
 *
 * The Devices domain mounts the self-contained `BackendTokensSection`
 * (it polls its own ledger); Users, Git, Audit and Server have their
 * own section components on the shared directory spine.
 *
 * A host with no server-admin plane has nothing to probe: a server
 * domain's page leads to the desktop app.
 */

import { Empty, Spin } from 'antd';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import BackendTokensSection from '../../settings/components/backend-tokens-section';
import RolesPage from '../../settings/components/roles/RolesPage';
import type { AdministrationSection, WorkspaceAdminSection } from '../../types';
import AdministrationGate from './AdministrationGate';
import { isServerAdminSection, serverAdministrationGated } from './administration-nav';
import { SectionHeader } from './section-chrome';
import type { ServerAdminSection } from './sections';
import ServerAdminAuditSection from './ServerAdminAuditSection';
import ServerAdminGitSection from './ServerAdminGitSection';
import ServerAdminUsersSection from './ServerAdminUsersSection';
import ServerBuildSection from './ServerBuildSection';
import { type ServerAdminStatus, useServerAdminStatus } from './use-server-admin-status';
import { WORKSPACE_ADMIN_SECTION_MAP } from './workspace-sections';

const SECTION_BODIES: Record<ServerAdminSection, React.FC> = {
  users: ServerAdminUsersSection,
  devices: BackendTokensSection,
  git: ServerAdminGitSection,
  audit: ServerAdminAuditSection,
  server: ServerBuildSection,
};

const WORKSPACE_PAGE_BODIES: Record<WorkspaceAdminSection, React.FC> = {
  roles: RolesPage,
};

const ServerDomainPage: React.FC<{ section: ServerAdminSection }> = ({ section }) => {
  const t = useT();
  const adminStatus: ServerAdminStatus = useServerAdminStatus();

  if (adminStatus === 'unknown') {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', padding: 48 }}>
        <Spin />
      </div>
    );
  }
  if (adminStatus === 'denied') {
    return (
      <div style={{ padding: 48 }}>
        <Empty description={t('workbench.serverAdmin.deniedDescription')} />
      </div>
    );
  }

  const Body = SECTION_BODIES[section];
  return (
    <div style={{ maxWidth: 760, margin: '0 auto', padding: '16px 20px 32px' }} data-testid="server-admin-tab">
      <Body />
    </div>
  );
};

const WorkspacePage: React.FC<{ section: WorkspaceAdminSection }> = ({ section }) => {
  const t = useT();
  const def = WORKSPACE_ADMIN_SECTION_MAP.get(section);
  const Body = WORKSPACE_PAGE_BODIES[section];
  return (
    <div style={{ padding: '16px 20px 32px' }} data-testid={`administration-page-${section}`}>
      {def && <SectionHeader title={t(def.labelKey)} hint={t(def.hintKey)} />}
      <div style={{ marginTop: 10 }}>
        <Body />
      </div>
    </div>
  );
};

const ServerAdminTab: React.FC<{ section: AdministrationSection }> = ({ section }) => {
  if (!isServerAdminSection(section)) return <WorkspacePage section={section} />;
  if (serverAdministrationGated()) return <AdministrationGate section={section} />;
  return <ServerDomainPage section={section} />;
};

export default ServerAdminTab;
