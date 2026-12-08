/**
 * Popup namespace — Korean. Mirrors `catalogs/en/popup.ts` key for
 * key; see that file for the namespace rules and English boundary.
 * Extends the ko register contract (`ko/shared.ts`). Mints: 일치한 요청
 * = matched request; 실행 = fire ({count}회 실행 = N fires); evidence
 * chips 가려짐 = shadowed (가림 감지 = shadow detection) / 확인됨 =
 * confirmed / 간접 = fallback / 무음 = silent / 일치 = matched; delivery
 * chips: live raw / 캐시 / raw sw; 전달 = delivery (column); 증거 =
 * evidence; 투어 가이드 = tour guide; 배지 = badge; 중재 = arbitration;
 * 관련 도메인 = related domain; 데스크톱 = Desktop tag; 빈 규칙 = blank
 * rule; 오버플로 메뉴 = overflow menu; exclude chip prefix = 제외;
 * 발신자 = initiator (condition label). Rule-type option labels
 * translate (product vocabulary); resource-type parity labels stay
 * literal in the components. Chip sandwiches keep a structural `—`
 * after a label chip (the hint fragments). Browser-menu mocks quote
 * the browsers' own ko UI (Chrome 보기 → 개발자 → 개발자 도구, Safari
 * 설정 → 고급 → 웹 개발자용 기능 보기); the status-popover subsystem
 * names (Sync, Rules, …) ride verbatim raw. The desktop-watch tooltip
 * quotes the settings row “데스크톱 앱이 이 브라우저를 보도록 허용” — the
 * ko settings file quotes THIS value verbatim when it lands.
 */

import { plural } from '../../runtime';
import type { Catalog } from '../../types';

