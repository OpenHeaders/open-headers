/**
 * Workbench editors — the mock editor, de. Wire vocabulary (a
 * method, a path, `{{mock.<key>}}`) rides raw inside keyed values.
 */

import { plural } from '../../runtime';
import type { Catalog } from '../../types';

export const workbenchEditorsMock = {
  'workbench.editors.mock.notFound': 'Mock nicht gefunden.',
  'workbench.editors.mock.key': 'Schlüssel',
  'workbench.editors.mock.port': 'Port',
  'workbench.editors.mock.routes.title': 'Routen',
  'workbench.editors.mock.routes.empty': 'Noch keine Routen.',
  'workbench.editors.mock.routes.add': 'Hinzufügen',
  'workbench.editors.mock.routes.addRoute': 'Route hinzufügen',
  'workbench.editors.mock.routes.addList': 'Listenroute hinzufügen',
  'workbench.editors.mock.routes.remove': 'Route entfernen',
  'workbench.editors.mock.route.method': 'Methode',
  'workbench.editors.mock.route.pathUnread':
    'Dieser Pfad lässt sich nicht lesen, daher beantwortet die Route keinen Aufruf.',
  'workbench.editors.mock.route.unknown':
    'Eine Route der Art „{kind}“ braucht eine neuere Version der App. Sie bleibt, wie sie ist.',
  'workbench.editors.mock.answers.title': 'Antworten',
  'workbench.editors.mock.answers.hint': 'Gegeben wird die erste, deren „Wenn“ zutrifft.',
  'workbench.editors.mock.answers.add': 'Antwort hinzufügen',
  'workbench.editors.mock.answers.empty': 'Noch keine Antworten: Ein Aufruf dieser Route erhält 404.',
  'workbench.editors.mock.answer.remove': 'Antwort entfernen',
  'workbench.editors.mock.answer.unknown': 'Eine Antwort der Art „{kind}“ – braucht eine neuere Version der App',
  'workbench.editors.mock.answer.unnamed': 'Unbenannt',
  'workbench.editors.mock.answer.otherwise': 'Sonst',
  'workbench.editors.mock.answer.whenCount': 'Wenn · {count}',
  'workbench.editors.mock.answer.neverGiven': 'wird nie gegeben – eine Antwort darüber trifft immer zu',
  'workbench.editors.mock.answer.name': 'Name',
  'workbench.editors.mock.answer.when': 'Wenn',
  'workbench.editors.mock.answer.whenHint': 'Jede Zeile muss zutreffen. Ohne Zeilen trifft die Antwort immer zu.',
  'workbench.editors.mock.answer.status': 'Status',
  'workbench.editors.mock.answer.delay': 'Verzögerung',
  'workbench.editors.mock.answer.headers': 'Header',
  'workbench.editors.mock.answer.body': 'Body',
  'workbench.editors.mock.answer.headerLength': 'Wird weggelassen: Der Mock setzt die Länge einer Antwort selbst.',
  'workbench.editors.mock.answer.headerName':
    'Wird weggelassen: Keine Antwort kann einen Header mit diesem Namen tragen.',
  'workbench.editors.mock.when.add': 'Zeile hinzufügen',
  'workbench.editors.mock.when.removeAria': 'Zeile {number} entfernen',
  'workbench.editors.mock.when.colValue': 'Wert des Aufrufs',
  'workbench.editors.mock.when.colName': 'Name',
  'workbench.editors.mock.when.colComparison': 'Vergleich',
  'workbench.editors.mock.when.unknown': 'Eine Zeile der Art „{kind}“ – braucht eine neuere Version der App',
  'workbench.editors.mock.when.unread': 'Benennt keinen Wert des Aufrufs, daher trifft die Zeile nie zu.',
  'workbench.editors.mock.when.badPattern': 'Dieses Muster lässt sich nicht lesen, daher trifft die Zeile nie zu.',
  'workbench.editors.mock.when.source.method': 'Methode',
  'workbench.editors.mock.when.source.path': 'Pfad',
  'workbench.editors.mock.when.source.pathValue': 'Pfadwert',
  'workbench.editors.mock.when.source.query': 'Query',
  'workbench.editors.mock.when.source.header': 'Header',
  'workbench.editors.mock.when.source.body': 'Body',
  'workbench.editors.mock.when.source.bodyValue': 'Body-Wert',
  'workbench.editors.mock.list.hint':
    'Eine Liste beantwortet GET und POST an ihrem Pfad sowie GET, PUT, PATCH und DELETE an ihrem Pfad gefolgt von einer ID.',
  'workbench.editors.mock.list.seedRows': 'Startzeilen',
  'workbench.editors.mock.list.seedUnread': 'Das ist keine JSON-Liste, daher beginnt die Liste leer.',
  'workbench.editors.mock.settings.title': 'Einstellungen',
  'workbench.editors.mock.settings.keyHint': 'Eine Anfrage benennt diesen Mock als {reference}.',
  'workbench.editors.mock.settings.keyInvalid':
    'Buchstaben, Ziffern, Bindestriche und Unterstriche, beginnend mit einem Buchstaben oder einer Ziffer.',
  'workbench.editors.mock.settings.keyDuplicate': 'Doppelter Schlüssel: {reference} erreicht den Mock „{name}“.',
  'workbench.editors.mock.settings.keyShared':
    'Der Mock „{name}“ hat diesen Schlüssel ebenfalls; {reference} erreicht diesen hier.',
  'workbench.editors.mock.settings.keyInUse': ({ count, reference }, locale) =>
    `${plural(locale, Number(count), { one: '{count} Anfrage benennt', other: '{count} Anfragen benennen' })} ${reference} und folgen dem neuen Schlüssel nicht.`,
  'workbench.editors.mock.settings.portHint': 'Die Desktop-App beantwortet diesen Mock auf diesem Port.',
  'workbench.editors.mock.deletedElsewhere': 'Dieser Mock wurde gelöscht.',
  'workbench.editors.mock.saveFailed': 'Der Mock konnte nicht gespeichert werden.',
  'workbench.editors.mock.run.start': 'Starten',
  'workbench.editors.mock.run.unsaved': 'Ungespeicherte Änderungen laufen, sobald sie gespeichert sind.',
  'workbench.editors.mock.run.portInUseByMock': 'Port {port} wird vom Mock „{name}“ verwendet.',
  'workbench.editors.mock.run.portInUse': 'Port {port} wird von einem anderen Programm verwendet.',
  'workbench.editors.mock.run.portNotAllowed': 'Dieser Computer lässt Port {port} nicht zu.',
  'workbench.editors.mock.run.bindFailed': 'Der Mock konnte nicht auf Port {port} lauschen.',
  'workbench.editors.mock.run.bindFailedCode': 'Der Mock konnte nicht auf Port {port} lauschen ({code}).',
  'workbench.editors.mock.run.otherPort': 'Dieses eine Mal auf einem anderen Port starten',
  'workbench.editors.mock.run.noMock': 'Dieser Mock ist hier noch nicht gespeichert.',
  'workbench.editors.mock.run.noPlace': 'Aktualisiere die Desktop-App, um Mocks auszuführen.',
  'workbench.editors.mock.run.tooLarge': 'Dieser Mock ist {size} groß; die Desktop-App nimmt höchstens {max} an.',
  'workbench.editors.mock.run.unreachable':
    'Die Desktop-App hat nicht geantwortet; ein dort gestarteter Mock läuft möglicherweise noch.',
  'workbench.editors.mock.run.refused': 'Die Desktop-App hat abgelehnt: {error}',
  'workbench.editors.mock.run.startFailed': 'Der Mock konnte nicht gestartet werden.',
  'workbench.editors.mock.run.stopFailed': 'Der Mock konnte nicht gestoppt werden.',
  'workbench.editors.mock.run.updateFailed': 'Der laufende Mock konnte nicht aktualisiert werden.',
} as const satisfies Catalog;
