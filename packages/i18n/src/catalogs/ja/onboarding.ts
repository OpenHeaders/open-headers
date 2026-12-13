/**
 * Onboarding namespace — Japanese. Mirrors `catalogs/en/onboarding.ts` key for
 * key; see that file for the namespace rules and what stays literal.
 * Addresses the reader as the ja catalog does (polite); tool names, Send,
 * Enabled and the workflow's verbs are quoted from their own namespaces.
 */

import type { Catalog } from '../../types';

export const onboarding = {
  // ── Page ───────────────────────────────────────────────────────────
  'onboarding.title': 'Open Headers を始める',
  'onboarding.next': '次へ',
  'onboarding.stepCount': 'ステップ {current} / {total}',

  // ── Rail ───────────────────────────────────────────────────────────
  'onboarding.rail.heading': 'はじめに',
  'onboarding.rail.lead': '短い 4 つのステップです。どこでやめてもかまいません。',
  'onboarding.rail.pin': 'ツールバーに固定',
  'onboarding.rail.allow': 'ウェブサイトで許可',
  'onboarding.rail.workspace': 'ワークスペース',
  'onboarding.rail.skip': 'ワークスペースへ進む',
  'onboarding.rail.migrateAsk': 'Postman、Insomnia、Bruno から移行しますか？',

  // ── Step 1: pin ────────────────────────────────────────────────────
  'onboarding.pin.title': 'Open Headers をワンクリックで',
  'onboarding.pin.text': 'ツールバーのボタンはワークスペースを開き、今いるページで動いているものを表示します。',
  'onboarding.pin.step1': 'アドレスバーの横にあるパズルのピース、拡張機能メニューを開きます。',
  'onboarding.pin.step2': 'Open Headers の横のピンを押します。',
  'onboarding.pin.pinned': 'ツールバーに固定済み',
  'onboarding.pin.notPinned': 'まだ固定されていません',
  'onboarding.pin.menuTitle': '拡張機能',
  'onboarding.pin.menuManage': '拡張機能を管理',
  'onboarding.pin.edge.menuManage': '拡張機能を管理',
  'onboarding.pin.firefox.step2': 'Open Headers の横にある 3 つの点を押します。',
  'onboarding.pin.firefox.step3': '「ツールバーにピン留め」を選びます。',
  'onboarding.pin.firefox.menuPin': 'ツールバーにピン留め',
  'onboarding.pin.firefox.menuManageOne': '拡張機能を管理',

  // ── Step 1 in Safari: allow it on websites ─────────────────────────
  'onboarding.allow.title': 'Open Headers をサイトで使えるようにする',
  'onboarding.allow.text':
    'Safari は、機能拡張がサイトを読み取ったり変更したりする前に確認します。許可するまで、そのサイトではルールは動作しません。',
  'onboarding.allow.step1': 'メニューバーで「Safari」、「設定」、「機能拡張」の順に選び、Open Headers を選びます。',
  'onboarding.allow.step2': '「すべてのウェブサイトで常に許可」を押して、確認します。',
  'onboarding.allow.allowed': 'すべてのウェブサイトで許可済み',
  'onboarding.allow.notAllowed': 'まだ許可されていません',
  'onboarding.allow.windowTitle': '機能拡張',
  'onboarding.allow.editWebsites': 'ウェブサイトを編集…',
  'onboarding.allow.alwaysAllow': 'すべてのウェブサイトで常に許可…',

  // ── Step 2: Browser Interceptor ────────────────────────────────────
  'onboarding.rules.title': 'ルールはページが送受信する内容を変更します',
  'onboarding.rules.text': 'DevTools パネルはタブのすべてのリクエストを一覧し、ルールが変更したものに印を付けます。',
  'onboarding.rules.before': '変更前',
  'onboarding.rules.turnOn': 'ルールをオンにする',
  'onboarding.rules.turnOnFact': 'このページが送るすべてのリクエストに付きます',
  'onboarding.rules.after': '変更後',
  'onboarding.rules.afterFact': 'アクセスできるようになりました',
  'onboarding.rules.ruleName': 'API 用の Authorization',
  'onboarding.rules.addReplace': '追加 / 置換',
  'onboarding.rules.urlPattern': 'URL Pattern',
  'onboarding.rules.create': '最初のルールを作成',

  // ── Step 2, follow-up: Inspect this tab ────────────────────────────
  'onboarding.inspect.title': 'タブのすべてのリクエストをライブで見る',
  'onboarding.inspect.text':
    '「このタブを検査」は Open Headers の DevTools パネルを専用のウィンドウで開きます。同じパネルはブラウザーの DevTools 内のタブでもあります。',
  'onboarding.inspect.textInBrowser':
    'Open Headers の DevTools パネルは、ブラウザーの開発者ツール内のタブです。「このタブを検査」で開き方を確認できます。',
  'onboarding.inspect.where': 'ポップアップで、見たいページ上で',
  'onboarding.inspect.footprint': '1 ルール | 1 ヘッダー変更',

  // ── Step 3: API Requests ───────────────────────────────────────────
  'onboarding.requests.title': '自分のリクエストを作成して送信',
  'onboarding.requests.text':
    'HTTP、SSE、GraphQL、gRPC、WebSocket、Socket.IO、MQTT のリクエストをコレクションに保存します。',
  'onboarding.requests.httpLabel': '送信した HTTP リクエスト',
  'onboarding.requests.mqttLabel': 'ライブの MQTT セッション',
  'onboarding.requests.create': '最初のリクエストを作成',

  // ── Step 3, follow-up: Workflows ───────────────────────────────────
  'onboarding.workflows.title': 'リクエストをワークフローにつなぐ',
  'onboarding.workflows.text':
    'ワークフローは保存したリクエストをステップとして、HTTP と MQTT を合わせて、手動またはスケジュールで実行します。キャプチャした値はルールが送信できます。',
  'onboarding.workflows.name': 'トークンを最新に保つ',
  'onboarding.workflows.authorize': '認可',
  'onboarding.workflows.exchangeCode': 'コードを交換',
  'onboarding.workflows.signInEvents': 'サインインイベント',
  'onboarding.workflows.captures': 'キャプチャ',

  // ── Step 4: the workspace ──────────────────────────────────────────
  'onboarding.workspace.title': 'すべてはワークスペースにあります',
  'onboarding.workspace.text':
    'すべてが入った専用のタブです。ツールバーのボタンで開きます。すでに開いている場合はそこに切り替えます。',

  // ── The sample the sketches draw ───────────────────────────────────
  'onboarding.sample.collection': 'Orders API',
  'onboarding.sample.login': 'ログイン',
  'onboarding.sample.profile': 'プロフィールを取得',
  'onboarding.sample.orders': '注文を一覧',
} as const satisfies Catalog;
