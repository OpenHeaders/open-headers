/**
 * Administration section vocabulary — one entry per administration
 * domain of a server. The Administration panel's Server group renders
 * these as rows; a row shows its domain as the Administration tab's
 * page, scoped to exactly that domain (no everything-page). The
 * registry is the single source of truth for the section set, order,
 * icons, and copy keys, so the panel, the tab opener, and the tab body
 * can never disagree.
 */

import {
  AuditOutlined,
  BranchesOutlined,
  CloudServerOutlined,
  LaptopOutlined,
  LoginOutlined,
  PlayCircleOutlined,
  StopOutlined,
  TeamOutlined,
} from '@ant-design/icons';
import { getIdentitySnapshot, orgCatalogue } from '@openheaders/core/identity';
import type { MessageKey } from '@openheaders/i18n';
import type React from 'react';
import { getCurrentHost } from '@openheaders/ui/shared/host-vocabulary';
import type { AdministrationSection, PairedDevicesSection, ServerAdminDomain, ServerAdminSection } from '../../types';

export type { ServerAdminSection };

export interface ServerAdminSectionDef {
  readonly id: ServerAdminDomain;
  readonly labelKey: MessageKey;
  readonly hintKey: MessageKey;
  readonly icon: React.ReactNode;
}

export const SERVER_ADMIN_SECTIONS: readonly ServerAdminSectionDef[] = [
  {
    id: 'users',
    labelKey: 'workbench.serverAdmin.panel.users',
    hintKey: 'workbench.serverAdmin.panel.usersHint',
    icon: <TeamOutlined />,
  },
  {
    id: 'devices',
    labelKey: 'workbench.serverAdmin.panel.devices',
    hintKey: 'workbench.serverAdmin.panel.devicesHint',
    icon: <LaptopOutlined />,
  },
  {
    id: 'git',
    labelKey: 'workbench.serverAdmin.panel.git',
    hintKey: 'workbench.serverAdmin.panel.gitHint',
    icon: <BranchesOutlined />,
  },
  {
    id: 'mocks',
    labelKey: 'workbench.serverAdmin.panel.mocks',
    hintKey: 'workbench.serverAdmin.panel.mocksHint',
    icon: <PlayCircleOutlined />,
  },
  {
    id: 'audit',
    labelKey: 'workbench.serverAdmin.panel.audit',
    hintKey: 'workbench.serverAdmin.panel.auditHint',
    icon: <AuditOutlined />,
  },
  {
    id: 'server',
    labelKey: 'workbench.serverAdmin.panel.server',
    hintKey: 'workbench.serverAdmin.panel.serverHint',
    icon: <CloudServerOutlined />,
  },
];

export const SERVER_ADMIN_SECTION_MAP: ReadonlyMap<ServerAdminDomain, ServerAdminSectionDef> = new Map(
  SERVER_ADMIN_SECTIONS.map((def) => [def.id, def]),
);

export interface PairedDevicesPageDef {
  readonly id: PairedDevicesSection;
  readonly labelKey: MessageKey;
  readonly hintKey: MessageKey;
  readonly icon: React.ReactNode;
}

/** The Paired devices domain is read as three lists, each a page of its own. */
export const PAIRED_DEVICES_PAGES: readonly PairedDevicesPageDef[] = [
  {
    id: 'devices',
    labelKey: 'workbench.serverAdmin.devices.groupDevices',
    hintKey: 'workbench.serverAdmin.devices.devicesHint',
    icon: <LaptopOutlined />,
  },
  {
    id: 'sessions',
    labelKey: 'workbench.serverAdmin.devices.groupSessions',
    hintKey: 'workbench.serverAdmin.devices.sessionsHint',
    icon: <LoginOutlined />,
  },
  {
    id: 'ended',
    labelKey: 'workbench.serverAdmin.devices.countEnded',
    hintKey: 'workbench.serverAdmin.devices.endedHint',
    icon: <StopOutlined />,
  },
];

export const PAIRED_DEVICES_PAGE_MAP: ReadonlyMap<PairedDevicesSection, PairedDevicesPageDef> = new Map(
  PAIRED_DEVICES_PAGES.map((def) => [def.id, def]),
);

export function isPairedDevicesSection(section: AdministrationSection): section is PairedDevicesSection {
  return PAIRED_DEVICES_PAGES.some((page) => page.id === section);
}

/** The domain a page belongs to. */
export function serverAdminDomain(section: ServerAdminSection): ServerAdminDomain {
  return isPairedDevicesSection(section) ? 'devices' : section;
}

/** The domains of a standalone server alone. */
const SERVER_ONLY_DOMAINS: ReadonlySet<ServerAdminDomain> = new Set(['mocks', 'server']);

/** The domains a desktop app's own administration lists. */
export const DESKTOP_APP_SERVER_ADMIN_SECTIONS: readonly ServerAdminSectionDef[] = SERVER_ADMIN_SECTIONS.filter(
  (def) => !SERVER_ONLY_DOMAINS.has(def.id),
);

/**
 * The rows the nav offers on this host. The Server and Mocks domains
 * belong to a standalone server alone: a desktop app — its own window,
 * or a browser tab on the Workbench it serves — shows its build under
 * Settings › About and keeps the requests switch under Backup and Sync ›
 * Your devices, and its mocks answer at ports of this computer, listed
 * where it lists every mock: either row would open a tab with nothing
 * of its own.
 */
export function visibleServerAdminSections(): readonly ServerAdminSectionDef[] {
  const desktopAppAnswers =
    getCurrentHost() === 'desktop' ||
    orgCatalogue(getIdentitySnapshot()).some((org) => !org.isHome && org.hostKind === 'desktop');
  return desktopAppAnswers ? DESKTOP_APP_SERVER_ADMIN_SECTIONS : SERVER_ADMIN_SECTIONS;
}

/** The one Administration tab's id; the section it shows is the tab's own state. */
export const SERVER_ADMIN_TAB_ID = 'server-admin';
