/**
 * The Workspace group's pages — the ones that speak of the shown
 * workspace: who is in it, who can see it, and what each role may do.
 * The registry is the single source of truth for the set, the order,
 * the icons and the copy keys, as `sections.tsx` is for a server's
 * domains. A page whose calls a host does not register is not listed
 * there.
 */

import { EyeOutlined, SafetyCertificateOutlined, UserOutlined } from '@ant-design/icons';
import { type Capabilities, hasCapability } from '@openheaders/core/capabilities';
import type { MessageKey } from '@openheaders/i18n';
import type React from 'react';
import type { WorkspaceAdminSection } from '../../types';

export interface WorkspaceAdminSectionDef {
  readonly id: WorkspaceAdminSection;
  readonly labelKey: MessageKey;
  /** The one sentence under the page's title. */
  readonly descriptionKey: MessageKey;
  readonly icon: React.ReactNode;
  /** The capability whose calls the page makes; none where every host has the page. */
  readonly needs?: keyof Capabilities;
}

export const WORKSPACE_ADMIN_SECTIONS: readonly WorkspaceAdminSectionDef[] = [
  {
    id: 'members',
    labelKey: 'workbench.serverAdmin.panel.members',
    descriptionKey: 'workbench.serverAdmin.members.description',
    icon: <UserOutlined />,
    needs: 'workspaceMembers',
  },
  {
    id: 'access',
    labelKey: 'workbench.serverAdmin.panel.access',
    descriptionKey: 'workbench.serverAdmin.access.description',
    icon: <EyeOutlined />,
    needs: 'workspaceMembers',
  },
  {
    id: 'roles',
    labelKey: 'workbench.settings.category.backendRoles.label',
    descriptionKey: 'workbench.settings.category.backendRoles.description',
    icon: <SafetyCertificateOutlined />,
  },
];

export const WORKSPACE_ADMIN_SECTION_MAP: ReadonlyMap<WorkspaceAdminSection, WorkspaceAdminSectionDef> = new Map(
  WORKSPACE_ADMIN_SECTIONS.map((def) => [def.id, def]),
);

/** The pages this host has, in the registry's order. */
export function visibleWorkspaceAdminSections(): readonly WorkspaceAdminSectionDef[] {
  return WORKSPACE_ADMIN_SECTIONS.filter((def) => def.needs === undefined || hasCapability(def.needs));
}
