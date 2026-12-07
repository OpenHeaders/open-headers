/**
 * Workbench editors — the API spec editor — Korean. Mirrors
 * `catalogs/en/workbench-editors-spec.ts` key for key. Outline group
 * labels mirror the document's own keywords (`paths:`, `components:`,
 * `schemas:`, AsyncAPI `channels:`/`operations:`, proto `package` /
 * `import` / `service` / `message` / `enum`) and ride raw; `Files` is
 * app grouping and translates (파일). The AsyncAPI Send/Receive badges
 * mirror the document's `action` enum and stay raw — a different
 * referent from the Send button mint 전송. `ROOT` badge raw; `baseUrl`
 * verbatim as a bare variable name (never compounded). Field chips
 * translate per the de/es parity lock (이름 / 설명 / 헤더 / 매개변수 /
 * 본문) with `auth` riding raw as the code-ish field id. 사양 = spec;
 * 컬렉션 = collection; 개요 = the Overview pane title (the outline).
 * MINTS: streaming modes 단항 / 서버 스트리밍 / 클라이언트 스트리밍 /
 * 양방향 스트리밍 — editors-grpc ko reuses; Root 파일 = Root file (Root
 * raw, half-width space); 동기화됨 = in sync; 차이 = the drift /
 * differences.
 */

import { plural } from '../../runtime';
import type { Catalog } from '../../types';

