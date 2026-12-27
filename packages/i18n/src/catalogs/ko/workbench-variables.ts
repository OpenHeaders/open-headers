/**
 * Workbench variables station — Korean. Mirrors
 * `catalogs/en/workbench-variables.ts` key for key. Technical plane
 * stays raw inside keyed sentences: `{{live.NAME}}` / `{{…}}`
 * reference syntax (composed as code chips at the render site), TOTP
 * algorithm names, PEM / Base32 / TOTP spec vocabulary, secret-manager
 * product names (1Password / Bitwarden / AWS Secrets Manager / Azure
 * Key Vault / HashiCorp Vault), variable / workflow names ({name}),
 * server error text ({message}). Quotes the shipped ko mints: the
 * scoping nouns (Vault raw / 환경 / 컬렉션 / 워크스페이스 / 라이브 —
 * workbench-chrome's varScope block, the sidebar entries 워크스페이스
 * 변수 / 라이브 변수), 범위 내 / 모든 범위 = In scope / All scopes
 * (minted in workbench-docs-variables), 접두사 없는 = bare, 신뢰된
 * 인증서 = trusted certificates, 암호 구문 = passphrase, 개인 키 =
 * private key (shared-conflicts), 새로 고침 / 게시 / 재정의 / 초안 /
 * 바인딩 / 캡처 / 워크플로 carried, 로그인 키체인 (settings panes) →
 * 키체인. MINTS: 민감 = sensitive (a row mark); 시크릿 관리자 = Secret
 * Manager; OS 자격 증명 저장소 = OS credential store; 발급자 = issuer;
 * 저장 시 암호화 = encrypted at rest; 저장 키 = the at-rest key; 봉인
 * = sealed; 해석 문제 = resolution issues; the reason chips (미해결 /
 * 범위 밖 / 알 수 없는 이름 공간 / 단계 참조 범위 밖 / 비어 있음 / 잘못된
 * 값 / 인가 필요 / 시크릿 없음 / 관리자 사용 불가). Plurals are
 * `other`-only with 개.
 */

import { plural } from '../../runtime';
import type { Catalog } from '../../types';

