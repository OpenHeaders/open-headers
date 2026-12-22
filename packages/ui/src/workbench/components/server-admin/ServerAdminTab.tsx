/**
 * The Administration tab — the one page the panel's nav names. A
 * workspace page speaks of the shown workspace. A server domain's page
 * is the slim per-domain surface it has always been (one row → one
 * domain, never an everything-page): the admin-status gate renders
 * honesty only; the server re-gates every call as the caller per frame,
 * so a revoked admin sees in-band errors here, never a bypass.
 *
 * Users, the three Paired devices pages and Git lay themselves out,
 * the editors' header over a list that fills the page; Audit and
 * Server are read in the tab's centred column.
 *
 * A host with no server-admin plane has nothing to probe: a server
 * domain's page leads to the desktop app.
 *
 * The tab holds what must outlive a move between its pages: the Users
 * page's model, whose draft is the tab's unsaved work. The shell's two
 * hooks — whether the tab holds unsaved work, and its save — are handed
 * on to it.
 */

import { Empty, Spin } from 'antd';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import RolesPage from '../../settings/components/roles/RolesPage';
import type { AdministrationSection, PairedDevicesSection, WorkspaceAdminSection } from '../../types';
import AdministrationGate from './AdministrationGate';
import { isServerAdminSection, serverAdministrationGated } from './administration-nav';
import { PageColumn, SectionHeader } from './section-chrome';
import { isPairedDevicesSection, type ServerAdminSection } from './sections';
import ServerAdminAuditSection from './ServerAdminAuditSection';
import ServerAdminDevicesSection from './ServerAdminDevicesSection';
import ServerAdminGitSection from './ServerAdminGitSection';
import ServerAdminUsersSection from './ServerAdminUsersSection';
import ServerBuildSection from './ServerBuildSection';
import { type ServerAdminStatus, useServerAdminStatus } from './use-server-admin-status';
import { type TabSaveGate, UsersModelProvider } from './users/UsersModel';
import { WORKSPACE_ADMIN_SECTION_MAP } from './workspace-sections';

const SECTION_BODIES: Record<Exclude<ServerAdminSection, 'users' | 'git' | PairedDevicesSection>, React.FC> = {
  audit: ServerAdminAuditSection,
  server: ServerBuildSection,
};

const PAGE_WIDTH = 760;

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

  // These lay themselves out: the editors' header over a list that fills the page.
  if (section === 'users') return <ServerAdminUsersSection />;
  if (isPairedDevicesSection(section)) return <ServerAdminDevicesSection list={section} />;
  if (section === 'git') return <ServerAdminGitSection />;
  const Body = SECTION_BODIES[section];
  return (
    <PageColumn maxWidth={PAGE_WIDTH}>
      <Body />
    </PageColumn>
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

const AdministrationPage: React.FC<{ section: AdministrationSection; gated: boolean }> = ({ section, gated }) => {
  if (!isServerAdminSection(section)) return <WorkspacePage section={section} />;
  if (gated) return <AdministrationGate section={section} />;
  return <ServerDomainPage section={section} />;
};

const ServerAdminTab: React.FC<{ section: AdministrationSection } & TabSaveGate> = ({
  section,
  onDirtyChange,
  registerSaveRef,
}) => {
  const gated = serverAdministrationGated();
  // The directory is read only for a reader the probe admits, as the page itself is shown only to one.
  const admitted = useServerAdminStatus() === 'admin';
  return (
    <UsersModelProvider
      shown={section === 'users' && !gated && admitted}
      admitted={admitted}
      onDirtyChange={onDirtyChange}
      registerSaveRef={registerSaveRef}
    >
      <AdministrationPage section={section} gated={gated} />
    </UsersModelProvider>
  );
};

export default ServerAdminTab;
