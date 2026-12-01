/**
 * Workbench editors — the mock editor, ro. Wire vocabulary (a
 * method, a path, `{{mock.<key>}}`) rides raw inside keyed values.
 */

import { plural } from '../../runtime';
import type { Catalog } from '../../types';

export const workbenchEditorsMock = {
  'workbench.editors.mock.notFound': 'Mockul nu a fost găsit.',
  'workbench.editors.mock.key': 'Cheie',
  'workbench.editors.mock.port': 'Port',
  'workbench.editors.mock.routes.title': 'Rute',
  'workbench.editors.mock.routes.empty': 'Nicio rută încă.',
  'workbench.editors.mock.routes.add': 'Adaugă',
  'workbench.editors.mock.routes.addRoute': 'Adaugă o rută',
  'workbench.editors.mock.routes.addList': 'Adaugă o rută de listă',
  'workbench.editors.mock.routes.remove': 'Elimină ruta',
  'workbench.editors.mock.route.method': 'Metodă',
  'workbench.editors.mock.route.pathUnread': 'Această cale nu poate fi citită, deci ruta nu răspunde niciunui apel.',
  'workbench.editors.mock.route.unknown':
    'O rută de tipul „{kind}” are nevoie de o versiune mai nouă a aplicației. Este păstrată așa cum este.',
  'workbench.editors.mock.answers.title': 'Răspunsuri',
  'workbench.editors.mock.answers.hint': 'Se dă primul al cărui „când” este îndeplinit.',
  'workbench.editors.mock.answers.add': 'Adaugă un răspuns',
  'workbench.editors.mock.answers.empty': 'Niciun răspuns încă: un apel la această rută primește 404.',
  'workbench.editors.mock.answer.remove': 'Elimină răspunsul',
  'workbench.editors.mock.answer.unknown':
    'Un răspuns de tipul „{kind}” — are nevoie de o versiune mai nouă a aplicației',
  'workbench.editors.mock.answer.unnamed': 'Fără nume',
  'workbench.editors.mock.answer.otherwise': 'Altfel',
  'workbench.editors.mock.answer.whenCount': 'Când · {count}',
  'workbench.editors.mock.answer.neverGiven': 'nu se dă niciodată — un răspuns de mai sus este mereu îndeplinit',
  'workbench.editors.mock.answer.name': 'Nume',
  'workbench.editors.mock.answer.when': 'Când',
  'workbench.editors.mock.answer.whenHint':
    'Fiecare rând trebuie îndeplinit. Fără rânduri, răspunsul este mereu îndeplinit.',
  'workbench.editors.mock.answer.status': 'Stare',
  'workbench.editors.mock.answer.delay': 'Întârziere',
  'workbench.editors.mock.answer.headers': 'Antete',
  'workbench.editors.mock.answer.body': 'Corp',
  'workbench.editors.mock.answer.headerLength': 'Este omis: mockul stabilește singur lungimea unui răspuns.',
  'workbench.editors.mock.answer.headerName': 'Este omis: niciun răspuns nu poate purta un antet cu acest nume.',
  'workbench.editors.mock.when.add': 'Adaugă un rând',
  'workbench.editors.mock.when.removeAria': 'Elimină rândul {number}',
  'workbench.editors.mock.when.colValue': 'Valoarea apelului',
  'workbench.editors.mock.when.colName': 'Nume',
  'workbench.editors.mock.when.colComparison': 'Comparație',
  'workbench.editors.mock.when.unknown': 'Un rând de tipul „{kind}” — are nevoie de o versiune mai nouă a aplicației',
  'workbench.editors.mock.when.unread':
    'Nu numește nicio valoare a apelului, deci rândul nu este îndeplinit niciodată.',
  'workbench.editors.mock.when.badPattern': 'Acest tipar nu poate fi citit, deci rândul nu este îndeplinit niciodată.',
  'workbench.editors.mock.when.source.method': 'Metodă',
  'workbench.editors.mock.when.source.path': 'Cale',
  'workbench.editors.mock.when.source.pathValue': 'Valoare din cale',
  'workbench.editors.mock.when.source.query': 'Interogare',
  'workbench.editors.mock.when.source.header': 'Antet',
  'workbench.editors.mock.when.source.body': 'Corp',
  'workbench.editors.mock.when.source.bodyValue': 'Valoare din corp',
  'workbench.editors.mock.list.hint':
    'O listă răspunde la GET și POST la calea ei, și la GET, PUT, PATCH și DELETE la calea ei urmată de un id.',
  'workbench.editors.mock.list.seedRows': 'Rânduri inițiale',
  'workbench.editors.mock.list.seedUnread': 'Aceasta nu este o listă JSON, deci lista pornește goală.',
  'workbench.editors.mock.settings.title': 'Setări',
  'workbench.editors.mock.settings.keyHint': 'O cerere numește acest mock {reference}.',
  'workbench.editors.mock.settings.keyInvalid':
    'Litere, cifre, cratime și liniuțe de subliniere, începând cu o literă sau o cifră.',
  'workbench.editors.mock.settings.keyDuplicate': 'Cheie duplicată: {reference} ajunge la mockul „{name}”.',
  'workbench.editors.mock.settings.keyShared': 'Mockul „{name}” are și el această cheie; {reference} ajunge la acesta.',
  'workbench.editors.mock.settings.keyInUse': ({ count, reference }, locale) =>
    `${plural(locale, Number(count), {
      one: '{count} cerere numește',
      few: '{count} cereri numesc',
      other: '{count} de cereri numesc',
    })} ${reference} și nu vor urma noua cheie.`,
  'workbench.editors.mock.settings.portHint': 'Aplicația desktop răspunde pentru acest mock pe acest port.',
  'workbench.editors.mock.deletedElsewhere': 'Acest mock a fost șters.',
  'workbench.editors.mock.saveFailed': 'Mockul nu a putut fi salvat.',
  'workbench.editors.mock.run.start': 'Pornire',
  'workbench.editors.mock.run.unsaved': 'Modificările nesalvate rulează după ce sunt salvate.',
  'workbench.editors.mock.run.portInUseByMock': 'Portul {port} este folosit de mockul „{name}”.',
  'workbench.editors.mock.run.portInUse': 'Portul {port} este folosit de alt program.',
  'workbench.editors.mock.run.portNotAllowed': 'Acest computer nu permite portul {port}.',
  'workbench.editors.mock.run.bindFailed': 'Mockul nu a putut asculta pe portul {port}.',
  'workbench.editors.mock.run.bindFailedCode': 'Mockul nu a putut asculta pe portul {port} ({code}).',
  'workbench.editors.mock.run.otherPort': 'Pornire pe alt port doar de această dată',
  'workbench.editors.mock.run.noMock': 'Acest mock nu este încă salvat aici.',
  'workbench.editors.mock.run.noPlace': 'Actualizați aplicația desktop pentru a rula mockuri.',
  'workbench.editors.mock.run.tooLarge': 'Acest mock are {size}; aplicația desktop acceptă cel mult {max}.',
  'workbench.editors.mock.run.unreachable':
    'Aplicația desktop nu a răspuns; un mock pornit acolo poate rula în continuare.',
  'workbench.editors.mock.run.refused': 'Aplicația desktop a refuzat: {error}',
  'workbench.editors.mock.run.startFailed': 'Mockul nu a putut fi pornit.',
  'workbench.editors.mock.run.stopFailed': 'Mockul nu a putut fi oprit.',
  'workbench.editors.mock.run.updateFailed': 'Mockul care rulează nu a putut fi actualizat.',
} as const satisfies Catalog;
