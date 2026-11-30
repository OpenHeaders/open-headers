/**
 * Workbench editors — the mock editor, ko. Wire vocabulary (a
 * method, a path, `{{mock.<key>}}`) rides raw inside keyed values.
 */

import { plural } from '../../runtime';
import type { Catalog } from '../../types';

export const workbenchEditorsMock = {
  'workbench.editors.mock.notFound': 'Mock을 찾을 수 없습니다.',
  'workbench.editors.mock.key': '키',
  'workbench.editors.mock.port': '포트',
  'workbench.editors.mock.routes.title': '라우트',
  'workbench.editors.mock.routes.empty': '아직 라우트가 없습니다.',
  'workbench.editors.mock.routes.add': '추가',
  'workbench.editors.mock.routes.addRoute': '라우트 추가',
  'workbench.editors.mock.routes.addList': '목록 라우트 추가',
  'workbench.editors.mock.routes.remove': '라우트 제거',
  'workbench.editors.mock.route.method': '메서드',
  'workbench.editors.mock.route.pathUnread': '이 경로는 읽을 수 없어서 이 라우트는 어떤 호출에도 응답하지 않습니다.',
  'workbench.editors.mock.route.unknown':
    '"{kind}" 종류의 라우트에는 더 새로운 버전의 앱이 필요합니다. 그대로 유지됩니다.',
  'workbench.editors.mock.answers.title': '응답',
  'workbench.editors.mock.answers.hint': '"조건"이 성립하는 첫 번째 응답이 주어집니다.',
  'workbench.editors.mock.answers.add': '응답 추가',
  'workbench.editors.mock.answers.empty': '아직 응답이 없습니다. 이 라우트에 대한 호출은 404를 받습니다.',
  'workbench.editors.mock.answer.remove': '응답 제거',
  'workbench.editors.mock.answer.unknown': '"{kind}" 종류의 응답 — 더 새로운 버전의 앱이 필요합니다',
  'workbench.editors.mock.answer.unnamed': '이름 없음',
  'workbench.editors.mock.answer.otherwise': '그 외',
  'workbench.editors.mock.answer.whenCount': '조건 · {count}',
  'workbench.editors.mock.answer.neverGiven': '주어지지 않음 — 위의 응답이 항상 성립합니다',
  'workbench.editors.mock.answer.name': '이름',
  'workbench.editors.mock.answer.when': '조건',
  'workbench.editors.mock.answer.whenHint': '모든 행이 성립해야 합니다. 행이 없으면 응답은 항상 성립합니다.',
  'workbench.editors.mock.answer.status': '상태',
  'workbench.editors.mock.answer.delay': '지연',
  'workbench.editors.mock.answer.headers': '헤더',
  'workbench.editors.mock.answer.body': '본문',
  'workbench.editors.mock.answer.headerLength': '제외됨: 응답의 길이는 Mock이 직접 설정합니다.',
  'workbench.editors.mock.answer.headerName': '제외됨: 이 이름의 헤더를 실을 수 있는 응답은 없습니다.',
  'workbench.editors.mock.when.add': '행 추가',
  'workbench.editors.mock.when.removeAria': '행 {number} 제거',
  'workbench.editors.mock.when.colValue': '호출의 값',
  'workbench.editors.mock.when.colName': '이름',
  'workbench.editors.mock.when.colComparison': '비교',
  'workbench.editors.mock.when.unknown': '"{kind}" 종류의 행 — 더 새로운 버전의 앱이 필요합니다',
  'workbench.editors.mock.when.unread': '호출의 어떤 값도 가리키지 않아서 이 행은 성립하지 않습니다.',
  'workbench.editors.mock.when.badPattern': '이 패턴은 읽을 수 없어서 이 행은 성립하지 않습니다.',
  'workbench.editors.mock.when.source.method': '메서드',
  'workbench.editors.mock.when.source.path': '경로',
  'workbench.editors.mock.when.source.pathValue': '경로 값',
  'workbench.editors.mock.when.source.query': '쿼리',
  'workbench.editors.mock.when.source.header': '헤더',
  'workbench.editors.mock.when.source.body': '본문',
  'workbench.editors.mock.when.source.bodyValue': '본문 값',
  'workbench.editors.mock.list.hint':
    '목록은 자신의 경로에서 GET과 POST에, 경로 뒤에 id가 붙은 곳에서 GET, PUT, PATCH, DELETE에 응답합니다.',
  'workbench.editors.mock.list.seedRows': '초기 행',
  'workbench.editors.mock.list.seedUnread': 'JSON 목록이 아니어서 목록은 빈 상태로 시작합니다.',
  'workbench.editors.mock.settings.title': '설정',
  'workbench.editors.mock.settings.keyHint': '요청은 이 Mock을 {reference}(으)로 가리킵니다.',
  'workbench.editors.mock.settings.keyInvalid':
    '영문자, 숫자, 하이픈, 밑줄만 쓸 수 있으며 영문자나 숫자로 시작해야 합니다.',
  'workbench.editors.mock.settings.keyDuplicate': '키 중복: {reference}은(는) Mock "{name}"에 도달합니다.',
  'workbench.editors.mock.settings.keyShared':
    'Mock "{name}"도 이 키를 가지고 있습니다. {reference}은(는) 이 Mock에 도달합니다.',
  'workbench.editors.mock.settings.keyInUse': ({ count, reference }, locale) =>
    `${plural(locale, Number(count), { other: '요청 {count}개가' })} ${reference}을(를) 가리키며, 새 키를 따라가지 않습니다.`,
  'workbench.editors.mock.settings.portHint': '데스크톱 앱이 이 포트에서 이 Mock으로 응답합니다.',
  'workbench.editors.mock.deletedElsewhere': '이 Mock은 삭제되었습니다.',
  'workbench.editors.mock.saveFailed': 'Mock을 저장하지 못했습니다.',
} as const satisfies Catalog;
