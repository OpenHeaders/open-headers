/**
 * Workbench editors — the mock editor, ja. Wire vocabulary (a
 * method, a path, `{{mock.<key>}}`) rides raw inside keyed values.
 */

import type { Catalog } from '../../types';

export const workbenchEditorsMock = {
  'workbench.editors.mock.notFound': 'モックが見つかりません。',
  'workbench.editors.mock.key': 'キー',
  'workbench.editors.mock.port': 'ポート',
  'workbench.editors.mock.routes.title': 'ルート',
  'workbench.editors.mock.routes.empty': 'ルートはまだありません。',
} as const satisfies Catalog;
