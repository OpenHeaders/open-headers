/**
 * The Administration panel's nav — its groups and the rows each holds
 * on this host. The Workspace group lists the pages that speak of the
 * shown workspace, where a server speaks for it. The Organization group
 * lists the domains of the organization the workspace is in — a desktop
 * app's or a server's: a host with a server-admin plane opens them, a
 * host with none lists the ones the desktop app runs and each row leads
 * there.
 */

import { hasCapability } from '@openheaders/core/capabilities';
import type { MessageKey } from '@openheaders/i18n';
import type React from 'react';
import type { AdministrationSection, ServerAdminSection } from '../../types';
import { DESKTOP_APP_SERVER_ADMIN_SECTIONS, SERVER_ADMIN_SECTION_MAP, visibleServerAdminSections } from './sections';
import { WORKSPACE_ADMIN_SECTION_MAP, WORKSPACE_ADMIN_SECTIONS } from './workspace-sections';

export interface AdministrationNavRow {
  readonly id: AdministrationSection;
  readonly labelKey: MessageKey;
  readonly icon: React.ReactNode;
  /** The desktop app runs this page: here the row leads to it. */
  readonly gated: boolean;
}

export interface AdministrationNavGroup {
  readonly id: 'workspace' | 'organization';
  readonly labelKey: MessageKey;
  readonly rows: readonly AdministrationNavRow[];
}

/** Whether this host reaches a server's administration through the desktop app alone. */
export function serverAdministrationGated(): boolean {
  return !hasCapability('serverAdmin');
}

export function isServerAdminSection(section: AdministrationSection): section is ServerAdminSection {
  return SERVER_ADMIN_SECTION_MAP.has(section as ServerAdminSection);
}

/** The name a page goes by, in the nav and in the trail. */
export function administrationSectionLabelKey(section: AdministrationSection): MessageKey | undefined {
  return isServerAdminSection(section)
    ? SERVER_ADMIN_SECTION_MAP.get(section)?.labelKey
    : WORKSPACE_ADMIN_SECTION_MAP.get(section)?.labelKey;
}

export function administrationNav(serverSpeaksForWorkspace: boolean): readonly AdministrationNavGroup[] {
  const gated = serverAdministrationGated();
  const groups: AdministrationNavGroup[] = [];
  if (serverSpeaksForWorkspace) {
    groups.push({
      id: 'workspace',
      labelKey: 'workbench.serverAdmin.nav.workspaceGroup',
      rows: WORKSPACE_ADMIN_SECTIONS.map(({ id, labelKey, icon }) => ({ id, labelKey, icon, gated: false })),
    });
  }
  groups.push({
    id: 'organization',
    labelKey: 'workbench.serverAdmin.nav.organizationGroup',
    rows: (gated ? DESKTOP_APP_SERVER_ADMIN_SECTIONS : visibleServerAdminSections()).map(({ id, labelKey, icon }) => ({
      id,
      labelKey,
      icon,
      gated,
    })),
  });
  return groups;
}
