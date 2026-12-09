/**
 * Workbench editors — the API spec editor — Japanese. Mirrors
 * `catalogs/en/workbench-editors-spec.ts` key for key. Outline group
 * labels mirror the document's own keywords (`paths:`, `components:`,
 * `schemas:`, AsyncAPI `channels:`/`operations:`, proto `package` /
 * `import` / `service` / `message` / `enum`) and ride raw; `Files` is
 * app grouping and translates（ファイル）. The AsyncAPI Send/Receive
 * badges mirror the document's `action` enum and stay raw — a
 * different referent from the Send button mint 送信. `ROOT` badge raw;
 * `baseUrl` verbatim as a bare variable name (never compounded).
 * Field chips translate per the de/es parity lock (名前 / 説明 /
 * ヘッダー / パラメーター / ボディ) with `auth` riding raw as the
 * code-ish field id. 仕様 = spec; コレクション = collection;
 * アウトライン = the outline (document tree); 概要 = the Overview pane
 * title. MINTS: streaming modes ユナリー / サーバーストリーミング /
 * クライアントストリーミング / 双方向ストリーミング — editors-grpc ja
 * MUST reuse; Root ファイル = Root file (Root raw, half-width space).
 */

import { plural } from '../../runtime';
import type { Catalog } from '../../types';

