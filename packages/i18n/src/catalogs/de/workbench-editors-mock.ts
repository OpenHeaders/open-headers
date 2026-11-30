/**
 * Workbench editors — the mock editor, de. Wire vocabulary (a
 * method, a path, `{{mock.<key>}}`) rides raw inside keyed values.
 */

import type { Catalog } from '../../types';

export const workbenchEditorsMock = {
  'workbench.editors.mock.notFound': 'Mock nicht gefunden.',
  'workbench.editors.mock.key': 'Schlüssel',
  'workbench.editors.mock.port': 'Port',
  'workbench.editors.mock.routes.title': 'Routen',
  'workbench.editors.mock.routes.empty': 'Noch keine Routen.',
} as const satisfies Catalog;
