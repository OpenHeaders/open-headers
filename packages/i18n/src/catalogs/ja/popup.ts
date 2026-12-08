/**
 * Popup namespace — Japanese. Mirrors `catalogs/en/popup.ts` key for
 * key; see that file for the namespace rules and English boundary.
 * Extends the ja register contract (`ja/shared.ts`). Mints: 一致した
 * リクエスト = matched request; 発火 = fire; evidence chips 遮蔽 =
 * shadowed (遮蔽検出 = shadow detection) / 確認済み = confirmed / 間接
 * = fallback / サイレント = silent / 一致 = matched; delivery chips:
 * live raw / キャッシュ / raw sw; 配信 = delivery (column); 証拠 =
 * evidence; ツアーガイド = tour guide; バッジ = badge; 調停 =
 * arbitration; 関連ドメイン = related domain; コレクション carried;
 * デスクトップ = Desktop tag; 空のルール = blank rule; オーバーフロー
 * メニュー = overflow menu; exclude chip prefix = 除外. Rule-type
 * option labels translate (product vocabulary); resource-type parity
 * labels stay literal in the components. Browser-menu mocks quote the
 * browsers' own ja UI（Chrome 開発者/デベロッパーツール、Safari 設定/
 * Web 開発者向けの機能を表示）; the status-popover subsystem names
 * (Sync, Rules, …) ride verbatim raw.
 */

import { plural } from '../../runtime';
import type { Catalog } from '../../types';

