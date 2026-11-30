/**
 * Workbench editors — the mock editor, ru. Wire vocabulary (a
 * method, a path, `{{mock.<key>}}`) rides raw inside keyed values.
 */

import type { Catalog } from '../../types';

export const workbenchEditorsMock = {
  'workbench.editors.mock.notFound': 'Мок не найден.',
  'workbench.editors.mock.key': 'Ключ',
  'workbench.editors.mock.port': 'Порт',
  'workbench.editors.mock.routes.title': 'Маршруты',
  'workbench.editors.mock.routes.empty': 'Маршрутов пока нет.',
} as const satisfies Catalog;
