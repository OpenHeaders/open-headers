/**
 * Workbench editors — the mock editor, fr. Wire vocabulary (a
 * method, a path, `{{mock.<key>}}`) rides raw inside keyed values.
 */

import type { Catalog } from '../../types';

export const workbenchEditorsMock = {
  'workbench.editors.mock.notFound': 'Mock introuvable.',
  'workbench.editors.mock.key': 'Clé',
  'workbench.editors.mock.port': 'Port',
  'workbench.editors.mock.routes.title': 'Routes',
  'workbench.editors.mock.routes.empty': 'Aucune route pour le moment.',
} as const satisfies Catalog;
