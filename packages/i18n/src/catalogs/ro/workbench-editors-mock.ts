/**
 * Workbench editors — the mock editor, ro. Wire vocabulary (a
 * method, a path, `{{mock.<key>}}`) rides raw inside keyed values.
 */

import type { Catalog } from '../../types';

export const workbenchEditorsMock = {
  'workbench.editors.mock.notFound': 'Mockul nu a fost găsit.',
  'workbench.editors.mock.key': 'Cheie',
  'workbench.editors.mock.port': 'Port',
  'workbench.editors.mock.routes.title': 'Rute',
  'workbench.editors.mock.routes.empty': 'Nicio rută încă.',
} as const satisfies Catalog;