export const workbenchVariables = {
  // ── Shared table chrome (VariableTable + VariableTableRow) ─────────
  'workbench.variables.table.headerVariable': '변수',
  'workbench.variables.table.headerSecret': '시크릿',
  'workbench.variables.table.headerValue': '값',
  'workbench.variables.table.namePlaceholder': '이름',
  'workbench.variables.table.valuePlaceholder': '값',
  'workbench.variables.table.addVariable': '변수 추가…',
  'workbench.variables.table.addSecret': '시크릿 추가…',
  'workbench.variables.table.enableRow': '변수 활성화',
  'workbench.variables.table.disableRow': '변수 비활성화',
  'workbench.variables.table.markSensitive': '민감으로 표시',
  'workbench.variables.table.unmarkSensitive': '민감 표시 해제',
  'workbench.variables.table.showValue': '값 표시',
  'workbench.variables.table.hideValue': '값 숨기기',
  'workbench.variables.table.kindText': '텍스트',
  'workbench.variables.table.kindTotp': 'TOTP',
  'workbench.variables.table.kindCertificate': '인증서',
  'workbench.variables.table.kindSecretManager': '시크릿 관리자',
  'workbench.variables.table.smProvider.onepassword': '1Password',
  'workbench.variables.table.smProvider.bitwarden': 'Bitwarden',
  'workbench.variables.table.smProvider.oskeychain': 'OS 자격 증명 저장소',
  'workbench.variables.table.smProvider.awssm': 'AWS Secrets Manager',
  'workbench.variables.table.smProvider.azurekv': 'Azure Key Vault',
  'workbench.variables.table.smProvider.hashivault': 'HashiCorp Vault',
  'workbench.variables.table.smField.provider': '공급자',
  'workbench.variables.table.smField.vault': 'Vault',
  'workbench.variables.table.smField.item': '항목',
  'workbench.variables.table.smField.field': '필드',
  'workbench.variables.table.smField.account': '계정',
  'workbench.variables.table.smField.secretId': '시크릿 ID',
  'workbench.variables.table.smField.service': '서비스',
  'workbench.variables.table.smField.name': '이름',
  'workbench.variables.table.smField.stage': '스테이지',
  'workbench.variables.table.smField.region': '리전',
  'workbench.variables.table.smField.profile': '프로필',
  'workbench.variables.table.smField.vaultUrl': 'Vault URL',
  'workbench.variables.table.smField.version': '버전',
  'workbench.variables.table.smField.mount': '마운트',
  'workbench.variables.table.smField.path': '경로',
  'workbench.variables.table.smField.key': '키',
  'workbench.variables.table.smField.serverUrl': '서버 URL',
  'workbench.variables.table.smFieldOptional': '{label} (선택 사항)',
  'workbench.variables.table.smStatus.notTested': '테스트 안 함',
  'workbench.variables.table.smStatus.connected': '연결됨',
  'workbench.variables.table.smStatus.connectedDetail': '마지막 접속은 {time} 에 성공했습니다.',
  'workbench.variables.table.smStatus.notInstalled': '이 기기에서 사용할 수 없음',
  'workbench.variables.table.smStatus.integrationDisabled': '통합 비활성',
  'workbench.variables.table.smStatus.noCredentials': '구성된 자격 증명 없음',
  'workbench.variables.table.smStatus.locked': '잠김',
  'workbench.variables.table.smStatus.denied': '접근 거부됨',
  'workbench.variables.table.smStatus.unreachable': '연결할 수 없음',
  'workbench.variables.table.smStatus.brokerUnreachable': '데스크톱 앱 연결',
  'workbench.variables.table.smStatus.noConnection': '선택된 연결 없음',
  'workbench.variables.table.smStatus.guidance.onepassword.connected':
    '1Password 는 10분 동안 활동이 없으면 다시 승인을 요청합니다. 다음 사용 시 프롬프트가 표시됩니다.',
  'workbench.variables.table.smStatus.guidance.onepassword.unreachable':
    '1Password 앱이 연결을 수락하지 않았습니다. 계정 이름이 앱 사이드바와 일치하는지, 설정 › 개발자 › 1Password SDK와 통합이 켜져 있는지 확인하세요.',
  'workbench.variables.table.smConnection': '연결',
  'workbench.variables.table.smConnectionPlaceholder': '연결…',
  'workbench.variables.table.smConnectionDesktopOnly': '데스크톱 앱에서 설정',
  'workbench.variables.table.smConnectionConnectDesktop': '데스크톱 앱 연결',
  'workbench.variables.table.smConnectionNone': '이 제공자에 대한 연결이 아직 없습니다',
  'workbench.variables.table.smConnectionManage': '관리…',
  'workbench.variables.table.smField.auth': '인증',
  'workbench.variables.table.smField.auth.app': '데스크톱 앱(생체 인증)',
  'workbench.variables.table.smField.auth.serviceAccount': '서비스 계정 토큰(환경 변수)',
  'workbench.variables.table.smField.auth.appHint':
    '1Password 앱에서 설정 › 개발자 › 1Password SDK와 통합을 켜야 합니다. 계정 이름은 앱 사이드바에 표시된 이름입니다.',
  'workbench.variables.table.smField.namespace': '네임스페이스',
  'workbench.variables.table.smField.authMethod': '인증 방식',
  'workbench.variables.table.smField.authMethod.token': '토큰',
  'workbench.variables.table.smField.authMethod.approle': 'AppRole',
  'workbench.variables.table.smField.authMethod.oidc': 'OIDC',
  'workbench.variables.secretManagers.addDesktopOnly': '연결은 데스크톱 앱에서 추가합니다.',
  'workbench.variables.secretManagers.editDesktopOnly': '연결 편집과 제거는 데스크톱 앱에서 합니다.',
  'workbench.variables.secretManagers.add': '연결 추가',
  'workbench.variables.secretManagers.empty': '시크릿 관리자 연결이 아직 없습니다',
  'workbench.variables.secretManagers.emptyHint':
    '시크릿 관리자를 한 번만 연결하면 볼트 항목이 이를 통해 경로로 시크릿을 참조하며, 시크릿은 요청이 실행될 때만 가져옵니다.',
  'workbench.variables.secretManagers.header.label': '이름',
  'workbench.variables.secretManagers.header.provider': '제공자',
  'workbench.variables.secretManagers.header.target': '계정 또는 서버',
  'workbench.variables.secretManagers.header.status': '상태',
  'workbench.variables.secretManagers.row.test': '테스트',
  'workbench.variables.secretManagers.row.edit': '편집',
  'workbench.variables.secretManagers.row.remove': '제거',
  'workbench.variables.secretManagers.form.provider': '제공자',
  'workbench.variables.secretManagers.form.label': '이름',
  'workbench.variables.secretManagers.form.labelPlaceholder': '업무',
  'workbench.variables.secretManagers.form.save': '저장',
  'workbench.variables.secretManagers.form.cancel': '취소',
  'workbench.variables.secretManagers.form.incomplete': '필수 항목을 입력하세요.',
  'workbench.variables.secretManagers.test.ok': '연결됨 — {label}이(가) 이 기기에서 승인되었습니다.',
  'workbench.variables.secretManagers.test.failed': '연결할 수 없습니다: {detail}',
  'workbench.variables.secretManagers.saveFailedDetail': '연결을 저장할 수 없습니다: {message}',
  'workbench.variables.secretManagers.browserNote':
    '시크릿 관리자 연결은 데스크톱 앱에 있습니다. 추가하거나 테스트하려면 앱을 여세요.',
  'workbench.variables.secretManagers.browserNoteConnected':
    '이 연결은 데스크톱 앱의 연결입니다. 여기에서 테스트할 수 있으며, 추가와 편집은 데스크톱 앱에서 하세요.',
  'workbench.variables.table.smInfo.exampleCaption': '연결과 참조 예시',
  'workbench.variables.table.smInfo.referenceTitle': '참조',
  'workbench.variables.table.smInfo.fieldsHeading': '필드',
  'workbench.variables.table.smInfo.reference':
    '관리자 안의 시크릿 하나로 가는 경로입니다. 값은 요청이 실행될 때만 연결을 통해 가져오며 여기에 저장되지 않습니다.',
  'workbench.variables.table.smInfo.label':
    '이 연결에 붙이는 사용자 지정 이름입니다. 볼트 행의 연결 선택기에 표시되며 관리자에는 전달되지 않습니다.',
  'workbench.variables.table.smInfo.provider.onepassword':
    '시크릿은 1Password 에 남습니다. 볼트 항목은 vault 이름, 항목, 필드를 지정합니다. 값은 요청이 실행될 때만 이 기기의 1Password 앱 (승인을 요청합니다) 또는 서비스 계정 토큰을 통해 가져옵니다.',
  'workbench.variables.table.smInfo.provider.bitwarden':
    '시크릿은 Bitwarden Secrets Manager 에 남습니다. 볼트 항목은 시크릿을 ID 로 지정합니다. 값은 요청이 실행될 때만 이 기기가 보관한 머신 계정 액세스 토큰으로 가져옵니다.',
  'workbench.variables.table.smInfo.provider.oskeychain':
    '시크릿은 이 컴퓨터의 자격 증명 저장소 (macOS 키체인, Windows 자격 증명 관리자, Linux 의 Secret Service) 에 남습니다. 볼트 항목은 서비스와 계정을 지정합니다. 값은 요청이 실행될 때만 읽습니다.',
  'workbench.variables.table.smInfo.provider.awssm':
    '시크릿은 AWS Secrets Manager 에 남습니다. 볼트 항목은 시크릿과 선택적으로 스테이지를 지정합니다. 값은 요청이 실행될 때만 이 기기가 보관한 AWS 자격 증명으로 가져옵니다.',
  'workbench.variables.table.smInfo.provider.azurekv':
    '시크릿은 Azure Key Vault 에 남습니다. 볼트 항목은 하나의 Key Vault 안의 시크릿과 선택적으로 버전을 지정합니다. 값은 요청이 실행될 때만 이 기기가 보관한 Azure ID 로 가져옵니다.',
  'workbench.variables.table.smInfo.provider.hashivault':
    '시크릿은 HashiCorp Vault 에 남습니다. 볼트 항목은 마운트, 경로, 키를 지정합니다. 값은 요청이 실행될 때만 선택한 인증 방식으로 서버에서 가져옵니다.',
  'workbench.variables.table.smInfo.connection.onepassword.account':
    '1Password 앱의 사이드바에 표시된 그대로의 계정 이름입니다. 앱은 이 이름으로 대조합니다.',
  'workbench.variables.table.smInfo.connection.onepassword.auth':
    '이 기기가 로그인하는 방식입니다. 세션마다 승인을 요청하는 1Password 데스크톱 앱 (가능하면 Touch ID 사용) 또는 앱이 없는 머신을 위해 이 앱의 환경 변수 OP_SERVICE_ACCOUNT_TOKEN 에서 읽는 서비스 계정 토큰입니다.',
  'workbench.variables.table.smInfo.connection.bitwarden.serverUrl':
    'bitwarden.com 을 쓰려면 비워 두세요. 자체 호스팅 또는 EU 서버라면 그 주소를 입력하세요.',
  'workbench.variables.table.smInfo.connection.awssm.profile':
    '이 기기의 AWS 자격 증명 파일에 있는 명명된 프로필입니다. 비워 두면 기본 자격 증명 체인을 사용합니다.',
  'workbench.variables.table.smInfo.connection.awssm.region':
    '시크릿이 있는 리전입니다. 비워 두면 프로필 또는 환경의 기본 리전을 사용합니다.',
  'workbench.variables.table.smInfo.connection.azurekv.vaultUrl':
    'Key Vault 자체의 URL 주소 (https://<name>.vault.azure.net) 입니다. Key Vault 하나당 연결 하나를 만듭니다.',
  'workbench.variables.table.smInfo.connection.hashivault.serverUrl': 'HashiCorp Vault 서버의 주소입니다 (포트 포함).',
  'workbench.variables.table.smInfo.connection.hashivault.namespace':
    'Enterprise 서버의 네임스페이스입니다. 비워 두면 루트 네임스페이스를 사용합니다.',
  'workbench.variables.table.smInfo.connection.hashivault.authMethod':
    '이 기기가 서버에 인증하는 방식입니다. 토큰, AppRole 방식, 또는 ID 공급자를 통한 OIDC 방식 중에서 고릅니다.',
  'workbench.variables.table.smInfo.locator.onepassword.vault': '항목이 들어 있는 1Password 의 vault 이름입니다.',
  'workbench.variables.table.smInfo.locator.onepassword.item': '1Password 에 표시된 항목의 제목입니다.',
  'workbench.variables.table.smInfo.locator.onepassword.field':
    '항목 안의 필드입니다. password, credential 또는 사용자 지정 필드의 레이블을 쓰고, 필드가 섹션 안에 있으면 섹션/필드 형태로 씁니다.',
  'workbench.variables.table.smInfo.locator.bitwarden.secretId':
    'Bitwarden Secrets Manager 에서의 시크릿 ID (해당 페이지의 UUID 값) 입니다.',
  'workbench.variables.table.smInfo.locator.oskeychain.service':
    '항목이 저장된 서비스입니다. 키체인 접근에서의 항목 이름 또는 자격 증명 관리자에서의 대상에 해당합니다.',
  'workbench.variables.table.smInfo.locator.oskeychain.account': '그 항목의 계정 이름입니다.',
  'workbench.variables.table.smInfo.locator.awssm.name': '시크릿의 이름 또는 전체 ARN 값입니다.',
  'workbench.variables.table.smInfo.locator.awssm.stage':
    '읽을 스테이징 레이블입니다. 비워 두면 AWSCURRENT 레이블을 읽습니다.',
  'workbench.variables.table.smInfo.locator.azurekv.name': 'Key Vault 안의 시크릿 이름입니다.',
  'workbench.variables.table.smInfo.locator.azurekv.version': '읽을 특정 버전입니다. 비워 두면 최신 버전을 읽습니다.',
  'workbench.variables.table.smInfo.locator.hashivault.mount':
    '시크릿 엔진의 마운트 경로입니다. 기본 KV 엔진이면 secret 입니다.',
  'workbench.variables.table.smInfo.locator.hashivault.path': '그 마운트 아래 시크릿으로 가는 경로입니다.',
  'workbench.variables.table.smInfo.locator.hashivault.key': '값을 읽을 시크릿 안의 키입니다.',
  'workbench.variables.table.certPlaceholder': '인증서 (PEM)',
  'workbench.variables.table.certKeyPlaceholder': '개인 키 (PEM)',
  'workbench.variables.table.passphrasePlaceholder': '키 암호 구문 (선택 사항)',
  'workbench.variables.table.showCertificate': '인증서 표시',
  'workbench.variables.table.hideCertificate': '인증서 숨기기',
  'workbench.variables.table.seedPlaceholder': 'Base32 seed',
  'workbench.variables.table.showSeed': 'seed 표시',
  'workbench.variables.table.hideSeed': 'seed 숨기기',
  'workbench.variables.table.totpSummary': '{algorithm} · {digits}자리 · {period}초',
  'workbench.variables.table.totpSummaryIssuer': '{algorithm} · {digits}자리 · {period}초 · {issuer}',
  'workbench.variables.table.issuerPlaceholder': '발급자',

  // ── Shared page chrome ──────────────────────────────────────────────
  'workbench.variables.variablesCount': '변수 ({count})',

  // ── Workspace variables page ────────────────────────────────────────
  'workbench.variables.workspace.title': '워크스페이스 변수',
  'workbench.variables.workspace.description':
    '이 워크스페이스의 모든 환경에서 공유됩니다. 우선순위가 가장 낮으며, 컬렉션, 환경, vault 범위가 재정의합니다.',
  'workbench.variables.workspace.saveFailed': '워크스페이스 변수를 저장하지 못했습니다',
  'workbench.variables.workspace.saveFailedDetail': '워크스페이스 변수를 저장하지 못했습니다: {message}',

  // ── Environment page ────────────────────────────────────────────────
  'workbench.variables.environment.notFound': '환경을 찾을 수 없습니다.',
  'workbench.variables.environment.activeTag': '활성',
  'workbench.variables.environment.defaultTag': '기본',
  'workbench.variables.environment.defaultTooltip': '활성 환경에 변수가 없으면 해석기가 이 환경으로 대체합니다.',
  'workbench.variables.environment.setActive': '활성으로 설정',
  'workbench.variables.environment.setDefault': '기본으로 설정',
  'workbench.variables.environment.unsetDefault': '기본 해제',
  'workbench.variables.environment.setDefaultTooltip':
    '기본으로 설정합니다. 활성 환경에 변수가 없으면 해석기가 이 환경으로 대체합니다.',
  'workbench.variables.environment.unsetDefaultTooltip':
    '기본에서 해제합니다. 해석기가 더 이상 이 환경으로 대체하지 않습니다.',
  'workbench.variables.environment.deletedElsewhere': '환경이 다른 탭에서 삭제되었습니다',
  'workbench.variables.environment.updateFailed': '환경을 업데이트하지 못했습니다',
  'workbench.variables.environment.updateFailedDetail': '환경을 업데이트하지 못했습니다: {message}',

  // ── Collection variables page ───────────────────────────────────────
  'workbench.variables.collection.descriptionRule':
    '이 컬렉션 안의 모든 규칙에서 쓸 수 있는 변수입니다. 환경과 vault 범위가 재정의하며, 워크스페이스 범위를 재정의합니다. 평문으로 저장되니 시크릿은 Vault 저장소를 쓰세요.',
  'workbench.variables.collection.descriptionRequest':
    '이 컬렉션 안의 모든 요청에서 쓸 수 있는 변수입니다. 환경과 vault 범위가 재정의하며, 워크스페이스 범위를 재정의합니다. 평문으로 저장되니 시크릿은 Vault 저장소를 쓰세요.',
  'workbench.variables.collection.descriptionTemplate':
    '이 컬렉션 안의 모든 템플릿에서 쓸 수 있는 변수입니다. 환경과 vault 범위가 재정의하며, 워크스페이스 범위를 재정의합니다. 평문으로 저장되니 시크릿은 Vault 저장소를 쓰세요.',
  'workbench.variables.collection.deletedElsewhere': '컬렉션이 다른 탭에서 삭제되었습니다',
  'workbench.variables.collection.saveFailed': '컬렉션 변수를 저장하지 못했습니다',
  'workbench.variables.collection.saveFailedDetail': '컬렉션 변수를 저장하지 못했습니다: {message}',

  // ── Vault page ──────────────────────────────────────────────────────
  'workbench.variables.vault.title': 'Vault',
  'workbench.variables.vault.infoBanner':
    'Vault 시크릿은 저장 시 암호화되고, 이 기기를 절대 떠나지 않으며, 다른 모든 범위보다 우선합니다.',
  'workbench.variables.vault.trustedRootsNote':
    'CA 인증서를 찾으시나요? 신뢰된 인증서는 시크릿이 아니라 워크스페이스 데이터이며, 자기 탭에 있습니다.',
  'workbench.variables.vault.trustedRootsLink': '신뢰된 인증서 열기',
  'workbench.variables.vault.secretManagersNote': '시크릿 관리자의 계정과 서버는 기기 설정이며 볼트 항목이 아닙니다.',
  'workbench.variables.vault.secretManagersLink': '시크릿 관리자 열기',
  'workbench.variables.vault.cipherLocked':
    '시크릿 저장소가 잠겨 있습니다. 시스템이 키체인 접근을 거부하여 이 세션에서는 vault 시크릿을 읽거나 저장할 수 없습니다.',
  'workbench.variables.vault.cipherLockedRelaunch': '앱 다시 실행',
  'workbench.variables.vault.lockedTitle': 'Vault 잠김: 저장 키 분실',
  'workbench.variables.vault.lockedDescription':
    '이 vault 저장소의 시크릿은 여전히 이 기기에 저장되어 있지만 더 이상 복호화할 수 없습니다. 이를 봉인한 저장 키가 사라졌습니다 (브라우저 데이터 삭제, 새 프로필, 또는 확장 프로그램 키 재설정). 새 항목이 봉인된 데이터를 덮어쓰지 못하도록 편집이 비활성화되어 있습니다. vault 저장소를 잠금 해제하려면 시크릿을 다시 입력하세요. 기존 항목은 바뀝니다.',
  'workbench.variables.vault.secretsCount':
    '시크릿 (텍스트 {strings}개 · TOTP {totps}개 · 인증서 {certs}개 · 시크릿 관리자 {refs}개)',
  'workbench.variables.vault.saveFailed': 'vault 저장소를 저장하지 못했습니다',
  'workbench.variables.vault.saveFailedDetail': 'vault 저장소를 저장하지 못했습니다: {message}',

  // ── Live variables list page ────────────────────────────────────────
  'workbench.variables.live.title': '라이브 변수',
  'workbench.variables.live.newVariable': '새 라이브 변수',
  'workbench.variables.live.descriptionPrefix':
    '각 바인딩은 이름을 워크플로 (예약된 요청 연쇄)의 캡처에 대응시킵니다. 규칙과 요청에서의 참조 형식:',
  'workbench.variables.live.descriptionSuffix': '.',
  'workbench.variables.live.headerName': '이름',
  'workbench.variables.live.headerValue': '값',
  'workbench.variables.live.headerWorkflow': '워크플로',
  'workbench.variables.live.empty':
    '아직 라이브 변수가 없습니다. 하나 만들어 이름을 워크플로의 캡처 값에 바인딩하세요.',
  'workbench.variables.live.draftMarker': '초안',
  'workbench.variables.live.offMarker': '꺼짐',
  'workbench.variables.live.overrideMarker': '재정의',
  'workbench.variables.live.clickEyeToReveal': '눈 아이콘을 눌러 표시',
  'workbench.variables.live.showValue': '값 표시',
  'workbench.variables.live.hideValue': '값 숨기기',
  'workbench.variables.live.notCapturedYet': '아직 캡처되지 않음',
  'workbench.variables.live.missingWorkflow': '워크플로 없음',
  'workbench.variables.live.refreshNow': '지금 워크플로 새로 고침',
  'workbench.variables.live.refreshAria': '{name} 새로 고침',
  'workbench.variables.live.editBinding': '바인딩 편집 (이름 / 활성 / 재정의)',
  'workbench.variables.live.editAria': '{name} 편집',
  'workbench.variables.live.delete': '삭제',
  'workbench.variables.live.deleteAria': '{name} 삭제',
  'workbench.variables.live.deleteFailed': '“{name}” 항목을 삭제하지 못했습니다',

  // ── Variable Scope tool window (Scope panel) ────────────────────────
  'workbench.variables.panel.scope.vault': 'Vault',
  'workbench.variables.panel.scope.environment': '환경',
  'workbench.variables.panel.scope.collection': '컬렉션',
  'workbench.variables.panel.scope.workspace': '워크스페이스',
  'workbench.variables.panel.scope.live': '라이브',
  'workbench.variables.panel.inContextTitle': '범위 내',
  'workbench.variables.panel.inContextTitleNamed': '범위 내: {name}',
  'workbench.variables.panel.inContextSummary':
    '활성 규칙, 요청 또는 템플릿이 참조하는 변수입니다. 각각 모든 범위를 거쳐 해석되므로 실제로 적용될 정확한 값을 볼 수 있습니다. 하나를 열기 전까지는 비어 있습니다.',
  'workbench.variables.panel.allScopesTitle': '모든 범위',
  'workbench.variables.panel.allScopesSummary':
    '모든 범위에 정의된 모든 변수를 해석 우선순위별로 묶어 보여 줍니다. 참조 방법과 순위는 범위의 (i)를 열어 확인하세요.',
  'workbench.variables.panel.sectionAboutAria': '{title} 정보',
  'workbench.variables.panel.scopeAboutAria': '{scope} 변수 정보',
  'workbench.variables.panel.scopeSummary.vault':
    '사용자별 시크릿입니다. vault 저장소에 저장되며 절대 동기화되지 않습니다.',
  'workbench.variables.panel.scopeSummary.environment': '활성 환경의 변수입니다. 없으면 기본 환경으로 대체됩니다.',
  'workbench.variables.panel.scopeSummary.collection': '활성 컬렉션으로 범위가 한정된 변수입니다.',
  'workbench.variables.panel.scopeSummary.workspace': '워크스페이스 전체에 공유되는 변수입니다.',
  'workbench.variables.panel.scopeSummary.live': '워크플로 기반 값이며, 최신 실행에서 해석됩니다.',
  'workbench.variables.panel.scopeInfo.title': '{label} {qualifier}',
  'workbench.variables.panel.scopeInfo.qualifierSecret': '시크릿',
  'workbench.variables.panel.scopeInfo.qualifierVariable': '변수',
  'workbench.variables.panel.scopeInfo.writePrefix': '작성 형식:',
  'workbench.variables.panel.scopeInfo.liveOnlyMiddle': '형식만. 접두사 없는 형식은 불가:',
  'workbench.variables.panel.scopeInfo.orJustMiddle': '또는 그냥',
  'workbench.variables.panel.scopeInfo.sentenceEnd': '.',
  'workbench.variables.panel.scopeInfo.barePrefix': '접두사 없는',
  'workbench.variables.panel.scopeInfo.bareSuffix': '참조는 우선순위로 해석됩니다:',
  'workbench.variables.panel.scopeInfo.liveOutside': '라이브는 이 순서 밖에 있습니다.',
  'workbench.variables.panel.env.subtitleActiveDefault': '{active} · 기본: {default}',
  'workbench.variables.panel.env.subtitleNoneDefault': '환경 없음 · 기본: {default}',
  'workbench.variables.panel.env.subtitleNone': '환경 없음',
  'workbench.variables.panel.env.editTooltip': '환경 변수 편집기 열기',
  'workbench.variables.panel.env.createTooltip': '첫 환경 만들기',
  'workbench.variables.panel.env.selectTooltip': '활성 환경 고르기',
  'workbench.variables.panel.collection.noneActive': '활성 컬렉션 없음',
  'workbench.variables.panel.live.resolvedCount': '{resolved}/{total} 해석됨',
  'workbench.variables.panel.live.noneDefined': '정의된 라이브 변수 없음',
  'workbench.variables.panel.action.edit': '편집',
  'workbench.variables.panel.action.editTooltip': '{scope} 변수 편집기 열기',
  'workbench.variables.panel.action.create': '만들기',
  'workbench.variables.panel.action.select': '선택',
  'workbench.variables.panel.emptyScopeSecrets': '정의된 시크릿이 없습니다.',
  'workbench.variables.panel.emptyScopeVariables': '정의된 변수가 없습니다.',
  'workbench.variables.panel.openHint': '요청이나 규칙을 열면 참조하는 변수가 표시됩니다.',
  'workbench.variables.panel.noneReferenced': '이 {noun}에서 참조하는 변수가 없습니다.',
  'workbench.variables.panel.noun.rule': '규칙',
  'workbench.variables.panel.noun.request': '요청',
  'workbench.variables.panel.noun.template': '템플릿',
  'workbench.variables.panel.allResolved': ({ count }, locale) =>
    plural(locale, Number(count), { other: '변수 {count}개 모두 해석됨' }),
  'workbench.variables.panel.unresolvedCount': '{count}개 미해결',
  'workbench.variables.panel.valueUnresolved': '미해결',
  'workbench.variables.panel.valueEmpty': '(비어 있음)',
  'workbench.variables.panel.showValue': '값 표시',
  'workbench.variables.panel.hideValue': '값 숨기기',
  'workbench.variables.panel.copyValue': '값 복사',
  'workbench.variables.panel.copied': '복사했습니다',
  'workbench.variables.panel.errors.title': '해석 문제 ({count})',
  'workbench.variables.panel.errors.referenceTooltip': '{{…}} 안의 원시 참조',
  'workbench.variables.panel.errors.reason.unresolved': '미해결',
  'workbench.variables.panel.errors.reason.unsetInScope': '범위 밖',
  'workbench.variables.panel.errors.reason.unknownNamespace': '알 수 없는 이름 공간',
  'workbench.variables.panel.errors.reason.stepOutOfContext': '단계 참조 범위 밖',
  'workbench.variables.panel.errors.reason.callOutOfContext': '호출 참조 범위 밖',
  'workbench.variables.panel.errors.reason.mockOutOfContext': 'Mock 참조 범위 밖',
  'workbench.variables.panel.errors.reason.mockNotRunning': 'Mock 미실행',
  'workbench.variables.panel.errors.reason.mockNoPlace': '여기서 Mock 실행 불가',
  'workbench.variables.panel.errors.reason.mockUnasked': '데스크톱 앱 응답 없음',
  'workbench.variables.panel.errors.reason.mockUnreachable': 'Mock에 연결 불가',
  'workbench.variables.panel.errors.reason.empty': '비어 있음',
  'workbench.variables.panel.errors.reason.invalidResolvedValue': '잘못된 값',
  'workbench.variables.panel.errors.reason.secretAuthorizationRequired': '인가 필요',
  'workbench.variables.panel.errors.reason.secretNotFound': '시크릿 없음',
  'workbench.variables.panel.errors.reason.secretUnavailable': '관리자 사용 불가',
  'workbench.variables.panel.errors.reason.secretBrokerUnreachable': '데스크톱 앱 미연결',

  // ── TOTP preview (workbench-pane-shared component) ─────────────────
  'workbench.totpPreview.copyCode': '코드 복사',
  'workbench.totpPreview.copied': '복사했습니다',
  'workbench.totpPreview.refreshesTooltip': '{seconds}초 후 새로 고침',
  'workbench.totpPreview.refreshesAria': 'TOTP 코드가 {seconds}초 후 새로 고쳐집니다',
} as const satisfies Catalog;
