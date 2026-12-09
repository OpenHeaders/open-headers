/**
 * Workbench Docs panel — the Overview pages of API Requests and of
 * Workflows — Korean. Mirrors
 * `catalogs/en/workbench-docs-overviews.ts` key for key. The names a
 * sentence quotes ({view}, {section}, {send} …) are handed in from the
 * keys the app itself draws them with; the other words are this
 * catalog's own (collection, step, capture, run, schedule).
 */

import type { Catalog } from '../../types';

export const workbenchDocsOverviews = {
  // ── Both Overview pages ─────────────────────────────────────────────
  'workbench.docs.body.overview.more': '이 영역의 페이지가 더 추가될 예정입니다.',

  // ── API Requests: Overview ──────────────────────────────────────────
  'workbench.docs.body.apiRequests.intro':
    '{view} 영역에서는 요청을 직접 만들어 보냅니다. 요청은 워크스페이스의 컬렉션과 폴더에 저장됩니다. 요청은 다음 ' +
    '종류 중 하나입니다:',
  'workbench.docs.body.apiRequests.sidebarTitle': '사이드바의 요청',
  'workbench.docs.body.apiRequests.sidebar1':
    '{view} 보기는 “{section}” 아래에 컬렉션을 나열합니다. 컬렉션에는 폴더와 요청이 들어 있고, 요청은 각자의 탭에서 ' +
    '열립니다.',
  'workbench.docs.body.apiRequests.sidebar2':
    '섹션의 + 버튼에서 “{newCollection}”, “{newRequest}”, “{importDoor}” 항목을 고를 수 있습니다.',
  'workbench.docs.body.apiRequests.sidebar3': '같은 보기에는 “{specs}”, “{mocks}”, “{packages}” 섹션도 있습니다.',
  'workbench.docs.body.apiRequests.editor1':
    'HTTP 요청은 편집기의 탭에서 설정합니다. “{send}” 버튼으로 보내면 응답이 같은 탭에 표시됩니다.',
  'workbench.docs.body.apiRequests.canTitle': '요청으로 할 수 있는 일',
  'workbench.docs.body.apiRequests.canVariables':
    ': URL 주소, 매개변수, 헤더, 인증 필드, 본문의 참조는 요청을 보낼 때 해석됩니다.',
  'workbench.docs.body.apiRequests.canScripts': ': 요청을 보내기 전에 스크립트 하나가, 응답 후에 또 하나가 실행됩니다.',
  'workbench.docs.body.apiRequests.canWorkflow': ': HTTP 요청과 GraphQL 요청은 워크플로의 단계가 될 수 있습니다.',

  // ── Workflows: Overview ─────────────────────────────────────────────
  'workbench.docs.body.workflows.intro':
    '워크플로는 저장된 요청을 단계로 연결합니다. 단계는 받은 응답에서 값을 캡처할 수 있고, 이후 단계가 그 값을 읽을 ' +
    '수 있습니다. 라이브 변수로 노출한 캡처는 변수를 받는 모든 곳에서 쓸 수 있습니다.',
  'workbench.docs.body.workflows.sidebarTitle': '사이드바의 워크플로',
  'workbench.docs.body.workflows.sidebar1':
    '{view} 보기는 워크플로를 나열하고, 그 + 버튼으로 새 워크플로를 시작합니다. {requests} 보기에서는 컬렉션이나 ' +
    '폴더의 “{createWorkflow}” 항목으로, 고른 요청마다 단계 하나씩인 워크플로를 만듭니다.',
  'workbench.docs.body.workflows.sidebar2':
    '워크플로는 탭에서 열립니다. 단계는 그래프로 그려지고, 패널은 선택한 단계를, 선택한 단계가 없으면 워크플로 ' +
    '전체를 보여 줍니다.',
  'workbench.docs.body.workflows.steps1':
    '단계는 저장된 요청 하나를 보냅니다 (HTTP 또는 GraphQL). 단계마다 고유한 설정이 있습니다:',
  'workbench.docs.body.workflows.stepsSession':
    '단계는 MQTT 연결에서도 동작할 수 있습니다. “{listen}” 단계는 연결을 열어 실행이 끝날 때까지 유지하고, “{send}” ' +
    '단계는 저장된 메시지를 발행하며, “{wait}” 단계는 메시지를 기다립니다.',
  'workbench.docs.body.workflows.stepsReads': ': 이후 단계가 캡처를 읽는 방법과 캡처가 라이브 변수가 되는 방법.',
  'workbench.docs.body.workflows.runs1':
    '워크플로 탭 위쪽의 “{run}” 버튼은 저장된 워크플로를 활성 환경에서 실행합니다. 그 옆의 일정은 워크플로를 ' +
    '자동으로 다시 실행합니다: “{interval}”, 또는 단계가 캡처한 만료 시점 전. “{manual}” 일정에서는 모든 실행을 직접 ' +
    '시작합니다.',
  'workbench.docs.body.workflows.runs2': '실행이 실패하면 아무것도 게시되지 않고 마지막 정상 값이 유지됩니다.',
  'workbench.docs.body.workflows.runs3': '워크플로의 패널과 “{status}” 창에서 실행 결과를 볼 수 있습니다:',
} as const satisfies Catalog;
