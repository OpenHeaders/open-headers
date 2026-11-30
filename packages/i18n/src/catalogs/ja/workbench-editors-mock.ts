/**
 * Workbench editors — the mock editor, ja. Wire vocabulary (a
 * method, a path, `{{mock.<key>}}`) rides raw inside keyed values.
 */

import { plural } from '../../runtime';
import type { Catalog } from '../../types';

export const workbenchEditorsMock = {
  'workbench.editors.mock.notFound': 'モックが見つかりません。',
  'workbench.editors.mock.key': 'キー',
  'workbench.editors.mock.port': 'ポート',
  'workbench.editors.mock.routes.title': 'ルート',
  'workbench.editors.mock.routes.empty': 'ルートはまだありません。',
  'workbench.editors.mock.routes.add': '追加',
  'workbench.editors.mock.routes.addRoute': 'ルートを追加',
  'workbench.editors.mock.routes.addList': 'リストルートを追加',
  'workbench.editors.mock.routes.remove': 'ルートを削除',
  'workbench.editors.mock.route.method': 'メソッド',
  'workbench.editors.mock.route.pathUnread': 'このパスは読み取れないため、このルートはどの呼び出しにも応答しません。',
  'workbench.editors.mock.route.unknown':
    '種類「{kind}」のルートには新しいバージョンのアプリが必要です。そのまま保持されます。',
  'workbench.editors.mock.answers.title': '応答',
  'workbench.editors.mock.answers.hint': '「条件」が成り立つ最初の応答が返されます。',
  'workbench.editors.mock.answers.add': '応答を追加',
  'workbench.editors.mock.answers.empty': '応答はまだありません。このルートへの呼び出しは 404 を受け取ります。',
  'workbench.editors.mock.answer.remove': '応答を削除',
  'workbench.editors.mock.answer.unknown': '種類「{kind}」の応答 — 新しいバージョンのアプリが必要です',
  'workbench.editors.mock.answer.unnamed': '名前なし',
  'workbench.editors.mock.answer.otherwise': 'それ以外',
  'workbench.editors.mock.answer.whenCount': '条件 · {count}',
  'workbench.editors.mock.answer.neverGiven': '返されません — 上の応答が常に成り立ちます',
  'workbench.editors.mock.answer.name': '名前',
  'workbench.editors.mock.answer.when': '条件',
  'workbench.editors.mock.answer.whenHint': 'すべての行が成り立つ必要があります。行がなければ応答は常に成り立ちます。',
  'workbench.editors.mock.answer.status': 'ステータス',
  'workbench.editors.mock.answer.delay': '遅延',
  'workbench.editors.mock.answer.headers': 'ヘッダー',
  'workbench.editors.mock.answer.body': 'ボディ',
  'workbench.editors.mock.answer.headerLength': '送られません: 応答の長さはモック自身が設定します。',
  'workbench.editors.mock.answer.headerName': '送られません: この名前のヘッダーを持てる応答はありません。',
  'workbench.editors.mock.when.add': '行を追加',
  'workbench.editors.mock.when.removeAria': '行 {number} を削除',
  'workbench.editors.mock.when.colValue': '呼び出しの値',
  'workbench.editors.mock.when.colName': '名前',
  'workbench.editors.mock.when.colComparison': '比較',
  'workbench.editors.mock.when.unknown': '種類「{kind}」の行 — 新しいバージョンのアプリが必要です',
  'workbench.editors.mock.when.unread': '呼び出しのどの値も指していないため、この行は成り立ちません。',
  'workbench.editors.mock.when.badPattern': 'このパターンは読み取れないため、この行は成り立ちません。',
  'workbench.editors.mock.when.source.method': 'メソッド',
  'workbench.editors.mock.when.source.path': 'パス',
  'workbench.editors.mock.when.source.pathValue': 'パスの値',
  'workbench.editors.mock.when.source.query': 'クエリ',
  'workbench.editors.mock.when.source.header': 'ヘッダー',
  'workbench.editors.mock.when.source.body': 'ボディ',
  'workbench.editors.mock.when.source.bodyValue': 'ボディの値',
  'workbench.editors.mock.list.hint':
    'リストは自身のパスで GET と POST に、パスに id を続けた先で GET、PUT、PATCH、DELETE に応答します。',
  'workbench.editors.mock.list.seedRows': '初期行',
  'workbench.editors.mock.list.seedUnread': 'JSON のリストではないため、リストは空で始まります。',
  'workbench.editors.mock.settings.title': '設定',
  'workbench.editors.mock.settings.keyHint': 'リクエストはこのモックを {reference} と書いて指します。',
  'workbench.editors.mock.settings.keyInvalid':
    '英字、数字、ハイフン、アンダースコアのみで、先頭は英字か数字にします。',
  'workbench.editors.mock.settings.keyDuplicate': 'キーが重複: {reference} はモック「{name}」に届きます。',
  'workbench.editors.mock.settings.keyShared':
    'モック「{name}」も同じキーを持っています。{reference} はこのモックに届きます。',
  'workbench.editors.mock.settings.keyInUse': ({ count, reference }, locale) =>
    `${plural(locale, Number(count), { other: '{count} 件のリクエストが' })} ${reference} を指しており、新しいキーには追従しません。`,
  'workbench.editors.mock.settings.portHint': 'デスクトップアプリはこのポートでこのモックに応答します。',
  'workbench.editors.mock.deletedElsewhere': 'このモックは削除されました。',
  'workbench.editors.mock.saveFailed': 'モックを保存できませんでした。',
} as const satisfies Catalog;
