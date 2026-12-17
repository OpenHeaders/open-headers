/**
 * Daemon-admin family — Korean. Mirrors
 * `catalogs/en/workbench-server-admin.ts` key for key. Raw by design
 * inside keyed sentences: capability ids (`daemon.admin`), admission
 * status enum values and audit `reason` strings ({status} / {reason}
 * holes carry server data), license ids ({id}), the `oh-license.` key
 * prefix, `IdP` / `SSO` / `JSONL` / `Git` vocabulary with 로그인 / 형식
 * / 저장소 as head nouns, and the ` · ` separator glyphs. Quotes the
 * shipped ko mints: 서버 관리 (workbench-chrome), 관리자 / 서버 운영자 /
 * 구성원 / 소유자 / 부여 = grant (workbench-chrome-workspace), 시트 / 티어
 * / 무료 티어 / 취소 = revoke / 발급 = mint / 페어링된 기기 / SSO 세션 / ID
 * 공급자 = identity provider (settings panes), 서비스 계정, 감사 추적 =
 * audit trail, 비활성화 = deactivate, 릴리스 노트, 로그인 = sign in,
 * 웹 게이트 (the web namespace). MINTS: 입장 = admission (a device /
 * user is admitted); 개인 시트 = individual seat; 시트 풀 = the seat
 * pool (풀 = pull stays the git verb); 흡수 = absorb; 뷰어 / 편집자 /
 * 소유자 = the grant roles; 디렉터리 사용자 = directory user; 작업자 =
 * actor (audit column); 허용 / 거부 = allow / deny; 운영자 전용 =
 * operator only; 관리 평면 = admin plane.
 */

import type { Catalog } from '../../types';

