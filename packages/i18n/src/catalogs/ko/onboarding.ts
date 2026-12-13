/**
 * Onboarding namespace — Korean. Mirrors `catalogs/en/onboarding.ts` key for
 * key; see that file for the namespace rules and what stays literal.
 * Addresses the reader as the ko catalog does (합니다); tool names, Send,
 * Enabled and the workflow's verbs are quoted from their own namespaces.
 */

import type { Catalog } from '../../types';

export const onboarding = {
  // ── Page ───────────────────────────────────────────────────────────
  'onboarding.title': 'Open Headers 시작하기',
  'onboarding.next': '다음',
  'onboarding.stepCount': '{total}단계 중 {current}단계',

  // ── Rail ───────────────────────────────────────────────────────────
  'onboarding.rail.heading': '시작하기',
  'onboarding.rail.lead': '짧은 네 단계입니다. 어느 단계에서든 그만둘 수 있습니다.',
  'onboarding.rail.pin': '도구 모음에 고정',
  'onboarding.rail.allow': '웹사이트에서 허용',
  'onboarding.rail.workspace': '워크스페이스',
  'onboarding.rail.skip': '워크스페이스로 바로 가기',
  'onboarding.rail.migrateAsk': 'Postman, Insomnia 또는 Bruno 사용자이신가요?',

  // ── Step 1: pin ────────────────────────────────────────────────────
  'onboarding.pin.title': '한 번의 클릭으로 여는 Open Headers',
  'onboarding.pin.text': '도구 모음 버튼은 워크스페이스를 열고 지금 있는 페이지에서 실행 중인 것을 보여 줍니다.',
  'onboarding.pin.step1': '주소 표시줄 옆의 퍼즐 조각, 확장 프로그램 메뉴를 엽니다.',
  'onboarding.pin.step2': 'Open Headers 옆의 핀을 누릅니다.',
  'onboarding.pin.pinned': '도구 모음에 고정됨',
  'onboarding.pin.notPinned': '아직 고정되지 않음',
  'onboarding.pin.menuTitle': '확장 프로그램',
  'onboarding.pin.menuManage': '확장 프로그램 관리',
  'onboarding.pin.edge.menuManage': '확장 프로그램 관리',
  'onboarding.pin.firefox.step2': 'Open Headers 옆의 점 세 개를 누릅니다.',
  'onboarding.pin.firefox.step3': '“도구 모음에 고정”을 선택합니다.',
  'onboarding.pin.firefox.menuPin': '도구 모음에 고정',
  'onboarding.pin.firefox.menuManageOne': '확장 프로그램 관리',

  // ── Step 1 in Safari: allow it on websites ─────────────────────────
  'onboarding.allow.title': '사이트에서 Open Headers 사용하기',
  'onboarding.allow.text':
    'Safari 브라우저는 확장 프로그램이 사이트를 읽거나 변경하기 전에 묻습니다. 허용하기 전에는 그 사이트에서 규칙이 실행되지 않습니다.',
  'onboarding.allow.step1':
    '메뉴 막대에서 Safari, 설정, 확장 프로그램 순서로 선택한 다음 Open Headers 항목을 선택합니다.',
  'onboarding.allow.step2': '“모든 웹사이트에서 항상 허용”을 누른 다음 확인합니다.',
  'onboarding.allow.allowed': '모든 웹사이트에서 허용됨',
  'onboarding.allow.notAllowed': '아직 허용되지 않음',
  'onboarding.allow.windowTitle': '확장 프로그램',
  'onboarding.allow.editWebsites': '웹사이트 편집…',
  'onboarding.allow.alwaysAllow': '모든 웹사이트에서 항상 허용…',

  // ── Step 2: Browser Interceptor ────────────────────────────────────
  'onboarding.rules.title': '규칙은 페이지가 보내고 받는 내용을 바꿉니다',
  'onboarding.rules.text': 'DevTools 패널은 탭의 모든 요청을 나열하고 규칙이 바꾼 요청을 표시합니다.',
  'onboarding.rules.before': '이전',
  'onboarding.rules.turnOn': '규칙 켜기',
  'onboarding.rules.turnOnFact': '이 페이지가 보내는 모든 요청에 이제 포함됩니다',
  'onboarding.rules.after': '이후',
  'onboarding.rules.afterFact': '이제 접근 가능',
  'onboarding.rules.ruleName': 'API 요청용 Authorization',
  'onboarding.rules.addReplace': '추가 / 바꾸기',
  'onboarding.rules.urlPattern': 'URL 패턴',
  'onboarding.rules.create': '첫 규칙 만들기',

  // ── Step 2, follow-up: Inspect this tab ────────────────────────────
  'onboarding.inspect.title': '탭의 모든 요청을 실시간으로 보기',
  'onboarding.inspect.text':
    '"이 탭 검사"는 Open Headers DevTools 패널을 별도의 창으로 엽니다. 같은 패널이 브라우저 DevTools 안의 탭이기도 합니다.',
  'onboarding.inspect.textInBrowser':
    'Open Headers DevTools 패널은 브라우저 개발자 도구 안의 탭입니다. "이 탭 검사"는 여는 방법을 보여 줍니다.',
  'onboarding.inspect.where': '팝업에서, 살펴볼 페이지에서',
  'onboarding.inspect.footprint': '규칙 1개 | 헤더 1개 수정됨',

  // ── Step 3: API Requests ───────────────────────────────────────────
  'onboarding.requests.title': '직접 요청을 만들어 보내기',
  'onboarding.requests.text': 'HTTP, SSE, GraphQL, gRPC, WebSocket, Socket.IO, MQTT 요청을 컬렉션에 저장합니다.',
  'onboarding.requests.httpLabel': '보낸 HTTP 요청',
  'onboarding.requests.mqttLabel': '실시간 MQTT 세션',
  'onboarding.requests.create': '첫 요청 만들기',

  // ── Step 3, follow-up: Workflows ───────────────────────────────────
  'onboarding.workflows.title': '요청을 워크플로로 연결하기',
  'onboarding.workflows.text':
    '워크플로는 저장된 요청을 단계로 삼아 HTTP 및 MQTT 요청을 함께, 직접 또는 일정에 따라 실행합니다. 캡처한 값은 규칙이 보낼 수 있습니다.',
  'onboarding.workflows.name': '토큰을 최신으로 유지',
  'onboarding.workflows.authorize': '인가',
  'onboarding.workflows.exchangeCode': '코드 교환',
  'onboarding.workflows.signInEvents': '로그인 이벤트',
  'onboarding.workflows.captures': '캡처',

  // ── Step 4: the workspace ──────────────────────────────────────────
  'onboarding.workspace.title': '모든 것은 워크스페이스에 있습니다',
  'onboarding.workspace.text':
    '모든 것이 들어 있는 전용 탭입니다. 도구 모음 버튼으로 엽니다. 이미 열려 있으면 그 탭으로 전환합니다.',

  // ── The sample the sketches draw ───────────────────────────────────
  'onboarding.sample.collection': 'Orders API',
  'onboarding.sample.login': '로그인',
  'onboarding.sample.profile': '프로필 읽기',
  'onboarding.sample.orders': '주문 목록',
} as const satisfies Catalog;
