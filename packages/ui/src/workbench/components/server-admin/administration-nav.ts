/**
 * The Administration panel's nav — its groups and the rows each holds
 * on this host. The Workspace group lists the pages that speak of the
 * shown workspace, where a server speaks for it. The Organization group
 * lists the domains of the organization the workspace is in — a desktop
 * app's or a server's: a host with a server-admin plane opens them, a
 * host with none lists the ones the desktop app runs and each row leads
 * there. Where the pages open, Paired devices is a row that folds over
 * its three; a host that only leads to the desktop app keeps it one row.
 */

import { hasCapability } from '@openheaders/core/capabilities';
import type { MessageKey } from '@openheaders/i18n';
import type React from 'react';
import type { AdministrationSection, ServerAdminSection } from '../../types';
import {
  DESKTOP_APP_SERVER_ADMIN_SECTIONS,
  isPairedDevicesSection,
  PAIRED_DEVICES_PAGES,
  SERVER_ADMIN_SECTION_MAP,
  SERVER_ADMIN_SECTIONS,
  serverAdminDomain,
  visibleServerAdminSections,
} from './sections';
import { visibleWorkspaceAdminSections, WORKSPACE_ADMIN_SECTION_MAP } from './workspace-sections';

export interface AdministrationNavRow {
  readonly id: AdministrationSection;
  readonly labelKey: MessageKey;
  readonly icon: React.ReactNode;
  /** The desktop app runs this page: here the row leads to it. */
  readonly gated: boolean;
  /** The pages it folds over: such a row opens no page of its own. */
  readonly pages?: readonly AdministrationNavRow[];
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
  return isPairedDevicesSection(section) || SERVER_ADMIN_SECTIONS.some((def) => def.id === section);
}

/** The nav's way down to a page, its own name last: what the trail says of it. */
export function administrationTrail(section: AdministrationSection): readonly MessageKey[] {
  const named = isServerAdminSection(section)
    ? SERVER_ADMIN_SECTION_MAP.get(serverAdminDomain(section))
    : WORKSPACE_ADMIN_SECTION_MAP.get(section);
  const page = serverAdministrationGated() ? undefined : PAIRED_DEVICES_PAGES.find((def) => def.id === section);
  return [named, page].flatMap((def) => (def === undefined ? [] : [def.labelKey]));
}

export function administrationNav(serverSpeaksForWorkspace: boolean): readonly AdministrationNavGroup[] {
  const gated = serverAdministrationGated();
  const groups: AdministrationNavGroup[] = [];
  if (serverSpeaksForWorkspace) {
    groups.push({
      id: 'workspace',
      labelKey: 'workbench.serverAdmin.nav.workspaceGroup',
      rows: visibleWorkspaceAdminSections().map(({ id, labelKey, icon }) => ({ id, labelKey, icon, gated: false })),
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
      pages:
        id === 'devices' && !gated
          ? PAIRED_DEVICES_PAGES.map((page) => ({
              id: page.id,
              labelKey: page.labelKey,
              icon: page.icon,
              gated,
            }))
          : undefined,
    })),
  });
  return groups;
}
