/**
 * The Administration tab — the one page the panel's nav names. A
 * workspace page speaks of the shown workspace: its members, who can
 * see it, and what each role may do. A server domain's page
 * is the slim per-domain surface it has always been (one row → one
 * domain, never an everything-page): the admin-status gate renders
 * honesty only; the server re-gates every call as the caller per frame,
 * so a revoked admin sees in-band errors here, never a bypass.
 *
 * Every server domain's page lays itself out under the editors' header:
 * Users, the three Paired devices pages, Git, Mocks and Audit as a list
 * that fills the page, Server as the server's own parts.
 *
 * A host with no server-admin plane has nothing to probe: a server
 * domain's page leads to the desktop app.
 *
 * The tab holds what must outlive a move between its pages
 * (`AdministrationModels`): the models of the pages that hold a draft —
 * Users, Members, Access — and the one Save over them, which is the
 * tab's unsaved work. The shell's two hooks — whether the tab holds
 * unsaved work, and its save — are handed on to it.
 */

import { Empty, Spin } from 'antd';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import type { AdministrationSection, WorkspaceAdminSection } from '../../types';
import AdministrationGate from './AdministrationGate';
import { isServerAdminSection, serverAdministrationGated } from './administration-nav';
import { isPairedDevicesSection, type ServerAdminSection } from './sections';
import ServerAdminAuditSection from './ServerAdminAuditSection';
import ServerAdminDevicesSection from './ServerAdminDevicesSection';
import ServerAdminGitSection from './ServerAdminGitSection';
import ServerAdminMocksSection from './ServerAdminMocksSection';
import ServerAdminServerSection from './ServerAdminServerSection';
import ServerAdminUsersSection from './ServerAdminUsersSection';
import AdministrationModels from './tab-save/AdministrationModels';
import type { TabSaveGate } from './tab-save/held-draft';
import { type ServerAdminStatus, useServerAdminStatus } from './use-server-admin-status';
import WorkspaceAccessSection from './WorkspaceAccessSection';
import WorkspaceMembersSection from './WorkspaceMembersSection';
import WorkspaceRolesSection from './WorkspaceRolesSection';

const WORKSPACE_PAGES: Record<WorkspaceAdminSection, React.FC> = {
  members: WorkspaceMembersSection,
  access: WorkspaceAccessSection,
  roles: WorkspaceRolesSection,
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

  if (section === 'users') return <ServerAdminUsersSection />;
  if (isPairedDevicesSection(section)) return <ServerAdminDevicesSection list={section} />;
  if (section === 'git') return <ServerAdminGitSection />;
  if (section === 'mocks') return <ServerAdminMocksSection />;
  if (section === 'audit') return <ServerAdminAuditSection />;
  return <ServerAdminServerSection />;
};

const AdministrationPage: React.FC<{ section: AdministrationSection; gated: boolean }> = ({ section, gated }) => {
  if (!isServerAdminSection(section)) {
    const Page = WORKSPACE_PAGES[section];
    return <Page />;
  }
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
    <AdministrationModels
      section={section}
      admitted={admitted && !gated}
      onDirtyChange={onDirtyChange}
      registerSaveRef={registerSaveRef}
    >
      <AdministrationPage section={section} gated={gated} />
    </AdministrationModels>
  );
};

export default ServerAdminTab;
