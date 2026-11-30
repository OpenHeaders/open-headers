/**
 * Workbench editors — the mock editor, ko. Wire vocabulary (a
 * method, a path, `{{mock.<key>}}`) rides raw inside keyed values.
 */

import type { Catalog } from '../../types';

export const workbenchEditorsMock = {
  'workbench.editors.mock.notFound': 'Mock을 찾을 수 없습니다.',
  'workbench.editors.mock.key': '키',
  'workbench.editors.mock.port': '포트',
  'workbench.editors.mock.routes.title': '라우트',
  'workbench.editors.mock.routes.empty': '아직 라우트가 없습니다.',
} as const satisfies Catalog;
