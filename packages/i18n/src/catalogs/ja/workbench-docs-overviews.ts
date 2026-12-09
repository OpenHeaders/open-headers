/**
 * Workbench Docs panel — the Overview pages of API Requests and of
 * Workflows — Japanese. Mirrors
 * `catalogs/en/workbench-docs-overviews.ts` key for key. The names a
 * sentence quotes ({view}, {section}, {send} …) are handed in from the
 * keys the app itself draws them with; the other words are this
 * catalog's own (collection, step, capture, run, schedule).
 */

import type { Catalog } from '../../types';

export const workbenchDocsOverviews = {
  // ── Both Overview pages ─────────────────────────────────────────────
  'workbench.docs.body.overview.more': 'この領域のページは今後追加されます。',

  // ── API Requests: Overview ──────────────────────────────────────────
  'workbench.docs.body.apiRequests.intro':
    '{view} ' +
    'は、リクエストを自分で作成して送信する場所です。リクエストはワークスペース内のコレクションとフォルダーに保存され' +
    'ます。リクエストは次のいずれかの種類です：',
  'workbench.docs.body.apiRequests.sidebarTitle': 'サイドバーのリクエスト',
  'workbench.docs.body.apiRequests.sidebar1':
    '{view} ' +
    'ビューは、「{section}」の下にコレクションを一覧表示します。コレクションにはフォルダーとリクエストが入り、リクエ' +
    'ストはそれぞれ専用のタブで開きます。',
  'workbench.docs.body.apiRequests.sidebar2':
    'セクションの + から、「{newCollection}」「{newRequest}」「{importDoor}」を選べます。',
  'workbench.docs.body.apiRequests.sidebar3': '同じビューには「{specs}」「{mocks}」「{packages}」もあります。',
  'workbench.docs.body.apiRequests.editor1':
    'HTTP リクエストはエディターの各タブで設定します。「{send}」で送信すると、レスポンスが同じタブに表示されます。',
  'workbench.docs.body.apiRequests.canTitle': 'リクエストでできること',
  'workbench.docs.body.apiRequests.canVariables':
    '：URL、パラメーター、ヘッダー、認証フィールド、ボディ内の参照は、リクエストの送信時に解決されます。',
  'workbench.docs.body.apiRequests.canScripts':
    '：リクエストの送信前に 1 つ、レスポンスの後にもう 1 つスクリプトが実行されます。',
  'workbench.docs.body.apiRequests.canWorkflow':
    '：HTTP リクエストと GraphQL リクエストはワークフローのステップにできます。',

  // ── Workflows: Overview ─────────────────────────────────────────────
  'workbench.docs.body.workflows.intro':
    'ワークフローは保存済みリクエストをステップとして連結します。ステップは受け取ったレスポンスから値をキャプチャでき' +
    '、後のステップがその値を読み取れます。ライブ変数として公開したキャプチャは、変数を受け付けるあらゆる場所で使えま' +
    'す。',
  'workbench.docs.body.workflows.sidebarTitle': 'サイドバーのワークフロー',
  'workbench.docs.body.workflows.sidebar1':
    '{view} ビューはワークフローを一覧表示し、その + で新しいワークフローを作成します。{requests} ' +
    'では、コレクションまたはフォルダーの「{createWorkflow}」で、選んだリクエストからワークフローを作成できます。リク' +
    'エストごとに 1 ステップになります。',
  'workbench.docs.body.workflows.sidebar2':
    'ワークフローはタブで開きます。ステップはグラフとして描かれ、パネルには選択したステップが、何も選択していない間は' +
    'ワークフロー全体が表示されます。',
  'workbench.docs.body.workflows.steps1':
    'ステップは保存済みリクエスト（HTTP または GraphQL）を 1 つ送信します。各ステップには独自の設定があります：',
  'workbench.docs.body.workflows.stepsSession':
    'ステップは MQTT ' +
    '接続に対しても動作できます。「{listen}」ステップは接続を開いて実行が終わるまで保ち、「{send}」ステップは保存済み' +
    'メッセージをパブリッシュし、「{wait}」ステップはメッセージを待ちます。',
  'workbench.docs.body.workflows.stepsReads':
    '：後のステップがキャプチャを読み取る方法と、キャプチャがライブ変数になる仕組み。',
  'workbench.docs.body.workflows.runs1':
    'ワークフローのタブ上部にある「{run}」は、保存済みのワークフローをアクティブな環境で実行します。その横のスケジュ' +
    'ールは、操作なしでワークフローを再実行します：「{interval}」、またはステップがキャプチャした期限の前。「{manual}' +
    '」では、すべての実行を自分で行います。',
  'workbench.docs.body.workflows.runs2': '実行が失敗した場合は何も公開されず、最後の正常な値が保持されます。',
  'workbench.docs.body.workflows.runs3': 'ワークフローのパネルと「{status}」ウィンドウで、実行の結果を確認できます：',
} as const satisfies Catalog;