export const workbenchEditorsSpec = {
  // ── Spec editor (API specification documents) ─────────────────────
  'workbench.editors.spec.notFound': '仕様が見つかりません。',
  'workbench.editors.spec.deletedElsewhere': 'この仕様は別のセッションで削除されました。',
  'workbench.editors.spec.saveFailed': '仕様を保存できませんでした。',
  'workbench.editors.spec.toolbar.goToSymbol': 'シンボルへ移動',
  'workbench.editors.spec.convert.refused': 'テキストを変換できませんでした: {reason}',
  'workbench.editors.spec.convert.confirmTitle': 'JSON に変換しますか？',
  'workbench.editors.spec.convert.confirmBody': ({ count }, locale) =>
    plural(locale, Number(count), {
      other:
        'この YAML には {count} 件のコメントがあります。JSON はコメントを保持できないため、コメントは残りません。元に戻すと YAML に戻ります。',
    }),
  'workbench.editors.spec.convert.confirmOk': '変換',
  'workbench.editors.spec.nameKept':
    'ファイル名は {name} のままです。この仕様には {taken} という名前のファイルが既にあります。',
  'workbench.editors.spec.outline.renameHoldsYaml':
    'このファイルの内容は YAML のため、名前を .json で終わらせることはできません。',
  'workbench.editors.spec.outline.renameHoldsJson': 'このファイルの内容は JSON のため、名前は .json で終わります。',
  'workbench.editors.spec.validation.clean': '問題は見つかりませんでした',
  'workbench.editors.spec.validation.errors': ({ count }, locale) =>
    plural(locale, Number(count), { other: '{count} 件のエラー' }),
  'workbench.editors.spec.validation.warnings': ({ count }, locale) =>
    plural(locale, Number(count), { other: '{count} 件の警告' }),
  'workbench.editors.spec.validation.hints': ({ count }, locale) =>
    plural(locale, Number(count), { other: '{count} 件のヒント' }),
  'workbench.editors.spec.problems.line': '{line} 行',
  'workbench.editors.spec.rules.builtIn': '{format} ルール（組み込み）',
  'workbench.editors.spec.rules.fromRulesFile': '{format} ルール（ルールファイル）',
  'workbench.editors.spec.rules.rulesFileNotUsed': '{format} ルール（組み込み）: ルールファイルは使用されませんでした',
  'workbench.editors.spec.rules.leftOut': ({ count }, locale) =>
    plural(locale, Number(count), { other: 'ほか {count} 件は一覧にありません' }),
  'workbench.editors.spec.rules.elsewhere': '{format} ルールは Chrome と Edge で実行されます',
  'workbench.editors.spec.rules.gaveUp': 'このテキストではルールが完了しませんでした',
  'workbench.editors.spec.rules.failed': 'ルールを実行できませんでした: {reason}',
  'workbench.editors.spec.rules.checking': 'ルールを確認中…',
  'workbench.editors.spec.rules.again': '再試行',
  'workbench.editors.spec.lint.button': 'Lint',
  'workbench.editors.spec.lint.tab.here': 'このエディター',
  'workbench.editors.spec.lint.tab.command': 'コマンド',
  'workbench.editors.spec.lint.tab.ci': 'CI',
  'workbench.editors.spec.lint.showCommand': 'コマンドを表示',
  'workbench.editors.spec.lint.ci.provider': 'プロバイダー',
  'workbench.editors.spec.lint.command.run': 'ターミナルで実行',
  'workbench.editors.spec.lint.command.noFolder': 'このワークスペースにはディスク上のフォルダーがありません。',
  'workbench.editors.spec.lint.command.installBody':
    'この行は oh コマンドラインツールで実行されますが、まだこのマシンにインストールされていません。任意のターミナルで次を実行してインストールし、もう一度「ターミナルで実行」を押してください：',
  'workbench.editors.spec.lint.notCheckedHere':
    'ここでは {format} ルールでこのテキストを確認していません。コマンド {command} で確認できます。',
  'workbench.editors.spec.lint.formatHasNoRules':
    'この形式にはルールがありません。テキストが解析できるかどうかだけを確認します。',
  'workbench.editors.spec.lint.command.how':
    'ワークスペースフォルダーのルートで実行すると、保存済みのファイルを確認します。',
  'workbench.editors.spec.lint.command.pathHeld':
    'この仕様のパスには、シェルが独自に解釈する文字が含まれています。{placeholder} の代わりにパスを入力してください。',
  'workbench.editors.spec.rulesFile.empty': 'このワークスペースにはルールファイルがありません。',
  'workbench.editors.spec.rulesFile.start': 'ルールファイルを書き始める',
  'workbench.editors.spec.rulesFile.reads': 'ルールファイルは有効です',
  'workbench.editors.spec.rulesFile.elsewhere': 'ルールファイルは Chrome と Edge で確認されます',
  'workbench.editors.spec.rulesFile.tooLong': 'ルールファイルが長すぎるため保存できません。最大 {max} 文字です。',
  'workbench.editors.spec.rulesFile.saveFailed': 'ルールファイルを保存できませんでした。',
  'workbench.editors.spec.rulesFile.refusal.tooLarge': 'テキストがルールファイルに許される大きさを超えています',
  'workbench.editors.spec.rulesFile.refusal.unreadable': 'テキストを YAML または JSON として読み取れません',
  'workbench.editors.spec.rulesFile.refusal.notARulesFile':
    'これはルールファイルではありません：rules も extends もありません',
  'workbench.editors.spec.rulesFile.refusal.unknownKey': 'ルールファイルのこの位置にキー「{name}」は置けません',
  'workbench.editors.spec.rulesFile.refusal.unknownSet': '「{name}」は組み込みのルールセットではありません',
  'workbench.editors.spec.rulesFile.refusal.unknownSetUnnamed': 'これは組み込みのルールセットの名前ではありません',
  'workbench.editors.spec.rulesFile.refusal.ruleName': '「{name}」はルールの名前として使えません',
  'workbench.editors.spec.rulesFile.refusal.unknownRule':
    'このファイルが拡張するルールセットに「{name}」というルールはありません',
  'workbench.editors.spec.rulesFile.refusal.unknownFunction': '「{name}」はルールで使える関数ではありません',
  'workbench.editors.spec.rulesFile.refusal.unknownFunctionUnnamed': 'このルールには関数が指定されていません',
  'workbench.editors.spec.rulesFile.refusal.evaluatedText':
    'ルールファイルのテキストに {mark} を含めることはできません',
  'workbench.editors.spec.rulesFile.refusal.fieldAsPath': 'ここでの field は名前です。$ で始まるパスは使えません',
  'workbench.editors.spec.rulesFile.refusal.given.other': 'この given はルールファイルに書けません',
  'workbench.editors.spec.rulesFile.refusal.given.noRoot': 'given はドキュメントのルート $ から始めます',
  'workbench.editors.spec.rulesFile.refusal.given.tooLong': 'この given は許される長さを超えています',
  'workbench.editors.spec.rulesFile.refusal.given.unknownStep':
    'この given にはルールファイルに書けないステップがあります',
  'workbench.editors.spec.rulesFile.refusal.given.openName':
    'この given の引用符付きの名前が閉じられていないか、バックスラッシュまたは改行を含んでいます',
  'workbench.editors.spec.rulesFile.refusal.given.unclosed':
    'この given のフィルターが閉じられていないか、パスの終わりの後にテキストが続いています',
  'workbench.editors.spec.rulesFile.refusal.given.call':
    'この given のフィルターが何かを呼び出しています。ルールファイルではできません',
  'workbench.editors.spec.rulesFile.refusal.given.computedMember':
    'この given のフィルターが名前またはインデックス以外でメンバーにアクセスしています',
  'workbench.editors.spec.rulesFile.refusal.given.refusedName':
    'この given はルールファイルで使えない名前を使っています',
  'workbench.editors.spec.rulesFile.refusal.given.unknownWord':
    'この given のフィルターにルールファイルが認識しない語または記号があります',
  'workbench.editors.spec.rulesFile.refusal.given.tooDeep': 'この given のフィルターのネストが深すぎます',
  'workbench.editors.spec.rulesFile.refusal.engine': 'ルールエンジンがこのファイルを拒否しました',
  'workbench.editors.spec.rulesFile.refusal.unnamed': 'ルールファイルにこれを含めることはできません',
  'workbench.editors.spec.outline.rootBadge': 'ROOT',
  'workbench.editors.spec.outline.makeRoot': 'Root ファイルに指定',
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
  'workbench.editors.spec.outline.groups.files': 'ファイル',
  'workbench.editors.spec.outline.streaming.unary': 'ユナリー',
  'workbench.editors.spec.outline.streaming.server': 'サーバーストリーミング',
  'workbench.editors.spec.outline.streaming.client': 'クライアントストリーミング',
  'workbench.editors.spec.outline.streaming.bidi': '双方向ストリーミング',
  'workbench.editors.spec.outline.action.send': 'Send',
  'workbench.editors.spec.outline.action.receive': 'Receive',
  'workbench.editors.spec.outline.add.server': 'サーバーを追加',
  'workbench.editors.spec.outline.add.tag': 'タグを追加',
  'workbench.editors.spec.outline.add.path': 'パスを追加',
  'workbench.editors.spec.outline.add.operation': '操作を追加',
  'workbench.editors.spec.outline.add.schema': 'スキーマを追加',
  'workbench.editors.spec.outline.add.securityScheme': 'セキュリティスキームを追加',
  'workbench.editors.spec.outline.add.securityRequirement': 'セキュリティ要件を追加',
  'workbench.editors.spec.outline.add.channel': 'チャンネルを追加',
  'workbench.editors.spec.outline.add.message': 'メッセージを追加',
  'workbench.editors.spec.outline.add.field': 'フィールドを追加',
  'workbench.editors.spec.outline.add.type': '型を追加',
  'workbench.editors.spec.outline.add.interface': 'インターフェースを追加',
  'workbench.editors.spec.outline.add.union': 'ユニオンを追加',
  'workbench.editors.spec.outline.add.enum': '列挙型を追加',
  'workbench.editors.spec.outline.add.input': '入力型を追加',
  'workbench.editors.spec.outline.add.scalar': 'スカラーを追加',
  'workbench.editors.spec.outline.add.directive': 'ディレクティブを追加',
  'workbench.editors.spec.outline.add.service': 'サービスを追加',
  'workbench.editors.spec.outline.add.rpc': 'RPC を追加',
  'workbench.editors.spec.outline.add.serverVariable': 'サーバー変数を追加',
  'workbench.editors.spec.outline.add.reply': 'リプライを追加',
  'workbench.editors.spec.outline.add.replyAddress': 'リプライアドレスを追加',
  'workbench.editors.spec.outline.add.parameter': 'パラメーターを追加',
  'workbench.editors.spec.outline.add.correlationId': '相関 ID を追加',
  'workbench.editors.spec.outline.add.operationTrait': '操作トレイトを追加',
  'workbench.editors.spec.outline.add.messageTrait': 'メッセージトレイトを追加',
  'workbench.editors.spec.outline.add.externalDocs': '外部ドキュメントを追加',
  'workbench.editors.spec.outline.add.serverBinding': 'サーバーバインディングを追加',
  'workbench.editors.spec.outline.add.channelBinding': 'チャンネルバインディングを追加',
  'workbench.editors.spec.outline.add.operationBinding': '操作バインディングを追加',
  'workbench.editors.spec.outline.add.messageBinding': 'メッセージバインディングを追加',
  'workbench.editors.spec.face.code': 'コード',
  'workbench.editors.spec.face.visual': 'ビジュアル',
  'workbench.editors.spec.visual.none': 'ビジュアルは AsyncAPI 3 のドキュメントを読みます。',
  'workbench.editors.spec.visual.behind': 'このテキストは解析できません。ページは最後に解析できたテキストのものです。',
  'workbench.editors.spec.visual.add': '追加',
  'workbench.editors.spec.visual.showInCode': 'コードで表示',
  'workbench.editors.spec.visual.rename': '名前を変更',
  'workbench.editors.spec.visual.delete': '削除',
  'workbench.editors.spec.visual.deleteTitle': '{name} を削除しますか？',
  'workbench.editors.spec.visual.deleteUsedBy': '{names} にあるこの部分への参照は、書かれたまま残ります。',
  'workbench.editors.spec.visual.removeMember': '{value} を削除',
  'workbench.editors.spec.visual.more.kinds': 'その他の種類',
  'workbench.editors.spec.visual.more.kindsNote': 'このテキストにないもの',
  'workbench.editors.spec.visual.more.fields': 'その他のフィールド',
  'workbench.editors.spec.visual.more.fieldsNote': 'この部分がさらに記述できて、まだ記述していないもの。',
  'workbench.editors.spec.visual.lack.servers': 'アプリケーションの接続先。ホストとそのプロトコルです。',
  'workbench.editors.spec.visual.lack.channels': 'メッセージが流れるアドレスです。',
  'workbench.editors.spec.visual.lack.operations': 'アプリケーションがチャンネルで送信または受信するものです。',
  'workbench.editors.spec.visual.lack.components.schemas': 'ペイロードやヘッダーが参照するデータの形です。',
  'workbench.editors.spec.visual.lack.components.messages':
    '一度だけ書き、それを運ぶチャンネルから使うメッセージです。',
  'workbench.editors.spec.visual.lack.components.securitySchemes':
    'クライアントがサーバーに自分が誰かを証明する方法です。',
  'workbench.editors.spec.visual.lack.components.servers': '一度だけ書き、参照して使うサーバーです。',
  'workbench.editors.spec.visual.lack.components.serverVariables': 'ホストのうち変わる部分と、その許可された値です。',
  'workbench.editors.spec.visual.lack.components.channels': '一度だけ書き、参照して使うチャンネルです。',
  'workbench.editors.spec.visual.lack.components.operations': '一度だけ書き、参照して使う操作です。',
  'workbench.editors.spec.visual.lack.components.replies': '応答が返ってくる場所と、そのメッセージです。',
  'workbench.editors.spec.visual.lack.components.replyAddresses': 'メッセージのどこから応答のアドレスを読むかです。',
  'workbench.editors.spec.visual.lack.components.parameters': 'チャンネルのアドレスのうち変わる部分です。',
  'workbench.editors.spec.visual.lack.components.correlationIds':
    'メッセージのどこから、応答と問いを結ぶ ID を読むかです。',
  'workbench.editors.spec.visual.lack.components.operationTraits': '複数の操作が共有するフィールドです。',
  'workbench.editors.spec.visual.lack.components.messageTraits': '複数のメッセージが共有するフィールドです。',
  'workbench.editors.spec.visual.lack.components.tags': '説明の付いたタグで、名前で使います。',
  'workbench.editors.spec.visual.lack.components.externalDocs': 'ドキュメントの外にある資料へのリンクです。',
  'workbench.editors.spec.visual.lack.components.serverBindings': 'サーバーがプロトコルについて定めるものです。',
  'workbench.editors.spec.visual.lack.components.channelBindings': 'チャンネルがプロトコルについて定めるものです。',
  'workbench.editors.spec.visual.lack.components.operationBindings': '操作がプロトコルについて定めるものです。',
  'workbench.editors.spec.visual.lack.components.messageBindings': 'メッセージがプロトコルについて定めるものです。',
  'workbench.editors.spec.preview.empty': '仕様を開くと、カーソルがある部分をここで読めます。',
  'workbench.editors.spec.preview.unread': 'このテキストは解析できないため、表示できる部分がありません。',
  'workbench.editors.spec.preview.button': 'プレビュー',
  'workbench.editors.spec.preview.behind': 'このテキストは解析できません。カードは最後に解析できたテキストのものです。',
  'workbench.editors.spec.preview.external': '別のファイルへの参照は書かれたとおりに表示され、読み込まれません。',
  'workbench.editors.spec.preview.required': '必須',
  'workbench.editors.spec.preview.fact.termsOfService': '利用規約',
  'workbench.editors.spec.preview.fact.contact': '連絡先',
  'workbench.editors.spec.preview.fact.license': 'ライセンス',
  'workbench.editors.spec.preview.fact.externalDocs': 'ドキュメント',
  'workbench.editors.spec.preview.fact.id': 'ID',
  'workbench.editors.spec.preview.fact.defaultContentType': 'コンテンツタイプ',
  'workbench.editors.spec.preview.fact.contentType': 'コンテンツタイプ',
  'workbench.editors.spec.preview.fact.tags': 'Tags',
  'workbench.editors.spec.preview.fact.title': 'タイトル',
  'workbench.editors.spec.preview.fact.summary': '概要',
  'workbench.editors.spec.preview.fact.host': 'ホスト',
  'workbench.editors.spec.preview.fact.pathname': 'パス',
  'workbench.editors.spec.preview.fact.protocol': 'プロトコル',
  'workbench.editors.spec.preview.fact.protocolVersion': 'プロトコルバージョン',
  'workbench.editors.spec.preview.fact.address': 'アドレス',
  'workbench.editors.spec.preview.fact.action': 'アクション',
  'workbench.editors.spec.preview.fact.channel': 'Channel',
  'workbench.editors.spec.preview.fact.messages': 'Messages',
  'workbench.editors.spec.preview.fact.name': '名前',
  'workbench.editors.spec.preview.fact.location': '場所',
  'workbench.editors.spec.preview.fact.type': 'タイプ',
  'workbench.editors.spec.preview.fact.scheme': 'スキーム',
  'workbench.editors.spec.preview.fact.bearerFormat': 'Bearer 形式',
  'workbench.editors.spec.preview.fact.openIdConnectUrl': 'OpenID Connect URL',
  'workbench.editors.spec.preview.fact.url': 'URL',
  'workbench.editors.spec.preview.fact.correlationId': '相関 ID',
  'workbench.editors.spec.preview.fact.scopes': 'スコープ',
  'workbench.editors.spec.preview.fact.format': 'フォーマット',
  'workbench.editors.spec.preview.fact.const': '定数',
  'workbench.editors.spec.preview.fact.default': 'デフォルト',
  'workbench.editors.spec.preview.fact.enum': '許可される値',
  'workbench.editors.spec.preview.fact.minimum': '最小値',
  'workbench.editors.spec.preview.fact.maximum': '最大値',
  'workbench.editors.spec.preview.fact.minLength': '最小長',
  'workbench.editors.spec.preview.fact.maxLength': '最大長',
  'workbench.editors.spec.preview.fact.pattern': 'パターン',
  'workbench.editors.spec.preview.fact.examples': '例',
  'workbench.editors.spec.preview.fact.deprecated': '非推奨',
  'workbench.editors.spec.preview.fact.items': '項目',
  'workbench.editors.spec.preview.heading.cookies': 'Cookies',
  'workbench.editors.spec.preview.heading.responses': 'レスポンス',
  'workbench.editors.spec.preview.heading.variables': '変数',
  'workbench.editors.spec.preview.heading.usedBy': '使用元',
  'workbench.editors.spec.preview.usedByNone': 'これを参照しているものはありません。',
  'workbench.editors.spec.preview.heading.payload': 'ペイロード',
  'workbench.editors.spec.preview.heading.example': '例',
  'workbench.editors.spec.preview.heading.reply': '返信',
  'workbench.editors.spec.preview.note.everyServer': 'ドキュメントのすべてのサーバーが対象です。',
  'workbench.editors.spec.preview.note.everyMessage':
    'メッセージが指定されていないため、チャネルのすべてのメッセージが対象になります。',
  'workbench.editors.spec.preview.note.madeFromSchema': 'スキーマから生成されました。',
  'workbench.editors.spec.generate.button': 'コレクションを生成',
  'workbench.editors.spec.generate.collectionsButton': 'コレクション',
  'workbench.editors.spec.generate.popoverTitle': '生成されたコレクション',
  'workbench.editors.spec.generate.modalTitle': 'コレクションを生成',
  'workbench.editors.spec.generate.namePlaceholder': 'コレクション名',
  'workbench.editors.spec.generate.nameRequired': 'コレクションには名前が必要です',
  'workbench.editors.spec.generate.dirtyHint':
    'エディターの未保存の変更は含まれません。生成は最後に保存したドキュメントを使います。',
  'workbench.editors.spec.generate.parseFailed': 'この仕様は解析できません',
  'workbench.editors.spec.generate.requestsCount': ({ count }, locale) =>
    plural(locale, Number(count), { other: '{count} 件のリクエスト' }),
  'workbench.editors.spec.generate.foldersCount': ({ count }, locale) =>
    plural(locale, Number(count), { other: '{count} 個のフォルダー' }),
  'workbench.editors.spec.generate.variablesCount': ({ count }, locale) =>
    plural(locale, Number(count), { other: '{count} 個のコレクション変数' }),
  'workbench.editors.spec.generate.action': '生成',
  'workbench.editors.spec.generate.success': '「{name}」を生成しました：{summary}',
  'workbench.editors.spec.generate.failed': 'コレクションを作成できませんでした。',
  'workbench.editors.spec.generate.linkFailed':
    'コレクションは生成されましたが、仕様へのリンクの記録に失敗しました。この一覧には表示されません。',
  'workbench.editors.spec.generate.field.name': '名前',
  'workbench.editors.spec.generate.field.requestNames': 'リクエスト名',
  'workbench.editors.spec.generate.field.requestNamesHelp':
    '概要を使います。操作に概要がない場合は ID、次にメソッドとパスを使います。',
  'workbench.editors.spec.generate.field.folders': 'フォルダー',
  'workbench.editors.spec.generate.field.foldersHelp': 'タグごとに 1 つ、パスの各段階ごとに 1 つ、またはなし。',
  'workbench.editors.spec.generate.field.optionalParameters': '任意のパラメーター',
  'workbench.editors.spec.generate.field.optionalParametersHelp': '各リクエストでオフ、またはオン。',
  'workbench.editors.spec.generate.field.deprecatedOperations': '非推奨の操作',
  'workbench.editors.spec.generate.field.deprecatedOperationsHelp': '含めて印を付けるか、除外します。',
  'workbench.editors.spec.generate.field.authorizationHelp':
    'コレクションに置いて継承するか、各リクエストに書き込みます。',
  'workbench.editors.spec.generate.option.summary': '概要',
  'workbench.editors.spec.generate.option.path': 'パス',
  'workbench.editors.spec.generate.option.none': 'なし',
  'workbench.editors.spec.generate.option.off': 'オフ',
  'workbench.editors.spec.generate.option.on': 'オン',
  'workbench.editors.spec.generate.option.included': '含める',
  'workbench.editors.spec.generate.option.leftOut': '除外',
  'workbench.editors.spec.generate.option.inherited': '継承',
  'workbench.editors.spec.generate.option.eachRequest': '各リクエスト',
  'workbench.editors.spec.generate.more': 'その他',
  'workbench.editors.spec.generate.treeCaption': '生成されるもの',
  'workbench.editors.spec.generateProto.blurb':
    'この仕様からコレクションを生成します。サービスのメソッドは、例のメッセージが事前入力された gRPC リクエストになり、サービスごとのフォルダーにまとめられます。コレクションはこの仕様にリンクされたままになります。',
  'workbench.editors.spec.generateProto.requestsCount': ({ count }, locale) =>
    plural(locale, Number(count), { other: '{count} 件の gRPC リクエスト' }),
  'workbench.editors.spec.generateProto.empty': 'ドキュメントには生成元となるサービスメソッドが宣言されていません。',
  'workbench.editors.spec.generateProto.partial': '欠けのある生成：{created} 件作成、{failed} 件失敗。',
  'workbench.editors.spec.generateWs.blurb':
    'この仕様からコレクションを生成します。操作は、ドキュメントの ws/wss サーバーを対象とする WebSocket リクエスト、または mqtt サーバーを対象とする MQTT リクエストになり、チャネルのスキーマから例のメッセージが事前入力されます。コレクションはこの仕様にリンクされたままになります。',
  'workbench.editors.spec.generateWs.requestsCount': ({ count }, locale) =>
    plural(locale, Number(count), { other: '{count} 件の WebSocket リクエスト' }),
  'workbench.editors.spec.generateWs.mqttRequestsCount': ({ count }, locale) =>
    plural(locale, Number(count), { other: '{count} 件の MQTT リクエスト' }),
  'workbench.editors.spec.generateWs.empty': 'ドキュメントには生成元となる操作が宣言されていません。',
  'workbench.editors.spec.generateWs.noServer':
    'ドキュメントには接続先となる ws、wss、または mqtt サーバーが宣言されていません。',
  'workbench.editors.spec.generateWs.partial': '欠けのある生成：{created} 件作成、{failed} 件失敗。',
  'workbench.editors.spec.generateWs.skippedUnknownChannel': ({ count, operations }, locale) =>
    `${plural(locale, Number(count), {
      other: '{count} 件の操作を除外しました',
    })}（${operations}）。ドキュメントに該当するチャネルがありません。`,
  'workbench.editors.spec.generateGraphql.blurb':
    'このスキーマからコレクションを生成します。Query と Mutation のルートフィールドは、ドキュメントと例の変数が事前入力された GraphQL リクエストになり、両方がある場合はルート型ごとのフォルダーにまとめられます。subscription のフィールドは除外されます。コレクションはこの仕様にリンクされたままになります。',
  'workbench.editors.spec.generateGraphql.requestsCount': ({ count }, locale) =>
    plural(locale, Number(count), { other: '{count} 件の GraphQL リクエスト' }),
  'workbench.editors.spec.generateGraphql.empty':
    'スキーマには生成元となる Query または Mutation のフィールドが宣言されていません。',
  'workbench.editors.spec.generateGraphql.partial': '欠けのある生成：{created} 件作成、{failed} 件失敗。',
  'workbench.editors.spec.generateGraphql.urlPlaceholder': 'https://api.openheaders.com/graphql',
  'workbench.editors.spec.generateGraphql.urlHint':
    '生成されるすべてのリクエストはこのエンドポイントを対象にします。後で URL を埋めるには空のままにしてください。',
  'workbench.editors.spec.generateGraphql.subscriptionsSkipped': ({ count, fields }, locale) =>
    `${plural(locale, Number(count), {
      other: '{count} 件の subscription フィールドを除外しました',
    })}（${fields}）。subscription には対応していません。`,
  'workbench.editors.spec.generateGraphql.problem': 'スキーマの問題：{message}',
  'workbench.editors.spec.update.button': '更新',
  'workbench.editors.spec.update.protoUnavailable':
    'Protobuf 仕様からの更新はまだ利用できません。変更を取り込むには新しいコレクションを生成してください。',
  'workbench.editors.spec.update.graphqlUnavailable':
    'GraphQL スキーマからの更新はまだ利用できません。変更を取り込むには新しいコレクションを生成してください。',
  'workbench.editors.spec.update.inSyncBadge': '保存済みドキュメントと同期しています',
  'workbench.editors.spec.update.driftedBadge': '前回の更新以降に仕様が変更されました',
  'workbench.editors.spec.update.modalTitle': 'コレクションを更新',
  'workbench.editors.spec.update.blurb':
    '保存済みドキュメントと「{name}」の差分を確認し、選択した更新を適用します。チェックを外した行はそのままです。',
  'workbench.editors.spec.update.dirtyHint':
    'エディターの未保存の変更は含まれません。更新は最後に保存したドキュメントを使います。',
  'workbench.editors.spec.update.parseFailed': 'この仕様は解析できません',
  'workbench.editors.spec.update.inSync':
    'リクエスト単位の差分はありません。適用するとコレクションが保存済みドキュメントと同期済みとして記録されます。',
  'workbench.editors.spec.update.groupAdded': '追加（{count}）',
  'workbench.editors.spec.update.groupChanged': '変更（{count}）',
  'workbench.editors.spec.update.groupRemoved': '仕様から削除（{count}）',
  'workbench.editors.spec.update.removeHint': 'チェックを外したリクエストはコレクションに残ります。',
  'workbench.editors.spec.update.groupCollection': 'コレクション',
  'workbench.editors.spec.update.variablesRow': 'コレクション変数',
  'workbench.editors.spec.update.authRow': 'コレクションの認証',
  'workbench.editors.spec.update.field.name': '名前',
  'workbench.editors.spec.update.field.description': '説明',
  'workbench.editors.spec.update.field.url': 'URL',
  'workbench.editors.spec.update.field.headers': 'ヘッダー',
  'workbench.editors.spec.update.field.params': 'パラメーター',
  'workbench.editors.spec.update.field.pathParams': 'パスパラメーター',
  'workbench.editors.spec.update.field.auth': 'auth',
  'workbench.editors.spec.update.field.body': 'ボディ',
  'workbench.editors.spec.update.action': ({ count }, locale) =>
    plural(locale, Number(count), { other: '{count} 件の更新を適用' }),
  'workbench.editors.spec.update.markInSync': '同期済みにする',
  'workbench.editors.spec.update.hashNote':
    '適用するとこのドキュメントのバージョンがコレクションのリンクに記録されるため、チェックを外した行があってもリンクは同期済みと読まれます。',
  'workbench.editors.spec.update.success': '「{name}」を更新しました：{count} 件適用',
  'workbench.editors.spec.update.partial':
    '{applied} 件適用、{failed} 件失敗。コレクションは部分的に更新されている可能性があります。',
  'workbench.editors.spec.update.failed': 'コレクションを更新できませんでした。',
} as const satisfies Catalog;
