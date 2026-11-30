/**
 * Workbench editors — the mock editor. Wire vocabulary (a method, a
 * path, `{{mock.<key>}}`) rides raw inside keyed values.
 */

import { plural } from '../../runtime';
import type { Catalog } from '../../types';

export const workbenchEditorsMock = {
  'workbench.editors.mock.notFound': 'Mock not found.',
  'workbench.editors.mock.key': 'Key',
  'workbench.editors.mock.port': 'Port',
  'workbench.editors.mock.routes.title': 'Routes',
  'workbench.editors.mock.routes.empty': 'No routes yet.',
  'workbench.editors.mock.routes.add': 'Add',
  'workbench.editors.mock.routes.addRoute': 'Add a route',
  'workbench.editors.mock.routes.addList': 'Add a list route',
  'workbench.editors.mock.routes.remove': 'Remove route',
  'workbench.editors.mock.route.method': 'Method',
  'workbench.editors.mock.route.pathUnread': 'This path does not read, so the route answers no call.',
  'workbench.editors.mock.route.unknown':
    'A route of the kind "{kind}" needs a newer version of the app. It is kept as it is.',
  'workbench.editors.mock.answers.title': 'Answers',
  'workbench.editors.mock.answers.hint': 'The first whose "when" holds is given.',
  'workbench.editors.mock.answers.add': 'Add an answer',
  'workbench.editors.mock.answers.empty': 'No answers yet: a call to this route gets a 404.',
  'workbench.editors.mock.answer.remove': 'Remove answer',
  'workbench.editors.mock.answer.unknown': 'An answer of the kind "{kind}" — needs a newer version of the app',
  'workbench.editors.mock.answer.unnamed': 'Unnamed',
  'workbench.editors.mock.answer.otherwise': 'Otherwise',
  'workbench.editors.mock.answer.whenCount': 'When · {count}',
  'workbench.editors.mock.answer.neverGiven': 'never given — an answer above always holds',
  'workbench.editors.mock.answer.name': 'Name',
  'workbench.editors.mock.answer.when': 'When',
  'workbench.editors.mock.answer.whenHint': 'Every row must hold. With no rows the answer always holds.',
  'workbench.editors.mock.answer.status': 'Status',
  'workbench.editors.mock.answer.delay': 'Delay',
  'workbench.editors.mock.answer.headers': 'Headers',
  'workbench.editors.mock.answer.body': 'Body',
  'workbench.editors.mock.answer.headerLength': 'Left out: the mock sets the length of an answer itself.',
  'workbench.editors.mock.answer.headerName': 'Left out: no answer can carry a header of this name.',
  'workbench.editors.mock.when.add': 'Add a row',
  'workbench.editors.mock.when.removeAria': 'Remove row {number}',
  'workbench.editors.mock.when.colValue': 'Value of the call',
  'workbench.editors.mock.when.colName': 'Name',
  'workbench.editors.mock.when.colComparison': 'Comparison',
  'workbench.editors.mock.when.unknown': 'A row of the kind "{kind}" — needs a newer version of the app',
  'workbench.editors.mock.when.unread': 'Names no value of the call, so the row never holds.',
  'workbench.editors.mock.when.badPattern': 'This pattern does not read, so the row never holds.',
  'workbench.editors.mock.when.source.method': 'Method',
  'workbench.editors.mock.when.source.path': 'Path',
  'workbench.editors.mock.when.source.pathValue': 'Path value',
  'workbench.editors.mock.when.source.query': 'Query',
  'workbench.editors.mock.when.source.header': 'Header',
  'workbench.editors.mock.when.source.body': 'Body',
  'workbench.editors.mock.when.source.bodyValue': 'Body value',
  'workbench.editors.mock.list.hint':
    'A list answers GET and POST at its path, and GET, PUT, PATCH and DELETE at its path followed by an id.',
  'workbench.editors.mock.list.seedRows': 'Seed rows',
  'workbench.editors.mock.list.seedUnread': 'This is not a JSON list, so the list starts empty.',
  'workbench.editors.mock.settings.title': 'Settings',
  'workbench.editors.mock.settings.keyHint': 'A request names this mock as {reference}.',
  'workbench.editors.mock.settings.keyInvalid':
    'Letters, digits, hyphens and underscores, starting with a letter or a digit.',
  'workbench.editors.mock.settings.keyDuplicate': 'Duplicate key: {reference} reaches the mock "{name}".',
  'workbench.editors.mock.settings.keyShared': 'The mock "{name}" has this key too; {reference} reaches this one.',
  'workbench.editors.mock.settings.keyInUse': ({ count, reference }, locale) =>
    `${plural(locale, Number(count), { one: '{count} request names', other: '{count} requests name' })} ${reference} and will not follow the new key.`,
  'workbench.editors.mock.settings.portHint': 'The desktop app answers this mock on this port.',
  'workbench.editors.mock.deletedElsewhere': 'This mock was deleted.',
  'workbench.editors.mock.saveFailed': 'The mock could not be saved.',
} as const satisfies Catalog;
