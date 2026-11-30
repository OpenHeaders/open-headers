/**
 * Workbench editors — the mock editor. Wire vocabulary (a method, a
 * path, `{{mock.<key>}}`) rides raw inside keyed values.
 */

import type { Catalog } from '../../types';

export const workbenchEditorsMock = {
  'workbench.editors.mock.notFound': 'Mock not found.',
  'workbench.editors.mock.key': 'Key',
  'workbench.editors.mock.port': 'Port',
  'workbench.editors.mock.routes.title': 'Routes',
  'workbench.editors.mock.routes.empty': 'No routes yet.',
} as const satisfies Catalog;
