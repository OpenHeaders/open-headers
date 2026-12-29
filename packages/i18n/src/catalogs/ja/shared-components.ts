/**
 * Shared component families — Japanese. Mirrors
 * `catalogs/en/shared-components.ts` key for key; see that file for
 * the family map and the raw technical plane (`{{ns.*}}` references,
 * claim/algorithm names, key caps and glyphs, format examples). Mints:
 * 変数 = variable; 環境 = environment; コレクション = collection;
 * シークレット = secret; 生成器 = generator; スコープ = scope; 参照 =
 * reference; 古い = stale; キャプチャ = capture; ドック = dock;
 * ツールウィンドウ = tool window; 目次 = table of contents. JWT part
 * names (Header / Payload / Signature) and header field names ride
 * raw — RFC vocabulary.
 */

import { formatMessage, plural } from '../../runtime';
import type { Catalog } from '../../types';

export const sharedComponents = {
  // ── TemplateInput field chrome ─────────────────────────────────────
  'shared.templateInput.editValue': '値を編集',
  'shared.templateInput.showValue': '値を表示',
  'shared.templateInput.hideValue': '値を隠す',
  'shared.templateInput.clearValue': '値をクリア',
  'shared.templateInput.unresolvedDot': '未解決の変数が含まれています',

  // ── Suggestion popover ─────────────────────────────────────────────
  'shared.templateInput.createNamed': '変数「{name}」を作成',
  'shared.templateInput.createNamedInScope': '{scope} に変数「{name}」を作成',
  'shared.templateInput.noMatches': '一致なし',
  'shared.templateInput.footerNavigate': '↑↓ 移動',
  'shared.templateInput.footerSelect': '↵ 選択',
  'shared.templateInput.footerClose': 'esc 閉じる',

  // ── Suggestion rows (previews + badges) ────────────────────────────
  'shared.templateInput.capturedAtRuntime': '実行時にキャプチャ',
  'shared.templateInput.totpPreview': 'TOTP {digits} 桁 · {period}s',
  'shared.templateInput.totpPreviewIssuer': 'TOTP {digits} 桁 · {period}s · {issuer}',
  'shared.templateInput.emptyValue': '（空）',
  'shared.templateInput.staleBadge': '古い',
  'shared.templateInput.needsRerunBadge': '再実行が必要',
  'shared.templateInput.disabledBadge': '無効',
  'shared.templateInput.scaffold.vault': 'シークレットを追加',
  'shared.templateInput.scaffold.env': '環境変数を追加',
  'shared.templateInput.scaffold.collection': 'コレクション変数を追加',
  'shared.templateInput.scaffold.workspace': 'ワークスペース変数を追加',
  'shared.templateInput.scaffold.dynamic': '組み込み生成器：uuid、timestamp、…',
  'shared.templateInput.scaffold.call': '呼び出しの値：method、path、headers、…',
  'shared.templateInput.reservedFile': 'ファイル参照は近日対応予定です',

  // ── Variable hover / create popover ────────────────────────────────
  'shared.templateInput.enterValue': '値を入力',

  // ── Path parameter hover popover (the URL bar's `:name` token) ───
  'shared.templateInput.pathParam.blank': '値がありません。セグメントは入力のまま送信されます',
  'shared.templateInput.pathParam.unresolved': '内部の参照に値がありません。入力のまま送信されます',
  'shared.templateInput.pathParam.resolved': '送信時に :name セグメントを置き換えます',
  'shared.templateInput.foundIn': '見つかった場所：',
  'shared.templateInput.scopeFixedTooltip':
    'スコープは {prefix} プレフィックスで固定されています。変更するには参照を編集してください。',
  'shared.templateInput.addToScope': '追加先：{scope}',
  'shared.templateInput.addToPickScope': '追加先：スコープを選択',
  'shared.templateInput.resolvedDefault': '解決結果：デフォルト',
  'shared.templateInput.resolvedDefaultNoEnv': '解決結果：デフォルト（アクティブな環境なし）',
  'shared.templateInput.noActiveEnvHint':
    '環境が選択されていません。環境変数を追加するには、環境スイッチャーで環境を選択してください。',
  'shared.templateInput.noCollectionHint':
    'アクティブなコレクションがありません。コレクション変数を追加するには、コレクションを開いてください。',

  // Resolved-scope labels (badge line in the hover popover).
  'shared.templateInput.scope.vault': 'Vault',
  'shared.templateInput.scope.vaultTotp': 'Vault · TOTP',
  'shared.templateInput.scope.environmentNamed': '環境 · {name}',
  'shared.templateInput.scope.collectionNamed': 'コレクション · {name}',
  'shared.templateInput.scope.workspace': 'ワークスペース',
  'shared.templateInput.scope.stepNamed': 'ステップ · {capture}',
  'shared.templateInput.scope.fileNamed': 'ファイル · {name}',
  'shared.templateInput.scope.dynamic': '動的',
  'shared.templateInput.scope.unresolved': '未解決',

  // Create-flow destination scopes ("Add to" picker).
  'shared.templateInput.createScope.environment': '環境',
  'shared.templateInput.createScope.collection': 'コレクション',
  'shared.templateInput.createScope.workspace': 'ワークスペース',
  'shared.templateInput.createScope.vault': 'Vault',
  'shared.templateInput.createScope.noActiveEnvHint': 'アクティブな環境なし',

  // Why a reference is unresolved.
  'shared.templateInput.unresolved.emptyReference': '空の参照',
  'shared.templateInput.unresolved.unknownNamespace': '不明な名前空間',
  'shared.templateInput.unresolved.dynamic':
    'その名前の組み込み生成器はありません。{{dynamic.…}} の候補リストから選択してください。',
  'shared.templateInput.unresolved.step': 'ライブワークフローのチェーンの実行中にのみ解決されます。',
  'shared.templateInput.unresolved.envNotSet': '環境「{name}」に設定されていません。',
  'shared.templateInput.unresolved.noActiveEnv': 'アクティブな環境が選択されていません。',
  'shared.templateInput.unresolved.notDefined': 'どのスコープにも定義されていません。',
  'shared.templateInput.live.filledBy': '値の供給元:',
  'shared.templateInput.live.step': 'ステップ {id}',
  'shared.templateInput.live.noVariable': 'この値を供給するワークフローはまだありません。',
  'shared.templateInput.live.notRun': 'まだ実行されていません。',
  'shared.templateInput.live.notRunInEnvironment': '{name} ではまだ実行されていません。',
  'shared.templateInput.live.notRunNoEnvironment': '環境なしではまだ実行されていません。',
  'shared.templateInput.live.running': '実行中です。',
  'shared.templateInput.live.failed': '前回の実行は失敗しました。',
  'shared.templateInput.live.noValue': '前回の実行では、このキャプチャの値が見つかりませんでした。',
  'shared.templateInput.live.variableOff': '変数はオフになっています。',
  'shared.templateInput.live.workflowOff': 'ワークフローはオフになっています。',
  'shared.templateInput.live.workflowUnfinished': 'ワークフローはまだ実行できません。',
  'shared.templateInput.live.workflowMissing': 'この値を供給していたワークフローはもうありません。',
  'shared.templateInput.live.overridden': '手動で上書きされています。ワークフローの値は使われません。',
  'shared.templateInput.live.override': '上書き…',
  'shared.templateInput.live.clearOverride': '上書きを解除',
  'shared.templateInput.live.runAgain': '再実行',
  'shared.templateInput.call.filledByCall': 'モックが応答する呼び出しごとに値が入ります。',
  'shared.templateInput.call.noMember': '呼び出しのどの値も指していないため、入力のまま残ります。',

  // Save dispatch results (update + create + toast surface).
  'shared.templateInput.save.pickScope': '「追加先」からスコープを選択してください',
  'shared.templateInput.save.totpInVaultEditor': 'TOTP シークレットは Vault エディターで編集する必要があります',
  'shared.templateInput.save.vaultKindChanged': 'Vault エントリーの種類が編集中に変更されました',
  'shared.templateInput.save.notEditable': '編集できません',
  'shared.templateInput.save.noActiveEnv': 'アクティブな環境がありません',
  'shared.templateInput.save.noCollection': 'コンテキストにコレクションがありません',
  'shared.templateInput.save.saved': '保存しました',
  'shared.templateInput.save.duplicateName': 'その名前の変数はこのスコープに既に存在します。',
  'shared.templateInput.save.notFound': '変数が見つかりません。削除された可能性があります。',
  'shared.templateInput.save.failed': '保存に失敗しました',

  // ── Set-as-variable popover + selection context menu ───────────────
  'shared.templateInput.setAsVariable': '変数として設定',
  'shared.templateInput.setAsNewVariable': '新しい変数として設定',
  'shared.templateInput.variableName': '変数名',
  'shared.templateInput.variableValue': '変数の値',
  'shared.templateInput.valuePlaceholder': '値',
  'shared.templateInput.menu.cut': '切り取り',
  'shared.templateInput.menu.paste': '貼り付け',

  // ── Value editors: shared chrome ───────────────────────────────────
  'shared.valueEditors.decoded': 'デコード済み',
  'shared.valueEditors.encodedPreview': 'エンコードのプレビュー',
  'shared.valueEditors.cannotEncode': 'エンコードできません。編集した値はこの種類として無効です',
  'shared.valueEditors.encodedCopied': 'エンコードした値をクリップボードにコピーしました',
  'shared.valueEditors.copyFailed': 'クリップボードへのコピーに失敗しました',
  'shared.valueEditors.openAsDocument': 'ドキュメントとして開く',
  'shared.valueEditors.decode': 'デコード',
  'shared.valueEditors.decodeChipView': 'デコード結果を表示：{title}',
  'shared.valueEditors.decodeChipEdit': 'デコードして編集：{title}',
  'shared.valueEditors.editJwt': 'JWT を編集',
  'shared.valueEditors.viewJwt': 'JWT を表示',

  // ── Value editors: glance popover ──────────────────────────────────
  'shared.valueEditors.glance.title': 'デコードした値',
  'shared.valueEditors.glance.openTab': '新しいタブで開く',
  'shared.valueEditors.glance.openModal': 'モーダルで開く',
  'shared.valueEditors.glance.moreClaims': '他 {count} 件',
  'shared.valueEditors.glance.signatureElided':
    'Signature は表示されていません。完全な token はドキュメントまたはモーダルで開いてください。',

  // ── Value editors: pair grid ───────────────────────────────────────
  'shared.valueEditors.grid.name': '名前',
  'shared.valueEditors.grid.key': 'キー',
  'shared.valueEditors.grid.value': '値',
  'shared.valueEditors.grid.flag': 'フラグ',
  'shared.valueEditors.grid.ariaNamePairs': '名前と値のペア',
  'shared.valueEditors.grid.ariaKeyPairs': 'キーと値のペア',
  'shared.valueEditors.grid.ariaRowName': '行 {row} の名前',
  'shared.valueEditors.grid.ariaRowKey': '行 {row} のキー',
  'shared.valueEditors.grid.ariaRowValue': '行 {row} の値',
  'shared.valueEditors.grid.moveRowUp': '行 {row} を上へ移動',
  'shared.valueEditors.grid.moveRowDown': '行 {row} を下へ移動',
  'shared.valueEditors.grid.deleteRow': '行 {row} を削除',
  'shared.valueEditors.grid.addRow': '行を追加',

  // ── Value editors: JWT modal ───────────────────────────────────────
  'shared.valueEditors.jwt.title': 'JWT エディター',
  'shared.valueEditors.jwt.titleViewer': 'JWT',
  'shared.valueEditors.jwt.modified': '変更あり',
  'shared.valueEditors.jwt.decodeErrorTitle': 'token をデコードできませんでした',
  'shared.valueEditors.jwt.decoded': 'デコード済み',
  'shared.valueEditors.jwt.encoded': 'エンコード済み',
  'shared.valueEditors.jwt.header': 'Header',
  'shared.valueEditors.jwt.payload': 'Payload',
  'shared.valueEditors.jwt.claims': 'クレーム：',
  'shared.valueEditors.jwt.rawToken': '生の token',
  'shared.valueEditors.jwt.pasteOrEdit': '生の token を貼り付けるか編集してください',
  'shared.valueEditors.jwt.notDecodable': 'デコード可能な JWT ではありません',
  'shared.valueEditors.jwt.structure': '構造：',
  'shared.valueEditors.jwt.resignWithSecret': 'シークレットで再署名',
  'shared.valueEditors.jwt.algFromHeader': 'header の {algorithm}',
  'shared.valueEditors.jwt.signingSecret': '署名シークレット',
  'shared.valueEditors.jwt.secretMemoryNote': 'メモリ内にのみ保持され、エディターを閉じると破棄されます。',
  'shared.valueEditors.jwt.tokenExpired': 'token は期限切れです',
  'shared.valueEditors.jwt.tokenNotExpired': 'token は有効期限内です',
  'shared.valueEditors.jwt.expiredOn': '{date} に期限切れ',
  'shared.valueEditors.jwt.expiresOn': '{date} に期限切れになります',
  'shared.valueEditors.jwt.resigned': 'token を {algorithm} で再署名しました',
  'shared.valueEditors.jwt.resignedDescription':
    '保存すると、あなたのシークレットで署名した token が書き込まれます。上のプレビューがそのまま保存されます。',
  'shared.valueEditors.jwt.cannotResign': 'このアルゴリズムでは再署名できません',
  'shared.valueEditors.jwt.cannotResignDescription':
    'ここで再署名できるのは HMAC アルゴリズム（HS256、HS384、HS512）のみです。代わりに元の署名がそのまま引き継がれます。',
  'shared.valueEditors.jwt.signError': 'token に署名できませんでした',
  'shared.valueEditors.jwt.signatureInvalid': '署名が無効になりました',
  'shared.valueEditors.jwt.signatureInvalidDescription':
    '元の署名がそのまま保持されるため、署名を検証するサーバーは編集後の token を拒否します。再署名するには署名シークレットを入力してください。',
  'shared.valueEditors.jwt.copied': 'JWT をクリップボードにコピーしました',

  // ── Value editors: detected-value titles ───────────────────────────
  'shared.valueEditors.valueTitle.jwt': 'JWT ペイロード',
  'shared.valueEditors.valueTitle.urlEncoded': 'URL エンコードされた値',
  'shared.valueEditors.valueTitle.base64': 'Base64 の値',
  'shared.valueEditors.valueTitle.hex': '16 進エンコードされた値',
  'shared.valueEditors.valueTitle.timestamp': 'Unix タイムスタンプ',
  'shared.valueEditors.valueTitle.json': 'JSON の値',
  'shared.valueEditors.valueTitle.jsonString': '引用符付き文字列',
  'shared.valueEditors.valueTitle.dataUri': 'Data URI',
  'shared.valueEditors.valueTitle.cookie': 'Cookie の値',
  'shared.valueEditors.valueTitle.csp': 'Content Security Policy',
  'shared.valueEditors.valueTitle.httpDate': 'HTTP 日付',
  'shared.valueEditors.valueTitle.queryString': 'クエリ文字列',
  'shared.valueEditors.valueTitle.cacheControl': 'Cache-Control',
  'shared.valueEditors.valueTitle.hsts': 'Strict-Transport-Security',
  'shared.valueEditors.valueTitle.contentDisposition': 'Content-Disposition',
  'shared.valueEditors.valueTitle.link': 'Link ヘッダー',
  'shared.valueEditors.valueTitle.authParams': 'Authorization パラメーター',
  'shared.valueEditors.valueTitle.acceptList': 'Accept リスト',

  // ── Scope-colors registry (canonical scope labels — badges, rows) ──
  'shared.scopeColors.vault': 'Vault シークレット',
  'shared.scopeColors.environment': '環境変数',
  'shared.scopeColors.collection': 'コレクション変数',
  'shared.scopeColors.workspace': 'ワークスペース変数',
  'shared.scopeColors.live': 'ライブ変数（ワークフロー由来）',
  'shared.scopeColors.step': 'ワークフローのステップキャプチャ',
  'shared.scopeColors.file': 'ファイル参照',
  'shared.scopeColors.dynamic': '動的生成器',
  'shared.scopeColors.call': '呼び出しの値',

  // ── Value editors: in-field edit tooltips ──────────────────────────
  'shared.valueEditors.editTooltip.jwt': 'JWT として編集',
  'shared.valueEditors.editTooltip.urlEncoded': 'URL エンコードされた値を編集',
  'shared.valueEditors.editTooltip.base64': 'Base64 の値を編集',
  'shared.valueEditors.editTooltip.hex': '16 進エンコードされた値を編集',
  'shared.valueEditors.editTooltip.timestamp': 'タイムスタンプを編集',
  'shared.valueEditors.editTooltip.json': 'JSON として編集',
  'shared.valueEditors.editTooltip.jsonString': '引用符付き文字列を編集',
  'shared.valueEditors.editTooltip.dataUri': 'Data URI の内容を編集',
  'shared.valueEditors.editTooltip.cookie': 'Cookie のペアを編集',
  'shared.valueEditors.editTooltip.csp': 'CSP ディレクティブを編集',
  'shared.valueEditors.editTooltip.httpDate': 'HTTP 日付を編集',
  'shared.valueEditors.editTooltip.queryString': 'クエリのペアを編集',
  'shared.valueEditors.editTooltip.cacheControl': 'キャッシュディレクティブを編集',
  'shared.valueEditors.editTooltip.hsts': 'HSTS ディレクティブを編集',
  'shared.valueEditors.editTooltip.contentDisposition': 'Disposition パラメーターを編集',
  'shared.valueEditors.editTooltip.link': 'リンクを編集',
  'shared.valueEditors.editTooltip.authParams': '認証パラメーターを編集',
  'shared.valueEditors.editTooltip.acceptList': 'Accept リストを編集',

  // ── Default entity names ───────────────────────────────────────────
  'shared.defaults.newRulesCollection': '新しいルールコレクション',
  'shared.defaults.newRequestsCollection': '新しいリクエストコレクション',
  'shared.defaults.newEnvironment': '新しい環境',
  'shared.defaults.newSpec': '新しい仕様',
  'shared.defaults.newMock': '新しいモック',

  // ── Rule-type registry ─────────────────────────────────────────────
  'shared.ruleTypes.header.label': 'ヘッダーを変更',
  'shared.ruleTypes.header.description': 'HTTP ヘッダーを追加、上書き、または削除します',
  'shared.ruleTypes.requestBody.label': 'API リクエストボディを変更',
  'shared.ruleTypes.requestBody.description': 'API リクエストボディを上書きまたは変換します（fetch/XHR のみ）',
  'shared.ruleTypes.response.label': 'API レスポンスを変更',
  'shared.ruleTypes.response.description':
    'API レスポンスのステータス、ボディ、ヘッダーをモックまたは変更します（fetch/XHR のみ）',
  'shared.ruleTypes.queryParam.label': 'クエリパラメーターを変更',
  'shared.ruleTypes.queryParam.description': 'URL パラメーターを追加、上書き、または削除します',
  'shared.ruleTypes.inject.label': 'スクリプト/スタイルシートを注入',
  'shared.ruleTypes.inject.description': 'JavaScript または CSS をページに注入します',
  'shared.ruleTypes.ws.label': 'WebSocket メッセージを変更',
  'shared.ruleTypes.ws.description': 'WebSocket フレームを置換、注入、または破棄します（ページのソケットのみ）',
  'shared.ruleTypes.sse.label': 'Server-Sent Events を変更',
  'shared.ruleTypes.sse.description': 'SSE イベントを置換、注入、または破棄します（ページのストリームのみ）',
  'shared.ruleTypes.block.label': 'リクエストをブロック',
  'shared.ruleTypes.block.description': 'リクエストの完了を阻止します',
  'shared.ruleTypes.redirect.label': 'リクエストをリダイレクト',
  'shared.ruleTypes.redirect.description': '別の URL にリダイレクトします',
  'shared.ruleTypes.delay.label': 'リクエストを遅延',
  'shared.ruleTypes.delay.description': 'ネットワークリクエストに遅延を追加します（fetch/XHR のみ）',
  'shared.ruleTypes.auth.label': '認証チャレンジに応答',
  'shared.ruleTypes.auth.description': 'HTTP/プロキシ認証チャレンジに資格情報を提供します（デバッグモードが必要）',

  // ── Request-kind registry ──────────────────────────────────────────
  'shared.requestKinds.http.label': 'HTTP',
  'shared.requestKinds.grpc.label': 'gRPC',
  'shared.requestKinds.websocket.label': 'WebSocket',
  'shared.requestKinds.socketio.label': 'Socket.IO',
  'shared.requestKinds.mqtt.label': 'MQTT',
  'shared.requestKinds.graphql.label': 'GraphQL',

  // ── System rule-template registry ──────────────────────────────────
  'shared.ruleTemplates.blankRule': '空のルール',

  'shared.ruleTemplates.folder.authentication': '認証',
  'shared.ruleTemplates.folder.classics': '定番',
  'shared.ruleTemplates.folder.development': '開発',
  'shared.ruleTemplates.folder.mocks': '架空のレスポンス',
  'shared.ruleTemplates.folder.errors': 'エラー',
  'shared.ruleTemplates.folder.realResponses': '実際のレスポンス',

  'shared.ruleTemplates.liveBearer.name': 'ワークフローが最新に保つ Bearer トークン',
  'shared.ruleTemplates.liveBearer.description':
    'ライブ変数 accessToken を bearer トークンとして送信します。この変数を作成し、ワークフローで最新に保ってください。',
  'shared.ruleTemplates.apiAuth.name': 'vault の API キー',
  'shared.ruleTemplates.apiAuth.description':
    'vault から X-API-Key を送信します。API_KEY という名前の vault シークレットを作成してください。',
  'shared.ruleTemplates.corsBypass.name': 'クロスオリジン呼び出しを許可（CORS）',
  'shared.ruleTemplates.corsBypass.description':
    '別のオリジンのページがこのホストを呼び出せるようにするレスポンスヘッダーを追加します。',
  'shared.ruleTemplates.removeCsp.name': 'Content-Security-Policy を削除',
  'shared.ruleTemplates.removeCsp.description':
    '2 つの Content-Security-Policy レスポンスヘッダーを削除し、注入したスクリプトを実行できるようにします。',
  'shared.ruleTemplates.envHeader.name': '環境に追従するヘッダー',
  'shared.ruleTemplates.envHeader.description':
    'アクティブな環境から X-Tenant を送信します。TENANT という名前の環境変数を作成してください。',
  'shared.ruleTemplates.noCache.name': '開発中はキャッシュなし',
  'shared.ruleTemplates.noCache.description':
    'リクエストのたびに新しいコピーを要求し、ブラウザーにコピーを保持しないよう伝えます。',
  'shared.ruleTemplates.customUa.name': 'モバイルの User-Agent',
  'shared.ruleTemplates.customUa.description':
    'スマートフォンのブラウザーの User-Agent を送信し、サイトにモバイル版ページを返させます。',
  'shared.ruleTemplates.restBodyOverride.name': 'JSON ボディを置換',
  'shared.ruleTemplates.restBodyOverride.description': 'リクエストボディを固定の JSON ノートに置き換えます。',
  'shared.ruleTemplates.graphqlOverride.name': '1 つの GraphQL 操作の変数を固定',
  'shared.ruleTemplates.graphqlOverride.description':
    'CreateNote 操作のボディを置き換えます。ほかの操作はそのまま通ります。',
  'shared.ruleTemplates.bodyAddField.name': 'すべての POST にフィールドを追加',
  'shared.ruleTemplates.bodyAddField.description': '各 POST の JSON ボディにフィールドを 1 つ追加する短い関数です。',
  'shared.ruleTemplates.mock200.name': 'まだ存在しないエンドポイントをモック',
  'shared.ruleTemplates.mock200.description':
    '/api/notes にノートの一覧で応答します。リクエストはブラウザーから出ません。',
  'shared.ruleTemplates.mockEmpty.name': '空の一覧',
  'shared.ruleTemplates.mockEmpty.description': '/api/notes に空の一覧で応答し、空の状態を確認できます。',
  'shared.ruleTemplates.mockGraphql.name': '1 つの GraphQL 操作をモック',
  'shared.ruleTemplates.mockGraphql.description':
    'ViewerNotes 操作にここから応答します。ほかの操作はサーバーに届きます。',
  'shared.ruleTemplates.mock401.name': 'サインアウト済み（401）',
  'shared.ruleTemplates.mock401.description':
    '/api/notes に 401 で応答し、セッション終了時のページの動作を確認できます。',
  'shared.ruleTemplates.mock429.name': 'レート制限（429）',
  'shared.ruleTemplates.mock429.description': '/api/notes に 429 と 30 秒の Retry-After ヘッダーで応答します。',
  'shared.ruleTemplates.mock500.name': '必要なときにサーバーエラー',
  'shared.ruleTemplates.mock500.description': '/api/notes に 500 で応答し、エラー画面を確認できます。',
  'shared.ruleTemplates.mockDynamic.name': '実際のレスポンスを編集',
  'shared.ruleTemplates.mockDynamic.description': '実際の JSON レスポンスのフィールドを 1 つ変更する短い関数です。',
  'shared.ruleTemplates.mockDynamicGraphql.name': '1 つのフィールドがエラーの GraphQL 応答',
  'shared.ruleTemplates.mockDynamicGraphql.description':
    '実際のデータを保ったまま errors にエントリーを 1 つ追加する短い関数です。',
  'shared.ruleTemplates.addDebug.name': 'API 呼び出しのデバッグフラグ',
  'shared.ruleTemplates.addDebug.description': '/api 配下のすべての呼び出しに debug=true を追加します。',
  'shared.ruleTemplates.featureFlag.name': '機能フラグをオンにする',
  'shared.ruleTemplates.featureFlag.description': 'サイトの各ページのアドレスに feature=new-editor を追加します。',
  'shared.ruleTemplates.envRibbon.name': '環境リボン',
  'shared.ruleTemplates.envRibbon.description': 'ページの上端に STAGING と書かれた色付きの帯を描きます。',
  'shared.ruleTemplates.seedFlags.name': 'アプリ起動前の機能フラグ',
  'shared.ruleTemplates.seedFlags.description':
    'ページ自身のスクリプトが読み取る前に、フラグを localStorage に書き込みます。',
  'shared.ruleTemplates.consoleLogger.name': 'すべての fetch を記録',
  'shared.ruleTemplates.consoleLogger.description': 'ページが行う fetch 呼び出しを 1 件ずつコンソールに記録します。',
  'shared.ruleTemplates.wsInjectOpen.name': 'ソケットが開いたときのサーバーメッセージ',
  'shared.ruleTemplates.wsInjectOpen.description':
    'ソケットが開いたとき、サーバーが送ったかのようにメッセージを 1 件ページに届けます。',
  'shared.ruleTemplates.wsRewrite.name': '一致するメッセージを書き換え',
  'shared.ruleTemplates.wsRewrite.description': '"change":"updated" を含む受信メッセージをそれぞれ置き換えます。',
  'shared.ruleTemplates.wsDrop.name': '一致するメッセージを破棄',
  'shared.ruleTemplates.wsDrop.description': 'heartbeat を含む受信メッセージをそれぞれ破棄します。',
  'shared.ruleTemplates.sseInjectOpen.name': 'ストリームが開いたときのイベント',
  'shared.ruleTemplates.sseInjectOpen.description':
    'ストリームが開いたとき、notification という名前のイベントを 1 件届けます。',
  'shared.ruleTemplates.sseRewrite.name': 'イベントのデータを置換',
  'shared.ruleTemplates.sseRewrite.description': 'update という名前のすべてのイベントのデータを置き換えます。',
  'shared.ruleTemplates.blockTrackers.name': 'テスト中は解析をオフ',
  'shared.ruleTemplates.blockTrackers.description':
    '2 つの解析ホストへのスクリプトと呼び出しをブロックし、テストのセッションが数値に入らないようにします。',
  'shared.ruleTemplates.blockDependency.name': '依存先を 1 つ止める',
  'shared.ruleTemplates.blockDependency.description':
    '1 つのホストからのスクリプトをブロックし、それなしでページがどう動くかを確認できます。',
  'shared.ruleTemplates.redirectDomain.name': '本番ページ、ローカルビルド',
  'shared.ruleTemplates.redirectDomain.description':
    'サイトの /assets ファイルを localhost:5173 のサーバーから読み込みます。ページがお使いのコンピューターにアクセスする前に、ブラウザーが一度確認します。',
  'shared.ruleTemplates.redirectEnv.name': 'API 呼び出しを環境のサーバーへ',
  'shared.ruleTemplates.redirectEnv.description':
    '/api 呼び出しを環境のサーバーに送ります。API_URL という名前の環境変数を作成してください。',
  'shared.ruleTemplates.slowApi.name': '低速 API（2 秒）',
  'shared.ruleTemplates.slowApi.description': '/api 配下の各呼び出しに 2 秒を加え、読み込み状態を確認できます。',
  'shared.ruleTemplates.authStaging.name': 'vault を使ったステージングのサインイン',
  'shared.ruleTemplates.authStaging.description':
    'デバッグモードのタブで、ブラウザーのパスワード入力に応答します。環境に STAGING_USER を、vault に STAGING_PW を作成してください。',

  // ── The sample request collection — API Requests' starting content.
  //    Identifiers (baseUrl, accessToken) stay as written in every locale.
  'shared.sampleCollection.name': 'ノートのサンプル',
  'shared.sampleCollection.folder.http': 'HTTP でノート',
  'shared.sampleCollection.folder.graphql': 'GraphQL でノート',
  'shared.sampleCollection.signIn.name': 'サインイン',
  'shared.sampleCollection.signIn.description':
    'vault の API キーをトークンと交換します。ワークフロー「{workflow}」がこのリクエストを送信してライブ変数 accessToken に値を入れ、ほかのリクエストがそれを送信します。このコレクションと一緒に追加されたモックは、開始すると HTTP リクエストと最初の GraphQL クエリに応答します。ほかのリクエストには自分のサーバーが必要です。コレクションの baseUrl に設定してください。',
  'shared.sampleCollection.listNotes.name': 'ノートを一覧する',
  'shared.sampleCollection.readNote.name': 'ノートを読む',
  'shared.sampleCollection.createNote.name': 'ノートを作成する',
  'shared.sampleCollection.viewerNotes.name': 'サインイン中のユーザーとそのノート',
  'shared.sampleCollection.noteCreated.name': 'ノートが作成された',
  'shared.sampleCollection.noteEvents.name': 'ノートのイベント',
  'shared.sampleCollection.subscribe.name': 'タグをフォローする',
  'shared.sampleCollection.joinRoom.name': 'ルームに参加する',
  'shared.sampleCollection.noteTopics.name': 'トピック別のノートのイベント',
  'shared.sampleCollection.noteUpdated.name': 'ノートが更新された',
  'shared.sampleCollection.folder.workflow': 'ワークフロー内のノート',
  'shared.sampleCollection.createNoteStep.name': '読み戻すノートを作成',
  'shared.sampleCollection.readCreatedNote.name': '作成したノートを読む',
  'shared.sampleCollection.inWorkflow.description':
    '前のステップがキャプチャした値を読むため、単独ではなくワークフローのステップとして送信されます。',
  'shared.sampleCollection.example.name': 'ノートを作成して読み戻す',
  'shared.sampleCollection.workflow.name': 'トークンを最新に保つ',
  'shared.sampleCollection.mock.answer.token': 'トークン',
  'shared.sampleCollection.mock.answer.noApiKey': 'API キーなし',
  'shared.sampleCollection.mock.answer.viewerNotes': 'ユーザーとそのノート',
  'shared.sampleCollection.mock.answer.otherOperation': 'その他のオペレーション',
  'shared.sampleCollection.add': 'サンプルコレクションを追加',
  'shared.sampleCollection.menu': 'サンプルコレクション',
  'shared.sampleCollection.added':
    '「{name}」とその Protobuf 仕様、モックを追加しました。送信する前にモックを開始してください。',
  'shared.sampleCollection.addedWithKey':
    '「{name}」とその Protobuf 仕様、モック、vault のサンプル API_KEY を追加しました。送信する前にモックを開始してください。',
  'shared.sampleCollection.addedWithWorkflow':
    '「{name}」とその Protobuf 仕様、モック、ワークフロー「{workflow}」、ライブ変数 accessToken を追加しました。送信する前にモックを開始してください。',
  'shared.sampleCollection.addedWithWorkflowAndKey':
    '「{name}」とその Protobuf 仕様、モック、ワークフロー「{workflow}」、ライブ変数 accessToken、vault のサンプル API_KEY を追加しました。送信する前にモックを開始してください。',
  'shared.sampleCollection.partial': '「{name}」を一部だけ追加しました：{created} 件作成、{failed} 件失敗。',
  'shared.sampleCollection.failed': 'サンプルコレクションを追加できませんでした。',

  // ── Dock-layout chrome ─────────────────────────────────────────────
  'shared.dock.slot.leftTop': '左上',
  'shared.dock.slot.leftBottom': '左下',
  'shared.dock.slot.rightTop': '右上',
  'shared.dock.slot.rightBottom': '右下',
  'shared.dock.slot.bottomLeft': '下部左',
  'shared.dock.slot.bottomRight': '下部右',
  'shared.dock.slot.bottomTop': '下部上段',
  'shared.dock.slot.bottomBottom': '下部下段',
  'shared.dock.hide': '隠す',
  'shared.dock.moveTo': '移動先',
  'shared.dock.currentSlot': '現在のスロット',
  'shared.dock.showToolWindowNames': 'ツールウィンドウ名を表示',
  'shared.dock.hideThisDock': 'このドックを隠す',
  'shared.dock.closeDock': 'ドックを閉じる',
  'shared.dock.panelOptions': 'パネルのオプション',
  'shared.dock.hidePanel': 'パネルを隠す',

  // ── Docs panel chrome ──────────────────────────────────────────────
  'shared.docs.title': 'ドキュメント',
  'shared.docs.back': '戻る',
  'shared.docs.searchPlaceholder': 'ドキュメントを検索',
  'shared.docs.noAnswers': '「{term}」に一致するものはありません。',
  'shared.docs.insideAPage': 'ページ内',
  'shared.docs.partIn': '{page} 内',
  'shared.docs.pageCount': ({ count }, locale) => plural(locale, Number(count), { other: '{count} ページ' }),
  'shared.docs.newArea': '新規',
  'shared.docs.previous': '前へ',
  'shared.docs.next': '次へ',
  'shared.docs.previousPage': '前：{title}',
  'shared.docs.nextPage': '次：{title}',

  // ── Docs section primitives ────────────────────────────────────────
  'shared.docs.callout.note': 'メモ',
  'shared.docs.callout.warning': '警告',
  'shared.docs.callout.tip': 'ヒント',
  'shared.docs.callout.limitation': '制限',
  'shared.docs.example.rule': 'ルール：',
  'shared.docs.example.before': '前：',
  'shared.docs.example.after': '後：',
  'shared.docs.example.appliesTo': '適用対象：',
  'shared.docs.example.wontApply': '適用されない：',
  'shared.docs.example.suggestion': '提案：',
  'shared.docs.onThisPage': 'このページの内容',
  'shared.docs.copyCode': 'コードをコピー',
  'shared.docs.surfaces.header': '表示される場所',
  'shared.docs.surfaces.popup': 'ポップアップ',
  'shared.docs.surfaces.sidePanel': 'サイドパネル',
  'shared.docs.surfaces.workbench': 'ワークベンチ',
  'shared.docs.surfaces.devtools': 'DevTools',
  'shared.docs.engineScript': 'スクリプトベース',

  // ── Split-layout orientation ───────────────────────────────────────
  'shared.splitLayout.horizontal': '水平レイアウト：左右に並べる',
  'shared.splitLayout.vertical': '垂直レイアウト：上下に重ねる',

  // ── Desktop teaser + shared editor chrome ──────────────────────────
  'shared.timelineGroup.showOlder': '古い {count} 件を表示',
  'shared.codeEditor.wrap': '折り返し',
  'shared.codeEditor.find': '検索',
  'shared.codeEditor.replace': '置換',
  'shared.codeEditor.format': '整形',
  'shared.codeEditor.formatUnavailableTitle': 'この形式には整形ツールがありません',
  'shared.codeEditor.formatUnavailableHint': 'JSON などの構造化された形式を選択してから、もう一度整形してください。',
  'shared.codeEditor.formatNotDetectedHint':
    'メッセージは JSON ではありません。整形するには JSON などの構造化された形式を選択してください。',
  'shared.codeEditor.formatError': '整形できません：パースエラー',
  'shared.editorMenu.label': 'エディター',
  'shared.editorMenu.viewerLabel': 'ビューアー',
  'shared.editorMenu.tooltip': '表示オプション',
  'shared.editorMenu.settings': '設定',
  'shared.editorMenu.thisEditor': 'このエディター',
  'shared.editorMenu.thisViewer': 'このビューアー',
  'shared.editorMenu.allEditors': 'すべてのエディター',
  'shared.editorMenu.lineNumbers': '行番号',
  'shared.editorMenu.whitespace': '空白文字',
  'shared.editorMenu.lineEnds': '改行コード',
  'shared.editorMenu.stickyScroll': 'スティッキースクロール',
  'shared.timelineGroup.showNewestOnly': '最新の {count} 件のみ表示',
  'shared.peerExecute.localDisabled':
    'このデバイスのブラウザーからの送信は、デスクトップアプリでオフになっています。バックアップと同期 › お使いのデバイス で「このデバイスのブラウザーにリクエストの送信を許可」を有効にしてください。',
  'shared.peerExecute.remoteDisabled':
    '他のデバイスからの送信は、接続先のホストでオフになっています。そのマシンの バックアップと同期 › お使いのデバイス で「接続中の他のデバイスにリクエストの送信を許可」を有効にしてください。',
  'shared.peerExecute.enableCta': 'デスクトップアプリで有効にする',
  'shared.peerExecute.serverDisabled':
    '接続中のデバイスのリクエスト実行は、{place} でオフになっています。管理者は 管理 › サーバー でオンにできます。',
  'shared.peerExecute.openServerAdmin': '管理を開く',
  'shared.peerExecute.openPlace': '{place} を開く',
  // ── Execution place (the place button after Save) ───────────────────
  'shared.executionPlace.info': 'このリクエストの実行場所',
  'shared.executionPlace.tip.localBrowser': 'ローカルで実行：このブラウザー拡張機能内',
  'shared.executionPlace.tip.localDesktop': 'ローカルで実行：デスクトップアプリ内',
  'shared.executionPlace.tip.remoteServer': 'リモートで実行：{place}上',
  'shared.executionPlace.tip.needsPlace': 'ここでは実行できません：デスクトップアプリまたはサーバーが必要です',
  'shared.executionPlace.tip.notForwarded': '{place}ではまだ利用できません',
  'shared.executionPlace.tip.unavailable': 'ここでは利用できません',
  'shared.executionPlace.tip.cannotRunOn': '{place}ではまだ実行できません',
  'shared.executionPlace.tip.serverOff': 'サーバーでは実行しません：設定でオフ',
  'shared.executionPlace.role.here': 'このデバイス',
  'shared.executionPlace.role.desktopApp': 'デスクトップアプリ',
  'shared.executionPlace.role.server': 'サーバー',
  'shared.executionPlace.reason.runsHere': 'このコンピューター上の、このアプリで実行されます。',
  'shared.executionPlace.reason.runsHereBrowser': 'このコンピューター上の拡張機能で実行されます。',
  'shared.executionPlace.reason.runsHerePageRealm':
    'このコンピューター上の拡張機能で、ブラウザーのソケットを通じて実行されます。',
  'shared.executionPlace.reason.contextSend':
    '接続中のバックエンドである{place}から送信され、そこで解決されます。送信先にはそのマシンのアドレスとネットワーク上の位置が見えます。',
  'shared.executionPlace.reason.companionRequired':
    '呼び出すにはデスクトップアプリを接続してください。作成と保存はここでできます。',
  'shared.executionPlace.reason.tcpScheme':
    'mqtt:// と mqtts:// はブラウザーでは開けない生の TCP ソケットを開きます。このリクエストをデスクトップアプリで開くか、ws:// または wss:// に切り替えてここで接続してください。',
  'shared.executionPlace.reason.sessionNotForwarded': 'セッションはまだ{place}に転送されません。',
  'shared.executionPlace.reason.noRuntime': 'この種類のリクエストはデスクトップアプリまたはサーバーで実行されます。',
  'shared.executionPlace.reason.delegatedDesktopApp':
    'デスクトップアプリで実行します。このブラウザーがまずリクエストを組み立て、このコンピューター上のデスクトップアプリに渡し、そこで接続が開かれます。',
  'shared.executionPlace.reason.delegatedServer':
    '{place} で実行します。リクエストはまずここで変数やシークレットを含めて組み立てられ、その後 {place} に送られ、そこで接続が開かれます。',
  'shared.executionPlace.reason.delegatedServerSecrets': ({ place, count }, locale) =>
    formatMessage(
      plural(locale, Number(count), {
        other:
          '{place} で実行します。リクエストはまずここで変数やシークレット（シークレットマネージャーの値 {count} 件を含む）を含めて組み立てられ、その後 {place} に送られ、そこで接続が開かれます。',
      }),
      { place },
    ),
  'shared.executionPlace.picker.title': 'リクエストの実行場所',
  'shared.executionPlace.roster.browser': 'ブラウザー拡張機能',
  'shared.executionPlace.roster.desktopApp': 'デスクトップアプリ',
  'shared.executionPlace.roster.server': 'サーバー',
  'shared.executionPlace.roster.reason.kindNotHere': 'この種類のリクエストはブラウザーでは実行できません',
  'shared.executionPlace.roster.reason.desktopNotRunning': '起動していません',
  'shared.executionPlace.roster.reason.desktopNotPaired': 'ペアリングされていません',
  'shared.executionPlace.roster.reason.desktopNotInstalled': 'インストールされていません',
  'shared.executionPlace.roster.reason.desktopConnecting': '接続中…',
  'shared.executionPlace.roster.reason.desktopUnavailable': '未接続',
  'shared.executionPlace.roster.reason.desktopNoMocks': 'モックを実行するには更新してください',
  'shared.executionPlace.roster.reason.noServer': 'サーバーのワークスペースで利用できます',
  'shared.executionPlace.roster.reason.serverNotConnected': '未接続',
  'shared.executionPlace.roster.reason.notForwarded': 'ここではまだ利用できません',
  'shared.executionPlace.roster.reason.inExtension': 'ブラウザー拡張機能で利用できます',
  'shared.executionPlace.roster.reason.inDesktopApp': 'デスクトップアプリで利用できます',
  'shared.executionPlace.roster.install': 'インストール',
  'shared.executionPlace.roster.openSync': 'バックアップと同期を開く',
  'shared.executionPlace.roster.reset': '自動に戻す',
  'shared.executionPlace.roster.seeDocs': 'ドキュメントを見る',
  'shared.executionPlace.roster.reason.serverOff': '設定でオフ',
  'shared.executionPlace.roster.openSettings': '設定を開く',
  'shared.executionPlace.hint.cannotRunHere':
    'このリクエストはブラウザーでは実行できません。デスクトップアプリまたはサーバーで実行してください。',
  'shared.executionPlace.hint.choose': '実行場所を選ぶ',
  'shared.executionPlace.hint.setTo': 'このリクエストは {place} で実行するよう設定されています。',
  'shared.executionPlace.knob.cookieJar': 'Cookie ジャー',
  'shared.executionPlace.knobsNotApplied': '{place}では適用されません：{knobs}。',
  'shared.executionPlace.reason.serverOff': 'サーバーでのリクエスト実行は、このデバイスの設定でオフになっています。',
  'shared.executionPlace.reason.preferenceUnavailable':
    'このリクエストは{place}で実行するように設定されていますが、ここからはまだ実行できません。',
  'shared.executionPlace.mock.picker.title': 'モックの実行場所',
  'shared.executionPlace.mock.tip.needsPlace': 'ここでは実行できません：デスクトップアプリが必要です',
  'shared.executionPlace.mock.reason.companionRequired':
    'このモックを開始するにはデスクトップアプリを接続してください。編集と保存はここでできます。',
  'shared.executionPlace.mock.reason.updateRequired':
    'このモックを開始するにはデスクトップアプリを更新してください。編集と保存はここでできます。',
  'shared.executionPlace.mock.reason.delegatedDesktopApp':
    'デスクトップアプリで実行します。このブラウザーがモックとそれが参照する値をこのコンピューター上のデスクトップアプリに渡し、そこで呼び出しに応答します。',
  'shared.executionPlace.mock.roster.reason.serverNoAddress': 'モック用のアドレスがありません',
  'shared.executionPlace.mock.reason.delegatedServer':
    '{place} で実行します。このブラウザーがモックとそれが参照する値をシークレットも含めて渡し、そこで呼び出しに応答します。',
  'shared.executionPlace.mock.reason.delegatedServerFromDesktopApp':
    '{place} で実行します。デスクトップアプリがモックとそれが参照する値をシークレットも含めて渡し、そこで呼び出しに応答します。',
  'shared.executionPlace.mock.hint.setTo': 'このモックは {place} で実行するよう設定されています。',
  'shared.executionPlace.mock.reason.preferenceUnavailable':
    'このモックは{place}で実行するように設定されていますが、ここからはまだ実行できません。',
  'shared.executionPlace.mock.roster.reason.kindNotHere': 'モックはブラウザーでは実行できません',
  'shared.executionPlace.mock.hint.cannotRunHere':
    'モックはブラウザーでは実行できません。デスクトップアプリで実行してください。',
  'shared.executionPlace.workflow.picker.title': 'ワークフローの実行場所',
  'shared.executionPlace.workflow.roster.reason.kindNotHere':
    'このワークフローにはブラウザーで実行できないステップがあります',
  'shared.executionPlace.workflow.hint.cannotRunHere':
    'このワークフローにはブラウザーで実行できないステップがあります。デスクトップアプリまたはサーバーで実行してください。',
  'shared.executionPlace.workflow.hint.setTo': 'このワークフローは {place} で実行するよう設定されています。',
  'shared.executionPlace.workflow.reason.preferenceUnavailable':
    'このワークフローは{place}で実行するように設定されていますが、ここからはまだ実行できません。',
  'shared.executionPlace.workflow.reason.delegatedDesktopApp':
    'デスクトップアプリで実行します。このブラウザーがまず各ステップを組み立て、このコンピューター上のデスクトップアプリに渡し、そこで接続が開かれます。',
  'shared.executionPlace.workflow.reason.delegatedServer':
    '{place} で実行します。各ステップはまずここで変数やシークレットを含めて組み立てられ、その後 {place} に送られ、そこで接続が開かれます。',
  'shared.executionPlace.workflow.reason.delegatedServerSecrets': ({ place, count }, locale) =>
    formatMessage(
      plural(locale, Number(count), {
        other:
          '{place} で実行します。各ステップはまずここで変数やシークレット（シークレットマネージャーの値 {count} 件を含む）を含めて組み立てられ、その後 {place} に送られ、そこで接続が開かれます。',
      }),
      { place },
    ),
  'shared.executionPlace.workflow.reason.tcpScheme':
    'このワークフローの待ち受けステップは、ブラウザーでは開けない生の TCP ソケット（mqtt:// または mqtts://）を開きます。実行するにはデスクトップアプリまたはサーバーを接続してください。',
  'shared.desktopTeaser.cta': 'デスクトップアプリをダウンロード',
  'shared.desktopTeaser.openApp': 'デスクトップアプリで開く',
  'shared.desktopTeaser.launchApp': 'デスクトップアプリを開く',
  'shared.desktopTeaser.otherPlatforms': '他のプラットフォームとチャネル',
  'shared.desktopTeaser.badge': 'デスクトップアプリ',
  'shared.desktopTeaser.terminal.title': '統合ターミナル',
  'shared.desktopTeaser.terminal.body':
    'ワークスペースの中で本物のターミナルを開けます。お使いのシェルが、ルールやリクエストのすぐ隣でローカルに動作します。',
  'shared.desktopTeaser.git.title': 'Git 履歴',
  'shared.desktopTeaser.git.body':
    'ワークスペースのコミット履歴を、コミットごとの詳細とファイル差分つきで閲覧できます。',
  'shared.desktopTeaser.commit.title': 'コミット',
  'shared.desktopTeaser.commit.body':
    'ワークスペースの変更を確認してコミットできます。チェック可能なファイルツリー、ファイルごとの差分、コミットメッセージ欄つきです。',
  'shared.desktopTeaser.proxy.title': 'キャプチャプロキシ',
  'shared.desktopTeaser.proxy.body':
    '内蔵プロキシでライブの HTTP(S) トラフィックをキャプチャし、すべてのリクエストをその場で検査できます。',
  'shared.desktopTeaser.mcp.title': 'AI · MCP サーバー',
  'shared.desktopTeaser.mcp.body': '内蔵の MCP サーバーを通じて、AI アシスタントをワークスペースに接続できます。',
  'shared.desktopTeaser.liveNetwork.title': 'ライブネットワーク',
  'shared.desktopTeaser.liveNetwork.body':
    '拡張機能からストリーミングされるブラウザータブのトラフィックを、デスクトップアプリでライブに観察できます。DevTools は不要です。',
  'shared.desktopTeaser.secretManagers.title': 'シークレットマネージャー',
  'shared.desktopTeaser.secretManagers.body':
    '認証情報はシークレットマネージャーに保管し、Vault から参照できます。デスクトップアプリが接続を保持し、このコンピューター上のこのブラウザーのために解決します。',
  'shared.desktopTeaser.activityMonitor.title': 'アクティビティモニタ',
  'shared.desktopTeaser.activityMonitor.body':
    'デスクトップアプリが実行しているものと、それぞれにかかるコストを確認できます。プロセスとその CPU およびメモリを、リアルタイムで表示します。',
  'shared.desktopTeaser.serverAdmin.title': '管理',
  'shared.desktopTeaser.serverAdmin.body':
    'デスクトップアプリに付属する管理コンソールで、ユーザー、ペアリング済みデバイス、ワークスペースへのアクセスを管理できます。',
  'shared.desktopTeaser.license.title': 'ライセンス',
  'shared.desktopTeaser.license.body':
    'サーバーは最初の 6 人を無料で受け入れ、ライセンスはより大きなチームのためのシートを追加します。デスクトップアプリは自分のサーバーを動かし、そのシートとライセンスを管理します。',

  // ── Settings rows ──────────────────────────────────────────────────
  'shared.settingsRows.enabled': '有効',
  'shared.settingsRows.disabled': '無効',
  'shared.settingsRows.reset': '{label} をデフォルトに戻す',
} as const satisfies Catalog;