export const popup = {
  // ── Header ─────────────────────────────────────────────────────────
  'popup.header.switchFailed': '보기를 전환할 수 없습니다',
  'popup.header.switchToSidePanel': '사이드 패널로 전환 (탐색하는 동안 열려 있음)',
  'popup.header.switchToPopup': '팝업 모드로 전환 (도구 모음 클릭)',
  'popup.header.rulesResumed': '규칙 실행이 재개되었습니다',
  'popup.header.rulesPaused': '규칙 실행이 일시 중지되었습니다',
  'popup.header.resumeRules': '규칙 실행 재개',
  'popup.header.pauseRules': '모든 규칙 일시 중지 (개별 규칙 설정은 유지됨)',
  'popup.header.openSettings': '설정 열기',
  'popup.header.notifications': '알림',
  'popup.header.openNotifications': '알림 열기',
  'popup.header.activeWorkspace': '활성 워크스페이스: {name}',

  // ── Shared status vocabulary ───────────────────────────────────────
  'popup.status.active': '활성',
  'popup.status.paused': '일시 중지됨',

  // ── Home ───────────────────────────────────────────────────────────
  'popup.home.openWorkspace': '워크스페이스 열기',
  'popup.home.openWorkspaceHint': '이미 열려 있으면 해당 탭으로 전환합니다',
  'popup.home.open': '열기',
  'popup.home.noRules': '아직 규칙이 없습니다',
  'popup.home.rulesOnTab': ({ rules, applying }, locale) =>
    `${plural(locale, Number(rules), { other: '규칙 {count}개' })} · ${plural(locale, Number(applying), { other: '{count}개가 이 탭에 적용' })}`,
  'popup.home.requestsFact': ({ requests, collections }, locale) =>
    `${plural(locale, Number(requests), { other: '요청 {count}개' })} · ${plural(locale, Number(collections), { other: '컬렉션 {count}개' })}`,
  'popup.home.workflowsFact': ({ count }, locale) => plural(locale, Number(count), { other: '워크플로 {count}개' }),
  'popup.home.noWorkflows': '아직 워크플로가 없습니다',
  'popup.home.devtoolsFact': '이 탭의 모든 요청을 실시간으로',
  'popup.home.devtoolsInBrowserFact': '규칙과 요청을 브라우저 DevTools 안에서',
  'popup.home.inspect': '이 탭 검사',
  'popup.home.inspectUnavailable': '이 페이지는 검사할 수 없습니다.',
  'popup.home.inspectAsk.body':
    '디버그 모드가 켜져 있으면 창에 응답 본문과 콘솔도 표시되고, 브라우저가 모든 탭에 이 배너를 표시합니다.',
  'popup.home.inspectAsk.turnOn': '켜고 검사',
  'popup.home.inspectAsk.without': '켜지 않고 검사',
  'popup.home.inspectShort': '검사',

  // ── Footer ─────────────────────────────────────────────────────────
  'popup.footer.tagline': '있어야 할 모습 그대로',
  'popup.footer.keyboardShortcuts': '키보드 단축키',
  'popup.footer.systemStatus': '시스템',

  // ── Desktop watch privacy indicator ────────────────────────────────
  'popup.desktopWatch.label': '데스크톱에서 보는 중',
  'popup.desktopWatch.tooltip':
    'Open Headers 데스크톱 앱이 현재 트래픽 패널에서 이 브라우저를 보고 있습니다. 클릭하면 설정이 열립니다. “데스크톱 앱이 이 브라우저를 보도록 허용”이 끄기 스위치입니다.',
  'popup.desktopWatch.aria': '데스크톱 앱이 이 브라우저를 보고 있습니다. 설정 열기',

  // ── Condition vocabulary ───────────────────────────────────────────
  'popup.conditions.short.urlFilter': 'URL',
  'popup.conditions.short.urlRegex': '정규식',
  'popup.conditions.short.requestDomains': '도메인',
  'popup.conditions.short.excludeRequestDomains': '제외 도메인',
  'popup.conditions.short.initiatorDomains': '발신자',
  'popup.conditions.short.excludeInitiatorDomains': '제외 발신자',
  'popup.conditions.short.requestMethods': '메서드',
  'popup.conditions.short.excludeRequestMethods': '제외 메서드',
  'popup.conditions.short.resourceTypes': '리소스',
  'popup.conditions.short.excludeResourceTypes': '제외 리소스',
  'popup.conditions.short.domainType': '도메인 유형',
  'popup.conditions.short.responseHeader': '응답 헤더',
  'popup.conditions.short.excludeResponseHeader': '제외 응답 헤더',

  // ── Add Rule palette ───────────────────────────────────────────────
  'popup.palette.blankRule': '빈 규칙',
  'popup.palette.searchPlaceholder': '규칙 유형과 템플릿 검색…',
  'popup.palette.noMatches': '"{query}" 검색과 일치하는 항목 없음',

  // ── Keyboard shortcuts overlay + registry descriptions ─────────────
  'popup.shortcuts.title': '키보드 단축키',
  'popup.shortcuts.press': '닫으려면',
  'popup.shortcuts.or': '또는',
  'popup.shortcuts.toClose': '키를 누르세요',
  'popup.shortcuts.groupNavigation': '탐색',
  'popup.shortcuts.groupActions': '작업',
  'popup.shortcuts.groupBrowser': '브라우저',
  'popup.shortcuts.groupTour': '투어 가이드',
  'popup.shortcuts.openExtension': '확장 프로그램 열기',
  'popup.shortcuts.customize': '확장 프로그램 단축키 사용자 지정 ↗',
  'popup.shortcuts.toggleDebugMode': '디버그 모드 전환',
  'popup.shortcuts.addRule': '새 규칙 추가',
  'popup.shortcuts.openWorkspace': '워크스페이스 열기',
  'popup.shortcuts.openSettings': '설정 열기',
  'popup.shortcuts.toggleSurface': '팝업 / 사이드 패널 전환',
  'popup.shortcuts.toggleRulesPause': '모든 규칙 일시 중지 / 재개',
  'popup.shortcuts.cycleTheme': '테마 순환',
  'popup.shortcuts.toggleCompactMode': '간결 모드',
  'popup.shortcuts.toggleShortcutsHelp': '이 패널',
  'popup.shortcuts.openTourGuide': '투어 가이드 열기',

  // ── Onboarding tour ────────────────────────────────────────────────
  'popup.tour.stepIndicator': '{total}단계 중 {current}단계',
  'popup.tour.previous': '이전',
  'popup.tour.next': '다음',
  'popup.tour.finish': '완료',
  'popup.tour.welcomeTitle': 'Open Headers 사용을 환영합니다',
  'popup.tour.migrateOr': '또는',
  'popup.tour.migrateButton': '다른 도구에서 마이그레이션',
  'popup.tour.lead': '계속 쓰게 되는 두 가지.',
  'popup.tour.leadTime': '각각 30초면 됩니다.',
  'popup.tour.interceptorSays': '브라우저가 보내고 받는 내용을 바꿉니다.',
  'popup.tour.requestsSays': '직접 요청을 만들어 보냅니다.',
  'popup.tour.interceptorText':
    '규칙은 페이지가 보내고 받는 내용을 바꿉니다. DevTools 패널은 탭의 모든 요청을 나열하고 규칙이 바꾼 요청을 표시합니다.',
  'popup.tour.requestsText':
    '직접 요청을 만들어 보내고 컬렉션에 저장합니다. 워크플로는 요청을 단계로 연결해 직접 또는 일정에 따라 실행합니다.',
  'popup.tour.pageYouAreOn': '지금 보고 있는 페이지',
  'popup.tour.ruleName': '헤더 추가 · Authorization',
  'popup.tour.ruleEffect': '이 페이지가 보내는 모든 요청에 이제 포함됩니다',
  'popup.tour.panelLive': '이 탭, 실시간',
  'popup.tour.everyHour': '매시간',
  'popup.tour.stepLogin': '로그인',
  'popup.tour.stepProfile': '프로필 가져오기',
  'popup.tour.stepOrders': '주문 확인',
  'popup.tour.tryRuleHere': '사용해 보기: 이 사이트용 새 규칙',
  'popup.tour.tryRule': '사용해 보기: 새 규칙',
  'popup.tour.tryRequest': '사용해 보기: 새 요청',
  'popup.tour.workspaceTitle': '모든 것은 워크스페이스에 있습니다',
  'popup.tour.workspaceText':
    '모든 것이 들어 있는 전용 탭입니다. 이 버튼으로 엽니다 — 이미 열려 있으면 그 탭으로 전환합니다.',
  'popup.tour.alsoThere': '그 밖에',

  // ── DevTools feature bullets ───────────────────────────────────────
  'popup.devtools.featureModify': '헤더, 요청 및 응답 수정',
  'popup.devtools.featureTabs': '다중 탭 요청 메타데이터 패널',
  'popup.devtools.featureSearch': '고급 검색 및 필터',
  'popup.devtools.featureDock': '끌어서 놓는 사이드바 패널',
  'popup.devtools.addOverride': '+ 추가/재정의',

  // ── Debug Network panel ────────────────────────────────────────────
  'popup.debug.title': '네트워크 디버그',
  'popup.debug.step1': '브라우저 DevTools 창 열기',
  'popup.debug.step1Safari': '웹 속성 열기',
  'popup.debug.notSafari': '불가: 시작 페이지 또는 빈 탭 (확장 프로그램이 거기서는 차단됨).',
  'popup.debug.menuGlyphAriaSafari': '개발자용 메뉴 열기 → 웹 속성 보기',
  'popup.debug.tabGlyphAriaSafari':
    'Open Headers 탭이 선택된 채로 도킹된 웹 속성: 사이드바, 네트워크 목록, 다중 탭 분할 창',
  'popup.debug.menuGlyphDevelop': '개발자용',
  'popup.debug.menuGlyphShowWebInspector': '웹 속성 보기',
  'popup.devtools.featureModifySafari': '요청 헤더 수정',
  'popup.debug.step1a': '일반 페이지에서. 예:',
  'popup.debug.notPrefix': '불가:',
  'popup.debug.notSuffix': '또는 새 탭 (확장 프로그램이 거기서는 차단됨).',
  'popup.debug.onPlatform': '{platform}에서',
  'popup.debug.menuHintSafari': '먼저 개발자용 메뉴를 활성화하세요. Safari → 설정 → 고급 → “웹 개발자용 기능 보기”.',
  'popup.debug.clickThePrefix': '클릭:',
  'popup.debug.clickTheSuffix': '탭',
  'popup.debug.overflowPrefix': '마지막 탭입니다.',
  'popup.debug.overflowSuffix': '오버플로 메뉴에 숨겨져 있을 수 있습니다.',
  'popup.debug.step3': '디버깅을 강력하게',
  'popup.debug.menuGlyphAria': '보기 메뉴 열기 → 개발자 → 개발자 도구',
  'popup.debug.tabGlyphAria':
    'Open Headers 탭이 선택된 채로 도킹된 DevTools 창: 사이드바, 네트워크 목록, 다중 탭 분할 창',
  'popup.debug.menuGlyphDeveloper': '개발자',
  'popup.debug.menuGlyphDeveloperTools': '개발자 도구',
} as const satisfies Catalog;