export const workbenchServerAdmin = {
  // ── Console shell ──────────────────────────────────────────────────
  'workbench.serverAdmin.title': '서버 관리',
  'workbench.serverAdmin.intro':
    '디렉터리 사용자는 바인딩된 token 값이나 SSO 로그인으로 로그인하며 여기서 부여된 워크스페이스만 정확히 봅니다. 비활성화하면 사용자의 token 값이 취소되고 즉시 연결이 끊깁니다.',
  'workbench.serverAdmin.deniedDescription': '이 서버를 관리하려면 daemon.admin 권한이 필요합니다.',
  'workbench.serverAdmin.cancel': '취소',

  // ── Server admin panel (the administration nav — one row per
  //    domain, each opening its own slim tab) ─────────────────────────
  'workbench.serverAdmin.panel.users': '사용자',
  'workbench.serverAdmin.panel.usersHint': '디렉터리, 역할, 워크스페이스 접근',
  'workbench.serverAdmin.panel.devices': '페어링된 기기',
  'workbench.serverAdmin.panel.devicesHint': 'token, 페어링, 로그인된 세션',
  'workbench.serverAdmin.panel.git': 'Git',
  'workbench.serverAdmin.panel.gitHint': '워크스페이스를 저장소에 바인딩',
  'workbench.serverAdmin.panel.audit': '감사',
  'workbench.serverAdmin.panel.auditHint': '감사 추적 조회',
  'workbench.serverAdmin.panel.server': '서버',
  'workbench.serverAdmin.panel.serverHint': '기기의 요청, 빌드, 버전, 릴리스 노트',
  'workbench.serverAdmin.nav.workspaceGroup': '워크스페이스',
  'workbench.serverAdmin.nav.organizationGroup': '조직',
  'workbench.serverAdmin.gate.unlockHeading': '사용할 수 있게 되는 기능',

  // ── Release-notes card ─────────────────────────────────────────────
  'workbench.serverAdmin.build.sectionTitle': '빌드',
  'workbench.serverAdmin.build.sectionHint': '이 콘솔이 관리하는 빌드.',
  'workbench.serverAdmin.build.versionLabel': '버전',
  'workbench.serverAdmin.build.versionUnknown': '알 수 없음',
  'workbench.serverAdmin.notes.sectionTitle': '릴리스 노트',
  'workbench.serverAdmin.notes.sectionHint': '이 콘솔이 관리하는 빌드에 무엇이 실렸는지.',
  'workbench.serverAdmin.notes.empty': '이 빌드에는 릴리스 노트가 없습니다.',
  'workbench.serverAdmin.requests.sectionTitle': '기기의 요청',
  'workbench.serverAdmin.requests.sectionHint':
    '이 서버에 참여한 기기가 요청을 이 서버에서 실행할 수 있는지 여부입니다.',
  'workbench.serverAdmin.requests.allowLabel': '연결된 기기가 이 서버에서 요청을 실행하도록 허용',
  'workbench.serverAdmin.requests.allowDescription':
    '참여한 기기에서 보낸 요청은 먼저 그 기기에서 채워진 뒤, 이 서버가 자체 네트워크 접근과 주소로 연결을 엽니다. 기본값은 켜짐입니다. 각 전송에는 여전히 워크스페이스 쓰기 권한이 필요합니다. 끄면 다시 켤 때까지 이런 전송을 모두 거부합니다.',
  'workbench.serverAdmin.requests.enabledDone': '기기의 요청을 켰습니다.',
  'workbench.serverAdmin.requests.disabledDone': '기기의 요청을 껐습니다.',
  'workbench.serverAdmin.requests.updateFailed': '설정을 바꾸지 못했습니다: {message}',

  // ── Users section ──────────────────────────────────────────────────
  'workbench.serverAdmin.users.sectionTitle': '사용자',
  'workbench.serverAdmin.users.nameRequired': '이름은 필수입니다',
  'workbench.serverAdmin.users.workspaceRequired': '워크스페이스를 하나 이상 부여하세요',
  'workbench.serverAdmin.users.emailPlaceholder': '이메일',
  'workbench.serverAdmin.users.emailRequired': '이메일은 필수입니다. 사용자는 이메일로 로그인합니다.',
  'workbench.serverAdmin.users.emailInvalid': '올바른 이메일 주소를 입력하세요',
  'workbench.serverAdmin.users.initialPasswordPlaceholder': '초기 비밀번호 (선택 사항)',
  'workbench.serverAdmin.users.passwordTooShort': '비밀번호는 8자 이상이어야 합니다',
  'workbench.serverAdmin.users.seatKeyPlaceholder': '개인 시트 키 (oh-license.…)',
  'workbench.serverAdmin.users.addUser': '사용자 추가',
  'workbench.serverAdmin.users.kindUser': '사용자',
  'workbench.serverAdmin.users.kindService': '서비스 계정',
  'workbench.serverAdmin.users.serviceExplainer':
    '서비스 계정은 자동화를 위한 워크스페이스 부여와 바인딩된 token 값을 보유합니다. 절대 로그인할 수 없고 시트를 차지하지 않습니다. token 값은 페어링된 기기 페이지에서 생성하세요.',
  'workbench.serverAdmin.users.serviceNamePlaceholder': '서비스 계정 이름 (예: CI 배포)',
  'workbench.serverAdmin.users.addService': '서비스 계정 추가',
  'workbench.serverAdmin.users.serviceTag': '서비스',
  'workbench.serverAdmin.users.serviceLimit':
    '무료 플랜은 서비스 계정 {limit}개까지 허용합니다. 유료 라이선스는 이 한도를 없앱니다.',
  'workbench.serverAdmin.users.licensesSoldAt': '라이선스 판매처:',
  'workbench.serverAdmin.users.neverSeenService': '사용된 적 없음',
  'workbench.serverAdmin.users.seatLimit':
    '이 서버는 시트 한도에 도달했습니다. 팀 라이선스에 시트를 추가하거나, 합류하는 사용자의 개인 시트 키를 위에 붙여넣으세요. 풀 시트를 쓰지 않고 입장시킵니다.',
  'workbench.serverAdmin.users.seatsSoldAt': '개인 시트 판매처:',
  'workbench.serverAdmin.users.emptyDirectory':
    '아직 디렉터리 사용자가 없습니다. 서버는 솔로 티어로 실행됩니다. 사용자를 추가하면 팀 티어가 열립니다.',
  'workbench.serverAdmin.users.deactivatedOn': '{date} 비활성화됨',
  'workbench.serverAdmin.users.addedOn': '{date} 추가됨',
  'workbench.serverAdmin.users.lastSeenOn': '마지막 접속 {date}',
  'workbench.serverAdmin.users.neverSeen': '로그인한 적 없음',
  'workbench.serverAdmin.users.loadFailed': '사용자 디렉터리를 불러오지 못했습니다: {message}',
  'workbench.serverAdmin.users.addFailed': '사용자를 추가하지 못했습니다: {message}',
  'workbench.serverAdmin.users.description': '이 조직에 로그인할 수 있는 사용자와 각자가 열 수 있는 항목입니다.',
  'workbench.serverAdmin.users.searchPlaceholder': '이름 또는 이메일로 검색',
  'workbench.serverAdmin.users.shownPeople': '사용자만',
  'workbench.serverAdmin.users.shownServices': '서비스 계정',
  'workbench.serverAdmin.users.shownDeactivated': '비활성화됨',
  'workbench.serverAdmin.users.columnUser': '사용자',
  'workbench.serverAdmin.users.youMark': '나',
  'workbench.serverAdmin.users.columnAccess': '워크스페이스 접근 권한',
  'workbench.serverAdmin.users.columnLastSeen': '마지막 접속',
  'workbench.serverAdmin.users.deactivatedTag': '비활성화됨',
  'workbench.serverAdmin.users.signsInWithToken': '토큰으로 로그인',
  'workbench.serverAdmin.users.noEmail': '이메일 없음',
  'workbench.serverAdmin.users.noMatch': '일치하는 사용자가 없습니다.',
  'workbench.serverAdmin.users.nameLabel': '이름',
  'workbench.serverAdmin.users.emailHint': '이 이메일로 로그인합니다.',
  'workbench.serverAdmin.users.accessHint': '워크스페이스는 나중에 더 추가할 수 있습니다.',
  'workbench.serverAdmin.users.signInTitle': '로그인',
  'workbench.serverAdmin.users.none': '설정 안 됨',
  'workbench.serverAdmin.users.saved': '변경 사항을 저장했습니다.',
  'workbench.serverAdmin.users.saveFailed': '일부 변경 사항을 저장하지 못했습니다: {message}',

  // ── Personal-seat admission tag ────────────────────────────────────
  'workbench.serverAdmin.seat.tag': '개인 시트',
  'workbench.serverAdmin.seat.healthyTooltip':
    '자기 개인 시트 ({id})로 입장했습니다. 이 서버의 풀에 포함되지 않습니다.',
  'workbench.serverAdmin.seat.lapsedTooltip':
    '개인 시트 ({id})가 {status} 상태입니다. 로그인은 유지되지만 (만료는 절대 내보내지 않음) 시트는 더 이상 갱신되지 않습니다.',
  'workbench.serverAdmin.seat.absorbTitle': '이 시트를 풀에 흡수하시겠습니까?',
  'workbench.serverAdmin.seat.absorbDescription':
    '사용자는 일반 풀 시트가 되고 개인 라이선스는 여기서 갱신을 멈춥니다. 되돌릴 수 없습니다.',
  'workbench.serverAdmin.seat.absorbOk': '흡수',
  'workbench.serverAdmin.seat.absorbCta': '풀에 흡수',
  'workbench.serverAdmin.seat.absorbed': '시트를 풀에 흡수했습니다.',
  'workbench.serverAdmin.seat.absorbFailed': '시트를 흡수하지 못했습니다: {message}',

  // ── Deactivation ───────────────────────────────────────────────────
  'workbench.serverAdmin.deactivate.title': '이 사용자를 비활성화하시겠습니까?',
  'workbench.serverAdmin.deactivate.description':
    'token 값이 취소되고 라이브 연결이 닫힙니다. 나중에 같은 이메일을 다시 추가하면 다시 입장시킬 수 있습니다.',
  'workbench.serverAdmin.deactivate.cta': '비활성화',
  'workbench.serverAdmin.deactivate.done': '사용자를 비활성화했습니다. token 값이 취소되고 라이브 연결이 닫혔습니다.',
  'workbench.serverAdmin.deactivate.failed': '비활성화하지 못했습니다: {message}',

  // ── Grants editor ──────────────────────────────────────────────────
  'workbench.serverAdmin.grants.roleViewer': '뷰어',
  'workbench.serverAdmin.grants.roleEditor': '편집자',
  'workbench.serverAdmin.grants.roleOwner': '소유자',
  'workbench.serverAdmin.grants.none': '아직 워크스페이스 접근 권한이 없습니다.',
  'workbench.serverAdmin.grants.idpTooltip':
    'ID 공급자 매핑으로 부여되었습니다. 취소해도 다음 SSO 로그인이 다시 적용할 때까지만 유지됩니다.',
  'workbench.serverAdmin.grants.workspacePlaceholder': '워크스페이스',
  'workbench.serverAdmin.grants.everyWorkspace': '모든 워크스페이스에 부여되었습니다.',
  'workbench.serverAdmin.grants.grantFailed': '부여하지 못했습니다: {message}',
  'workbench.serverAdmin.grants.revokeFailed': '부여를 취소하지 못했습니다: {message}',
  'workbench.serverAdmin.grants.remove': '제거',
  'workbench.serverAdmin.grants.undo': '실행 취소',
  'workbench.serverAdmin.grants.addPlaceholder': '워크스페이스에 추가',
  'workbench.serverAdmin.grants.add': '추가',

  // ── Password modal ─────────────────────────────────────────────────
  'workbench.serverAdmin.password.setTitle': '비밀번호 설정 — {name}',
  'workbench.serverAdmin.password.resetTitle': '비밀번호 재설정 — {name}',
  'workbench.serverAdmin.password.explainer':
    '사용자는 서버의 웹 게이트에서 이메일과 이 비밀번호로 로그인합니다. 직접 전달하세요. 서버에는 해시로 저장되어 다시 읽을 수 없습니다.',
  'workbench.serverAdmin.password.placeholder': '새 비밀번호 (8자 이상)',
  'workbench.serverAdmin.password.setCta': '비밀번호 설정',
  'workbench.serverAdmin.password.resetCta': '비밀번호 재설정',
  'workbench.serverAdmin.password.removeCta': '비밀번호 제거',
  'workbench.serverAdmin.password.setDone': '비밀번호를 설정했습니다.',
  'workbench.serverAdmin.password.removedDone': '비밀번호를 제거했습니다.',
  'workbench.serverAdmin.password.updateFailed': '비밀번호를 업데이트하지 못했습니다: {message}',
  'workbench.serverAdmin.password.needsEmail': '먼저 이메일을 설정하세요. 사용자는 이메일로 로그인합니다.',
  'workbench.serverAdmin.password.label': '비밀번호',
  'workbench.serverAdmin.password.isSet': '설정됨',

  // ── Email modal (the client sign-in plan D5) ────────────────────────
  'workbench.serverAdmin.email.setTitle': '이메일 설정 — {name}',
  'workbench.serverAdmin.email.explainer':
    '사용자는 서버 페이지와 모든 클라이언트에서 이메일로 로그인합니다. 이메일이 없으면 이 사용자는 어떤 방법으로도 로그인할 수 없습니다.',
  'workbench.serverAdmin.email.setCta': '이메일 설정',
  'workbench.serverAdmin.email.setDone': '이메일을 설정했습니다.',
  'workbench.serverAdmin.email.updateFailed': '이메일을 설정하지 못했습니다: {message}',

  // ── Git email modal ────────────────────────────────────────────────
  'workbench.serverAdmin.gitEmail.setTitle': 'Git 이메일 설정 — {name}',
  'workbench.serverAdmin.gitEmail.changeTitle': 'Git 이메일 변경 — {name}',
  'workbench.serverAdmin.gitEmail.explainer':
    '이 사용자의 작업을 담은 커밋은 이 주소를 작성자로 하여, 사용자의 Git 호스팅 프로필에 연결됩니다. 없으면 디렉터리 이메일을, 그다음 noreply 주소를 씁니다.',
  'workbench.serverAdmin.gitEmail.placeholder': '커밋 작성자 이메일',
  'workbench.serverAdmin.gitEmail.setCta': 'Git 이메일 설정',
  'workbench.serverAdmin.gitEmail.changeCta': 'Git 이메일 변경',
  'workbench.serverAdmin.gitEmail.removeCta': '재정의 제거',
  'workbench.serverAdmin.gitEmail.setDone': 'Git 이메일을 설정했습니다.',
  'workbench.serverAdmin.gitEmail.removedDone': 'Git 이메일 재정의를 제거했습니다.',
  'workbench.serverAdmin.gitEmail.updateFailed': 'Git 이메일을 업데이트하지 못했습니다: {message}',
  'workbench.serverAdmin.gitEmail.label': 'Git 이메일',
  'workbench.serverAdmin.gitEmail.sameAsEmail': '이메일과 동일',

  // ── Functional roles ───────────────────────────────────────────────
  'workbench.serverAdmin.roles.daemonAdmin': '관리자',
  'workbench.serverAdmin.roles.createWorkspaces': '워크스페이스 만들기',
  'workbench.serverAdmin.roles.daemonAdminGranted': '이제 관리자입니다.',
  'workbench.serverAdmin.roles.daemonAdminRevoked': '관리자 역할을 취소했습니다.',
  'workbench.serverAdmin.roles.createWorkspacesGranted': '이제 워크스페이스를 만들 수 있습니다.',
  'workbench.serverAdmin.roles.createWorkspacesRevoked': '더 이상 워크스페이스를 만들 수 없습니다.',
  'workbench.serverAdmin.roles.lastAdmin': '유일한 관리자입니다. 먼저 다른 사람을 관리자로 만드세요',
  'workbench.serverAdmin.roles.updateFailed': '역할을 바꾸지 못했습니다: {message}',
  'workbench.serverAdmin.roles.daemonAdminSays':
    '사용자, 기기, 보고서를 관리합니다. 이 역할만으로는 워크스페이스를 열 수 없습니다.',
  'workbench.serverAdmin.roles.createWorkspacesSays': '이 조직에 새 워크스페이스를 만들 수 있습니다.',

  // ── Git section ────────────────────────────────────────────────────
  'workbench.serverAdmin.git.sectionTitle': 'Git',
  'workbench.serverAdmin.git.sectionHint':
    '서버 워크스페이스를 저장소에 바인딩하고 커밋, 풀, 푸시, 브랜치를 원격으로 다룹니다. 경로는 서버 자체의 파일 시스템 기준입니다.',
  'workbench.serverAdmin.git.workspaceLabel': '워크스페이스',

  // ── Audit reports ──────────────────────────────────────────────────
  'workbench.serverAdmin.audit.sectionTitle': '보고서',
  'workbench.serverAdmin.audit.sectionHint':
    '이 서버가 내리는 모든 권한 결정과 각 기기 입장을 필터할 수 있는 감사 추적으로 보여 줍니다. 내보내기는 활성 필터를 따릅니다.',
  'workbench.serverAdmin.audit.capAdmission': '입장 (연결)',
  'workbench.serverAdmin.audit.capAdminPlane': '관리 평면',
  'workbench.serverAdmin.audit.capOperatorPlane': '운영자 전용',
  'workbench.serverAdmin.audit.capSsoGrant': 'SSO 부여 (매핑)',
  'workbench.serverAdmin.audit.capSsoRevoke': 'SSO 취소 (매핑)',
  'workbench.serverAdmin.audit.capSsoAdmin': 'SSO 관리자 (선언됨)',
  'workbench.serverAdmin.audit.capDeviceLogin': '기기 로그인 (승인됨)',
  'workbench.serverAdmin.audit.capWorkspaceRead': '워크스페이스 읽기',
  'workbench.serverAdmin.audit.capWorkspaceWrite': '워크스페이스 쓰기',
  'workbench.serverAdmin.audit.capWorkspaceList': '워크스페이스 목록',
  'workbench.serverAdmin.audit.rangeLastHour': '최근 1시간',
  'workbench.serverAdmin.audit.rangeLast24Hours': '최근 24시간',
  'workbench.serverAdmin.audit.rangeLast7Days': '최근 7일',
  'workbench.serverAdmin.audit.rangeLast30Days': '최근 30일',
  'workbench.serverAdmin.audit.colTime': '시각',
  'workbench.serverAdmin.audit.colEvent': '이벤트',
  'workbench.serverAdmin.audit.colCapability': '권한',
  'workbench.serverAdmin.audit.colWorkspace': '워크스페이스',
  'workbench.serverAdmin.audit.colActor': '작업자',
  'workbench.serverAdmin.audit.eventAdmission': '입장',
  'workbench.serverAdmin.audit.eventAdmissionRefused': '입장 거부됨',
  'workbench.serverAdmin.audit.eventSsoGrant': 'SSO 부여',
  'workbench.serverAdmin.audit.eventSsoRevoke': 'SSO 취소',
  'workbench.serverAdmin.audit.eventSsoAdmin': 'SSO 관리자',
  'workbench.serverAdmin.audit.eventDeviceLogin': '기기 로그인',
  'workbench.serverAdmin.audit.eventAllow': '허용',
  'workbench.serverAdmin.audit.eventDeny': '거부',
  'workbench.serverAdmin.audit.filterActor': '작업자',
  'workbench.serverAdmin.audit.filterCapability': '권한',
  'workbench.serverAdmin.audit.filterDecision': '결정',
  'workbench.serverAdmin.audit.filterWorkspace': '워크스페이스',
  'workbench.serverAdmin.audit.filterAnyTime': '전체 기간',
  'workbench.serverAdmin.audit.decisionAllow': '허용',
  'workbench.serverAdmin.audit.decisionDeny': '거부',
  'workbench.serverAdmin.audit.refresh': '새로 고침',
  'workbench.serverAdmin.audit.exportJsonl': 'JSONL 내보내기',
  'workbench.serverAdmin.audit.emptyText': '일치하는 감사 행이 없습니다.',
  'workbench.serverAdmin.audit.loadMore': '더 불러오기',

  // ── What narrows a list, on every Administration page that is one ──
  'workbench.serverAdmin.list.countShown': '{total}개 중 {shown}개',
  'workbench.serverAdmin.list.filterBy': '필터: {column}',
  'workbench.serverAdmin.list.clear': '지우기',
  'workbench.serverAdmin.list.clearFilters': '필터 지우기',
  'workbench.serverAdmin.list.last24Hours': '최근 24시간',
  'workbench.serverAdmin.list.last7Days': '최근 7일',
  'workbench.serverAdmin.list.over30Days': '30일 이전',
  'workbench.serverAdmin.list.never': '없음',
  'workbench.serverAdmin.list.unknownType': '알 수 없음',
  'workbench.serverAdmin.list.noAccess': '접근 권한 없음',

  // ── Paired devices page ────────────────────────────────────────────
  'workbench.serverAdmin.devices.searchPlaceholder': '레이블 또는 사용자로 검색',
  'workbench.serverAdmin.devices.groupDevices': '기기',
  'workbench.serverAdmin.devices.groupSessions': '로그인 세션',
  'workbench.serverAdmin.devices.countEnded': '취소됨 또는 만료됨',
  'workbench.serverAdmin.devices.devicesHint': '각 기기는 자체 액세스 token 값으로 연결합니다.',
  'workbench.serverAdmin.devices.sessionsHint': '로그인하면 세션이 시작되며, 자동으로 또는 취소될 때 종료됩니다.',
  'workbench.serverAdmin.devices.endedHint': '더 이상 연결할 수 없으며, 기록으로 보관됩니다.',
  'workbench.serverAdmin.devices.columnDevice': '기기',
  'workbench.serverAdmin.devices.columnStatus': '상태',
  'workbench.serverAdmin.devices.columnLastUsed': '마지막 사용',
  'workbench.serverAdmin.devices.stateConnected': '연결됨',
  'workbench.serverAdmin.devices.stateNotConnected': '연결되지 않음',
  'workbench.serverAdmin.devices.stateRevoked': '취소됨',
  'workbench.serverAdmin.devices.stateExpired': '만료됨',
  'workbench.serverAdmin.devices.neverUsed': '사용된 적 없음',
  'workbench.serverAdmin.devices.neverSeen': '접속한 적 없음',
  'workbench.serverAdmin.devices.noUser': '사용자 없음',
  'workbench.serverAdmin.devices.noLabel': '레이블 없음',
  'workbench.serverAdmin.devices.kind.extension': '브라우저 확장 프로그램',
  'workbench.serverAdmin.devices.kind.desktop': '데스크톱 앱',
  'workbench.serverAdmin.devices.kind.web': '브라우저 탭',
  'workbench.serverAdmin.devices.kind.cli': '명령줄',
  'workbench.serverAdmin.devices.kind.daemon': '서버',
  'workbench.serverAdmin.devices.kind.agent': '에이전트',
  'workbench.serverAdmin.devices.runsOn': '{os}의 {what}',
  'workbench.serverAdmin.devices.factLabel': '레이블',
  'workbench.serverAdmin.devices.factId': 'ID',
  'workbench.serverAdmin.devices.empty':
    '아직 기기가 없습니다. token 값을 생성해 기기에 붙여넣거나, 기기를 페어링하여 코드를 입력하게 하세요.',
  'workbench.serverAdmin.devices.emptySessions': '열려 있는 로그인 세션이 없습니다.',
  'workbench.serverAdmin.devices.emptyEnded': '취소되었거나 만료된 항목이 없습니다.',
  'workbench.serverAdmin.devices.noMatch': '일치하는 기기나 세션이 없습니다.',
  'workbench.serverAdmin.devices.generateSays':
    'token 값은 기기에 직접 붙여넣거나 스크립트에 넘겨주는 비밀 값입니다. 한 번만 표시됩니다.',
  'workbench.serverAdmin.devices.generateNamePlaceholder': '예: CI deploy',
  'workbench.serverAdmin.devices.advanced': '고급',
  'workbench.serverAdmin.devices.new.ownerLabel': '누구를 위한 것인가요?',
  'workbench.serverAdmin.devices.new.ownerRequired': '누구를 위한 것인지 선택하세요.',
  'workbench.serverAdmin.devices.new.ownerPeople': '사용자',
  'workbench.serverAdmin.devices.new.ownerServices': '서비스 계정',
  'workbench.serverAdmin.devices.new.ownerNobodyGroup': '없음',
  'workbench.serverAdmin.devices.new.ownerNobody': '없음 — 서버 자체',
  'workbench.serverAdmin.devices.new.ownerSaysUser':
    '{name} 사용자로 연결되며 {name} 사용자가 할 수 있는 일을 할 수 있습니다.',
  'workbench.serverAdmin.devices.new.ownerSaysNobody':
    '서버 자체로 연결되며 관리자가 할 수 있는 모든 일을 할 수 있습니다.',
  'workbench.serverAdmin.devices.new.nameLabel': '이름',
  'workbench.serverAdmin.devices.new.nameRequired': '이름을 지정하세요.',
  'workbench.serverAdmin.devices.new.nameHint': '목록에 이 이름으로 표시됩니다.',
  'workbench.serverAdmin.devices.new.kindLabel': '무엇을 연결하나요?',
  'workbench.serverAdmin.devices.new.kindRequired': '연결할 대상을 선택하세요.',
  'workbench.serverAdmin.devices.new.kindCli': '명령줄 또는 스크립트',
  'workbench.serverAdmin.devices.new.kindSays.browsers': 'Chrome, Edge, Firefox 또는 Safari',
  'workbench.serverAdmin.devices.new.kindSays.systems': 'macOS, Windows 또는 Linux',
  'workbench.serverAdmin.devices.new.kindSays.desktop': '컴퓨터의 앱',
  'workbench.serverAdmin.devices.new.kindSays.extension': '브라우저의 앱',
  'workbench.serverAdmin.devices.new.kindSays.cli': '스크립트, 작업 또는 터미널',
  'workbench.serverAdmin.devices.new.ownerSearch': '사용자 및 서비스 계정 검색',
  'workbench.serverAdmin.devices.new.ownerNoMatch': '일치하는 항목이 없습니다.',
  'workbench.serverAdmin.devices.new.ownerNobodyUnder': '사용자 없음: 관리자가 할 수 있는 모든 일',
  'workbench.serverAdmin.devices.new.ownerChange': '변경',
  'workbench.serverAdmin.devices.pair.says':
    '기기는 6자리 코드를 입력합니다. token 값이 사용자의 손을 거치지 않습니다.',
  'workbench.serverAdmin.devices.pair.namePlaceholder': '예: Jane의 노트북',
  'workbench.serverAdmin.devices.pair.start': '코드 받기',
  'workbench.serverAdmin.devices.pair.waiting': '기기가 코드를 사용하기를 기다리는 중…',
  'workbench.serverAdmin.devices.pair.otherAddresses': '이 서버의 다른 주소',
  'workbench.serverAdmin.devices.pair.thisComputer': '이 컴퓨터',
  'workbench.serverAdmin.devices.pair.linkSays':
    '기기에 코드 입력란이 없나요? 그 기기에서 이 링크를 여세요. 붙여넣을 token 값이 페이지에 표시됩니다.',
  'workbench.serverAdmin.devices.pair.pairedTitle': '{name} 페어링 완료',
  'workbench.serverAdmin.devices.pair.pairedSays': '이제 목록에 있으며 자동으로 연결됩니다.',
  'workbench.serverAdmin.devices.pair.expiredTitle': '코드가 만료되었습니다',
  'workbench.serverAdmin.devices.pair.expiredSays': '페어링된 것이 없습니다. 새 코드는 5분 동안 유효합니다.',
  'workbench.serverAdmin.devices.pair.again': '새 코드 받기',
  'workbench.serverAdmin.devices.steps.settings': '설정',
  'workbench.serverAdmin.devices.steps.address.lead': '거기서',
  'workbench.serverAdmin.devices.steps.address.tail': '칸에 이 주소를 입력합니다:',
  'workbench.serverAdmin.devices.steps.code.lead': '이어서',
  'workbench.serverAdmin.devices.steps.code.tail': '항목을 선택하고 이 코드를 입력합니다:',
  'workbench.serverAdmin.devices.steps.token.lead': '이어서',
  'workbench.serverAdmin.devices.steps.token.tail': '항목을 선택하고 token 값을 붙여넣습니다.',
  'workbench.serverAdmin.devices.steps.command': '스크립트가 실행되는 컴퓨터에서 이것을 한 번 실행합니다:',
  'workbench.serverAdmin.devices.steps.commandOr': '또는 스크립트가 실행되는 곳에서 token 값을 OH_TOKEN에 넣어 둡니다.',
  'workbench.serverAdmin.devices.summary.forUser': '{kind} · {name}용',
  'workbench.serverAdmin.devices.summary.forNobody': '{kind} · 서버 자체용',
  'workbench.serverAdmin.devices.cards.open.title': '{page} 열기',
  'workbench.serverAdmin.devices.cards.open.lead': '기기의 OpenHeaders에서',
  'workbench.serverAdmin.devices.cards.open.tail': '항목을 열고 다음으로 이동합니다:',
  'workbench.serverAdmin.devices.cards.address.title': '주소 입력',
  'workbench.serverAdmin.devices.cards.address.unknown': '이 서버의 주소',
  'workbench.serverAdmin.devices.cards.code.title': '코드 입력',
  'workbench.serverAdmin.devices.cards.paste.title': 'token 값 붙여넣기',
  'workbench.serverAdmin.devices.token.title': 'token 값',
  'workbench.serverAdmin.devices.token.once': '한 번만 표시',
  'workbench.serverAdmin.devices.revokeSessionBody':
    '사용자가 즉시 로그아웃되고 연결이 끊깁니다. 돌아오려면 다시 로그인합니다.',
  'workbench.serverAdmin.devices.openClient': '클라이언트',
  'workbench.serverAdmin.devices.openToken': 'token',
  'workbench.serverAdmin.devices.openSession': '세션',
  'workbench.serverAdmin.devices.factKind': '종류',
  'workbench.serverAdmin.devices.factBrowser': '브라우저',
  'workbench.serverAdmin.devices.factSystem': '운영 체제',
  'workbench.serverAdmin.devices.factMachine': '기기 이름',
  'workbench.serverAdmin.devices.factAdded': '추가됨',
  'workbench.serverAdmin.devices.factSignedIn': '로그인',
  'workbench.serverAdmin.devices.factExpires': '만료',
  'workbench.serverAdmin.devices.nothingSaid': '클라이언트가 자신에 대해 알리지 않았습니다.',
} as const satisfies Catalog;
