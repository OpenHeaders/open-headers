/**
 * Roles and permissions — the view the page was last read in.
 *
 * The page lays one table out three ways: a row a thing with what each
 * role does in words, a row a permission with a tick a role, a card a
 * role. Its "View" switch reads and writes this setting, so the page
 * opens on the view the person last chose. The setting has no page in
 * Settings: the switch is its one control.
 */

import * as v from 'valibot';
import { registerSetting } from '../registry';

/** The page's views, in the order its switch has them. */
export const ROLES_VIEWS = ['summary', 'permissions', 'byRole'] as const;

export type RolesView = (typeof ROLES_VIEWS)[number];

declare module '@openheaders/ui/workbench/settings/types' {
  interface SettingsMap {
    'roles.view': RolesView;
  }
}

registerSetting({
  key: 'roles.view',
  type: 'enum',
  default: 'summary',
  schema: v.picklist(ROLES_VIEWS),
  labelKey: 'workbench.settings.def.roles.view.label',
  descriptionKey: 'workbench.settings.def.roles.view.description',
  tags: ['roles', 'permissions', 'view', 'table', 'layout'],
  scope: 'user',
  enumOptions: [
    { value: 'summary', labelKey: 'workbench.settings.def.roles.view.option.summary.label' },
    { value: 'permissions', labelKey: 'workbench.settings.def.roles.view.option.permissions.label' },
    { value: 'byRole', labelKey: 'workbench.settings.def.roles.view.option.byRole.label' },
  ],
});
