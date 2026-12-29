/**
 * Shared component families — Spanish. Mirrors
 * `catalogs/en/shared-components.ts` key for key; see that file for the
 * family rules and the raw-by-design technical plane. Mints: stale =
 * obsoleta; override (Live) = sustitución; mock verbs = simular; dock
 * rides raw (m.); JWT Header/Payload/Claims ride raw (RFC 7519
 * structure vocabulary, fr precedent).
 */

import { formatMessage, plural } from '../../runtime';
import type { Catalog } from '../../types';

export const sharedComponents = {
  // ── TemplateInput field chrome ─────────────────────────────────────
  'shared.templateInput.editValue': 'Editar el valor',
  'shared.templateInput.showValue': 'Mostrar el valor',
  'shared.templateInput.hideValue': 'Ocultar el valor',
  'shared.templateInput.clearValue': 'Borrar el valor',
  'shared.templateInput.unresolvedDot': 'Contiene una variable sin resolver',

  // ── Suggestion popover ─────────────────────────────────────────────
  'shared.templateInput.createNamed': 'Crear la variable «{name}»',
  'shared.templateInput.createNamedInScope': 'Crear la variable «{name}» en {scope}',
  'shared.templateInput.noMatches': 'Sin coincidencias',
  'shared.templateInput.footerNavigate': '↑↓ navegar',
  'shared.templateInput.footerSelect': '↵ seleccionar',
  'shared.templateInput.footerClose': 'esc cerrar',

  // ── Suggestion rows (previews + badges) ────────────────────────────
  'shared.templateInput.capturedAtRuntime': 'Capturada en tiempo de ejecución',
  'shared.templateInput.totpPreview': 'TOTP de {digits} dígitos · {period}s',
  'shared.templateInput.totpPreviewIssuer': 'TOTP de {digits} dígitos · {period}s · {issuer}',
  'shared.templateInput.emptyValue': '(vacío)',
  'shared.templateInput.staleBadge': 'obsoleta',
  'shared.templateInput.needsRerunBadge': 'requiere reejecución',
  'shared.templateInput.disabledBadge': 'desactivada',
  'shared.templateInput.scaffold.vault': 'Añadir un secreto',
  'shared.templateInput.scaffold.env': 'Añadir una variable de entorno',
  'shared.templateInput.scaffold.collection': 'Añadir una variable de colección',
  'shared.templateInput.scaffold.workspace': 'Añadir una variable de espacio de trabajo',
  'shared.templateInput.scaffold.dynamic': 'Generadores integrados — uuid, timestamp, …',
  'shared.templateInput.scaffold.call': 'Valores de la llamada — method, path, headers, …',
  'shared.templateInput.reservedFile': 'Referencias de archivo próximamente',

  // ── Variable hover / create popover ────────────────────────────────
  'shared.templateInput.enterValue': 'Introducir un valor',

  // ── Path parameter hover popover (the URL bar's `:name` token) ───
  'shared.templateInput.pathParam.blank': 'Sin valor: el segmento se envía tal cual',
  'shared.templateInput.pathParam.unresolved': 'Una referencia interna no tiene valor: se envía tal cual',
  'shared.templateInput.pathParam.resolved': 'Sustituye el segmento :name al enviar',
  'shared.templateInput.foundIn': 'Encontrada en:',
  'shared.templateInput.scopeFixedTooltip':
    'El ámbito lo fija el prefijo {prefix} — edita la referencia para cambiarlo.',
  'shared.templateInput.addToScope': 'Añadir a: {scope}',
  'shared.templateInput.addToPickScope': 'Añadir a: elegir ámbito',
  'shared.templateInput.resolvedDefault': 'Resuelta: por defecto',
  'shared.templateInput.resolvedDefaultNoEnv': 'Resuelta: por defecto (sin env activo)',
  'shared.templateInput.noActiveEnvHint':
    'No hay ningún entorno seleccionado — elige uno en el selector de entornos para añadir una variable de ' +
    'entorno.',
  'shared.templateInput.noCollectionHint':
    'No hay colección activa — abre una colección para añadir una variable de colección.',

  // Resolved-scope labels (badge line in the hover popover).
  'shared.templateInput.scope.vault': 'Vault',
  'shared.templateInput.scope.vaultTotp': 'Vault · TOTP',
  'shared.templateInput.scope.environmentNamed': 'Entorno · {name}',
  'shared.templateInput.scope.collectionNamed': 'Colección · {name}',
  'shared.templateInput.scope.workspace': 'Espacio de trabajo',
  'shared.templateInput.scope.stepNamed': 'Paso · {capture}',
  'shared.templateInput.scope.fileNamed': 'Archivo · {name}',
  'shared.templateInput.scope.dynamic': 'Dinámica',
  'shared.templateInput.scope.unresolved': 'Sin resolver',

  // Create-flow destination scopes ("Add to" picker).
  'shared.templateInput.createScope.environment': 'Entorno',
  'shared.templateInput.createScope.collection': 'Colección',
  'shared.templateInput.createScope.workspace': 'Espacio de trabajo',
  'shared.templateInput.createScope.vault': 'Vault',
  'shared.templateInput.createScope.noActiveEnvHint': 'sin env activo',

  // Why a reference is unresolved.
  'shared.templateInput.unresolved.emptyReference': 'Referencia vacía',
  'shared.templateInput.unresolved.unknownNamespace': 'Espacio de nombres desconocido',
  'shared.templateInput.unresolved.dynamic':
    'No hay ningún generador integrado con ese nombre. Elige uno de la lista de sugerencias {{dynamic.…}}.',
  'shared.templateInput.unresolved.step': 'Solo se resuelve mientras se ejecuta una cadena de Live Workflow.',
  'shared.templateInput.unresolved.envNotSet': 'No está definida en el entorno «{name}».',
  'shared.templateInput.unresolved.noActiveEnv': 'No hay ningún entorno activo seleccionado.',
  'shared.templateInput.unresolved.notDefined': 'No está definida en ningún ámbito.',
  'shared.templateInput.live.filledBy': 'La rellena:',
  'shared.templateInput.live.step': 'paso {id}',
  'shared.templateInput.live.noVariable': 'Ningún workflow la rellena todavía.',
  'shared.templateInput.live.notRun': 'Aún no se ha ejecutado.',
  'shared.templateInput.live.notRunInEnvironment': 'Aún no se ha ejecutado en {name}.',
  'shared.templateInput.live.notRunNoEnvironment': 'Aún no se ha ejecutado sin entorno.',
  'shared.templateInput.live.running': 'En ejecución.',
  'shared.templateInput.live.failed': 'La última ejecución falló.',
  'shared.templateInput.live.noValue': 'La última ejecución no encontró ningún valor para esta captura.',
  'shared.templateInput.live.variableOff': 'La variable está desactivada.',
  'shared.templateInput.live.workflowOff': 'El workflow está desactivado.',
  'shared.templateInput.live.workflowUnfinished': 'El workflow aún no puede ejecutarse.',
  'shared.templateInput.live.workflowMissing': 'El workflow que la rellenaba ya no existe.',
  'shared.templateInput.live.overridden': 'Sustituida a mano. No se usa el valor del workflow.',
  'shared.templateInput.live.override': 'Sustituir…',
  'shared.templateInput.live.clearOverride': 'Quitar la sustitución',
  'shared.templateInput.live.runAgain': 'Ejecutar de nuevo',
  'shared.templateInput.call.filledByCall': 'Se rellena con cada llamada que responde el mock.',
  'shared.templateInput.call.noMember': 'No nombra ningún valor de la llamada, así que se queda tal cual.',

  // Save dispatch results (update + create + toast surface).
  'shared.templateInput.save.pickScope': 'Elige un ámbito en «Añadir a»',
  'shared.templateInput.save.totpInVaultEditor': 'Los secretos TOTP se editan en el editor del Vault',
  'shared.templateInput.save.vaultKindChanged': 'El tipo de la entrada del Vault cambió entre tanto',
  'shared.templateInput.save.notEditable': 'No editable',
  'shared.templateInput.save.noActiveEnv': 'No hay entorno activo',
  'shared.templateInput.save.noCollection': 'No hay colección en este contexto',
  'shared.templateInput.save.saved': 'Guardado',
  'shared.templateInput.save.duplicateName': 'Ya existe una variable con ese nombre en este ámbito.',
  'shared.templateInput.save.notFound': 'Variable no encontrada — puede que haya sido eliminada.',
  'shared.templateInput.save.failed': 'No se pudo guardar',

  // ── Set-as-variable popover + selection context menu ───────────────
  'shared.templateInput.setAsVariable': 'Definir como variable',
  'shared.templateInput.setAsNewVariable': 'Definir como variable nueva',
  'shared.templateInput.variableName': 'Nombre de la variable',
  'shared.templateInput.variableValue': 'Valor de la variable',
  'shared.templateInput.valuePlaceholder': 'Valor',
  'shared.templateInput.menu.cut': 'Cortar',
  'shared.templateInput.menu.paste': 'Pegar',

  // ── Value editors: shared chrome ───────────────────────────────────
  'shared.valueEditors.decoded': 'Decodificado',
  'shared.valueEditors.encodedPreview': 'Vista previa codificada',
  'shared.valueEditors.cannotEncode': 'No se puede codificar — el valor editado no es válido para este tipo',
  'shared.valueEditors.encodedCopied': 'Valor codificado copiado al portapapeles',
  'shared.valueEditors.copyFailed': 'No se pudo copiar al portapapeles',
  'shared.valueEditors.openAsDocument': 'Abrir como documento',
  'shared.valueEditors.decode': 'Decodificar',
  'shared.valueEditors.decodeChipView': 'Ver decodificado — {title}',
  'shared.valueEditors.decodeChipEdit': 'Decodificar y editar — {title}',
  'shared.valueEditors.editJwt': 'Editar el JWT',
  'shared.valueEditors.viewJwt': 'Ver el JWT',

  // ── Value editors: glance popover ──────────────────────────────────
  'shared.valueEditors.glance.title': 'Valor decodificado',
  'shared.valueEditors.glance.openTab': 'Abrir en una pestaña nueva',
  'shared.valueEditors.glance.openModal': 'Abrir como modal',
  'shared.valueEditors.glance.moreClaims': '+{count} más',
  'shared.valueEditors.glance.signatureElided':
    'Firma no mostrada — abre el documento o el modal para ver el token completo.',

  // ── Value editors: pair grid ───────────────────────────────────────
  'shared.valueEditors.grid.name': 'Nombre',
  'shared.valueEditors.grid.key': 'Clave',
  'shared.valueEditors.grid.value': 'Valor',
  'shared.valueEditors.grid.flag': 'indicador',
  'shared.valueEditors.grid.ariaNamePairs': 'Pares nombre/valor',
  'shared.valueEditors.grid.ariaKeyPairs': 'Pares clave/valor',
  'shared.valueEditors.grid.ariaRowName': 'Nombre de la fila {row}',
  'shared.valueEditors.grid.ariaRowKey': 'Clave de la fila {row}',
  'shared.valueEditors.grid.ariaRowValue': 'Valor de la fila {row}',
  'shared.valueEditors.grid.moveRowUp': 'Subir la fila {row}',
  'shared.valueEditors.grid.moveRowDown': 'Bajar la fila {row}',
  'shared.valueEditors.grid.deleteRow': 'Eliminar la fila {row}',
  'shared.valueEditors.grid.addRow': 'Añadir fila',

  // ── Value editors: JWT modal ───────────────────────────────────────
  'shared.valueEditors.jwt.title': 'Editor JWT',
  'shared.valueEditors.jwt.titleViewer': 'JWT',
  'shared.valueEditors.jwt.modified': 'Modificado',
  'shared.valueEditors.jwt.decodeErrorTitle': 'No se pudo decodificar el token',
  'shared.valueEditors.jwt.decoded': 'Decodificado',
  'shared.valueEditors.jwt.encoded': 'Codificado',
  'shared.valueEditors.jwt.header': 'Header',
  'shared.valueEditors.jwt.payload': 'Payload',
  'shared.valueEditors.jwt.claims': 'Claims:',
  'shared.valueEditors.jwt.rawToken': 'Token sin procesar',
  'shared.valueEditors.jwt.pasteOrEdit': 'Pega o edita el token sin procesar',
  'shared.valueEditors.jwt.notDecodable': 'No es un JWT decodificable',
  'shared.valueEditors.jwt.structure': 'Estructura:',
  'shared.valueEditors.jwt.resignWithSecret': 'Volver a firmar con un secreto',
  'shared.valueEditors.jwt.algFromHeader': '{algorithm} del header',
  'shared.valueEditors.jwt.signingSecret': 'Secreto de firma',
  'shared.valueEditors.jwt.secretMemoryNote': 'Se guarda solo en memoria y se descarta al cerrar el editor.',
  'shared.valueEditors.jwt.tokenExpired': 'Token caducado',
  'shared.valueEditors.jwt.tokenNotExpired': 'Token no caducado',
  'shared.valueEditors.jwt.expiredOn': 'Caducó el {date}',
  'shared.valueEditors.jwt.expiresOn': 'Caduca el {date}',
  'shared.valueEditors.jwt.resigned': 'Token firmado de nuevo con {algorithm}',
  'shared.valueEditors.jwt.resignedDescription':
    'Guardar escribe el token firmado con tu secreto — la vista previa de arriba es exactamente lo que se ' + 'guarda.',
  'shared.valueEditors.jwt.cannotResign': 'No se puede volver a firmar este algoritmo',
  'shared.valueEditors.jwt.cannotResignDescription':
    'Aquí solo se pueden volver a firmar los algoritmos HMAC (HS256, HS384, HS512). En su lugar se conserva ' +
    'la firma original.',
  'shared.valueEditors.jwt.signError': 'No se pudo firmar el token',
  'shared.valueEditors.jwt.signatureInvalid': 'La firma ya no es válida',
  'shared.valueEditors.jwt.signatureInvalidDescription':
    'La firma original se conserva tal cual, así que los servidores que la verifiquen rechazarán el token ' +
    'editado. Introduce un secreto de firma para firmarlo de nuevo.',
  'shared.valueEditors.jwt.copied': 'JWT copiado al portapapeles',

  // ── Value editors: detected-value titles ───────────────────────────
  'shared.valueEditors.valueTitle.jwt': 'Payload JWT',
  'shared.valueEditors.valueTitle.urlEncoded': 'Valor codificado como URL',
  'shared.valueEditors.valueTitle.base64': 'Valor Base64',
  'shared.valueEditors.valueTitle.hex': 'Valor en hexadecimal',
  'shared.valueEditors.valueTitle.timestamp': 'Marca de tiempo Unix',
  'shared.valueEditors.valueTitle.json': 'Valor JSON',
  'shared.valueEditors.valueTitle.jsonString': 'Cadena entre comillas',
  'shared.valueEditors.valueTitle.dataUri': 'Data URI',
  'shared.valueEditors.valueTitle.cookie': 'Valor de Cookie',
  'shared.valueEditors.valueTitle.csp': 'Content Security Policy',
  'shared.valueEditors.valueTitle.httpDate': 'Fecha HTTP',
  'shared.valueEditors.valueTitle.queryString': 'Query string',
  'shared.valueEditors.valueTitle.cacheControl': 'Cache-Control',
  'shared.valueEditors.valueTitle.hsts': 'Strict-Transport-Security',
  'shared.valueEditors.valueTitle.contentDisposition': 'Content-Disposition',
  'shared.valueEditors.valueTitle.link': 'Encabezado Link',
  'shared.valueEditors.valueTitle.authParams': 'Parámetros de autorización',
  'shared.valueEditors.valueTitle.acceptList': 'Lista Accept',

  // ── Scope-colors registry (canonical scope labels — badges, rows) ──
  'shared.scopeColors.vault': 'Secreto del Vault',
  'shared.scopeColors.environment': 'Variable de entorno',
  'shared.scopeColors.collection': 'Variable de colección',
  'shared.scopeColors.workspace': 'Variable de espacio de trabajo',
  'shared.scopeColors.live': 'Variable Live (respaldada por un workflow)',
  'shared.scopeColors.step': 'Captura de paso de workflow',
  'shared.scopeColors.file': 'Referencia de archivo',
  'shared.scopeColors.dynamic': 'Generador dinámico',
  'shared.scopeColors.call': 'Valor de la llamada',

  // ── Value editors: in-field edit tooltips ──────────────────────────
  'shared.valueEditors.editTooltip.jwt': 'Editar como JWT',
  'shared.valueEditors.editTooltip.urlEncoded': 'Editar el valor codificado como URL',
  'shared.valueEditors.editTooltip.base64': 'Editar el valor Base64',
  'shared.valueEditors.editTooltip.hex': 'Editar el valor hexadecimal',
  'shared.valueEditors.editTooltip.timestamp': 'Editar la marca de tiempo',
  'shared.valueEditors.editTooltip.json': 'Editar como JSON',
  'shared.valueEditors.editTooltip.jsonString': 'Editar la cadena entre comillas',
  'shared.valueEditors.editTooltip.dataUri': 'Editar el contenido del Data URI',
  'shared.valueEditors.editTooltip.cookie': 'Editar los pares de la cookie',
  'shared.valueEditors.editTooltip.csp': 'Editar las directivas CSP',
  'shared.valueEditors.editTooltip.httpDate': 'Editar la fecha HTTP',
  'shared.valueEditors.editTooltip.queryString': 'Editar los pares de consulta',
  'shared.valueEditors.editTooltip.cacheControl': 'Editar las directivas de caché',
  'shared.valueEditors.editTooltip.hsts': 'Editar las directivas HSTS',
  'shared.valueEditors.editTooltip.contentDisposition': 'Editar los parámetros de disposición',
  'shared.valueEditors.editTooltip.link': 'Editar los enlaces',
  'shared.valueEditors.editTooltip.authParams': 'Editar los parámetros de autenticación',
  'shared.valueEditors.editTooltip.acceptList': 'Editar la lista Accept',

  // ── Default entity names ───────────────────────────────────────────
  'shared.defaults.newRulesCollection': 'Nueva colección de reglas',
  'shared.defaults.newRequestsCollection': 'Nueva colección de solicitudes',
  'shared.defaults.newEnvironment': 'Nuevo entorno',
  'shared.defaults.newSpec': 'Nueva especificación',
  'shared.defaults.newMock': 'Nuevo mock',

  // ── Rule-type registry ─────────────────────────────────────────────
  'shared.ruleTypes.header.label': 'Modificar encabezados',
  'shared.ruleTypes.header.description': 'Añadir, sobrescribir o eliminar encabezados HTTP',
  'shared.ruleTypes.requestBody.label': 'Modificar el cuerpo de solicitudes API',
  'shared.ruleTypes.requestBody.description':
    'Sobrescribir o transformar el cuerpo de las solicitudes API (solo fetch/XHR)',
  'shared.ruleTypes.response.label': 'Modificar respuestas API',
  'shared.ruleTypes.response.description':
    'Simular o modificar el estado, el cuerpo y los encabezados de las respuestas API (solo fetch/XHR)',
  'shared.ruleTypes.queryParam.label': 'Modificar parámetros de consulta',
  'shared.ruleTypes.queryParam.description': 'Añadir, sobrescribir o eliminar parámetros de URL',
  'shared.ruleTypes.inject.label': 'Inyectar script/hoja de estilos',
  'shared.ruleTypes.inject.description': 'Inyectar JavaScript o CSS en las páginas',
  'shared.ruleTypes.ws.label': 'Modificar mensajes WebSocket',
  'shared.ruleTypes.ws.description': 'Sustituir, inyectar o descartar frames WebSocket (solo sockets de página)',
  'shared.ruleTypes.sse.label': 'Modificar Server-Sent Events',
  'shared.ruleTypes.sse.description': 'Sustituir, inyectar o descartar eventos SSE (solo streams de página)',
  'shared.ruleTypes.block.label': 'Bloquear solicitudes',
  'shared.ruleTypes.block.description': 'Impedir que las solicitudes se completen',
  'shared.ruleTypes.redirect.label': 'Redirigir solicitudes',
  'shared.ruleTypes.redirect.description': 'Redirigir a una URL distinta',
  'shared.ruleTypes.delay.label': 'Retrasar solicitudes',
  'shared.ruleTypes.delay.description': 'Añadir latencia a las solicitudes de red (solo fetch/XHR)',
  'shared.ruleTypes.auth.label': 'Responder a desafíos de autenticación',
  'shared.ruleTypes.auth.description':
    'Proporcionar credenciales para un desafío de autenticación HTTP/proxy (requiere el modo de depuración)',

  // ── Request-kind registry ──────────────────────────────────────────
  'shared.requestKinds.http.label': 'HTTP',
  'shared.requestKinds.grpc.label': 'gRPC',
  'shared.requestKinds.websocket.label': 'WebSocket',
  'shared.requestKinds.socketio.label': 'Socket.IO',
  'shared.requestKinds.mqtt.label': 'MQTT',
  'shared.requestKinds.graphql.label': 'GraphQL',

  // ── System rule-template registry ──────────────────────────────────
  'shared.ruleTemplates.blankRule': 'Regla en blanco',

  'shared.ruleTemplates.folder.authentication': 'Autenticación',
  'shared.ruleTemplates.folder.classics': 'Clásicos',
  'shared.ruleTemplates.folder.development': 'Desarrollo',
  'shared.ruleTemplates.folder.mocks': 'Respuestas inventadas',
  'shared.ruleTemplates.folder.errors': 'Errores',
  'shared.ruleTemplates.folder.realResponses': 'Respuestas reales',

  'shared.ruleTemplates.liveBearer.name': 'Token Bearer que un workflow mantiene al día',
  'shared.ruleTemplates.liveBearer.description':
    'Envía la variable live accessToken como token bearer — créala y deja que un workflow la mantenga al día.',
  'shared.ruleTemplates.apiAuth.name': 'Clave API desde el vault',
  'shared.ruleTemplates.apiAuth.description':
    'Envía X-API-Key desde el vault — crea un secreto del vault llamado API_KEY.',
  'shared.ruleTemplates.corsBypass.name': 'Permitir llamadas entre orígenes (CORS)',
  'shared.ruleTemplates.corsBypass.description':
    'Añade los encabezados de respuesta que permiten a una página de otro origen llamar a este host.',
  'shared.ruleTemplates.removeCsp.name': 'Quitar Content-Security-Policy',
  'shared.ruleTemplates.removeCsp.description':
    'Quita los dos encabezados de respuesta Content-Security-Policy, para que un script inyectado pueda ejecutarse.',
  'shared.ruleTemplates.envHeader.name': 'Un encabezado que sigue al entorno',
  'shared.ruleTemplates.envHeader.description':
    'Envía X-Tenant desde el entorno activo — crea una variable de entorno llamada TENANT.',
  'shared.ruleTemplates.noCache.name': 'Sin caché mientras desarrollas',
  'shared.ruleTemplates.noCache.description':
    'Pide una copia nueva en cada solicitud y le dice al navegador que no guarde ninguna.',
  'shared.ruleTemplates.customUa.name': 'User-Agent móvil',
  'shared.ruleTemplates.customUa.description':
    'Envía el User-Agent de un navegador de teléfono, para que el sitio sirva su página móvil.',
  'shared.ruleTemplates.restBodyOverride.name': 'Sustituir un cuerpo JSON',
  'shared.ruleTemplates.restBodyOverride.description': 'Sustituye el cuerpo de la solicitud por una nota JSON fija.',
  'shared.ruleTemplates.graphqlOverride.name': 'Fijar las variables de una operación GraphQL',
  'shared.ruleTemplates.graphqlOverride.description':
    'Sustituye el cuerpo de la operación CreateNote; las demás operaciones pasan.',
  'shared.ruleTemplates.bodyAddField.name': 'Añadir un campo a cada POST',
  'shared.ruleTemplates.bodyAddField.description': 'Una función corta que añade un campo al cuerpo JSON de cada POST.',
  'shared.ruleTemplates.mock200.name': 'Simular un endpoint que aún no existe',
  'shared.ruleTemplates.mock200.description':
    'Responde a /api/notes con una lista de notas; la solicitud nunca sale del navegador.',
  'shared.ruleTemplates.mockEmpty.name': 'Lista vacía',
  'shared.ruleTemplates.mockEmpty.description': 'Responde a /api/notes con una lista vacía, para ver el estado vacío.',
  'shared.ruleTemplates.mockGraphql.name': 'Simular una operación GraphQL',
  'shared.ruleTemplates.mockGraphql.description':
    'Responde a la operación ViewerNotes desde aquí; las demás operaciones llegan al servidor.',
  'shared.ruleTemplates.mock401.name': 'Sesión cerrada (401)',
  'shared.ruleTemplates.mock401.description':
    'Responde a /api/notes con 401, para ver qué hace la página cuando termina la sesión.',
  'shared.ruleTemplates.mock429.name': 'Límite de solicitudes alcanzado (429)',
  'shared.ruleTemplates.mock429.description':
    'Responde a /api/notes con 429 y un encabezado Retry-After de 30 segundos.',
  'shared.ruleTemplates.mock500.name': 'Error del servidor a demanda',
  'shared.ruleTemplates.mock500.description': 'Responde a /api/notes con 500, para ver la pantalla de error.',
  'shared.ruleTemplates.mockDynamic.name': 'Editar la respuesta real',
  'shared.ruleTemplates.mockDynamic.description': 'Una función corta que cambia un campo de la respuesta JSON real.',
  'shared.ruleTemplates.mockDynamicGraphql.name': 'Una respuesta GraphQL con un campo en error',
  'shared.ruleTemplates.mockDynamicGraphql.description':
    'Una función corta que conserva los datos reales y añade una entrada a errors.',
  'shared.ruleTemplates.addDebug.name': 'Indicador de depuración en las llamadas API',
  'shared.ruleTemplates.addDebug.description': 'Añade debug=true a cada llamada bajo /api.',
  'shared.ruleTemplates.featureFlag.name': 'Activar un indicador de función',
  'shared.ruleTemplates.featureFlag.description': 'Añade feature=new-editor a la dirección de cada página del sitio.',
  'shared.ruleTemplates.envRibbon.name': 'Cinta de entorno',
  'shared.ruleTemplates.envRibbon.description':
    'Dibuja una franja de color con el texto STAGING en la parte superior de la página.',
  'shared.ruleTemplates.seedFlags.name': 'Indicadores de función antes de que arranque la aplicación',
  'shared.ruleTemplates.seedFlags.description':
    'Escribe indicadores en localStorage antes de que los scripts de la página los lean.',
  'shared.ruleTemplates.consoleLogger.name': 'Registrar cada fetch',
  'shared.ruleTemplates.consoleLogger.description': 'Registra en la consola cada llamada fetch que hace la página.',
  'shared.ruleTemplates.wsInjectOpen.name': 'Un mensaje del servidor al abrirse el socket',
  'shared.ruleTemplates.wsInjectOpen.description':
    'Entrega un mensaje a la página, como si lo hubiera enviado el servidor, al abrirse el socket.',
  'shared.ruleTemplates.wsRewrite.name': 'Reescribir un mensaje coincidente',
  'shared.ruleTemplates.wsRewrite.description': 'Sustituye cada mensaje entrante que contiene "change":"updated".',
  'shared.ruleTemplates.wsDrop.name': 'Descartar los mensajes coincidentes',
  'shared.ruleTemplates.wsDrop.description': 'Descarta cada mensaje entrante que contiene heartbeat.',
  'shared.ruleTemplates.sseInjectOpen.name': 'Un evento al abrirse el stream',
  'shared.ruleTemplates.sseInjectOpen.description': 'Entrega un evento llamado notification al abrirse el stream.',
  'shared.ruleTemplates.sseRewrite.name': 'Sustituir los datos de un evento',
  'shared.ruleTemplates.sseRewrite.description': 'Sustituye los datos de cada evento llamado update.',
  'shared.ruleTemplates.blockTrackers.name': 'Sin analítica durante las pruebas',
  'shared.ruleTemplates.blockTrackers.description':
    'Bloquea los scripts y las llamadas a dos hosts de analítica, para que las sesiones de prueba no entren en las cifras.',
  'shared.ruleTemplates.blockDependency.name': 'Romper una dependencia',
  'shared.ruleTemplates.blockDependency.description':
    'Bloquea los scripts de un host, para ver cómo se las arregla la página sin él.',
  'shared.ruleTemplates.redirectDomain.name': 'Página de producción, build local',
  'shared.ruleTemplates.redirectDomain.description':
    'Carga los archivos /assets del sitio desde el servidor en localhost:5173 — el navegador pregunta una vez antes de que la página pueda acceder a tu equipo.',
  'shared.ruleTemplates.redirectEnv.name': 'Llamadas API al servidor del entorno',
  'shared.ruleTemplates.redirectEnv.description':
    'Envía las llamadas /api al servidor del entorno — crea una variable de entorno llamada API_URL.',
  'shared.ruleTemplates.slowApi.name': 'API lenta (2 s)',
  'shared.ruleTemplates.slowApi.description':
    'Añade dos segundos a cada llamada bajo /api, para ver los estados de carga.',
  'shared.ruleTemplates.authStaging.name': 'Inicio de sesión en staging desde el vault',
  'shared.ruleTemplates.authStaging.description':
    'Responde a la petición de contraseña del navegador en una pestaña en modo de depuración — crea STAGING_USER en el entorno y STAGING_PW en el vault.',

  // ── The sample request collection — API Requests' starting content.
  //    Identifiers (baseUrl, accessToken) stay as written in every locale.
  'shared.sampleCollection.name': 'Ejemplo de notas',
  'shared.sampleCollection.folder.http': 'Notas por HTTP',
  'shared.sampleCollection.folder.graphql': 'Notas por GraphQL',
  'shared.sampleCollection.signIn.name': 'Iniciar sesión',
  'shared.sampleCollection.signIn.description':
    'Cambia la clave API del vault por un token. El workflow «{workflow}» envía esta solicitud y rellena la variable live accessToken, que envían las demás solicitudes. El mock que llegó con esta colección responde a sus solicitudes HTTP y a su primera consulta GraphQL una vez iniciado. Las demás solicitudes necesitan un servidor propio, puesto como baseUrl en la colección.',
  'shared.sampleCollection.listNotes.name': 'Listar notas',
  'shared.sampleCollection.readNote.name': 'Leer una nota',
  'shared.sampleCollection.createNote.name': 'Crear una nota',
  'shared.sampleCollection.viewerNotes.name': 'El usuario con sesión iniciada y sus notas',
  'shared.sampleCollection.noteCreated.name': 'Se crea una nota',
  'shared.sampleCollection.noteEvents.name': 'Eventos de notas',
  'shared.sampleCollection.subscribe.name': 'Seguir una etiqueta',
  'shared.sampleCollection.joinRoom.name': 'Unirse a una sala',
  'shared.sampleCollection.noteTopics.name': 'Eventos de notas por tema',
  'shared.sampleCollection.noteUpdated.name': 'Se actualiza una nota',
  'shared.sampleCollection.folder.workflow': 'Notas en un workflow',
  'shared.sampleCollection.createNoteStep.name': 'Crear una nota para releerla',
  'shared.sampleCollection.readCreatedNote.name': 'Leer la nota creada',
  'shared.sampleCollection.inWorkflow.description':
    'Lee lo que capturaron los pasos anteriores, así que se envía como paso de un workflow, no por separado.',
  'shared.sampleCollection.example.name': 'Crear una nota y luego releerla',
  'shared.sampleCollection.workflow.name': 'Mantener el token al día',
  'shared.sampleCollection.mock.answer.token': 'Token',
  'shared.sampleCollection.mock.answer.noApiKey': 'Sin clave API',
  'shared.sampleCollection.mock.answer.viewerNotes': 'El usuario y sus notas',
  'shared.sampleCollection.mock.answer.otherOperation': 'Cualquier otra operación',
  'shared.sampleCollection.add': 'Añadir la colección de ejemplo',
  'shared.sampleCollection.menu': 'Colección de ejemplo',
  'shared.sampleCollection.added':
    'Se añadió «{name}» con su especificación Protobuf y su mock — inicia el mock antes de enviar.',
  'shared.sampleCollection.addedWithKey':
    'Se añadió «{name}» con su especificación Protobuf, su mock y una API_KEY de ejemplo en el vault — inicia el mock antes de enviar.',
  'shared.sampleCollection.addedWithWorkflow':
    'Se añadió «{name}» con su especificación Protobuf, su mock, el workflow «{workflow}» y la variable live accessToken — inicia el mock antes de enviar.',
  'shared.sampleCollection.addedWithWorkflowAndKey':
    'Se añadió «{name}» con su especificación Protobuf, su mock, el workflow «{workflow}», la variable live accessToken y una API_KEY de ejemplo en el vault — inicia el mock antes de enviar.',
  'shared.sampleCollection.partial': 'Se añadió «{name}» de forma incompleta — {created} creadas, {failed} fallidas.',
  'shared.sampleCollection.failed': 'No se pudo añadir la colección de ejemplo.',

  // ── Dock-layout chrome ─────────────────────────────────────────────
  'shared.dock.slot.leftTop': 'Izquierda arriba',
  'shared.dock.slot.leftBottom': 'Izquierda abajo',
  'shared.dock.slot.rightTop': 'Derecha arriba',
  'shared.dock.slot.rightBottom': 'Derecha abajo',
  'shared.dock.slot.bottomLeft': 'Abajo izquierda',
  'shared.dock.slot.bottomRight': 'Abajo derecha',
  'shared.dock.slot.bottomTop': 'Abajo superior',
  'shared.dock.slot.bottomBottom': 'Abajo inferior',
  'shared.dock.hide': 'Ocultar',
  'shared.dock.moveTo': 'Mover a',
  'shared.dock.currentSlot': 'posición actual',
  'shared.dock.showToolWindowNames': 'Mostrar los nombres de las ventanas de herramientas',
  'shared.dock.hideThisDock': 'Ocultar este dock',
  'shared.dock.closeDock': 'Cerrar el dock',
  'shared.dock.panelOptions': 'Opciones del panel',
  'shared.dock.hidePanel': 'Ocultar el panel',

  // ── Docs panel chrome ──────────────────────────────────────────────
  'shared.docs.title': 'Docs',
  'shared.docs.back': 'Atrás',
  'shared.docs.searchPlaceholder': 'Buscar en Docs',
  'shared.docs.noAnswers': 'Nada coincide con «{term}».',
  'shared.docs.insideAPage': 'Dentro de una página',
  'shared.docs.partIn': 'en {page}',
  'shared.docs.pageCount': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} página',
      many: '{count} páginas',
      other: '{count} páginas',
    }),
  'shared.docs.newArea': 'nuevo',
  'shared.docs.previous': 'Anterior',
  'shared.docs.next': 'Siguiente',
  'shared.docs.previousPage': 'Anterior: {title}',
  'shared.docs.nextPage': 'Siguiente: {title}',

  // ── Docs section primitives ────────────────────────────────────────
  'shared.docs.callout.note': 'Nota',
  'shared.docs.callout.warning': 'Advertencia',
  'shared.docs.callout.tip': 'Consejo',
  'shared.docs.callout.limitation': 'Limitación',
  'shared.docs.example.rule': 'Regla:',
  'shared.docs.example.before': 'Antes:',
  'shared.docs.example.after': 'Después:',
  'shared.docs.example.appliesTo': 'Se aplica a:',
  'shared.docs.example.wontApply': 'No se aplicará:',
  'shared.docs.example.suggestion': 'Sugerencia:',
  'shared.docs.onThisPage': 'En esta página',
  'shared.docs.copyCode': 'Copiar el código',
  'shared.docs.surfaces.header': 'Dónde verás esto',
  'shared.docs.surfaces.popup': 'Popup',
  'shared.docs.surfaces.sidePanel': 'Panel lateral',
  'shared.docs.surfaces.workbench': 'Editor del espacio de trabajo',
  'shared.docs.surfaces.devtools': 'DevTools',
  'shared.docs.engineScript': 'Basado en scripts',

  // ── Split-layout orientation ───────────────────────────────────────
  'shared.splitLayout.horizontal': 'Disposición horizontal — lado a lado',
  'shared.splitLayout.vertical': 'Disposición vertical — apilada',

  // Grouped-timeline row window — the per-group escape hatch when the
  // rows-per-group limit hides a group's older messages (gRPC + WS
  // message timelines share these).
  'shared.timelineGroup.showOlder': 'Mostrar {count} más antiguos',
  'shared.timelineGroup.showNewestOnly': 'Mostrar solo los {count} más recientes',
  // Compose-editor toolbar wrap toggle + the "Editor" dropdown.
  'shared.codeEditor.wrap': 'Ajuste de línea',
  'shared.codeEditor.find': 'Buscar',
  'shared.codeEditor.replace': 'Reemplazar',
  'shared.codeEditor.format': 'Formatear',
  'shared.codeEditor.formatUnavailableTitle': 'No hay formateador para este formato',
  'shared.codeEditor.formatUnavailableHint': 'Elige un formato estructurado, como JSON, y vuelve a formatear.',
  'shared.codeEditor.formatNotDetectedHint':
    'El mensaje no es JSON. Elige un formato estructurado, como JSON, para formatearlo.',
  'shared.codeEditor.formatError': 'No se puede formatear — error de análisis',
  'shared.editorMenu.label': 'Editor',
  'shared.editorMenu.viewerLabel': 'Visor',
  'shared.editorMenu.tooltip': 'Opciones de visualización',
  'shared.editorMenu.settings': 'Configuración',
  'shared.editorMenu.thisEditor': 'Este editor',
  'shared.editorMenu.thisViewer': 'Este visor',
  'shared.editorMenu.allEditors': 'Todos los editores',
  'shared.editorMenu.lineNumbers': 'Números de línea',
  'shared.editorMenu.whitespace': 'Espacios en blanco',
  'shared.editorMenu.lineEnds': 'Finales de línea',
  'shared.editorMenu.stickyScroll': 'Desplazamiento fijo',
  // Peer-execute refusal notice (the quoted phrases are the settings
  // rows' own labels, verbatim).
  'shared.peerExecute.localDisabled':
    'El envío desde los navegadores de este dispositivo está desactivado en la aplicación de escritorio. ' +
    'Activa «Permitir que los navegadores de este dispositivo envíen solicitudes» en Copia de seguridad y sincronización › Tus dispositivos.',
  'shared.peerExecute.remoteDisabled':
    'El envío desde otros dispositivos está desactivado en el host conectado. Activa «Permitir que otros ' +
    'dispositivos conectados envíen solicitudes» en su Copia de seguridad y sincronización › Tus dispositivos en esa máquina.',
  'shared.peerExecute.enableCta': 'Activar en la aplicación de escritorio',
  'shared.peerExecute.serverDisabled':
    'La ejecución de solicitudes de dispositivos conectados está desactivada en {place}. Un administrador puede activarla en Administración › Servidor.',
  'shared.peerExecute.openServerAdmin': 'Abrir Administración',
  'shared.peerExecute.openPlace': 'Abrir {place}',

  // ── Desktop teaser ─────────────────────────────────────────────────
  // ── Execution place (the place button after Save) ───────────────────
  'shared.executionPlace.info': 'Dónde se ejecuta esta solicitud',
  'shared.executionPlace.tip.localBrowser': 'Se ejecuta en local: en esta extensión del navegador',
  'shared.executionPlace.tip.localDesktop': 'Se ejecuta en local: en la aplicación de escritorio',
  'shared.executionPlace.tip.remoteServer': 'Se ejecuta en remoto: en {place}',
  'shared.executionPlace.tip.needsPlace':
    'No puede ejecutarse aquí: necesita la aplicación de escritorio o un servidor',
  'shared.executionPlace.tip.notForwarded': 'Aún no disponible en {place}',
  'shared.executionPlace.tip.unavailable': 'No disponible aquí',
  'shared.executionPlace.tip.cannotRunOn': 'Aún no se puede ejecutar en {place}',
  'shared.executionPlace.tip.serverOff': 'No en un servidor: desactivado en Configuración',
  'shared.executionPlace.role.here': 'este dispositivo',
  'shared.executionPlace.role.desktopApp': 'la aplicación de escritorio',
  'shared.executionPlace.role.server': 'el servidor',
  'shared.executionPlace.reason.runsHere': 'Se ejecuta en esta aplicación, en este equipo.',
  'shared.executionPlace.reason.runsHereBrowser': 'Se ejecuta en la extensión, en este equipo.',
  'shared.executionPlace.reason.runsHerePageRealm':
    'Se ejecuta en la extensión a través del socket del navegador, en este equipo.',
  'shared.executionPlace.reason.contextSend':
    'Enviada por {place}, el back-end conectado, y resuelta allí. El destino ve la dirección y la ubicación de red de esa máquina.',
  'shared.executionPlace.reason.companionRequired':
    'Conecta la aplicación de escritorio para invocar — componer y guardar funciona aquí.',
  'shared.executionPlace.reason.tcpScheme':
    'mqtt:// y mqtts:// abren un socket TCP en bruto que el navegador no puede abrir. Abre esta solicitud en la aplicación de escritorio o cambia a ws:// o wss:// para conectarte aquí.',
  'shared.executionPlace.reason.sessionNotForwarded': 'Las sesiones aún no se reenvían a {place}.',
  'shared.executionPlace.reason.noRuntime':
    'Este tipo de solicitud se ejecuta en la aplicación de escritorio o en un servidor.',
  'shared.executionPlace.reason.delegatedDesktopApp':
    'Se ejecuta en la aplicación de escritorio. Este navegador completa primero la solicitud y luego la entrega a la aplicación de escritorio de este equipo, que abre la conexión.',
  'shared.executionPlace.reason.delegatedServer':
    'Se ejecuta en {place}. La solicitud se completa primero aquí, variables y secretos incluidos, y luego se envía a {place}, que abre la conexión.',
  'shared.executionPlace.reason.delegatedServerSecrets': ({ place, count }, locale) =>
    formatMessage(
      plural(locale, Number(count), {
        one: 'Se ejecuta en {place}. La solicitud se completa primero aquí, variables y secretos incluidos, entre ellos {count} valor de un gestor de secretos, y luego se envía a {place}, que abre la conexión.',
        other:
          'Se ejecuta en {place}. La solicitud se completa primero aquí, variables y secretos incluidos, entre ellos {count} valores de gestores de secretos, y luego se envía a {place}, que abre la conexión.',
        many: 'Se ejecuta en {place}. La solicitud se completa primero aquí, variables y secretos incluidos, entre ellos {count} valores de gestores de secretos, y luego se envía a {place}, que abre la conexión.',
      }),
      { place },
    ),
  'shared.executionPlace.picker.title': 'Ejecutar la solicitud en',
  'shared.executionPlace.roster.browser': 'Extensión del navegador',
  'shared.executionPlace.roster.desktopApp': 'Aplicación de escritorio',
  'shared.executionPlace.roster.server': 'Servidor',
  'shared.executionPlace.roster.reason.kindNotHere': 'Este tipo de solicitud no puede ejecutarse en el navegador',
  'shared.executionPlace.roster.reason.desktopNotRunning': 'No está en ejecución',
  'shared.executionPlace.roster.reason.desktopNotPaired': 'Sin emparejar',
  'shared.executionPlace.roster.reason.desktopNotInstalled': 'No instalada',
  'shared.executionPlace.roster.reason.desktopConnecting': 'Conectando…',
  'shared.executionPlace.roster.reason.desktopUnavailable': 'No conectada',
  'shared.executionPlace.roster.reason.desktopNoMocks': 'Actualízala para ejecutar mocks',
  'shared.executionPlace.roster.reason.noServer': 'Disponible en un espacio de trabajo de servidor',
  'shared.executionPlace.roster.reason.serverNotConnected': 'No conectado',
  'shared.executionPlace.roster.reason.notForwarded': 'Aún no disponible aquí',
  'shared.executionPlace.roster.reason.inExtension': 'Disponible en la extensión del navegador',
  'shared.executionPlace.roster.reason.inDesktopApp': 'Disponible en la aplicación de escritorio',
  'shared.executionPlace.roster.install': 'Instalar',
  'shared.executionPlace.roster.openSync': 'Abrir Copia de seguridad y sincronización',
  'shared.executionPlace.roster.reset': 'Restablecer a Automático',
  'shared.executionPlace.roster.seeDocs': 'Ver la documentación',
  'shared.executionPlace.roster.reason.serverOff': 'Desactivado en Configuración',
  'shared.executionPlace.roster.openSettings': 'Abrir Configuración',
  'shared.executionPlace.hint.cannotRunHere':
    'Esta solicitud no puede ejecutarse en el navegador. Ejecútala en la aplicación de escritorio o en un servidor.',
  'shared.executionPlace.hint.choose': 'Elegir dónde se ejecuta',
  'shared.executionPlace.hint.setTo': 'Esta solicitud está configurada para ejecutarse en {place}.',
  'shared.executionPlace.knob.cookieJar': 'el tarro de cookies',
  'shared.executionPlace.knobsNotApplied': 'Sin efecto en {place}: {knobs}.',
  'shared.executionPlace.reason.serverOff':
    'La ejecución de solicitudes en un servidor está desactivada en la Configuración de este dispositivo.',
  'shared.executionPlace.reason.preferenceUnavailable':
    'Esta solicitud está configurada para ejecutarse en {place}, lo que aún no es posible desde aquí.',
  'shared.executionPlace.mock.picker.title': 'Ejecutar el mock en',
  'shared.executionPlace.mock.tip.needsPlace': 'No puede ejecutarse aquí: necesita la aplicación de escritorio',
  'shared.executionPlace.mock.reason.companionRequired':
    'Conecta la aplicación de escritorio para iniciar este mock — editar y guardar funciona aquí.',
  'shared.executionPlace.mock.reason.updateRequired':
    'Actualiza la aplicación de escritorio para iniciar este mock — editar y guardar funciona aquí.',
  'shared.executionPlace.mock.reason.delegatedDesktopApp':
    'Se ejecuta en la aplicación de escritorio. Este navegador le entrega el mock y los valores que nombra, y la aplicación de escritorio de este equipo responde a las llamadas.',
  'shared.executionPlace.mock.roster.reason.serverNoAddress': 'Sin dirección para mocks',
  'shared.executionPlace.mock.reason.delegatedServer':
    'Se ejecuta en {place}. Este navegador entrega el mock y los valores que nombra, secretos incluidos, y las llamadas se responden allí.',
  'shared.executionPlace.mock.reason.delegatedServerFromDesktopApp':
    'Se ejecuta en {place}. La aplicación de escritorio entrega el mock y los valores que nombra, secretos incluidos, y las llamadas se responden allí.',
  'shared.executionPlace.mock.hint.setTo': 'Este mock está configurado para ejecutarse en {place}.',
  'shared.executionPlace.mock.reason.preferenceUnavailable':
    'Este mock está configurado para ejecutarse en {place}, lo que aún no es posible desde aquí.',
  'shared.executionPlace.mock.roster.reason.kindNotHere': 'Un mock no puede ejecutarse en el navegador',
  'shared.executionPlace.mock.hint.cannotRunHere':
    'Un mock no puede ejecutarse en el navegador. Ejecútalo en la aplicación de escritorio.',
  'shared.executionPlace.workflow.picker.title': 'Ejecutar el workflow en',
  'shared.executionPlace.workflow.roster.reason.kindNotHere':
    'Un paso de este workflow no puede ejecutarse en el navegador',
  'shared.executionPlace.workflow.hint.cannotRunHere':
    'Este workflow contiene un paso que no puede ejecutarse en el navegador. Ejecútalo en la aplicación de escritorio o en un servidor.',
  'shared.executionPlace.workflow.hint.setTo': 'Este workflow está configurado para ejecutarse en {place}.',
  'shared.executionPlace.workflow.reason.preferenceUnavailable':
    'Este workflow está configurado para ejecutarse en {place}, lo que aún no es posible desde aquí.',
  'shared.executionPlace.workflow.reason.delegatedDesktopApp':
    'Se ejecuta en la aplicación de escritorio. Este navegador completa primero cada paso y luego lo entrega a la aplicación de escritorio de este equipo, que abre la conexión.',
  'shared.executionPlace.workflow.reason.delegatedServer':
    'Se ejecuta en {place}. Cada paso se completa primero aquí, variables y secretos incluidos, y luego se envía a {place}, que abre la conexión.',
  'shared.executionPlace.workflow.reason.delegatedServerSecrets': ({ place, count }, locale) =>
    formatMessage(
      plural(locale, Number(count), {
        one: 'Se ejecuta en {place}. Cada paso se completa primero aquí, variables y secretos incluidos, entre ellos {count} valor de un gestor de secretos, y luego se envía a {place}, que abre la conexión.',
        other:
          'Se ejecuta en {place}. Cada paso se completa primero aquí, variables y secretos incluidos, entre ellos {count} valores de gestores de secretos, y luego se envía a {place}, que abre la conexión.',
        many: 'Se ejecuta en {place}. Cada paso se completa primero aquí, variables y secretos incluidos, entre ellos {count} valores de gestores de secretos, y luego se envía a {place}, que abre la conexión.',
      }),
      { place },
    ),
  'shared.executionPlace.workflow.reason.tcpScheme':
    'Un paso de Escucha de este workflow abre un socket TCP en bruto (mqtt:// o mqtts://) que el navegador no puede abrir. Conecta la aplicación de escritorio o un servidor para ejecutarlo.',
  'shared.desktopTeaser.cta': 'Descargar la aplicación de escritorio',
  'shared.desktopTeaser.openApp': 'Abrir en la aplicación de escritorio',
  'shared.desktopTeaser.launchApp': 'Abrir la aplicación de escritorio',
  'shared.desktopTeaser.otherPlatforms': 'Otras plataformas y canales',
  'shared.desktopTeaser.badge': 'App de escritorio',
  'shared.desktopTeaser.terminal.title': 'Terminal integrado',
  'shared.desktopTeaser.terminal.body':
    'Abre un terminal real dentro de tu espacio de trabajo: tu propio shell, ejecutándose en local justo al lado de tus reglas y solicitudes.',
  'shared.desktopTeaser.git.title': 'Historial de Git',
  'shared.desktopTeaser.git.body':
    'Explora la cronología de commits de tu espacio de trabajo, con el detalle por commit y los diffs de archivos.',
  'shared.desktopTeaser.commit.title': 'Commit',
  'shared.desktopTeaser.commit.body':
    'Revisa y confirma los cambios de tu espacio de trabajo: un árbol de archivos seleccionable, diffs por archivo y un cuadro de mensaje de commit.',
  'shared.desktopTeaser.proxy.title': 'Proxy de captura',
  'shared.desktopTeaser.proxy.body':
    'Captura el tráfico HTTP(S) en vivo con el proxy integrado e inspecciona cada solicitud en el momento en que ocurre.',
  'shared.desktopTeaser.mcp.title': 'IA · Servidor MCP',
  'shared.desktopTeaser.mcp.body':
    'Conecta asistentes de IA a tus espacios de trabajo a través del servidor MCP integrado.',
  'shared.desktopTeaser.liveNetwork.title': 'Red en vivo',
  'shared.desktopTeaser.liveNetwork.body':
    'Observa en vivo el tráfico de una pestaña del navegador en la aplicación de escritorio, transmitido desde la ' +
    'extensión, sin DevTools.',
  'shared.desktopTeaser.secretManagers.title': 'Gestores de secretos',
  'shared.desktopTeaser.secretManagers.body':
    'Guarda tus credenciales en tu gestor de secretos y haz referencia a ellas desde el Vault. La aplicación de escritorio mantiene las conexiones y las resuelve para este navegador en este equipo.',
  'shared.desktopTeaser.activityMonitor.title': 'Monitor de actividad',
  'shared.desktopTeaser.activityMonitor.body':
    'Mira lo que la aplicación de escritorio está ejecutando y lo que cuesta cada parte: sus procesos con su CPU y su memoria, en vivo.',
  'shared.desktopTeaser.serverAdmin.title': 'Administración',
  'shared.desktopTeaser.serverAdmin.body':
    'Gestiona usuarios, dispositivos emparejados y el acceso a los espacios de trabajo en la ' +
    'consola de administración incluida en la aplicación de escritorio.',
  'shared.desktopTeaser.license.title': 'Licencia',
  'shared.desktopTeaser.license.body':
    'Un servidor admite gratis a sus primeras 6 personas, y una licencia añade plazas para un equipo más grande. La aplicación de escritorio ejecuta un servidor propio y gestiona sus plazas y su licencia.',

  // ── Settings rows ──────────────────────────────────────────────────
  'shared.settingsRows.enabled': 'Activado',
  'shared.settingsRows.disabled': 'Desactivado',
  'shared.settingsRows.reset': 'Restablecer {label} al valor por defecto',
} as const satisfies Catalog;
