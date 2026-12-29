/**
 * Workbench editors — shared editor chrome — Spanish. Mirrors
 * `catalogs/en/workbench-editors.ts` key for key. Raw by design:
 * snippet code bodies and `oh.*` API names (never keyed), the
 * {column} / {header} / {key} / {name} / {language} / {message} holes,
 * `snippet` as the dev loanword (m.) and `Tests` / `Workflows` raw;
 * package = paquete (script-packages precedent). Package-flow strings
 * shared with `workbench-script-packages.ts` (duplicate name,
 * not-found, save failed) reuse its es sentences verbatim; `Heredar`
 * mints the Inherit option label — `workbench-editors-request.ts`
 * must reuse it. Format = Formatear (the S62 panel mint).
 */

import type { Catalog } from '../../types';

export const workbenchEditors = {
  'workbench.editors.session.secretHidden': '<oculto: valor de un gestor de secretos>',
  'workbench.editors.sectionInfo.moreInformation': 'Más información',

  // ── Session chrome (shared: WS/MQTT session panes) ─────────────────
  'workbench.editors.session.connectionDetails': 'Detalles de la conexión',
  'workbench.editors.session.subprotocol': 'Subprotocolo',
  'workbench.editors.session.extensions': 'Extensiones',
  'workbench.editors.session.closeCode': 'Código de cierre',

  // ── Editable-grid chrome (shared: request editor + response-example) ─
  'workbench.editors.grid.key': 'Clave',
  'workbench.editors.grid.value': 'Valor',
  'workbench.editors.grid.description': 'Descripción',
  'workbench.editors.grid.showColumns': 'Mostrar columnas',
  'workbench.editors.grid.tableOptions': 'Opciones de la tabla',
  'workbench.editors.grid.bulk': 'En bloque',
  'workbench.editors.grid.keyValue': 'Clave-Valor',
  'workbench.editors.grid.selectAllAria': 'Activar o desactivar todas las filas',
  'workbench.editors.grid.selectAllTitle': 'Activar / desactivar todo',
  // {column} interpolates the internal column id (key/value/description).
  'workbench.editors.grid.resizeColumnAria': 'Redimensionar la columna {column}',
  'workbench.editors.grid.overriddenBy': 'Duplicado — sustituido por la fila {header} que añadiste.',
  'workbench.editors.grid.suggestionValueAria': 'Valor de {key}',

  // ── Ancestor scripts editor (collection/folder script slots) ───────
  'workbench.editors.ancestorScripts.notFoundCollection': 'Colección de solicitudes no encontrada.',
  'workbench.editors.ancestorScripts.notFoundFolder': 'Carpeta no encontrada.',
  'workbench.editors.ancestorScripts.saveFailed': 'No se pudieron guardar los scripts.',
  'workbench.editors.ancestorScripts.saveFailedDetail': 'No se pudieron guardar los scripts: {message}',

  // ── Ancestor auth editor (collection/folder default authorization) ──
  'workbench.editors.ancestorAuth.notFoundCollection': 'Colección de solicitudes no encontrada.',
  'workbench.editors.ancestorAuth.notFoundFolder': 'Carpeta no encontrada.',
  'workbench.editors.ancestorAuth.saveFailed': 'No se pudo guardar la autorización.',
  'workbench.editors.ancestorAuth.saveFailedDetail': 'No se pudo guardar la autorización: {message}',

  // ── Ancestor settings (collection/folder inheritable settings) ─────
  'workbench.editors.ancestorSettings.saveFailed': 'No se pudo guardar la configuración.',
  'workbench.editors.ancestorSettings.saveFailedDetail': 'No se pudo guardar la configuración: {message}',

  // ── Editor del contenedor de solicitudes (colección / carpeta: una pestaña, secciones) ──
  'workbench.editors.requestContainer.tab.overview': 'Resumen',
  'workbench.editors.requestContainer.auth.emptyTitle': 'Sin autorización configurada',
  'workbench.editors.requestContainer.auth.emptySubtitleCollection':
    'Elige un tipo de autorización para las solicitudes de esta colección',
  'workbench.editors.requestContainer.auth.emptySubtitleFolder':
    'Elige un tipo de autorización para las solicitudes de esta carpeta',
  'workbench.editors.requestContainer.auth.authTypes': 'Tipos de autorización',
  'workbench.editors.requestContainer.auth.authTypesInfo':
    'El pool de un contenedor: una entrada por cada esquema que necesitan sus solicitudes. Las ' +
    'solicitudes en Heredar usan la predeterminada, un patrón de host dirige las solicitudes coincidentes ' +
    'a otra entrada, y una solicitud puede elegir una por nombre.',
  'workbench.editors.requestContainer.auth.authTypesInfoHeading': 'Tipos',
  'workbench.editors.requestContainer.auth.addEntryAria': 'Añadir tipo de autorización',
  'workbench.editors.requestContainer.auth.inheritedTag': 'Heredado',
  'workbench.editors.requestContainer.auth.rename': 'Renombrar',
  'workbench.editors.requestContainer.auth.noneEntryNote':
    'Las solicitudes que usan esta entrada se envían sin autorización.',
  'workbench.editors.requestContainer.auth.defaultTag': 'Predeterminado',
  'workbench.editors.requestContainer.auth.setDefault': 'Establecer como predeterminado',
  'workbench.editors.requestContainer.auth.deleteEntry': 'Eliminar',
  'workbench.editors.requestContainer.auth.entryActionsAria': 'Acciones de la entrada',
  'workbench.editors.requestContainer.auth.appliesTo': 'Aplicar al host',
  'workbench.editors.requestContainer.auth.appliesToPlaceholder': '*.openheaders.com',
  'workbench.editors.requestContainer.auth.appliesToHelp':
    'Una solicitud en Heredar cuyo host de URL coincida recibe esta entrada antes que el predeterminado.',
  'workbench.editors.requestContainer.auth.appliesToOptionalTag': '(opcional)',
  'workbench.editors.requestContainer.auth.appliesToInfoSummary':
    'Limita esta entrada a las solicitudes cuyo host de URL coincide con el patrón.',
  'workbench.editors.requestContainer.auth.appliesToInfoRules':
    'No distingue mayúsculas; * equivale a cualquier secuencia de caracteres y un patrón sin comodín exige el host exacto. El puerto y la ruta nunca cuentan. Vacío, la entrada solo se alcanza como predeterminada o por la elección de una solicitud.',
  'workbench.editors.requestContainer.auth.resetToInherited': 'Restablecer a heredado',
  'workbench.editors.requestContainer.auth.resetConfirm':
    '¿Eliminar las entradas de la carpeta? Las solicitudes recaerán en la colección.',
  'workbench.editors.requestContainer.deletedElsewhere': 'Este elemento se eliminó en otra ventana.',

  // ── Response-example editor ────────────────────────────────────────
  'workbench.editors.responseExample.loading': 'Cargando el ejemplo…',
  'workbench.editors.responseExample.notFound': 'Ejemplo no encontrado.',
  'workbench.editors.responseExample.toast.deletedOtherTab': 'El ejemplo se eliminó desde otra pestaña',
  'workbench.editors.responseExample.toast.saveFailed': 'No se pudo guardar el ejemplo',
  'workbench.editors.responseExample.toast.saveFailedDetail': 'No se pudo guardar el ejemplo: {message}',
  'workbench.editors.responseExample.addToMockTooltip':
    'Añade la respuesta de este ejemplo a un mock, como respuesta de una ruta',
  'workbench.editors.responseExample.openAsRequest': 'Abrir como solicitud',
  'workbench.editors.responseExample.openAsRequestTooltip':
    'Crea un nuevo borrador de solicitud sembrado a partir de la solicitud de este ejemplo',
  'workbench.editors.responseExample.editStatus': 'Editar el código de estado',
  'workbench.editors.responseExample.statusPlaceholder': 'Introduce el código de respuesta',
  'workbench.editors.responseExample.capturedTooltip': 'Capturado el {date}',
  'workbench.editors.responseExample.moreActionsAria': 'Más acciones de respuesta',
  'workbench.editors.responseExample.tab.body': 'Cuerpo',
  'workbench.editors.responseExample.tab.headers': 'Encabezados ({count})',
  'workbench.editors.responseExample.bodyLanguageAria': 'Lenguaje del cuerpo',
  'workbench.editors.responseExample.format': 'Formatear',
  'workbench.editors.responseExample.formatBody': 'Formatear el cuerpo',
  'workbench.editors.responseExample.noFormatter': 'No hay formateador para {language}',

  // ── Script editor (snippets/packages menus, save-to-package flow,
  //    ScriptsTab's own Monaco context-menu actions). Snippet code
  //    bodies and `oh.*` API names stay raw; Encode/DecodeURIComponent
  //    menu entries are code names and stay raw. ─────────────────────
  'workbench.editors.scriptEditor.snippets': 'Snippets',
  'workbench.editors.scriptEditor.packages': 'Paquetes',
  'workbench.editors.scriptEditor.searchSnippets': 'Buscar snippets',
  'workbench.editors.scriptEditor.searchPackages': 'Buscar paquetes',
  'workbench.editors.scriptEditor.noSnippetFound': 'No se encontró ningún snippet',
  'workbench.editors.scriptEditor.noPackagesInWorkspace': 'Aún no hay paquetes en este espacio de trabajo',
  'workbench.editors.scriptEditor.noPackageFound': 'No se encontró ningún paquete',
  'workbench.editors.scriptEditor.openPackageLibrary': 'Abrir la Biblioteca de paquetes →',
  'workbench.editors.scriptEditor.saveToPackage': 'Guardar en la Biblioteca de paquetes',
  'workbench.editors.scriptEditor.noIntl': 'Un script no tiene Intl aquí.',
  'workbench.editors.scriptEditor.newPackage': 'Nuevo paquete',
  'workbench.editors.scriptEditor.newPackageName': 'Nombre del nuevo paquete',
  'workbench.editors.scriptEditor.back': 'Atrás',
  'workbench.editors.scriptEditor.create': 'Crear',
  'workbench.editors.scriptEditor.orAppend': 'O añadir a un paquete existente:',
  'workbench.editors.scriptEditor.noPackagesYet': 'Aún no hay paquetes',
  'workbench.editors.scriptEditor.savedTo': 'Guardado en «{name}»',
  'workbench.editors.scriptEditor.packageCreated': 'Paquete «{name}» creado',
  'workbench.editors.scriptEditor.duplicatePackage':
    'Ya existe un paquete llamado «{name}» en este espacio de trabajo.',
  'workbench.editors.scriptEditor.packageNotFound': 'Paquete no encontrado — puede que haya sido eliminado.',
  'workbench.editors.scriptEditor.saveFailed': 'No se pudo guardar',
  'workbench.editors.scriptEditor.menuFind': 'Buscar',
  'workbench.editors.scriptEditor.group.request': 'Solicitud',
  'workbench.editors.scriptEditor.group.variables': 'Variables',
  'workbench.editors.scriptEditor.group.tests': 'Tests',
  'workbench.editors.scriptEditor.group.requests': 'Solicitudes',
  'workbench.editors.scriptEditor.group.response': 'Respuesta',
  'workbench.editors.scriptEditor.group.close': 'Cierre',
  'workbench.editors.scriptEditor.snippet.sendRequest': 'Enviar una solicitud HTTP',
  'workbench.editors.scriptEditor.snippet.sendRequestJsonBody': 'Enviar una solicitud HTTP con un cuerpo JSON',
  'workbench.editors.scriptEditor.snippet.getVariable': 'Leer una variable',
  'workbench.editors.scriptEditor.snippet.setVariable': 'Definir una variable',
  'workbench.editors.scriptEditor.snippet.getVaultSecret': 'Leer un secreto del vault',
  'workbench.editors.scriptEditor.snippet.setHeader': 'Definir un encabezado',
  'workbench.editors.scriptEditor.snippet.removeHeader': 'Quitar un encabezado',
  'workbench.editors.scriptEditor.snippet.setQueryParam': 'Definir un parámetro de consulta',
  'workbench.editors.scriptEditor.snippet.removeQueryParam': 'Quitar un parámetro de consulta',
  'workbench.editors.scriptEditor.snippet.setUrl': 'Definir la URL',
  'workbench.editors.scriptEditor.snippet.setMethod': 'Definir el método',
  'workbench.editors.scriptEditor.snippet.setJsonBody': 'Definir un cuerpo JSON',
  'workbench.editors.scriptEditor.snippet.statusCode200': 'El código de estado es 200',
  'workbench.editors.scriptEditor.snippet.bodyContains': 'El cuerpo de la respuesta contiene una cadena',
  'workbench.editors.scriptEditor.snippet.bodyEquals': 'El cuerpo de la respuesta es igual a una cadena',
  'workbench.editors.scriptEditor.snippet.jsonValueCheck': 'El valor JSON del cuerpo de la respuesta es correcto',
  'workbench.editors.scriptEditor.snippet.headerCheck': 'El encabezado Content-Type está presente',
  'workbench.editors.scriptEditor.snippet.responseTime': 'El tiempo de respuesta es inferior a 200 ms',
  'workbench.editors.scriptEditor.snippet.saveResponseValue': 'Guardar un valor de la respuesta en una variable',
  'workbench.editors.scriptEditor.group.connect': 'Conexión',
  'workbench.editors.scriptEditor.group.send': 'Envío',
  'workbench.editors.scriptEditor.group.message': 'Mensaje',
  'workbench.editors.scriptEditor.snippet.wsSetSubprotocols': 'Definir la oferta de subprotocolos',
  'workbench.editors.scriptEditor.snippet.wsReconnectAttempt': 'Reanudar en un intento de reconexión',
  'workbench.editors.scriptEditor.snippet.wsSetMessage': 'Reescribir el mensaje saliente',
  'workbench.editors.scriptEditor.snippet.wsDropMessage': 'Descartar el mensaje saliente',
  'workbench.editors.scriptEditor.snippet.wsSetEvent': 'Renombrar el evento Socket.IO',
  'workbench.editors.scriptEditor.snippet.wsReply': 'Responder a un mensaje',
  'workbench.editors.scriptEditor.snippet.wsCountMessages': 'Contar mensajes en la sesión',
  'workbench.editors.scriptEditor.snippet.wsEmitEvent': 'Emitir un evento Socket.IO',
  'workbench.editors.scriptEditor.snippet.wsAssertJson': 'El mensaje es JSON',
  'workbench.editors.scriptEditor.snippet.wsSaveMessageValue': 'Guardar un valor del mensaje en una variable',
  'workbench.editors.scriptEditor.snippet.wsClosedClean': 'La sesión se cerró limpiamente',
  'workbench.editors.scriptEditor.snippet.wsMessageCount': 'Llegaron mensajes',
  'workbench.editors.scriptEditor.group.publish': 'Publicar',
  'workbench.editors.scriptEditor.snippet.mqttSetClientId': 'Definir el client id',
  'workbench.editors.scriptEditor.snippet.mqttSetCredentials': 'Definir las credenciales del CONNECT',
  'workbench.editors.scriptEditor.snippet.mqttAddSubscription': 'Suscribir un tema al conectar',
  'workbench.editors.scriptEditor.snippet.mqttSetWill': 'Definir el testamento',
  'workbench.editors.scriptEditor.snippet.mqttSetUserProperty': 'Definir una propiedad de usuario del CONNECT',
  'workbench.editors.scriptEditor.snippet.mqttReconnectAttempt': 'Marcar un intento de reconexión',
  'workbench.editors.scriptEditor.snippet.mqttSetPayload': 'Reescribir la carga útil saliente',
  'workbench.editors.scriptEditor.snippet.mqttSetTopic': 'Redirigir el tema',
  'workbench.editors.scriptEditor.snippet.mqttSetFlags': 'Definir QoS y retain',
  'workbench.editors.scriptEditor.snippet.mqttDropMessage': 'Descartar el mensaje saliente',
  'workbench.editors.scriptEditor.snippet.mqttReply': 'Publicar una respuesta',
  'workbench.editors.scriptEditor.snippet.mqttCountMessages': 'Contar los mensajes de la sesión',
  'workbench.editors.scriptEditor.snippet.mqttAssertJson': 'La carga útil es JSON',
  'workbench.editors.scriptEditor.snippet.mqttSaveMessageValue': 'Guardar un valor de la carga útil en una variable',
  'workbench.editors.scriptEditor.snippet.mqttClosedClean': 'Desconexión limpia',
  'workbench.editors.scriptEditor.snippet.mqttMessageCount': 'Llegaron mensajes',
  'workbench.editors.scriptEditor.group.invoke': 'Llamada',
  'workbench.editors.scriptEditor.snippet.grpcSetMetadata': 'Establecer un par de metadatos',
  'workbench.editors.scriptEditor.snippet.grpcRemoveMetadata': 'Quitar un par de metadatos',
  'workbench.editors.scriptEditor.snippet.grpcSetMessage': 'Reescribir el mensaje de solicitud',
  'workbench.editors.scriptEditor.snippet.grpcLogCall': 'Registrar la llamada',
  'workbench.editors.scriptEditor.snippet.grpcLogMessage': 'Registrar el mensaje decodificado',
  'workbench.editors.scriptEditor.snippet.grpcCountMessages': 'Contar mensajes durante la llamada',
  'workbench.editors.scriptEditor.snippet.grpcAssertDecoded': 'El mensaje se decodificó',
  'workbench.editors.scriptEditor.snippet.grpcAssertField': 'El campo del mensaje está definido',
  'workbench.editors.scriptEditor.snippet.grpcSaveMessageValue': 'Guardar un valor del mensaje en una variable',
  'workbench.editors.scriptEditor.snippet.grpcStatusOk': 'El estado es OK',
  'workbench.editors.scriptEditor.snippet.grpcMessageCount': 'Llegaron mensajes',
  'workbench.editors.scriptEditor.snippet.grpcTrailerCheck': 'El trailer está presente',
  'workbench.editors.scriptEditor.snippet.logRequest': 'Registrar la solicitud',
  'workbench.editors.scriptEditor.snippet.parseJsonBody': 'Analizar el cuerpo JSON',
  'workbench.editors.scriptEditor.snippet.findResponseHeader': 'Buscar un encabezado de respuesta',
  'workbench.editors.scriptEditor.snippet.logResponse': 'Registrar la respuesta',
  'workbench.editors.scriptEditor.snippet.logDial': 'Registrar la conexión',
  'workbench.editors.scriptEditor.snippet.logOutgoingMessage': 'Registrar el mensaje saliente',
  'workbench.editors.scriptEditor.snippet.logMessage': 'Registrar el mensaje',
  'workbench.editors.scriptEditor.snippet.logClose': 'Registrar el cierre',
  'workbench.editors.scriptEditor.snippet.wsReplyBinary': 'Responder con un frame binario',
  'workbench.editors.scriptEditor.snippet.wsNothingDropped': 'No se descartó nada',
  'workbench.editors.scriptEditor.snippet.mqttSetResponseTopic': 'Establecer un topic de respuesta',
  'workbench.editors.scriptEditor.snippet.mqttSetPublishUserProperty': 'Establecer una propiedad de usuario PUBLISH',
  'workbench.editors.scriptEditor.snippet.mqttConnackAccepted': 'El broker aceptó la sesión',
  'workbench.editors.scriptEditor.snippet.grpcLogStatus': 'Registrar el estado',
} as const satisfies Catalog;