export const popup = {
  // ── Header ─────────────────────────────────────────────────────────
  'popup.header.switchFailed': '表示を切り替えられませんでした',
  'popup.header.switchToSidePanel': 'サイドパネルに切り替え（閲覧中も開いたままになります）',
  'popup.header.switchToPopup': 'ポップアップモードに切り替え（ツールバーのクリック）',
  'popup.header.rulesResumed': 'ルールの実行を再開しました',
  'popup.header.rulesPaused': 'ルールの実行を一時停止しました',
  'popup.header.resumeRules': 'ルールの実行を再開',
  'popup.header.pauseRules': 'すべてのルールを一時停止（各ルールの個別設定は保持されます）',
  'popup.header.openSettings': '設定を開く',
  'popup.header.notifications': '通知',
  'popup.header.openNotifications': '通知を開く',
  'popup.header.activeWorkspace': 'アクティブなワークスペース：{name}',

  // ── Shared status vocabulary ───────────────────────────────────────
  'popup.status.active': '有効',
  'popup.status.paused': '一時停止中',

  // ── Home ───────────────────────────────────────────────────────────
  'popup.home.openWorkspace': 'ワークスペースを開く',
  'popup.home.openWorkspaceHint': '開いている場合はそのタブに切り替えます',
  'popup.home.open': '開く',
  'popup.home.noRules': 'ルールはまだありません',
  'popup.home.rulesOnTab': ({ rules, applying }, locale) =>
    `${plural(locale, Number(rules), { other: '{count} 件のルール' })} · ${plural(locale, Number(applying), { other: '{count} 件がこのタブに適用' })}`,
  'popup.home.requestsFact': ({ requests, collections }, locale) =>
    `${plural(locale, Number(requests), { other: '{count} 件のリクエスト' })} · ${plural(locale, Number(collections), { other: '{count} 個のコレクション' })}`,
  'popup.home.workflowsFact': ({ count }, locale) =>
    plural(locale, Number(count), { other: '{count} 件のワークフロー' }),
  'popup.home.noWorkflows': 'ワークフローはまだありません',
  'popup.home.devtoolsFact': 'このタブのすべてのリクエストをライブで表示',
  'popup.home.devtoolsInBrowserFact': 'ルールとリクエストをブラウザーの DevTools 内で表示',
  'popup.home.inspect': 'このタブを検査',
  'popup.home.inspectUnavailable': 'このページは検査できません。',
  'popup.home.inspectAsk.body':
    'デバッグモードがオンの場合、ウィンドウにはレスポンスボディとコンソールも表示され、ブラウザーはこのバナーをすべてのタブに表示します。',
  'popup.home.inspectAsk.turnOn': 'オンにして検査',
  'popup.home.inspectAsk.without': 'オフのまま検査',
  'popup.home.inspectShort': '検査',

  // ── Footer ─────────────────────────────────────────────────────────
  'popup.footer.tagline': 'あるべき姿で',
  'popup.footer.keyboardShortcuts': 'キーボードショートカット',
  'popup.footer.systemStatus': 'システム',

  // ── Desktop watch privacy indicator ────────────────────────────────
  'popup.desktopWatch.label': 'デスクトップが閲覧中',
  'popup.desktopWatch.tooltip':
    'Open Headers デスクトップアプリが現在、トラフィックパネルでこのブラウザーを閲覧しています。クリックすると設定が開きます。「デスクトップアプリにこのブラウザーの閲覧を許可」がオフスイッチです。',
  'popup.desktopWatch.aria': 'デスクトップアプリがこのブラウザーを閲覧中。設定を開く',

  // ── Condition vocabulary (rule condition field labels) ─────────────
  'popup.conditions.short.urlFilter': 'URL',
  'popup.conditions.short.urlRegex': '正規表現',
  'popup.conditions.short.requestDomains': 'ドメイン',
  'popup.conditions.short.excludeRequestDomains': '除外ドメイン',
  'popup.conditions.short.initiatorDomains': '発信元',
  'popup.conditions.short.excludeInitiatorDomains': '除外発信元',
  'popup.conditions.short.requestMethods': 'メソッド',
  'popup.conditions.short.excludeRequestMethods': '除外メソッド',
  'popup.conditions.short.resourceTypes': 'リソース',
  'popup.conditions.short.excludeResourceTypes': '除外リソース',
  'popup.conditions.short.domainType': 'ドメイン種別',
  'popup.conditions.short.responseHeader': 'レスポンスヘッダー',
  'popup.conditions.short.excludeResponseHeader': '除外レスポンスヘッダー',

  // ── Add Rule palette ───────────────────────────────────────────────
  'popup.palette.blankRule': '空のルール',
  'popup.palette.searchPlaceholder': 'ルールの種類とテンプレートを検索…',
  'popup.palette.noMatches': '「{query}」に一致するものはありません',

  // ── Keyboard shortcuts overlay + registry descriptions ─────────────
  'popup.shortcuts.title': 'キーボードショートカット',
  'popup.shortcuts.press': '閉じるには',
  'popup.shortcuts.or': 'または',
  'popup.shortcuts.toClose': 'を押します',
  'popup.shortcuts.groupNavigation': 'ナビゲーション',
  'popup.shortcuts.groupActions': 'アクション',
  'popup.shortcuts.groupBrowser': 'ブラウザー',
  'popup.shortcuts.groupTour': 'ツアーガイド',
  'popup.shortcuts.openExtension': '拡張機能を開く',
  'popup.shortcuts.customize': '拡張機能のショートカットをカスタマイズ ↗',
  'popup.shortcuts.toggleDebugMode': 'デバッグモードを切り替え',
  'popup.shortcuts.addRule': '新しいルールを追加',
  'popup.shortcuts.openWorkspace': 'ワークスペースを開く',
  'popup.shortcuts.openSettings': '設定を開く',
  'popup.shortcuts.toggleSurface': 'ポップアップ / サイドパネルを切り替え',
  'popup.shortcuts.toggleRulesPause': 'すべてのルールを一時停止 / 再開',
  'popup.shortcuts.cycleTheme': 'テーマを順に切り替え',
  'popup.shortcuts.toggleCompactMode': 'コンパクトモード',
  'popup.shortcuts.toggleShortcutsHelp': 'このパネル',
  'popup.shortcuts.openTourGuide': 'ツアーガイドを開く',

  // ── Onboarding tour ────────────────────────────────────────────────
  'popup.tour.stepIndicator': 'ステップ {current} / {total}',
  'popup.tour.previous': '前へ',
  'popup.tour.next': '次へ',
  'popup.tour.finish': '完了',
  'popup.tour.welcomeTitle': 'Open Headers へようこそ',
  'popup.tour.migrateOr': 'または',
  'popup.tour.migrateButton': '別のツールから移行',
  'popup.tour.lead': '使い続けたくなる 2 つのこと。',
  'popup.tour.leadTime': 'それぞれ 30 秒で。',
  'popup.tour.interceptorSays': 'ブラウザーが送受信する内容を変更します。',
  'popup.tour.requestsSays': '自分のリクエストを作成して送信します。',
  'popup.tour.interceptorText':
    'ルールはページが送受信する内容を変更します。DevTools パネルはタブのすべてのリクエストを一覧し、ルールが変更したものに印を付けます。',
  'popup.tour.requestsText':
    '自分のリクエストを作成して送信し、コレクションに保存します。ワークフローはそれらをステップとしてつなぎ、手動またはスケジュールで実行します。',
  'popup.tour.pageYouAreOn': '現在のページ',
  'popup.tour.ruleName': 'ヘッダーを追加 · Authorization',
  'popup.tour.ruleEffect': 'このページが送るすべてのリクエストに付きます',
  'popup.tour.panelLive': 'このタブ、ライブ',
  'popup.tour.everyHour': '1 時間ごと',
  'popup.tour.stepLogin': 'ログイン',
  'popup.tour.stepProfile': 'プロフィール取得',
  'popup.tour.stepOrders': '注文を確認',
  'popup.tour.tryRuleHere': '試す: このサイトの新しいルール',
  'popup.tour.tryRule': '試す: 新しいルール',
  'popup.tour.tryRequest': '試す: 新しいリクエスト',
  'popup.tour.workspaceTitle': 'すべてはワークスペースにあります',
  'popup.tour.workspaceText':
    'すべてが入った専用のタブです。このボタンで開きます — すでに開いている場合はそこに切り替えます。',
  'popup.tour.alsoThere': 'ほかにも',

  // ── DevTools feature bullets (Debug Network panel) ───
  'popup.devtools.featureModify': 'ヘッダー、リクエスト、レスポンスを変更',
  'popup.devtools.featureTabs': 'マルチタブのリクエストメタデータパネル',
  'popup.devtools.featureSearch': '高度な検索と絞り込み',
  'popup.devtools.featureDock': 'サイドバーパネルのドラッグ＆ドロップ',
  'popup.devtools.addOverride': '+ 追加/上書き',

  // ── Debug Network panel ────────────────────────────────────────────
  'popup.debug.title': 'ネットワークをデバッグ',
  'popup.debug.step1': 'ブラウザーの DevTools を開く',
  'popup.debug.step1Safari': 'Web インスペクタを開く',
  'popup.debug.notSafari': '不可：スタートページや空のタブ（拡張機能はそこではブロックされます）。',
  'popup.debug.menuGlyphAriaSafari': '「開発」メニューを開く → Web インスペクタを表示',
  'popup.debug.tabGlyphAriaSafari':
    'Open Headers タブが選択された状態でドッキングされた Web インスペクタ。サイドバー、ネットワークリスト、マルチタブの分割ペイン',
  'popup.debug.menuGlyphDevelop': '開発',
  'popup.debug.menuGlyphShowWebInspector': 'Web インスペクタを表示',
  'popup.devtools.featureModifySafari': 'リクエストヘッダーを変更',
  'popup.debug.step1a': '通常のページで。例：',
  'popup.debug.notPrefix': '不可：',
  'popup.debug.notSuffix': 'や新しいタブ（拡張機能はそこではブロックされます）。',
  'popup.debug.onPlatform': '{platform} では',
  'popup.debug.menuHintSafari':
    'まず「開発」メニューを有効にします。Safari → 設定 → 詳細 → 「Web 開発者向けの機能を表示」。',
  'popup.debug.clickThePrefix': 'クリック：',
  'popup.debug.clickTheSuffix': 'タブ',
  'popup.debug.overflowPrefix': '最後のタブです。',
  'popup.debug.overflowSuffix': 'オーバーフローメニューに隠れている場合があります。',
  'popup.debug.step3': 'デバッグを強力にする',
  'popup.debug.menuGlyphAria': '「表示」メニューを開く → 開発者 → デベロッパーツール',
  'popup.debug.tabGlyphAria':
    'Open Headers タブが選択された状態でドッキングされた DevTools。サイドバー、ネットワークリスト、マルチタブの分割ペイン',
  // Menu-glyph mock labels — the browser's own menu rows, which the
  // browser localizes, so the mock localizes with them.
  'popup.debug.menuGlyphDeveloper': '開発者',
  'popup.debug.menuGlyphDeveloperTools': 'デベロッパーツール',
} as const satisfies Catalog;
