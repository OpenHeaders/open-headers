/**
 * Workbench editors — the mock editor, es. Wire vocabulary (a
 * method, a path, `{{mock.<key>}}`) rides raw inside keyed values.
 */

import type { Catalog } from '../../types';

export const workbenchEditorsMock = {
  'workbench.editors.mock.notFound': 'No se encontró el mock.',
  'workbench.editors.mock.key': 'Clave',
  'workbench.editors.mock.port': 'Puerto',
  'workbench.editors.mock.routes.title': 'Rutas',
  'workbench.editors.mock.routes.empty': 'Aún no hay rutas.',
} as const satisfies Catalog;
