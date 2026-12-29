/**
 * Shared component families — Korean. Mirrors
 * `catalogs/en/shared-components.ts` key for key; see that file for
 * the family map and the raw technical plane (`{{ns.*}}` references,
 * claim/algorithm names, key caps and glyphs, format examples). Mints:
 * 변수 = variable; 환경 = environment; 컬렉션 = collection; 시크릿 =
 * secret; 생성기 = generator; 범위 = scope; 참조 = reference; 오래됨 =
 * stale; 캡처 = capture; 도크 = dock; 도구 창 = tool window; 목차 =
 * table of contents; 매개변수 = parameter; 지시문 = directive; 모의 =
 * mock; 삽입 = inject; 폐기 = drop; 교체 = replace. JWT part names
 * (Header / Payload / Signature) and header field names ride raw —
 * RFC vocabulary. The two peer-execute notices quote the Backup and
 * Sync › Your devices row labels — the ko settings file quotes THESE
 * values verbatim when it lands.
 */

import { formatMessage, plural } from '../../runtime';
import type { Catalog } from '../../types';

export const sharedComponents = {
  // ── TemplateInput field chrome ─────────────────────────────────────
  'shared.templateInput.editValue': '값 편집',
  'shared.templateInput.showValue': '값 표시',
  'shared.templateInput.hideValue': '값 숨기기',
  'shared.templateInput.clearValue': '값 지우기',
  'shared.templateInput.unresolvedDot': '해결되지 않은 변수가 있습니다',

  // ── Suggestion popover ─────────────────────────────────────────────
  'shared.templateInput.createNamed': '“{name}” 변수 만들기',
  'shared.templateInput.createNamedInScope': '{scope}에 “{name}” 변수 만들기',
  'shared.templateInput.noMatches': '일치 항목 없음',
  'shared.templateInput.footerNavigate': '↑↓ 이동',
  'shared.templateInput.footerSelect': '↵ 선택',
  'shared.templateInput.footerClose': 'esc 닫기',

  // ── Suggestion rows (previews + badges) ────────────────────────────
  'shared.templateInput.capturedAtRuntime': '실행 시 캡처',
  'shared.templateInput.totpPreview': 'TOTP {digits}자리 · {period}s',
  'shared.templateInput.totpPreviewIssuer': 'TOTP {digits}자리 · {period}s · {issuer}',
  'shared.templateInput.emptyValue': '(비어 있음)',
  'shared.templateInput.staleBadge': '오래됨',
  'shared.templateInput.needsRerunBadge': '재실행 필요',
  'shared.templateInput.disabledBadge': '비활성',
  'shared.templateInput.scaffold.vault': '시크릿 추가',
  'shared.templateInput.scaffold.env': '환경 변수 추가',
  'shared.templateInput.scaffold.collection': '컬렉션 변수 추가',
  'shared.templateInput.scaffold.workspace': '워크스페이스 변수 추가',
  'shared.templateInput.scaffold.dynamic': '내장 생성기: uuid, timestamp, …',
  'shared.templateInput.scaffold.call': '호출의 값: method, path, headers, …',
  'shared.templateInput.reservedFile': '파일 참조는 곧 지원됩니다',

  // ── Variable hover / create popover ────────────────────────────────
  'shared.templateInput.enterValue': '값 입력',

  // ── Path parameter hover popover (the URL bar's `:name` token) ───
  'shared.templateInput.pathParam.blank': '값이 없습니다. 세그먼트는 입력한 그대로 전송됩니다',
  'shared.templateInput.pathParam.unresolved': '내부 참조에 값이 없습니다. 입력한 그대로 전송됩니다',
  'shared.templateInput.pathParam.resolved': '전송 시 :name 세그먼트를 대체합니다',
  'shared.templateInput.foundIn': '발견 위치:',
  'shared.templateInput.scopeFixedTooltip': '범위는 {prefix} 접두사로 고정되어 있습니다. 변경하려면 참조를 편집하세요.',
  'shared.templateInput.addToScope': '추가 위치: {scope}',
  'shared.templateInput.addToPickScope': '추가 위치: 범위 선택',
  'shared.templateInput.resolvedDefault': '해결 결과: 기본값',
  'shared.templateInput.resolvedDefaultNoEnv': '해결 결과: 기본값 (활성 환경 없음)',
  'shared.templateInput.noActiveEnvHint':
    '선택된 환경이 없습니다. 환경 변수를 추가하려면 환경 전환기에서 환경을 선택하세요.',
  'shared.templateInput.noCollectionHint': '활성 컬렉션이 없습니다. 컬렉션 변수를 추가하려면 컬렉션을 여세요.',

  // Resolved-scope labels (badge line in the hover popover).
  'shared.templateInput.scope.vault': 'Vault',
  'shared.templateInput.scope.vaultTotp': 'Vault · TOTP',
  'shared.templateInput.scope.environmentNamed': '환경 · {name}',
  'shared.templateInput.scope.collectionNamed': '컬렉션 · {name}',
  'shared.templateInput.scope.workspace': '워크스페이스',
  'shared.templateInput.scope.stepNamed': '단계 · {capture}',
  'shared.templateInput.scope.fileNamed': '파일 · {name}',
  'shared.templateInput.scope.dynamic': '동적',
  'shared.templateInput.scope.unresolved': '미해결',

  // Create-flow destination scopes ("Add to" picker).
  'shared.templateInput.createScope.environment': '환경',
  'shared.templateInput.createScope.collection': '컬렉션',
  'shared.templateInput.createScope.workspace': '워크스페이스',
  'shared.templateInput.createScope.vault': 'Vault',
  'shared.templateInput.createScope.noActiveEnvHint': '활성 환경 없음',

  // Why a reference is unresolved.
  'shared.templateInput.unresolved.emptyReference': '빈 참조',
  'shared.templateInput.unresolved.unknownNamespace': '알 수 없는 네임스페이스',
  'shared.templateInput.unresolved.dynamic':
    '그런 이름의 내장 생성기가 없습니다. {{dynamic.…}} 제안 목록에서 하나를 선택하세요.',
  'shared.templateInput.unresolved.step': '라이브 워크플로 체인이 실행 중일 때만 해결됩니다.',
  'shared.templateInput.unresolved.envNotSet': '“{name}” 환경에 설정되어 있지 않습니다.',
  'shared.templateInput.unresolved.noActiveEnv': '활성 환경이 선택되어 있지 않습니다.',
  'shared.templateInput.unresolved.notDefined': '어떤 범위에도 정의되어 있지 않습니다.',
  'shared.templateInput.live.filledBy': '값을 채우는 곳:',
  'shared.templateInput.live.step': '{id} 단계',
  'shared.templateInput.live.noVariable': '이 값을 채우는 워크플로가 아직 없습니다.',
  'shared.templateInput.live.notRun': '아직 실행되지 않았습니다.',
  'shared.templateInput.live.notRunInEnvironment': '{name}에서는 아직 실행되지 않았습니다.',
  'shared.templateInput.live.notRunNoEnvironment': '환경 없이 아직 실행되지 않았습니다.',
  'shared.templateInput.live.running': '실행 중입니다.',
  'shared.templateInput.live.failed': '마지막 실행이 실패했습니다.',
  'shared.templateInput.live.noValue': '마지막 실행에서 이 캡처의 값을 찾지 못했습니다.',
  'shared.templateInput.live.variableOff': '변수가 꺼져 있습니다.',
  'shared.templateInput.live.workflowOff': '워크플로가 꺼져 있습니다.',
  'shared.templateInput.live.workflowUnfinished': '워크플로를 아직 실행할 수 없습니다.',
  'shared.templateInput.live.workflowMissing': '이 값을 채우던 워크플로가 더 이상 없습니다.',
  'shared.templateInput.live.overridden': '수동으로 재정의되었습니다. 워크플로의 값은 사용되지 않습니다.',
  'shared.templateInput.live.override': '재정의…',
  'shared.templateInput.live.clearOverride': '재정의 해제',
  'shared.templateInput.live.runAgain': '다시 실행',
  'shared.templateInput.call.filledByCall': 'Mock이 응답하는 호출마다 값이 채워집니다.',
  'shared.templateInput.call.noMember': '호출의 어떤 값도 가리키지 않아서 입력한 그대로 남습니다.',

  // Save dispatch results (update + create + toast surface).
  'shared.templateInput.save.pickScope': '“추가 위치”에서 범위를 선택하세요',
  'shared.templateInput.save.totpInVaultEditor': 'TOTP 시크릿은 Vault 편집기에서 편집해야 합니다',
  'shared.templateInput.save.vaultKindChanged': 'Vault 항목의 종류가 편집 중에 바뀌었습니다',
  'shared.templateInput.save.notEditable': '편집할 수 없음',
  'shared.templateInput.save.noActiveEnv': '활성 환경 없음',
  'shared.templateInput.save.noCollection': '컨텍스트에 컬렉션이 없습니다',
  'shared.templateInput.save.saved': '저장됨',
  'shared.templateInput.save.duplicateName': '같은 이름의 변수가 이 범위에 이미 있습니다.',
  'shared.templateInput.save.notFound': '변수를 찾을 수 없습니다. 삭제되었을 수 있습니다.',
  'shared.templateInput.save.failed': '저장 실패',

  // ── Set-as-variable popover + selection context menu ───────────────
  'shared.templateInput.setAsVariable': '변수로 설정',
  'shared.templateInput.setAsNewVariable': '새 변수로 설정',
  'shared.templateInput.variableName': '변수 이름',
  'shared.templateInput.variableValue': '변수 값',
  'shared.templateInput.valuePlaceholder': '값',
  'shared.templateInput.menu.cut': '잘라내기',
  'shared.templateInput.menu.paste': '붙여넣기',

  // ── Value editors: shared chrome ───────────────────────────────────
  'shared.valueEditors.decoded': '디코딩됨',
  'shared.valueEditors.encodedPreview': '인코딩 미리보기',
  'shared.valueEditors.cannotEncode': '인코딩할 수 없습니다. 편집한 값이 이 유형에 유효하지 않습니다',
  'shared.valueEditors.encodedCopied': '인코딩된 값을 클립보드에 복사했습니다',
  'shared.valueEditors.copyFailed': '클립보드에 복사하지 못했습니다',
  'shared.valueEditors.openAsDocument': '문서로 열기',
  'shared.valueEditors.decode': '디코딩',
  'shared.valueEditors.decodeChipView': '디코딩 결과 보기: {title}',
  'shared.valueEditors.decodeChipEdit': '디코딩하여 편집: {title}',
  'shared.valueEditors.editJwt': 'JWT 편집',
  'shared.valueEditors.viewJwt': 'JWT 보기',

  // ── Value editors: glance popover ──────────────────────────────────
  'shared.valueEditors.glance.title': '디코딩된 값',
  'shared.valueEditors.glance.openTab': '새 탭에서 열기',
  'shared.valueEditors.glance.openModal': '모달로 열기',
  'shared.valueEditors.glance.moreClaims': '+{count}개 더',
  'shared.valueEditors.glance.signatureElided':
    'Signature 부분은 표시되지 않습니다. 전체 token 값은 문서나 모달로 여세요.',

  // ── Value editors: pair grid ───────────────────────────────────────
  'shared.valueEditors.grid.name': '이름',
  'shared.valueEditors.grid.key': '키',
  'shared.valueEditors.grid.value': '값',
  'shared.valueEditors.grid.flag': '플래그',
  'shared.valueEditors.grid.ariaNamePairs': '이름/값 쌍',
  'shared.valueEditors.grid.ariaKeyPairs': '키/값 쌍',
  'shared.valueEditors.grid.ariaRowName': '{row}행 이름',
  'shared.valueEditors.grid.ariaRowKey': '{row}행 키',
  'shared.valueEditors.grid.ariaRowValue': '{row}행 값',
  'shared.valueEditors.grid.moveRowUp': '{row}행 위로 이동',
  'shared.valueEditors.grid.moveRowDown': '{row}행 아래로 이동',
  'shared.valueEditors.grid.deleteRow': '{row}행 삭제',
  'shared.valueEditors.grid.addRow': '행 추가',

  // ── Value editors: JWT modal ───────────────────────────────────────
  'shared.valueEditors.jwt.title': 'JWT 편집기',
  'shared.valueEditors.jwt.titleViewer': 'JWT',
  'shared.valueEditors.jwt.modified': '수정됨',
  'shared.valueEditors.jwt.decodeErrorTitle': 'token 값을 디코딩할 수 없습니다',
  'shared.valueEditors.jwt.decoded': '디코딩됨',
  'shared.valueEditors.jwt.encoded': '인코딩됨',
  'shared.valueEditors.jwt.header': 'Header',
  'shared.valueEditors.jwt.payload': 'Payload',
  'shared.valueEditors.jwt.claims': '클레임:',
  'shared.valueEditors.jwt.rawToken': '원본 token',
  'shared.valueEditors.jwt.pasteOrEdit': '원본 token 값을 붙여넣거나 편집하세요',
  'shared.valueEditors.jwt.notDecodable': '디코딩할 수 있는 JWT 형식이 아닙니다',
  'shared.valueEditors.jwt.structure': '구조:',
  'shared.valueEditors.jwt.resignWithSecret': '시크릿으로 다시 서명',
  'shared.valueEditors.jwt.algFromHeader': '{algorithm} (header 기준)',
  'shared.valueEditors.jwt.signingSecret': '서명 시크릿',
  'shared.valueEditors.jwt.secretMemoryNote': '메모리에만 보관되며 편집기를 닫으면 폐기됩니다.',
  'shared.valueEditors.jwt.tokenExpired': 'token 만료됨',
  'shared.valueEditors.jwt.tokenNotExpired': 'token 만료되지 않음',
  'shared.valueEditors.jwt.expiredOn': '{date}에 만료됨',
  'shared.valueEditors.jwt.expiresOn': '{date}에 만료 예정',
  'shared.valueEditors.jwt.resigned': 'token 값을 {algorithm} 알고리즘으로 다시 서명했습니다',
  'shared.valueEditors.jwt.resignedDescription':
    '저장하면 내 시크릿으로 서명한 token 값이 기록됩니다. 위의 미리보기가 그대로 저장됩니다.',
  'shared.valueEditors.jwt.cannotResign': '이 알고리즘은 다시 서명할 수 없습니다',
  'shared.valueEditors.jwt.cannotResignDescription':
    '여기서는 HMAC 알고리즘 (HS256, HS384, HS512)만 다시 서명할 수 있습니다. 대신 원래 서명이 그대로 유지됩니다.',
  'shared.valueEditors.jwt.signError': 'token 값에 서명할 수 없습니다',
  'shared.valueEditors.jwt.signatureInvalid': '서명이 더 이상 유효하지 않습니다',
  'shared.valueEditors.jwt.signatureInvalidDescription':
    '원래 서명이 그대로 유지되므로 서명을 검증하는 서버는 편집된 token 값을 거부합니다. 다시 서명하려면 서명 시크릿을 입력하세요.',
  'shared.valueEditors.jwt.copied': 'JWT 값을 클립보드에 복사했습니다',

  // ── Value editors: detected-value titles ───────────────────────────
  'shared.valueEditors.valueTitle.jwt': 'JWT 페이로드',
  'shared.valueEditors.valueTitle.urlEncoded': 'URL 인코딩된 값',
  'shared.valueEditors.valueTitle.base64': 'Base64 값',
  'shared.valueEditors.valueTitle.hex': '16진수 인코딩된 값',
  'shared.valueEditors.valueTitle.timestamp': 'Unix 타임스탬프',
  'shared.valueEditors.valueTitle.json': 'JSON 값',
  'shared.valueEditors.valueTitle.jsonString': '따옴표로 묶인 문자열',
  'shared.valueEditors.valueTitle.dataUri': 'Data URI',
  'shared.valueEditors.valueTitle.cookie': 'Cookie 값',
  'shared.valueEditors.valueTitle.csp': 'Content Security Policy',
  'shared.valueEditors.valueTitle.httpDate': 'HTTP 날짜',
  'shared.valueEditors.valueTitle.queryString': '쿼리 문자열',
  'shared.valueEditors.valueTitle.cacheControl': 'Cache-Control',
  'shared.valueEditors.valueTitle.hsts': 'Strict-Transport-Security',
  'shared.valueEditors.valueTitle.contentDisposition': 'Content-Disposition',
  'shared.valueEditors.valueTitle.link': 'Link 헤더',
  'shared.valueEditors.valueTitle.authParams': 'Authorization 매개변수',
  'shared.valueEditors.valueTitle.acceptList': 'Accept 목록',

  // ── Scope-colors registry (canonical scope labels — badges, rows) ──
  'shared.scopeColors.vault': 'Vault 시크릿',
  'shared.scopeColors.environment': '환경 변수',
  'shared.scopeColors.collection': '컬렉션 변수',
  'shared.scopeColors.workspace': '워크스페이스 변수',
  'shared.scopeColors.live': '라이브 변수 (워크플로 기반)',
  'shared.scopeColors.step': '워크플로 단계 캡처',
  'shared.scopeColors.file': '파일 참조',
  'shared.scopeColors.dynamic': '동적 생성기',
  'shared.scopeColors.call': '호출의 값',

  // ── Value editors: in-field edit tooltips ──────────────────────────
  'shared.valueEditors.editTooltip.jwt': 'JWT 형식으로 편집',
  'shared.valueEditors.editTooltip.urlEncoded': 'URL 인코딩된 값 편집',
  'shared.valueEditors.editTooltip.base64': 'Base64 값 편집',
  'shared.valueEditors.editTooltip.hex': '16진수 인코딩된 값 편집',
  'shared.valueEditors.editTooltip.timestamp': '타임스탬프 편집',
  'shared.valueEditors.editTooltip.json': 'JSON 형식으로 편집',
  'shared.valueEditors.editTooltip.jsonString': '따옴표로 묶인 문자열 편집',
  'shared.valueEditors.editTooltip.dataUri': 'Data URI 내용 편집',
  'shared.valueEditors.editTooltip.cookie': 'Cookie 쌍 편집',
  'shared.valueEditors.editTooltip.csp': 'CSP 지시문 편집',
  'shared.valueEditors.editTooltip.httpDate': 'HTTP 날짜 편집',
  'shared.valueEditors.editTooltip.queryString': '쿼리 쌍 편집',
  'shared.valueEditors.editTooltip.cacheControl': '캐시 지시문 편집',
  'shared.valueEditors.editTooltip.hsts': 'HSTS 지시문 편집',
  'shared.valueEditors.editTooltip.contentDisposition': 'Disposition 매개변수 편집',
  'shared.valueEditors.editTooltip.link': '링크 편집',
  'shared.valueEditors.editTooltip.authParams': '인증 매개변수 편집',
  'shared.valueEditors.editTooltip.acceptList': 'Accept 목록 편집',

  // ── Default entity names ───────────────────────────────────────────
  'shared.defaults.newRulesCollection': '새 규칙 컬렉션',
  'shared.defaults.newRequestsCollection': '새 요청 컬렉션',
  'shared.defaults.newEnvironment': '새 환경',
  'shared.defaults.newSpec': '새 사양',
  'shared.defaults.newMock': '새 Mock',

  // ── Rule-type registry ─────────────────────────────────────────────
  'shared.ruleTypes.header.label': '헤더 수정',
  'shared.ruleTypes.header.description': 'HTTP 헤더를 추가, 재정의 또는 제거합니다',
  'shared.ruleTypes.requestBody.label': 'API 요청 본문 수정',
  'shared.ruleTypes.requestBody.description': 'API 요청 본문을 재정의하거나 변환합니다 (fetch/XHR만)',
  'shared.ruleTypes.response.label': 'API 응답 수정',
  'shared.ruleTypes.response.description': 'API 응답의 상태, 본문, 헤더를 모의 처리하거나 수정합니다 (fetch/XHR만)',
  'shared.ruleTypes.queryParam.label': '쿼리 매개변수 수정',
  'shared.ruleTypes.queryParam.description': 'URL 매개변수를 추가, 재정의 또는 제거합니다',
  'shared.ruleTypes.inject.label': '스크립트/스타일시트 삽입',
  'shared.ruleTypes.inject.description': '페이지에 JavaScript 또는 CSS 코드를 삽입합니다',
  'shared.ruleTypes.ws.label': 'WebSocket 메시지 수정',
  'shared.ruleTypes.ws.description': 'WebSocket 프레임을 교체, 삽입 또는 폐기합니다 (페이지 소켓만)',
  'shared.ruleTypes.sse.label': 'Server-Sent Events 수정',
  'shared.ruleTypes.sse.description': 'SSE 이벤트를 교체, 삽입 또는 폐기합니다 (페이지 스트림만)',
  'shared.ruleTypes.block.label': '요청 차단',
  'shared.ruleTypes.block.description': '요청이 완료되지 않도록 막습니다',
  'shared.ruleTypes.redirect.label': '요청 리디렉션',
  'shared.ruleTypes.redirect.description': '다른 URL 주소로 리디렉션합니다',
  'shared.ruleTypes.delay.label': '요청 지연',
  'shared.ruleTypes.delay.description': '네트워크 요청에 지연을 추가합니다 (fetch/XHR만)',
  'shared.ruleTypes.auth.label': '인증 챌린지 응답',
  'shared.ruleTypes.auth.description': 'HTTP/프록시 인증 챌린지에 자격 증명을 제공합니다 (디버그 모드 필요)',

  // ── Request-kind registry ──────────────────────────────────────────
  'shared.requestKinds.http.label': 'HTTP',
  'shared.requestKinds.grpc.label': 'gRPC',
  'shared.requestKinds.websocket.label': 'WebSocket',
  'shared.requestKinds.socketio.label': 'Socket.IO',
  'shared.requestKinds.mqtt.label': 'MQTT',
  'shared.requestKinds.graphql.label': 'GraphQL',

  // ── System rule-template registry ──────────────────────────────────
  'shared.ruleTemplates.blankRule': '빈 규칙',

  'shared.ruleTemplates.folder.authentication': '인증',
  'shared.ruleTemplates.folder.classics': '클래식',
  'shared.ruleTemplates.folder.development': '개발',
  'shared.ruleTemplates.folder.mocks': '가상 응답',
  'shared.ruleTemplates.folder.errors': '오류',
  'shared.ruleTemplates.folder.realResponses': '실제 응답',

  'shared.ruleTemplates.liveBearer.name': '워크플로가 최신으로 유지하는 Bearer 토큰',
  'shared.ruleTemplates.liveBearer.description':
    '라이브 변수 accessToken 값을 bearer 토큰으로 보냅니다. 이 변수를 만들고 워크플로가 최신으로 유지하게 하세요.',
  'shared.ruleTemplates.apiAuth.name': 'vault 시크릿으로 보내는 API 키',
  'shared.ruleTemplates.apiAuth.description':
    'vault 시크릿의 X-API-Key 헤더를 보냅니다. API_KEY 이름으로 vault 시크릿을 만드세요.',
  'shared.ruleTemplates.corsBypass.name': '교차 출처 호출 허용 (CORS)',
  'shared.ruleTemplates.corsBypass.description':
    '다른 출처의 페이지가 이 호스트를 호출할 수 있도록 응답 헤더를 추가합니다.',
  'shared.ruleTemplates.removeCsp.name': 'Content-Security-Policy 제거',
  'shared.ruleTemplates.removeCsp.description':
    'Content-Security-Policy 응답 헤더 두 개를 모두 제거하여 삽입한 스크립트가 실행될 수 있게 합니다.',
  'shared.ruleTemplates.envHeader.name': '환경을 따르는 헤더',
  'shared.ruleTemplates.envHeader.description':
    '활성 환경의 X-Tenant 헤더를 보냅니다. TENANT 이름으로 환경 변수를 만드세요.',
  'shared.ruleTemplates.noCache.name': '개발 중 캐시 없음',
  'shared.ruleTemplates.noCache.description': '요청마다 새 사본을 요구하고 브라우저가 사본을 보관하지 않게 합니다.',
  'shared.ruleTemplates.customUa.name': '모바일 User-Agent',
  'shared.ruleTemplates.customUa.description':
    '휴대폰 브라우저의 User-Agent 값을 보내 사이트가 모바일 페이지를 제공하게 합니다.',
  'shared.ruleTemplates.restBodyOverride.name': 'JSON 본문 교체',
  'shared.ruleTemplates.restBodyOverride.description': '요청 본문을 고정된 JSON 노트로 교체합니다.',
  'shared.ruleTemplates.graphqlOverride.name': 'GraphQL 작업 하나의 변수 고정',
  'shared.ruleTemplates.graphqlOverride.description':
    'CreateNote 작업의 본문을 교체합니다. 다른 작업은 그대로 통과합니다.',
  'shared.ruleTemplates.bodyAddField.name': '모든 POST 요청에 필드 추가',
  'shared.ruleTemplates.bodyAddField.description': '각 POST 요청의 JSON 본문에 필드 하나를 추가하는 짧은 함수입니다.',
  'shared.ruleTemplates.mock200.name': '아직 없는 엔드포인트 모의',
  'shared.ruleTemplates.mock200.description':
    '/api/notes 경로에 노트 목록으로 응답합니다. 요청은 브라우저를 떠나지 않습니다.',
  'shared.ruleTemplates.mockEmpty.name': '빈 목록',
  'shared.ruleTemplates.mockEmpty.description': '/api/notes 경로에 빈 목록으로 응답하여 빈 상태를 확인합니다.',
  'shared.ruleTemplates.mockGraphql.name': 'GraphQL 작업 하나 모의',
  'shared.ruleTemplates.mockGraphql.description':
    'ViewerNotes 작업에 여기서 응답합니다. 다른 작업은 서버에 도달합니다.',
  'shared.ruleTemplates.mock401.name': '로그아웃됨 (401)',
  'shared.ruleTemplates.mock401.description':
    '/api/notes 경로에 401 상태로 응답하여 세션이 끝났을 때 페이지의 동작을 확인합니다.',
  'shared.ruleTemplates.mock429.name': '요청 한도 초과 (429)',
  'shared.ruleTemplates.mock429.description': '/api/notes 경로에 429 상태와 30초의 Retry-After 헤더로 응답합니다.',
  'shared.ruleTemplates.mock500.name': '필요할 때 서버 오류',
  'shared.ruleTemplates.mock500.description': '/api/notes 경로에 500 상태로 응답하여 오류 화면을 확인합니다.',
  'shared.ruleTemplates.mockDynamic.name': '실제 응답 편집',
  'shared.ruleTemplates.mockDynamic.description': '실제 JSON 응답의 필드 하나를 바꾸는 짧은 함수입니다.',
  'shared.ruleTemplates.mockDynamicGraphql.name': '필드 하나에 오류가 있는 GraphQL 응답',
  'shared.ruleTemplates.mockDynamicGraphql.description':
    '실제 데이터를 유지하면서 errors 배열에 항목 하나를 추가하는 짧은 함수입니다.',
  'shared.ruleTemplates.addDebug.name': 'API 호출의 디버그 플래그',
  'shared.ruleTemplates.addDebug.description': '/api 아래의 모든 호출에 debug=true 값을 추가합니다.',
  'shared.ruleTemplates.featureFlag.name': '기능 플래그 켜기',
  'shared.ruleTemplates.featureFlag.description': '사이트의 모든 페이지 주소에 feature=new-editor 값을 추가합니다.',
  'shared.ruleTemplates.envRibbon.name': '환경 리본',
  'shared.ruleTemplates.envRibbon.description': '페이지 맨 위에 STAGING 글자가 적힌 색 띠를 그립니다.',
  'shared.ruleTemplates.seedFlags.name': '앱 시작 전 기능 플래그',
  'shared.ruleTemplates.seedFlags.description':
    '페이지의 스크립트가 읽기 전에 localStorage 저장소에 플래그를 기록합니다.',
  'shared.ruleTemplates.consoleLogger.name': '모든 fetch 기록',
  'shared.ruleTemplates.consoleLogger.description': '페이지가 수행하는 fetch 호출을 하나씩 콘솔에 기록합니다.',
  'shared.ruleTemplates.wsInjectOpen.name': '소켓이 열릴 때의 서버 메시지',
  'shared.ruleTemplates.wsInjectOpen.description':
    '소켓이 열릴 때 서버가 보낸 것처럼 메시지 하나를 페이지에 전달합니다.',
  'shared.ruleTemplates.wsRewrite.name': '일치하는 메시지 다시 쓰기',
  'shared.ruleTemplates.wsRewrite.description': '"change":"updated" 문자열이 들어 있는 수신 메시지를 모두 교체합니다.',
  'shared.ruleTemplates.wsDrop.name': '일치하는 메시지 폐기',
  'shared.ruleTemplates.wsDrop.description': 'heartbeat 문자열이 들어 있는 수신 메시지를 모두 폐기합니다.',
  'shared.ruleTemplates.sseInjectOpen.name': '스트림이 열릴 때의 이벤트',
  'shared.ruleTemplates.sseInjectOpen.description': '스트림이 열릴 때 notification 이름의 이벤트 하나를 전달합니다.',
  'shared.ruleTemplates.sseRewrite.name': '이벤트의 데이터 교체',
  'shared.ruleTemplates.sseRewrite.description': 'update 이름의 모든 이벤트에서 데이터를 교체합니다.',
  'shared.ruleTemplates.blockTrackers.name': '테스트 중 분석 끄기',
  'shared.ruleTemplates.blockTrackers.description':
    '분석 호스트 두 곳으로 가는 스크립트와 호출을 차단하여 테스트 세션이 통계에 들어가지 않게 합니다.',
  'shared.ruleTemplates.blockDependency.name': '의존성 하나 끊기',
  'shared.ruleTemplates.blockDependency.description':
    '한 호스트의 스크립트를 차단하여 그것 없이 페이지가 어떻게 동작하는지 확인합니다.',
  'shared.ruleTemplates.redirectDomain.name': '프로덕션 페이지, 로컬 빌드',
  'shared.ruleTemplates.redirectDomain.description':
    '사이트의 /assets 파일을 localhost:5173 서버에서 불러옵니다. 페이지가 내 컴퓨터에 접근하기 전에 브라우저가 한 번 묻습니다.',
  'shared.ruleTemplates.redirectEnv.name': '환경의 서버로 가는 API 호출',
  'shared.ruleTemplates.redirectEnv.description':
    '/api 호출을 환경의 서버로 보냅니다. API_URL 이름으로 환경 변수를 만드세요.',
  'shared.ruleTemplates.slowApi.name': '느린 API (2초)',
  'shared.ruleTemplates.slowApi.description': '/api 아래의 각 호출에 2초를 더하여 로딩 상태를 확인합니다.',
  'shared.ruleTemplates.authStaging.name': 'vault 시크릿을 쓰는 스테이징 로그인',
  'shared.ruleTemplates.authStaging.description':
    '디버그 모드의 탭에서 브라우저의 비밀번호 요청에 응답합니다. 환경에 STAGING_USER 변수를, vault 저장소에 STAGING_PW 시크릿을 만드세요.',

  // ── The sample request collection — API Requests' starting content.
  //    Identifiers (baseUrl, accessToken) stay as written in every locale.
  'shared.sampleCollection.name': '노트 샘플',
  'shared.sampleCollection.folder.http': 'HTTP 노트',
  'shared.sampleCollection.folder.graphql': 'GraphQL 노트',
  'shared.sampleCollection.signIn.name': '로그인',
  'shared.sampleCollection.signIn.description':
    'vault 시크릿의 API 키를 토큰으로 바꿉니다. 워크플로 "{workflow}"가 이 요청을 보내 라이브 변수 accessToken 값을 채우고, 다른 요청들이 그 값을 보냅니다. 이 컬렉션과 함께 추가된 Mock은 시작하면 HTTP 요청과 첫 번째 GraphQL 쿼리에 응답합니다. 다른 요청에는 내 서버가 필요하며, 컬렉션의 baseUrl 값으로 설정하세요.',
  'shared.sampleCollection.listNotes.name': '노트 목록 보기',
  'shared.sampleCollection.readNote.name': '노트 읽기',
  'shared.sampleCollection.createNote.name': '노트 만들기',
  'shared.sampleCollection.viewerNotes.name': '로그인한 사용자와 그 노트',
  'shared.sampleCollection.noteCreated.name': '노트가 만들어짐',
  'shared.sampleCollection.noteEvents.name': '노트 이벤트',
  'shared.sampleCollection.subscribe.name': '태그 팔로우',
  'shared.sampleCollection.joinRoom.name': '방 참가',
  'shared.sampleCollection.noteTopics.name': '토픽별 노트 이벤트',
  'shared.sampleCollection.noteUpdated.name': '노트가 수정됨',
  'shared.sampleCollection.folder.workflow': '워크플로의 노트',
  'shared.sampleCollection.createNoteStep.name': '다시 읽을 노트 만들기',
  'shared.sampleCollection.readCreatedNote.name': '만든 노트 읽기',
  'shared.sampleCollection.inWorkflow.description':
    '앞 단계가 캡처한 값을 읽으므로 단독이 아니라 워크플로의 단계로 전송됩니다.',
  'shared.sampleCollection.example.name': '노트를 만든 다음 다시 읽기',
  'shared.sampleCollection.workflow.name': '토큰을 최신으로 유지',
  'shared.sampleCollection.mock.answer.token': '토큰',
  'shared.sampleCollection.mock.answer.noApiKey': 'API 키 없음',
  'shared.sampleCollection.mock.answer.viewerNotes': '사용자와 노트',
  'shared.sampleCollection.mock.answer.otherOperation': '그 밖의 모든 작업',
  'shared.sampleCollection.add': '샘플 컬렉션 추가',
  'shared.sampleCollection.menu': '샘플 컬렉션',
  'shared.sampleCollection.added':
    '"{name}" 컬렉션과 Protobuf 사양, Mock을 추가했습니다. 보내기 전에 Mock을 시작하세요.',
  'shared.sampleCollection.addedWithKey':
    '"{name}" 컬렉션과 Protobuf 사양, Mock, vault 시크릿의 샘플 API_KEY 항목을 추가했습니다. 보내기 전에 Mock을 시작하세요.',
  'shared.sampleCollection.addedWithWorkflow':
    '"{name}" 컬렉션과 Protobuf 사양, Mock, 워크플로 "{workflow}", 라이브 변수 accessToken 항목을 추가했습니다. 보내기 전에 Mock을 시작하세요.',
  'shared.sampleCollection.addedWithWorkflowAndKey':
    '"{name}" 컬렉션과 Protobuf 사양, Mock, 워크플로 "{workflow}", 라이브 변수 accessToken, vault 시크릿의 샘플 API_KEY 항목을 추가했습니다. 보내기 전에 Mock을 시작하세요.',
  'shared.sampleCollection.partial': '"{name}" 컬렉션이 일부만 추가되었습니다. {created}개 생성, {failed}개 실패.',
  'shared.sampleCollection.failed': '샘플 컬렉션을 추가하지 못했습니다.',

  // ── Dock-layout chrome ─────────────────────────────────────────────
  'shared.dock.slot.leftTop': '왼쪽 위',
  'shared.dock.slot.leftBottom': '왼쪽 아래',
  'shared.dock.slot.rightTop': '오른쪽 위',
  'shared.dock.slot.rightBottom': '오른쪽 아래',
  'shared.dock.slot.bottomLeft': '아래쪽 왼쪽',
  'shared.dock.slot.bottomRight': '아래쪽 오른쪽',
  'shared.dock.slot.bottomTop': '아래쪽 상단',
  'shared.dock.slot.bottomBottom': '아래쪽 하단',
  'shared.dock.hide': '숨기기',
  'shared.dock.moveTo': '이동 위치',
  'shared.dock.currentSlot': '현재 슬롯',
  'shared.dock.showToolWindowNames': '도구 창 이름 표시',
  'shared.dock.hideThisDock': '이 도크 숨기기',
  'shared.dock.closeDock': '도크 닫기',
  'shared.dock.panelOptions': '패널 옵션',
  'shared.dock.hidePanel': '패널 숨기기',

  // ── Docs panel chrome ──────────────────────────────────────────────
  'shared.docs.title': '문서',
  'shared.docs.back': '뒤로',
  'shared.docs.searchPlaceholder': '문서 검색',
  'shared.docs.noAnswers': '“{term}”과 일치하는 항목이 없습니다.',
  'shared.docs.insideAPage': '페이지 안',
  'shared.docs.partIn': '{page} 안',
  'shared.docs.pageCount': ({ count }, locale) => plural(locale, Number(count), { other: '페이지 {count}개' }),
  'shared.docs.newArea': '신규',
  'shared.docs.previous': '이전',
  'shared.docs.next': '다음',
  'shared.docs.previousPage': '이전: {title}',
  'shared.docs.nextPage': '다음: {title}',

  // ── Docs section primitives ────────────────────────────────────────
  'shared.docs.callout.note': '참고',
  'shared.docs.callout.warning': '경고',
  'shared.docs.callout.tip': '팁',
  'shared.docs.callout.limitation': '제한 사항',
  'shared.docs.example.rule': '규칙:',
  'shared.docs.example.before': '적용 전:',
  'shared.docs.example.after': '적용 후:',
  'shared.docs.example.appliesTo': '적용 대상:',
  'shared.docs.example.wontApply': '적용되지 않음:',
  'shared.docs.example.suggestion': '제안:',
  'shared.docs.onThisPage': '이 페이지의 내용',
  'shared.docs.copyCode': '코드 복사',
  'shared.docs.surfaces.header': '표시되는 위치',
  'shared.docs.surfaces.popup': '팝업',
  'shared.docs.surfaces.sidePanel': '사이드 패널',
  'shared.docs.surfaces.workbench': '워크벤치',
  'shared.docs.surfaces.devtools': 'DevTools',
  'shared.docs.engineScript': '스크립트 기반',

  // ── Split-layout orientation ───────────────────────────────────────
  'shared.splitLayout.horizontal': '가로 레이아웃: 좌우 배치',
  'shared.splitLayout.vertical': '세로 레이아웃: 상하 배치',

  // ── Desktop teaser + shared editor chrome ──────────────────────────
  'shared.timelineGroup.showOlder': '이전 {count}개 표시',
  'shared.codeEditor.wrap': '줄 바꿈',
  'shared.codeEditor.find': '찾기',
  'shared.codeEditor.replace': '바꾸기',
  'shared.codeEditor.format': '서식 지정',
  'shared.codeEditor.formatUnavailableTitle': '이 형식에는 서식 지정 도구가 없습니다',
  'shared.codeEditor.formatUnavailableHint': 'JSON 같은 구조화된 형식을 선택한 뒤 다시 서식을 지정하세요.',
  'shared.codeEditor.formatNotDetectedHint':
    '메시지가 JSON이 아닙니다. 서식을 지정하려면 JSON 같은 구조화된 형식을 선택하세요.',
  'shared.codeEditor.formatError': '서식을 지정할 수 없습니다: 구문 분석 오류',
  'shared.editorMenu.label': '편집기',
  'shared.editorMenu.viewerLabel': '뷰어',
  'shared.editorMenu.tooltip': '표시 옵션',
  'shared.editorMenu.settings': '설정',
  'shared.editorMenu.thisEditor': '이 편집기',
  'shared.editorMenu.thisViewer': '이 뷰어',
  'shared.editorMenu.allEditors': '모든 편집기',
  'shared.editorMenu.lineNumbers': '줄 번호',
  'shared.editorMenu.whitespace': '공백 문자',
  'shared.editorMenu.lineEnds': '줄 끝 문자',
  'shared.editorMenu.stickyScroll': '고정 스크롤',
  'shared.timelineGroup.showNewestOnly': '최신 {count}개만 표시',
  'shared.peerExecute.localDisabled':
    '이 기기의 브라우저에서 보내기가 데스크톱 앱에서 꺼져 있습니다. 백업 및 동기화 › 내 기기에서 “이 기기의 브라우저가 요청을 보내도록 허용”을 활성화하세요.',
  'shared.peerExecute.remoteDisabled':
    '다른 기기에서 보내기가 연결된 호스트에서 꺼져 있습니다. 해당 컴퓨터의 백업 및 동기화 › 내 기기에서 “연결된 다른 기기가 요청을 보내도록 허용”을 활성화하세요.',
  'shared.peerExecute.enableCta': '데스크톱 앱에서 활성화',
  'shared.peerExecute.serverDisabled':
    '연결된 기기의 요청 실행이 {place}에서 꺼져 있습니다. 관리자는 관리 › 서버에서 켤 수 있습니다.',
  'shared.peerExecute.openServerAdmin': '관리 열기',
  'shared.peerExecute.openPlace': '{place} 열기',
  // ── Execution place (the place button after Save) ───────────────────
  'shared.executionPlace.info': '이 요청의 실행 위치',
  'shared.executionPlace.tip.localBrowser': '로컬에서 실행: 이 브라우저 확장 프로그램에서',
  'shared.executionPlace.tip.localDesktop': '로컬에서 실행: 데스크톱 앱에서',
  'shared.executionPlace.tip.remoteServer': '원격에서 실행: {place}에서',
  'shared.executionPlace.tip.needsPlace': '여기에서는 실행할 수 없음: 데스크톱 앱이나 서버가 필요합니다',
  'shared.executionPlace.tip.notForwarded': '{place}에서는 아직 사용할 수 없음',
  'shared.executionPlace.tip.unavailable': '여기에서는 사용할 수 없음',
  'shared.executionPlace.tip.cannotRunOn': '{place}에서는 아직 실행할 수 없음',
  'shared.executionPlace.tip.serverOff': '서버에서 실행하지 않음: 설정에서 꺼짐',
  'shared.executionPlace.role.here': '이 기기',
  'shared.executionPlace.role.desktopApp': '데스크톱 앱',
  'shared.executionPlace.role.server': '서버',
  'shared.executionPlace.reason.runsHere': '이 컴퓨터의 이 앱에서 실행됩니다.',
  'shared.executionPlace.reason.runsHereBrowser': '이 컴퓨터의 확장 프로그램에서 실행됩니다.',
  'shared.executionPlace.reason.runsHerePageRealm': '이 컴퓨터의 확장 프로그램에서 브라우저 소켓을 통해 실행됩니다.',
  'shared.executionPlace.reason.contextSend':
    '연결된 백엔드인 {place}에서 전송하고 그곳에서 해석합니다. 대상에는 그 머신의 주소와 네트워크 위치가 보입니다.',
  'shared.executionPlace.reason.companionRequired':
    '호출하려면 데스크톱 앱을 연결하세요. 작성과 저장은 여기에서 할 수 있습니다.',
  'shared.executionPlace.reason.tcpScheme':
    'mqtt:// 및 mqtts:// 주소는 브라우저가 열 수 없는 원시 TCP 소켓을 엽니다. 이 요청을 데스크톱 앱에서 열거나, ws:// 또는 wss:// 주소로 바꿔 여기에서 연결하세요.',
  'shared.executionPlace.reason.sessionNotForwarded': '세션은 아직 {place}에 전달되지 않습니다.',
  'shared.executionPlace.reason.noRuntime': '이 종류의 요청은 데스크톱 앱이나 서버에서 실행됩니다.',
  'shared.executionPlace.reason.delegatedDesktopApp':
    '데스크톱 앱에서 실행됩니다. 이 브라우저가 먼저 요청을 완성한 뒤 이 컴퓨터의 데스크톱 앱에 전달하며, 그곳에서 연결이 열립니다.',
  'shared.executionPlace.reason.delegatedServer':
    '{place}에서 실행됩니다. 요청은 먼저 여기에서 변수와 비밀을 포함해 완성된 뒤 {place}로 전송되며, 그곳에서 연결이 열립니다.',
  'shared.executionPlace.reason.delegatedServerSecrets': ({ place, count }, locale) =>
    formatMessage(
      plural(locale, Number(count), {
        other:
          '{place}에서 실행됩니다. 요청은 먼저 여기에서 변수와 비밀(비밀 관리자의 값 {count}개 포함)을 포함해 완성된 뒤 {place}로 전송되며, 그곳에서 연결이 열립니다.',
      }),
      { place },
    ),
  'shared.executionPlace.picker.title': '요청 실행 위치',
  'shared.executionPlace.roster.browser': '브라우저 확장 프로그램',
  'shared.executionPlace.roster.desktopApp': '데스크톱 앱',
  'shared.executionPlace.roster.server': '서버',
  'shared.executionPlace.roster.reason.kindNotHere': '이 종류의 요청은 브라우저에서 실행할 수 없습니다',
  'shared.executionPlace.roster.reason.desktopNotRunning': '실행 중이 아님',
  'shared.executionPlace.roster.reason.desktopNotPaired': '페어링되지 않음',
  'shared.executionPlace.roster.reason.desktopNotInstalled': '설치되지 않음',
  'shared.executionPlace.roster.reason.desktopConnecting': '연결 중…',
  'shared.executionPlace.roster.reason.desktopUnavailable': '연결되지 않음',
  'shared.executionPlace.roster.reason.desktopNoMocks': 'Mock을 실행하려면 업데이트 필요',
  'shared.executionPlace.roster.reason.noServer': '서버 워크스페이스에서 사용할 수 있습니다',
  'shared.executionPlace.roster.reason.serverNotConnected': '연결되지 않음',
  'shared.executionPlace.roster.reason.notForwarded': '여기에서는 아직 사용할 수 없음',
  'shared.executionPlace.roster.reason.inExtension': '브라우저 확장 프로그램에서 사용할 수 있습니다',
  'shared.executionPlace.roster.reason.inDesktopApp': '데스크톱 앱에서 사용할 수 있습니다',
  'shared.executionPlace.roster.install': '설치',
  'shared.executionPlace.roster.openSync': '백업 및 동기화 열기',
  'shared.executionPlace.roster.reset': '자동으로 재설정',
  'shared.executionPlace.roster.seeDocs': '문서 보기',
  'shared.executionPlace.roster.reason.serverOff': '설정에서 꺼짐',
  'shared.executionPlace.roster.openSettings': '설정 열기',
  'shared.executionPlace.hint.cannotRunHere':
    '이 요청은 브라우저에서 실행할 수 없습니다. 데스크톱 앱이나 서버에서 실행하세요.',
  'shared.executionPlace.hint.choose': '실행 위치 선택',
  'shared.executionPlace.hint.setTo': '이 요청은 {place}에서 실행하도록 설정되어 있습니다.',
  'shared.executionPlace.knob.cookieJar': '쿠키 저장소',
  'shared.executionPlace.knobsNotApplied': '{place}에서는 적용되지 않습니다: {knobs}.',
  'shared.executionPlace.reason.serverOff': '서버에서 요청 실행이 이 기기의 설정에서 꺼져 있습니다.',
  'shared.executionPlace.reason.preferenceUnavailable':
    '이 요청은 {place}에서 실행하도록 설정되어 있지만, 여기에서는 아직 실행할 수 없습니다.',
  'shared.executionPlace.mock.picker.title': 'Mock 실행 위치',
  'shared.executionPlace.mock.tip.needsPlace': '여기에서는 실행할 수 없음: 데스크톱 앱이 필요합니다',
  'shared.executionPlace.mock.reason.companionRequired':
    '이 Mock을 시작하려면 데스크톱 앱을 연결하세요. 편집과 저장은 여기에서 할 수 있습니다.',
  'shared.executionPlace.mock.reason.updateRequired':
    '이 Mock을 시작하려면 데스크톱 앱을 업데이트하세요. 편집과 저장은 여기에서 할 수 있습니다.',
  'shared.executionPlace.mock.reason.delegatedDesktopApp':
    '데스크톱 앱에서 실행됩니다. 이 브라우저가 Mock과 Mock이 참조하는 값을 이 컴퓨터의 데스크톱 앱에 전달하며, 그곳에서 호출에 응답합니다.',
  'shared.executionPlace.mock.roster.reason.serverNoAddress': 'Mock용 주소 없음',
  'shared.executionPlace.mock.reason.delegatedServer':
    '{place}에서 실행됩니다. 이 브라우저가 Mock과 Mock이 참조하는 값을 비밀을 포함해 전달하며, 그곳에서 호출에 응답합니다.',
  'shared.executionPlace.mock.reason.delegatedServerFromDesktopApp':
    '{place}에서 실행됩니다. 데스크톱 앱이 Mock과 Mock이 참조하는 값을 비밀을 포함해 전달하며, 그곳에서 호출에 응답합니다.',
  'shared.executionPlace.mock.hint.setTo': '이 Mock은 {place}에서 실행하도록 설정되어 있습니다.',
  'shared.executionPlace.mock.reason.preferenceUnavailable':
    '이 Mock은 {place}에서 실행하도록 설정되어 있지만, 여기에서는 아직 실행할 수 없습니다.',
  'shared.executionPlace.mock.roster.reason.kindNotHere': 'Mock은 브라우저에서 실행할 수 없습니다',
  'shared.executionPlace.mock.hint.cannotRunHere':
    'Mock은 브라우저에서 실행할 수 없습니다. 데스크톱 앱에서 실행하세요.',
  'shared.executionPlace.workflow.picker.title': '워크플로 실행 위치',
  'shared.executionPlace.workflow.roster.reason.kindNotHere':
    '이 워크플로의 단계 중 하나는 브라우저에서 실행할 수 없습니다',
  'shared.executionPlace.workflow.hint.cannotRunHere':
    '이 워크플로에는 브라우저에서 실행할 수 없는 단계가 있습니다. 데스크톱 앱이나 서버에서 실행하세요.',
  'shared.executionPlace.workflow.hint.setTo': '이 워크플로는 {place}에서 실행하도록 설정되어 있습니다.',
  'shared.executionPlace.workflow.reason.preferenceUnavailable':
    '이 워크플로는 {place}에서 실행하도록 설정되어 있지만, 여기에서는 아직 실행할 수 없습니다.',
  'shared.executionPlace.workflow.reason.delegatedDesktopApp':
    '데스크톱 앱에서 실행됩니다. 이 브라우저가 먼저 각 단계를 완성한 뒤 이 컴퓨터의 데스크톱 앱에 전달하며, 그곳에서 연결이 열립니다.',
  'shared.executionPlace.workflow.reason.delegatedServer':
    '{place}에서 실행됩니다. 각 단계는 먼저 여기에서 변수와 비밀을 포함해 완성된 뒤 {place}로 전송되며, 그곳에서 연결이 열립니다.',
  'shared.executionPlace.workflow.reason.delegatedServerSecrets': ({ place, count }, locale) =>
    formatMessage(
      plural(locale, Number(count), {
        other:
          '{place}에서 실행됩니다. 각 단계는 먼저 여기에서 변수와 비밀(비밀 관리자의 값 {count}개 포함)을 포함해 완성된 뒤 {place}로 전송되며, 그곳에서 연결이 열립니다.',
      }),
      { place },
    ),
  'shared.executionPlace.workflow.reason.tcpScheme':
    '이 워크플로의 수신 대기 단계는 브라우저가 열 수 없는 원시 TCP 소켓(mqtt:// 또는 mqtts://)을 엽니다. 실행하려면 데스크톱 앱이나 서버를 연결하세요.',
  'shared.desktopTeaser.cta': '데스크톱 앱 다운로드',
  'shared.desktopTeaser.openApp': '데스크톱 앱에서 열기',
  'shared.desktopTeaser.launchApp': '데스크톱 앱 열기',
  'shared.desktopTeaser.otherPlatforms': '다른 플랫폼 및 채널',
  'shared.desktopTeaser.badge': '데스크톱 앱',
  'shared.desktopTeaser.terminal.title': '통합 터미널',
  'shared.desktopTeaser.terminal.body':
    '워크스페이스 안에서 실제 터미널을 엽니다. 내 셸이 규칙과 요청 바로 옆에서 로컬로 실행됩니다.',
  'shared.desktopTeaser.git.title': 'Git 기록',
  'shared.desktopTeaser.git.body':
    '커밋별 상세 정보와 파일별 변경 내용을 포함해 워크스페이스의 커밋 타임라인을 살펴봅니다.',
  'shared.desktopTeaser.commit.title': '커밋',
  'shared.desktopTeaser.commit.body':
    '워크스페이스의 변경 사항을 검토하고 커밋합니다. 체크할 수 있는 파일 트리, 파일별 변경 내용, 커밋 메시지 입력란을 제공합니다.',
  'shared.desktopTeaser.proxy.title': '캡처 프록시',
  'shared.desktopTeaser.proxy.body': '내장 프록시로 실시간 HTTP(S) 트래픽을 캡처하고 모든 요청을 발생 즉시 검사합니다.',
  'shared.desktopTeaser.mcp.title': 'AI · MCP 서버',
  'shared.desktopTeaser.mcp.body': '내장 MCP 서버를 통해 AI 어시스턴트를 워크스페이스에 연결합니다.',
  'shared.desktopTeaser.liveNetwork.title': '라이브 네트워크',
  'shared.desktopTeaser.liveNetwork.body':
    '확장 프로그램에서 스트리밍되는 브라우저 탭의 트래픽을 데스크톱 앱에서 실시간으로 확인합니다. DevTools 창은 필요 없습니다.',
  'shared.desktopTeaser.secretManagers.title': '시크릿 매니저',
  'shared.desktopTeaser.secretManagers.body':
    '자격 증명을 시크릿 매니저에 보관하고 Vault에서 참조하세요. 데스크톱 앱이 연결을 보유하며 이 컴퓨터의 이 브라우저를 위해 값을 확인합니다.',
  'shared.desktopTeaser.activityMonitor.title': '활동 모니터',
  'shared.desktopTeaser.activityMonitor.body':
    '데스크톱 앱이 실행 중인 것과 각 부분에 드는 비용을 확인합니다. 프로세스와 그 CPU 및 메모리를 실시간으로 보여 줍니다.',
  'shared.desktopTeaser.serverAdmin.title': '관리',
  'shared.desktopTeaser.serverAdmin.body':
    '데스크톱 앱에 포함된 관리 콘솔에서 사용자, 페어링된 기기, 워크스페이스 접근 권한을 관리합니다.',
  'shared.desktopTeaser.license.title': '라이선스',
  'shared.desktopTeaser.license.body':
    '서버는 처음 6명을 무료로 허용하며, 라이선스는 더 큰 팀을 위한 시트를 더합니다. 데스크톱 앱은 자체 서버를 실행하고 그 시트와 라이선스를 관리합니다.',

  // ── Settings rows ──────────────────────────────────────────────────
  'shared.settingsRows.enabled': '활성',
  'shared.settingsRows.disabled': '비활성',
  'shared.settingsRows.reset': '{label} 값을 기본값으로 재설정',
} as const satisfies Catalog;
