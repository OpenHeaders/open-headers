/**
 * Workbench editors — the mock editor, zh-CN. Wire vocabulary (a
 * method, a path, `{{mock.<key>}}`) rides raw inside keyed values.
 */

import type { Catalog } from '../../types';

export const workbenchEditorsMock = {
  'workbench.editors.mock.notFound': '未找到 Mock。',
  'workbench.editors.mock.key': '键',
  'workbench.editors.mock.port': '端口',
  'workbench.editors.mock.routes.title': '路由',
  'workbench.editors.mock.routes.empty': '还没有路由。',
} as const satisfies Catalog;