export const workbenchEditorsSpec = {
  // ── Spec editor (API specification documents) ─────────────────────
  'workbench.editors.spec.notFound': '사양을 찾을 수 없습니다.',
  'workbench.editors.spec.deletedElsewhere': '이 사양은 다른 세션에서 삭제되었습니다.',
  'workbench.editors.spec.saveFailed': '사양을 저장할 수 없습니다.',
  'workbench.editors.spec.toolbar.goToSymbol': '기호로 이동',
  'workbench.editors.spec.convert.refused': '텍스트를 변환할 수 없습니다: {reason}',
  'workbench.editors.spec.convert.confirmTitle': 'JSON 형식으로 변환할까요?',
  'workbench.editors.spec.convert.confirmBody': ({ count }, locale) =>
    plural(locale, Number(count), {
      other:
        '이 YAML 문서에는 주석이 {count}개 있습니다. JSON 형식은 주석을 담을 수 없어 주석이 유지되지 않습니다. 실행 취소하면 YAML 문서로 돌아갑니다.',
    }),
  'workbench.editors.spec.convert.confirmOk': '변환',
  'workbench.editors.spec.nameKept': '파일은 {name} 이름을 유지합니다. 이 사양에 {taken} 이름의 파일이 이미 있습니다.',
  'workbench.editors.spec.outline.renameHoldsYaml':
    '이 파일의 내용은 YAML 형식이므로 이름이 .json 확장자로 끝날 수 없습니다.',
  'workbench.editors.spec.outline.renameHoldsJson': '이 파일의 내용은 JSON 형식이므로 이름이 .json 확장자로 끝납니다.',
  'workbench.editors.spec.validation.clean': '문제 없음',
  'workbench.editors.spec.validation.errors': ({ count }, locale) =>
    plural(locale, Number(count), { other: '오류 {count}건' }),
  'workbench.editors.spec.validation.warnings': ({ count }, locale) =>
    plural(locale, Number(count), { other: '경고 {count}건' }),
  'workbench.editors.spec.validation.hints': ({ count }, locale) =>
    plural(locale, Number(count), { other: '힌트 {count}건' }),
  'workbench.editors.spec.problems.line': '{line}행',
  'workbench.editors.spec.rules.builtIn': '{format} 규칙, 기본 제공',
  'workbench.editors.spec.rules.fromRulesFile': '{format} 규칙, 규칙 파일에서 가져옴',
  'workbench.editors.spec.rules.rulesFileNotUsed': '{format} 규칙, 기본 제공: 규칙 파일이 사용되지 않았습니다',
  'workbench.editors.spec.rules.leftOut': ({ count }, locale) =>
    plural(locale, Number(count), { other: '{count}건이 더 있으며 목록에 없습니다' }),
  'workbench.editors.spec.rules.elsewhere': '{format} 규칙은 Chrome 및 Edge 브라우저에서 실행됩니다',
  'workbench.editors.spec.rules.gaveUp': '이 텍스트에서 규칙이 끝나지 않았습니다',
  'workbench.editors.spec.rules.failed': '규칙을 실행할 수 없습니다: {reason}',
  'workbench.editors.spec.rules.checking': '규칙 확인 중…',
  'workbench.editors.spec.rules.again': '다시 시도',
  'workbench.editors.spec.lint.button': 'Lint',
  'workbench.editors.spec.lint.tab.here': '이 편집기에서',
  'workbench.editors.spec.lint.tab.command': '명령',
  'workbench.editors.spec.lint.tab.ci': 'CI',
  'workbench.editors.spec.lint.showCommand': '명령 보기',
  'workbench.editors.spec.lint.ci.provider': '제공자',
  'workbench.editors.spec.lint.command.run': '터미널에서 실행',
  'workbench.editors.spec.lint.command.noFolder': '이 워크스페이스에는 디스크에 폴더가 없습니다.',
  'workbench.editors.spec.lint.command.installBody':
    '이 줄은 oh 명령줄 도구로 실행되며, 아직 이 컴퓨터에 설치되어 있지 않습니다. 아무 터미널에서나 다음을 실행해 설치한 뒤 "터미널에서 실행"을 다시 누르세요:',
  'workbench.editors.spec.lint.notCheckedHere':
    '여기서는 {format} 규칙으로 이 텍스트를 확인하지 않았습니다. {command} 명령으로 확인할 수 있습니다.',
  'workbench.editors.spec.lint.formatHasNoRules':
    '이 형식에는 규칙이 없습니다. 텍스트를 구문 분석할 수 있는지만 확인합니다.',
  'workbench.editors.spec.lint.command.how': '워크스페이스 폴더의 루트에서 실행하면 저장된 파일을 확인합니다.',
  'workbench.editors.spec.lint.command.pathHeld':
    '이 사양의 경로에는 셸이 자체 방식으로 해석하는 문자가 있습니다. {placeholder} 자리에 경로를 입력하세요.',
  'workbench.editors.spec.rulesFile.empty': '이 워크스페이스에는 규칙 파일이 없습니다.',
  'workbench.editors.spec.rulesFile.start': '규칙 파일 시작',
  'workbench.editors.spec.rulesFile.reads': '규칙 파일이 유효합니다',
  'workbench.editors.spec.rulesFile.elsewhere': '규칙 파일은 Chrome 및 Edge 브라우저에서 확인됩니다',
  'workbench.editors.spec.rulesFile.tooLong': '규칙 파일이 너무 길어 저장할 수 없습니다. 최대 {max}자입니다.',
  'workbench.editors.spec.rulesFile.saveFailed': '규칙 파일을 저장할 수 없습니다.',
  'workbench.editors.spec.rulesFile.refusal.tooLarge': '텍스트가 규칙 파일에 허용되는 크기를 넘습니다',
  'workbench.editors.spec.rulesFile.refusal.unreadable': '텍스트를 YAML 또는 JSON 형식으로 읽을 수 없습니다',
  'workbench.editors.spec.rulesFile.refusal.notARulesFile': '규칙 파일이 아닙니다: rules 키도 extends 키도 없습니다',
  'workbench.editors.spec.rulesFile.refusal.unknownKey': '"{name}" 키는 규칙 파일의 이 위치에 둘 수 없습니다',
  'workbench.editors.spec.rulesFile.refusal.unknownSet': '"{name}" 이름의 기본 제공 규칙 집합은 없습니다',
  'workbench.editors.spec.rulesFile.refusal.unknownSetUnnamed': '기본 제공 규칙 집합의 이름이 아닙니다',
  'workbench.editors.spec.rulesFile.refusal.ruleName': '"{name}" 이름은 규칙 이름으로 쓸 수 없습니다',
  'workbench.editors.spec.rulesFile.refusal.unknownRule':
    '이 파일이 확장하는 규칙 집합에 "{name}" 이름의 규칙이 없습니다',
  'workbench.editors.spec.rulesFile.refusal.unknownFunction': '"{name}" 함수는 규칙에서 쓸 수 있는 함수가 아닙니다',
  'workbench.editors.spec.rulesFile.refusal.unknownFunctionUnnamed': '이 규칙에는 함수가 지정되어 있지 않습니다',
  'workbench.editors.spec.rulesFile.refusal.evaluatedText': '규칙 파일의 텍스트에는 {mark} 표시를 넣을 수 없습니다',
  'workbench.editors.spec.rulesFile.refusal.fieldAsPath':
    '여기서 field 값은 이름이어야 하며 $ 기호로 시작하는 경로일 수 없습니다',
  'workbench.editors.spec.rulesFile.refusal.given.other': '이 given 경로는 규칙 파일에 쓸 수 없습니다',
  'workbench.editors.spec.rulesFile.refusal.given.noRoot': 'given 경로는 문서 루트인 $ 기호에서 시작해야 합니다',
  'workbench.editors.spec.rulesFile.refusal.given.tooLong': '이 given 경로는 허용되는 길이를 넘습니다',
  'workbench.editors.spec.rulesFile.refusal.given.unknownStep':
    '이 given 경로에 규칙 파일에 쓸 수 없는 단계가 있습니다',
  'workbench.editors.spec.rulesFile.refusal.given.openName':
    '이 given 경로의 따옴표로 묶인 이름이 닫히지 않았거나 백슬래시 또는 줄바꿈을 포함합니다',
  'workbench.editors.spec.rulesFile.refusal.given.unclosed':
    '이 given 경로의 필터가 닫히지 않았거나 경로 끝 뒤에 텍스트가 이어집니다',
  'workbench.editors.spec.rulesFile.refusal.given.call':
    '이 given 경로의 필터가 무언가를 호출합니다. 규칙 파일에서는 허용되지 않습니다',
  'workbench.editors.spec.rulesFile.refusal.given.computedMember':
    '이 given 경로의 필터가 이름이나 인덱스가 아닌 방법으로 멤버에 접근합니다',
  'workbench.editors.spec.rulesFile.refusal.given.refusedName':
    '이 given 경로는 규칙 파일에서 쓸 수 없는 이름을 사용합니다',
  'workbench.editors.spec.rulesFile.refusal.given.unknownWord':
    '이 given 경로의 필터에 규칙 파일이 알지 못하는 단어나 기호가 있습니다',
  'workbench.editors.spec.rulesFile.refusal.given.tooDeep': '이 given 경로의 필터가 너무 깊이 중첩되어 있습니다',
  'workbench.editors.spec.rulesFile.refusal.engine': '규칙 엔진이 이 파일을 거부했습니다',
  'workbench.editors.spec.rulesFile.refusal.unnamed': '규칙 파일에 넣을 수 없는 내용입니다',
  'workbench.editors.spec.outline.rootBadge': 'ROOT',
  'workbench.editors.spec.outline.makeRoot': 'Root 파일로 지정',
  'workbench.editors.spec.outline.groups.servers': 'Servers',
  'workbench.editors.spec.outline.groups.tags': 'Tags',
  'workbench.editors.spec.outline.groups.paths': 'Paths',
  'workbench.editors.spec.outline.groups.components': 'Components',
  'workbench.editors.spec.outline.groups.schemas': 'Schemas',
  'workbench.editors.spec.outline.groups.securitySchemes': 'Security Schemes',
  'workbench.editors.spec.outline.groups.security': 'Security',
  'workbench.editors.spec.outline.groups.package': 'Package',
  'workbench.editors.spec.outline.groups.imports': 'Imports',
  'workbench.editors.spec.outline.groups.services': 'Services',
  'workbench.editors.spec.outline.groups.messages': 'Messages',
  'workbench.editors.spec.outline.groups.enums': 'Enums',
  'workbench.editors.spec.outline.groups.channels': 'Channels',
  'workbench.editors.spec.outline.groups.operations': 'Operations',
  'workbench.editors.spec.outline.groups.query': 'Query',
  'workbench.editors.spec.outline.groups.mutation': 'Mutation',
  'workbench.editors.spec.outline.groups.subscription': 'Subscription',
  'workbench.editors.spec.outline.groups.types': 'Types',
  'workbench.editors.spec.outline.groups.interfaces': 'Interfaces',
  'workbench.editors.spec.outline.groups.unions': 'Unions',
  'workbench.editors.spec.outline.groups.inputs': 'Inputs',
  'workbench.editors.spec.outline.groups.scalars': 'Scalars',
  'workbench.editors.spec.outline.groups.directives': 'Directives',
  'workbench.editors.spec.outline.groups.serverVariables': 'Server Variables',
  'workbench.editors.spec.outline.groups.replies': 'Replies',
  'workbench.editors.spec.outline.groups.replyAddresses': 'Reply Addresses',
  'workbench.editors.spec.outline.groups.parameters': 'Parameters',
  'workbench.editors.spec.outline.groups.correlationIds': 'Correlation IDs',
  'workbench.editors.spec.outline.groups.operationTraits': 'Operation Traits',
  'workbench.editors.spec.outline.groups.messageTraits': 'Message Traits',
  'workbench.editors.spec.outline.groups.externalDocs': 'External Docs',
  'workbench.editors.spec.outline.groups.serverBindings': 'Server Bindings',
  'workbench.editors.spec.outline.groups.channelBindings': 'Channel Bindings',
  'workbench.editors.spec.outline.groups.operationBindings': 'Operation Bindings',
  'workbench.editors.spec.outline.groups.messageBindings': 'Message Bindings',
  'workbench.editors.spec.outline.groups.files': '파일',
  'workbench.editors.spec.outline.streaming.unary': '단항',
  'workbench.editors.spec.outline.streaming.server': '서버 스트리밍',
  'workbench.editors.spec.outline.streaming.client': '클라이언트 스트리밍',
  'workbench.editors.spec.outline.streaming.bidi': '양방향 스트리밍',
  'workbench.editors.spec.outline.action.send': 'Send',
  'workbench.editors.spec.outline.action.receive': 'Receive',
  'workbench.editors.spec.outline.add.server': '서버 추가',
  'workbench.editors.spec.outline.add.tag': '태그 추가',
  'workbench.editors.spec.outline.add.path': '경로 추가',
  'workbench.editors.spec.outline.add.operation': '작업 추가',
  'workbench.editors.spec.outline.add.schema': '스키마 추가',
  'workbench.editors.spec.outline.add.securityScheme': '보안 스킴 추가',
  'workbench.editors.spec.outline.add.securityRequirement': '보안 요구 사항 추가',
  'workbench.editors.spec.outline.add.channel': '채널 추가',
  'workbench.editors.spec.outline.add.message': '메시지 추가',
  'workbench.editors.spec.outline.add.field': '필드 추가',
  'workbench.editors.spec.outline.add.type': '타입 추가',
  'workbench.editors.spec.outline.add.interface': '인터페이스 추가',
  'workbench.editors.spec.outline.add.union': '유니온 추가',
  'workbench.editors.spec.outline.add.enum': '열거형 추가',
  'workbench.editors.spec.outline.add.input': '입력 타입 추가',
  'workbench.editors.spec.outline.add.scalar': '스칼라 추가',
  'workbench.editors.spec.outline.add.directive': '디렉티브 추가',
  'workbench.editors.spec.outline.add.service': '서비스 추가',
  'workbench.editors.spec.outline.add.rpc': 'RPC 추가',
  'workbench.editors.spec.outline.add.serverVariable': '서버 변수 추가',
  'workbench.editors.spec.outline.add.reply': '응답 추가',
  'workbench.editors.spec.outline.add.replyAddress': '응답 주소 추가',
  'workbench.editors.spec.outline.add.parameter': '매개변수 추가',
  'workbench.editors.spec.outline.add.correlationId': '상관 ID 추가',
  'workbench.editors.spec.outline.add.operationTrait': '작업 트레이트 추가',
  'workbench.editors.spec.outline.add.messageTrait': '메시지 트레이트 추가',
  'workbench.editors.spec.outline.add.externalDocs': '외부 문서 추가',
  'workbench.editors.spec.outline.add.serverBinding': '서버 바인딩 추가',
  'workbench.editors.spec.outline.add.channelBinding': '채널 바인딩 추가',
  'workbench.editors.spec.outline.add.operationBinding': '작업 바인딩 추가',
  'workbench.editors.spec.outline.add.messageBinding': '메시지 바인딩 추가',
  'workbench.editors.spec.face.code': '코드',
  'workbench.editors.spec.face.visual': '비주얼',
  'workbench.editors.spec.visual.none': '비주얼은 AsyncAPI 3 문서를 읽습니다.',
  'workbench.editors.spec.visual.behind':
    '이 텍스트는 구문 분석할 수 없습니다. 페이지는 마지막으로 구문 분석된 텍스트의 것입니다.',
  'workbench.editors.spec.visual.add': '추가',
  'workbench.editors.spec.visual.showInCode': '코드에서 보기',
  'workbench.editors.spec.visual.rename': '이름 바꾸기',
  'workbench.editors.spec.visual.delete': '삭제',
  'workbench.editors.spec.visual.deleteTitle': '{name} 항목을 삭제할까요?',
  'workbench.editors.spec.visual.deleteUsedBy': '{names}에 있는 이 부분에 대한 참조는 쓰인 그대로 남습니다.',
  'workbench.editors.spec.visual.removeMember': '{value} 제거',
  'workbench.editors.spec.visual.more.kinds': '다른 종류',
  'workbench.editors.spec.visual.more.kindsNote': '이 텍스트에 없음',
  'workbench.editors.spec.visual.more.fields': '다른 필드',
  'workbench.editors.spec.visual.more.fieldsNote': '이 부분이 더 말할 수 있지만 아직 말하지 않은 것입니다.',
  'workbench.editors.spec.visual.lack.servers': '애플리케이션에 닿는 곳: 호스트와 그 프로토콜입니다.',
  'workbench.editors.spec.visual.lack.channels': '메시지가 오가는 주소입니다.',
  'workbench.editors.spec.visual.lack.operations': '애플리케이션이 채널에서 보내거나 받는 것입니다.',
  'workbench.editors.spec.visual.lack.components.schemas': '페이로드와 헤더가 참조하는 데이터 형태입니다.',
  'workbench.editors.spec.visual.lack.components.messages': '한 번 작성해 두고, 이를 싣는 채널에서 쓰는 메시지입니다.',
  'workbench.editors.spec.visual.lack.components.securitySchemes':
    '클라이언트가 서버에 자신이 누구인지 증명하는 방법입니다.',
  'workbench.editors.spec.visual.lack.components.servers': '한 번 작성해 두고 참조로 쓰는 서버입니다.',
  'workbench.editors.spec.visual.lack.components.serverVariables': '호스트에서 바뀌는 부분과 허용되는 값입니다.',
  'workbench.editors.spec.visual.lack.components.channels': '한 번 작성해 두고 참조로 쓰는 채널입니다.',
  'workbench.editors.spec.visual.lack.components.operations': '한 번 작성해 두고 참조로 쓰는 작업입니다.',
  'workbench.editors.spec.visual.lack.components.replies': '응답이 돌아오는 곳과 그 메시지입니다.',
  'workbench.editors.spec.visual.lack.components.replyAddresses': '메시지의 어디에서 응답 주소를 읽는지입니다.',
  'workbench.editors.spec.visual.lack.components.parameters': '채널 주소에서 바뀌는 부분입니다.',
  'workbench.editors.spec.visual.lack.components.correlationIds':
    '메시지의 어디에서 응답과 질문을 잇는 ID를 읽는지입니다.',
  'workbench.editors.spec.visual.lack.components.operationTraits': '여러 작업이 함께 쓰는 필드입니다.',
  'workbench.editors.spec.visual.lack.components.messageTraits': '여러 메시지가 함께 쓰는 필드입니다.',
  'workbench.editors.spec.visual.lack.components.tags': '설명이 붙은 태그로, 이름으로 씁니다.',
  'workbench.editors.spec.visual.lack.components.externalDocs': '문서 밖에 있는 문서 자료로 가는 링크입니다.',
  'workbench.editors.spec.visual.lack.components.serverBindings': '서버가 프로토콜에 대해 정하는 것입니다.',
  'workbench.editors.spec.visual.lack.components.channelBindings': '채널이 프로토콜에 대해 정하는 것입니다.',
  'workbench.editors.spec.visual.lack.components.operationBindings': '작업이 프로토콜에 대해 정하는 것입니다.',
  'workbench.editors.spec.visual.lack.components.messageBindings': '메시지가 프로토콜에 대해 정하는 것입니다.',
  'workbench.editors.spec.preview.empty': '사양을 열면 커서가 있는 부분을 여기에서 읽을 수 있습니다.',
  'workbench.editors.spec.preview.unread': '이 텍스트는 구문 분석할 수 없어 읽을 부분이 없습니다.',
  'workbench.editors.spec.preview.button': '미리보기',
  'workbench.editors.spec.preview.behind':
    '이 텍스트는 구문 분석할 수 없습니다. 카드는 마지막으로 구문 분석된 텍스트의 것입니다.',
  'workbench.editors.spec.preview.external': '다른 파일에 대한 참조는 적힌 그대로 표시되며 읽지 않습니다.',
  'workbench.editors.spec.preview.required': '필수',
  'workbench.editors.spec.preview.heading.cookies': 'Cookies',
  'workbench.editors.spec.preview.heading.responses': '응답',
  'workbench.editors.spec.preview.heading.variables': '변수',
  'workbench.editors.spec.preview.heading.usedBy': '사용하는 곳',
  'workbench.editors.spec.preview.usedByNone': '이를 참조하는 것이 없습니다.',
  'workbench.editors.spec.preview.heading.payload': '페이로드',
  'workbench.editors.spec.preview.heading.example': '예시',
  'workbench.editors.spec.preview.heading.reply': '응답',
  'workbench.editors.spec.preview.note.everyServer': '문서의 모든 서버에 해당합니다.',
  'workbench.editors.spec.preview.note.everyMessage': '나열된 메시지가 없으므로 채널의 모든 메시지가 적용됩니다.',
  'workbench.editors.spec.preview.note.madeFromSchema': '스키마에서 생성되었습니다.',
  'workbench.editors.spec.generate.button': '컬렉션 생성',
  'workbench.editors.spec.generate.collectionsButton': '컬렉션',
  'workbench.editors.spec.generate.popoverTitle': '생성된 컬렉션',
  'workbench.editors.spec.generate.modalTitle': '컬렉션 생성',
  'workbench.editors.spec.generate.namePlaceholder': '컬렉션 이름',
  'workbench.editors.spec.generate.nameRequired': '컬렉션에는 이름이 필요합니다',
  'workbench.editors.spec.generate.dirtyHint':
    '저장하지 않은 편집기 변경은 포함되지 않습니다. 생성은 마지막으로 저장한 문서를 사용합니다.',
  'workbench.editors.spec.generate.parseFailed': '이 사양은 파싱되지 않습니다',
  'workbench.editors.spec.generate.requestsCount': ({ count }, locale) =>
    plural(locale, Number(count), { other: '요청 {count}개' }),
  'workbench.editors.spec.generate.foldersCount': ({ count }, locale) =>
    plural(locale, Number(count), { other: '폴더 {count}개' }),
  'workbench.editors.spec.generate.variablesCount': ({ count }, locale) =>
    plural(locale, Number(count), { other: '컬렉션 변수 {count}개' }),
  'workbench.editors.spec.generate.action': '생성',
  'workbench.editors.spec.generate.success': '"{name}" 생성됨: {summary}',
  'workbench.editors.spec.generate.failed': '컬렉션을 만들 수 없습니다.',
  'workbench.editors.spec.generate.linkFailed':
    '컬렉션은 생성되었지만 사양 연결을 기록하지 못했습니다. 이 목록에는 나타나지 않습니다.',
  'workbench.editors.spec.generate.field.name': '이름',
  'workbench.editors.spec.generate.field.requestNames': '요청 이름',
  'workbench.editors.spec.generate.field.requestNamesHelp':
    '요약을 사용합니다. 작업에 요약이 없으면 ID, 그다음 메서드와 경로를 사용합니다.',
  'workbench.editors.spec.generate.field.folders': '폴더',
  'workbench.editors.spec.generate.field.foldersHelp': '태그마다 폴더 하나, 경로의 각 단계마다 폴더 하나, 또는 없음.',
  'workbench.editors.spec.generate.field.optionalParameters': '선택적 매개변수',
  'workbench.editors.spec.generate.field.optionalParametersHelp': '각 요청에서 꺼짐 또는 켜짐.',
  'workbench.editors.spec.generate.field.deprecatedOperations': '사용 중단된 작업',
  'workbench.editors.spec.generate.field.deprecatedOperationsHelp': '포함하고 표시하거나 제외합니다.',
  'workbench.editors.spec.generate.field.authorizationHelp': '컬렉션에 두고 상속하거나 모든 요청에 기록합니다.',
  'workbench.editors.spec.generate.option.summary': '요약',
  'workbench.editors.spec.generate.option.path': '경로',
  'workbench.editors.spec.generate.option.none': '없음',
  'workbench.editors.spec.generate.option.off': '꺼짐',
  'workbench.editors.spec.generate.option.on': '켜짐',
  'workbench.editors.spec.generate.option.included': '포함',
  'workbench.editors.spec.generate.option.leftOut': '제외',
  'workbench.editors.spec.generate.option.inherited': '상속',
  'workbench.editors.spec.generate.option.eachRequest': '각 요청',
  'workbench.editors.spec.generate.more': '더 보기',
  'workbench.editors.spec.generate.treeCaption': '생성되는 항목',
  'workbench.editors.spec.generateProto.blurb':
    '이 사양에서 컬렉션을 생성합니다. 서비스 메서드는 예시 메시지가 미리 채워진 gRPC 요청이 되며, 서비스마다 폴더 하나로 묶입니다. 컬렉션은 이 사양에 연결된 채로 유지됩니다.',
  'workbench.editors.spec.generateProto.requestsCount': ({ count }, locale) =>
    plural(locale, Number(count), { other: 'gRPC 요청 {count}개' }),
  'workbench.editors.spec.generateProto.empty': '문서에 생성할 서비스 메서드가 선언되어 있지 않습니다.',
  'workbench.editors.spec.generateProto.partial': '일부만 생성되었습니다. {created}개 생성, {failed}개 실패.',
  'workbench.editors.spec.generateWs.blurb':
    '이 사양에서 컬렉션을 생성합니다. 작업은 문서의 ws/wss 서버를 대상으로 하는 WebSocket 요청 또는 mqtt 서버를 대상으로 하는 MQTT 요청이 되며, 채널 스키마에서 예시 메시지가 미리 채워집니다. 컬렉션은 이 사양에 연결된 채로 유지됩니다.',
  'workbench.editors.spec.generateWs.requestsCount': ({ count }, locale) =>
    plural(locale, Number(count), { other: 'WebSocket 요청 {count}개' }),
  'workbench.editors.spec.generateWs.mqttRequestsCount': ({ count }, locale) =>
    plural(locale, Number(count), { other: 'MQTT 요청 {count}개' }),
  'workbench.editors.spec.generateWs.empty': '문서에 생성할 작업이 선언되어 있지 않습니다.',
  'workbench.editors.spec.generateWs.noServer': '문서에 연결할 ws, wss 또는 mqtt 서버가 선언되어 있지 않습니다.',
  'workbench.editors.spec.generateWs.partial': '일부만 생성되었습니다. {created}개 생성, {failed}개 실패.',
  'workbench.editors.spec.generateWs.skippedUnknownChannel': ({ count, operations }, locale) =>
    `${plural(locale, Number(count), {
      other: '작업 {count}개 제외됨',
    })} (${operations}). 문서에 해당 채널이 없습니다.`,
  'workbench.editors.spec.generateGraphql.blurb':
    '이 스키마에서 컬렉션을 생성합니다. Query 및 Mutation 루트 필드는 문서와 예시 변수가 미리 채워진 GraphQL 요청이 되며, 둘 다 있으면 루트 유형마다 폴더 하나로 묶입니다. subscription 필드는 제외됩니다. 컬렉션은 이 사양에 연결된 채로 유지됩니다.',
  'workbench.editors.spec.generateGraphql.requestsCount': ({ count }, locale) =>
    plural(locale, Number(count), { other: 'GraphQL 요청 {count}개' }),
  'workbench.editors.spec.generateGraphql.empty': '스키마에 생성할 Query 또는 Mutation 필드가 선언되어 있지 않습니다.',
  'workbench.editors.spec.generateGraphql.partial': '일부만 생성되었습니다. {created}개 생성, {failed}개 실패.',
  'workbench.editors.spec.generateGraphql.urlPlaceholder': 'https://api.openheaders.com/graphql',
  'workbench.editors.spec.generateGraphql.urlHint':
    '생성된 모든 요청이 이 엔드포인트를 대상으로 합니다. 비워 두면 URL 주소를 나중에 채울 수 있습니다.',
  'workbench.editors.spec.generateGraphql.subscriptionsSkipped': ({ count, fields }, locale) =>
    `${plural(locale, Number(count), {
      other: 'subscription 필드 {count}개 제외됨',
    })} (${fields}). 구독은 지원되지 않습니다.`,
  'workbench.editors.spec.generateGraphql.problem': '스키마 문제: {message}',
  'workbench.editors.spec.update.button': '업데이트',
  'workbench.editors.spec.update.protoUnavailable':
    'Protobuf 사양에서 업데이트하는 기능은 아직 없습니다. 변경 사항을 반영하려면 새 컬렉션을 생성하세요.',
  'workbench.editors.spec.update.graphqlUnavailable':
    'GraphQL 스키마에서 업데이트하는 기능은 아직 없습니다. 변경 사항을 반영하려면 새 컬렉션을 생성하세요.',
  'workbench.editors.spec.update.inSyncBadge': '저장된 문서와 동기화됨',
  'workbench.editors.spec.update.driftedBadge': '마지막 업데이트 이후 사양이 변경되었습니다',
  'workbench.editors.spec.update.modalTitle': '컬렉션 업데이트',
  'workbench.editors.spec.update.blurb':
    '저장된 문서와 "{name}" 사이의 차이를 검토한 다음 선택한 업데이트를 적용하세요. 선택하지 않은 행은 그대로 둡니다.',
  'workbench.editors.spec.update.dirtyHint':
    '저장하지 않은 편집기 변경은 포함되지 않습니다. 업데이트는 마지막으로 저장한 문서를 사용합니다.',
  'workbench.editors.spec.update.parseFailed': '이 사양은 파싱되지 않습니다',
  'workbench.editors.spec.update.inSync':
    '요청 수준의 차이가 없습니다. 적용하면 컬렉션이 저장된 문서와 동기화된 것으로 표시됩니다.',
  'workbench.editors.spec.update.groupAdded': '추가됨 ({count})',
  'workbench.editors.spec.update.groupChanged': '변경됨 ({count})',
  'workbench.editors.spec.update.groupRemoved': '사양에서 제거됨 ({count})',
  'workbench.editors.spec.update.removeHint': '선택하지 않은 요청은 컬렉션에 남습니다.',
  'workbench.editors.spec.update.groupCollection': '컬렉션',
  'workbench.editors.spec.update.variablesRow': '컬렉션 변수',
  'workbench.editors.spec.update.authRow': '컬렉션 인증',
  'workbench.editors.spec.update.field.name': '이름',
  'workbench.editors.spec.update.field.description': '설명',
  'workbench.editors.spec.update.field.url': 'URL',
  'workbench.editors.spec.update.field.headers': '헤더',
  'workbench.editors.spec.update.field.params': '매개변수',
  'workbench.editors.spec.update.field.pathParams': '경로 매개변수',
  'workbench.editors.spec.update.field.auth': 'auth',
  'workbench.editors.spec.update.field.body': '본문',
  'workbench.editors.spec.update.action': ({ count }, locale) =>
    plural(locale, Number(count), { other: '업데이트 {count}개 적용' }),
  'workbench.editors.spec.update.markInSync': '동기화됨으로 표시',
  'workbench.editors.spec.update.hashNote':
    '적용하면 이 문서 버전이 컬렉션 연결에 기록되므로, 행을 선택하지 않았더라도 연결은 동기화된 것으로 읽힙니다.',
  'workbench.editors.spec.update.success': '"{name}" 업데이트됨: {count}개 적용',
  'workbench.editors.spec.update.partial':
    '{applied}개 적용, {failed}개 실패. 컬렉션이 부분적으로만 업데이트되었을 수 있습니다.',
  'workbench.editors.spec.update.failed': '컬렉션을 업데이트할 수 없습니다.',
} as const satisfies Catalog;
