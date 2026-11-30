/**
 * Workbench editors — the mock editor, es. Wire vocabulary (a
 * method, a path, `{{mock.<key>}}`) rides raw inside keyed values.
 */

import { plural } from '../../runtime';
import type { Catalog } from '../../types';

export const workbenchEditorsMock = {
  'workbench.editors.mock.notFound': 'No se encontró el mock.',
  'workbench.editors.mock.key': 'Clave',
  'workbench.editors.mock.port': 'Puerto',
  'workbench.editors.mock.routes.title': 'Rutas',
  'workbench.editors.mock.routes.empty': 'Aún no hay rutas.',
  'workbench.editors.mock.routes.add': 'Añadir',
  'workbench.editors.mock.routes.addRoute': 'Añadir una ruta',
  'workbench.editors.mock.routes.addList': 'Añadir una ruta de lista',
  'workbench.editors.mock.routes.remove': 'Quitar la ruta',
  'workbench.editors.mock.route.method': 'Método',
  'workbench.editors.mock.route.pathUnread':
    'Esta ruta de acceso no se puede leer, así que la ruta no responde a ninguna llamada.',
  'workbench.editors.mock.route.unknown':
    'Una ruta del tipo «{kind}» necesita una versión más reciente de la app. Se conserva tal como está.',
  'workbench.editors.mock.answers.title': 'Respuestas',
  'workbench.editors.mock.answers.hint': 'Se da la primera cuyo «cuando» se cumple.',
  'workbench.editors.mock.answers.add': 'Añadir una respuesta',
  'workbench.editors.mock.answers.empty': 'Aún no hay respuestas: una llamada a esta ruta recibe un 404.',
  'workbench.editors.mock.answer.remove': 'Quitar la respuesta',
  'workbench.editors.mock.answer.unknown':
    'Una respuesta del tipo «{kind}»: necesita una versión más reciente de la app',
  'workbench.editors.mock.answer.unnamed': 'Sin nombre',
  'workbench.editors.mock.answer.otherwise': 'En otro caso',
  'workbench.editors.mock.answer.whenCount': 'Cuando · {count}',
  'workbench.editors.mock.answer.neverGiven': 'nunca se da: una respuesta anterior siempre se cumple',
  'workbench.editors.mock.answer.name': 'Nombre',
  'workbench.editors.mock.answer.when': 'Cuando',
  'workbench.editors.mock.answer.whenHint':
    'Todas las filas deben cumplirse. Sin filas, la respuesta siempre se cumple.',
  'workbench.editors.mock.answer.status': 'Estado',
  'workbench.editors.mock.answer.delay': 'Retraso',
  'workbench.editors.mock.answer.headers': 'Cabeceras',
  'workbench.editors.mock.answer.body': 'Cuerpo',
  'workbench.editors.mock.answer.headerLength': 'Se omite: el mock fija él mismo la longitud de una respuesta.',
  'workbench.editors.mock.answer.headerName': 'Se omite: ninguna respuesta puede llevar una cabecera con este nombre.',
  'workbench.editors.mock.when.add': 'Añadir una fila',
  'workbench.editors.mock.when.removeAria': 'Quitar la fila {number}',
  'workbench.editors.mock.when.colValue': 'Valor de la llamada',
  'workbench.editors.mock.when.colName': 'Nombre',
  'workbench.editors.mock.when.colComparison': 'Comparación',
  'workbench.editors.mock.when.unknown': 'Una fila del tipo «{kind}»: necesita una versión más reciente de la app',
  'workbench.editors.mock.when.unread': 'No nombra ningún valor de la llamada, así que la fila nunca se cumple.',
  'workbench.editors.mock.when.badPattern': 'Este patrón no se puede leer, así que la fila nunca se cumple.',
  'workbench.editors.mock.when.source.method': 'Método',
  'workbench.editors.mock.when.source.path': 'Ruta de acceso',
  'workbench.editors.mock.when.source.pathValue': 'Valor de la ruta de acceso',
  'workbench.editors.mock.when.source.query': 'Consulta',
  'workbench.editors.mock.when.source.header': 'Cabecera',
  'workbench.editors.mock.when.source.body': 'Cuerpo',
  'workbench.editors.mock.when.source.bodyValue': 'Valor del cuerpo',
  'workbench.editors.mock.list.hint':
    'Una lista responde a GET y POST en su ruta de acceso, y a GET, PUT, PATCH y DELETE en su ruta de acceso seguida de un id.',
  'workbench.editors.mock.list.seedRows': 'Filas iniciales',
  'workbench.editors.mock.list.seedUnread': 'Esto no es una lista JSON, así que la lista empieza vacía.',
  'workbench.editors.mock.settings.title': 'Configuración',
  'workbench.editors.mock.settings.keyHint': 'Una solicitud nombra este mock como {reference}.',
  'workbench.editors.mock.settings.keyInvalid':
    'Letras, dígitos, guiones y guiones bajos, empezando por una letra o un dígito.',
  'workbench.editors.mock.settings.keyDuplicate': 'Clave duplicada: {reference} llega al mock «{name}».',
  'workbench.editors.mock.settings.keyShared': 'El mock «{name}» también tiene esta clave; {reference} llega a este.',
  'workbench.editors.mock.settings.keyInUse': ({ count, reference }, locale) =>
    `${plural(locale, Number(count), {
      one: '{count} solicitud nombra',
      many: '{count} solicitudes nombran',
      other: '{count} solicitudes nombran',
    })} ${reference} y no seguirán la nueva clave.`,
  'workbench.editors.mock.settings.portHint': 'La aplicación de escritorio responde por este mock en este puerto.',
  'workbench.editors.mock.deletedElsewhere': 'Este mock se ha eliminado.',
  'workbench.editors.mock.saveFailed': 'No se pudo guardar el mock.',
} as const satisfies Catalog;
