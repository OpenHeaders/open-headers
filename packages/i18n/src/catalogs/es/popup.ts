/**
 * Popup namespace — Spanish. Mirrors `catalogs/en/popup.ts` key for
 * key; see that file for the namespace rules and English boundary.
 * Extends the es register contract (`es/shared.ts`). Mints: rule fire
 * = `disparo`/`dispararse`; shadowed evidence = `eclipsada` (shadow
 * detection = `detección de eclipsado`); fallback evidence chip =
 * `indirecta` (fr precedent); badge = `insignia`; delivery chips agree
 * with `entrega` (f.): `directa`/`caché`/raw `sw`; expand = `expandir`
 * / collapse = `contraer`; tour = `visita guiada`; Delay = `Retraso`;
 * Query Param = `Parámetro de consulta` (query = consulta, request =
 * solicitud); Add Rule = `Añadir regla`; ground truth = `verdad sobre
 * el terreno`; overflow menu = `menú de desbordamiento`. Header-op
 * quotes copy the S60 mints (`Sobrescribir`); browser-menu mocks quote
 * the browsers' own es UI (Chrome `Herramientas para desarrolladores`,
 * Safari `Ajustes`/`Desarrollo`).
 */

import { plural } from '../../runtime';
import type { Catalog } from '../../types';

export const popup = {
  // ── Header ─────────────────────────────────────────────────────────
  'popup.header.switchFailed': 'No se pudo cambiar de vista',
  'popup.header.switchToSidePanel': 'Cambiar a panel lateral (permanece abierto mientras navegas)',
  'popup.header.switchToPopup': 'Cambiar a modo popup (clic en la barra de herramientas)',
  'popup.header.rulesResumed': 'Ejecución de reglas reanudada',
  'popup.header.rulesPaused': 'Ejecución de reglas en pausa',
  'popup.header.resumeRules': 'Reanudar la ejecución de reglas',
  'popup.header.pauseRules': 'Pausar todas las reglas (conserva la configuración individual de cada regla)',
  'popup.header.openSettings': 'Abrir la configuración',
  'popup.header.notifications': 'Notificaciones',
  'popup.header.openNotifications': 'Abrir las notificaciones',
  'popup.header.activeWorkspace': 'Espacio de trabajo activo: {name}',

  // ── Shared status vocabulary ───────────────────────────────────────
  'popup.status.active': 'Activo',
  'popup.status.paused': 'En pausa',

  // ── Home ───────────────────────────────────────────────────────────
  'popup.home.openWorkspace': 'Abrir el espacio de trabajo',
  'popup.home.openWorkspaceHint': 'Cambia a su pestaña si ya está abierto',
  'popup.home.open': 'Abrir',
  'popup.home.noRules': 'Aún no hay reglas',
  'popup.home.rulesOnTab': ({ rules, applying }, locale) =>
    `${plural(locale, Number(rules), { one: '{count} regla', many: '{count} reglas', other: '{count} reglas' })} · ${plural(locale, Number(applying), { one: '{count} se aplica a esta pestaña', many: '{count} se aplican a esta pestaña', other: '{count} se aplican a esta pestaña' })}`,
  'popup.home.requestsFact': ({ requests, collections }, locale) =>
    `${plural(locale, Number(requests), { one: '{count} solicitud', many: '{count} solicitudes', other: '{count} solicitudes' })} · ${plural(locale, Number(collections), { one: '{count} colección', many: '{count} colecciones', other: '{count} colecciones' })}`,
  'popup.home.workflowsFact': ({ count }, locale) =>
    plural(locale, Number(count), { one: '{count} workflow', many: '{count} workflows', other: '{count} workflows' }),
  'popup.home.noWorkflows': 'Aún no hay workflows',
  'popup.home.devtoolsFact': 'Cada solicitud de esta pestaña, en vivo',
  'popup.home.inspect': 'Inspeccionar esta pestaña',
  'popup.home.inspectShort': 'Inspeccionar',

  // ── Footer ─────────────────────────────────────────────────────────
  'popup.footer.tagline': 'Como debe ser',
  'popup.footer.keyboardShortcuts': 'Atajos de teclado',
  'popup.footer.systemStatus': 'Sistema',

  // ── Desktop watch privacy indicator ────────────────────────────────
  'popup.desktopWatch.label': 'Escritorio observando',
  'popup.desktopWatch.tooltip':
    'La aplicación de escritorio de Open Headers está viendo este navegador en su panel de Tráfico. Haz clic para ' +
    'abrir los ajustes — «Permitir que la aplicación de escritorio vea este navegador» es el interruptor.',
  'popup.desktopWatch.aria': 'La aplicación de escritorio está viendo este navegador — abrir ajustes',

  // ── Condition vocabulary (rule condition field labels) ─────────────
  'popup.conditions.short.urlFilter': 'URL',
  'popup.conditions.short.urlRegex': 'Regex',
  'popup.conditions.short.requestDomains': 'Dominio',
  'popup.conditions.short.excludeRequestDomains': 'Excl. dominio',
  'popup.conditions.short.initiatorDomains': 'Origen',
  'popup.conditions.short.excludeInitiatorDomains': 'Excl. origen',
  'popup.conditions.short.requestMethods': 'Método',
  'popup.conditions.short.excludeRequestMethods': 'Excl. método',
  'popup.conditions.short.resourceTypes': 'Recurso',
  'popup.conditions.short.excludeResourceTypes': 'Excl. recurso',
  'popup.conditions.short.domainType': 'Tipo de dominio',
  'popup.conditions.short.responseHeader': 'Enc. resp.',
  'popup.conditions.short.excludeResponseHeader': 'Excl. enc. resp.',

  // ── Add Rule palette ───────────────────────────────────────────────
  'popup.palette.blankRule': 'Regla en blanco',
  'popup.palette.searchPlaceholder': 'Buscar tipos de regla y plantillas…',
  'popup.palette.noMatches': 'Sin resultados para «{query}»',

  // ── Keyboard shortcuts overlay + registry descriptions ─────────────
  'popup.shortcuts.title': 'Atajos de teclado',
  'popup.shortcuts.press': 'pulsa',
  'popup.shortcuts.or': 'o',
  'popup.shortcuts.toClose': 'para cerrar',
  'popup.shortcuts.groupNavigation': 'Navegación',
  'popup.shortcuts.groupActions': 'Acciones',
  'popup.shortcuts.groupBrowser': 'Navegador',
  'popup.shortcuts.groupTour': 'Visita guiada',
  'popup.shortcuts.openExtension': 'Abrir la extensión',
  'popup.shortcuts.customize': 'Personalizar el atajo de la extensión ↗',
  'popup.shortcuts.toggleDebugMode': 'Alternar el modo de depuración',
  'popup.shortcuts.addRule': 'Añadir una regla nueva',
  'popup.shortcuts.openWorkspace': 'Abrir el espacio de trabajo',
  'popup.shortcuts.openSettings': 'Abrir la configuración',
  'popup.shortcuts.toggleSurface': 'Alternar popup / panel lateral',
  'popup.shortcuts.toggleRulesPause': 'Pausar / reanudar todas las reglas',
  'popup.shortcuts.cycleTheme': 'Cambiar de tema',
  'popup.shortcuts.toggleCompactMode': 'Modo compacto',
  'popup.shortcuts.toggleShortcutsHelp': 'Este panel',
  'popup.shortcuts.openTourGuide': 'Abrir la visita guiada',

  // ── Onboarding tour ────────────────────────────────────────────────
  'popup.tour.stepIndicator': 'Paso {current} de {total}',
  'popup.tour.previous': 'Anterior',
  'popup.tour.next': 'Siguiente',
  'popup.tour.finish': 'Finalizar',
  'popup.tour.welcomeTitle': 'Te damos la bienvenida a Open Headers',
  'popup.tour.welcomeSubtitle': 'Intercepta y modifica el tráfico HTTP en tiempo real.',
  'popup.tour.modify': 'Modificar',
  'popup.tour.modifyDesc': 'Encabezados, cookies, tokens de autenticación, CORS, cargas útiles',
  'popup.tour.route': 'Enrutar',
  'popup.tour.routeDesc': 'Redirige solicitudes, bloquea rastreadores, reescribe URL',
  'popup.tour.debug': 'Depurar',
  'popup.tour.debugDesc': 'Inspecciona solicitudes en directo, inyecta scripts, sustituye respuestas',
  'popup.tour.migrateSwitching': 'Vienes de',
  'popup.tour.migrateOr': 'o',
  'popup.tour.migrateButton': 'Migrar desde otra herramienta',
  'popup.tour.workspaceTitle': 'Tu espacio de trabajo',
  'popup.tour.workspaceSubtitle': 'El editor completo — se abre en su propia pestaña.',
  'popup.tour.workspaceRequests': 'Cliente API',
  'popup.tour.workspaceRequestsHint': '— crea, envía y guarda solicitudes API',
  'popup.tour.workspaceWorkflows': 'Workflows',
  'popup.tour.workspaceWorkflowsHint': '— encadena solicitudes en ejecuciones automatizadas',
  'popup.tour.workspaceEnvs': 'Entornos y variables',
  'popup.tour.workspaceEnvsHint': '— más importaciones, reglas y sincronización de equipo',
  'popup.tour.devtoolsTitle': 'Depura la red en las DevTools',
  'popup.tour.devtoolsTitleSafari': 'Depura la red en el inspector web',
  'popup.tour.findThePrefixSafari': 'Encuentra la pestaña',
  'popup.tour.findTheSuffixSafari': 'en el inspector web:',
  'popup.tour.findThePrefix': 'Encuentra la pestaña',
  'popup.tour.findTheSuffix': 'en las DevTools:',
  'popup.tour.devtoolsHint': 'Haz clic en este botón en cualquier momento para ver los pasos de configuración.',
  'popup.tour.shortcutsTitle': 'Todos los atajos de teclado',
  'popup.tour.shortcutsSubtitle': 'El popup se maneja por completo con el teclado.',
  'popup.tour.pressLabel': 'Pulsa',
  'popup.tour.shortcutsHint': 'en cualquier momento para ver todos los atajos',
  'popup.tour.debugModeTitle': 'Modo de depuración',
  'popup.tour.debugModeSubtitle': 'Control total del tráfico del navegador en directo.',
  'popup.tour.debugModeReqRes': 'Solicitudes y respuestas',
  'popup.tour.debugModeReqResHint': '— reescribe encabezados, cuerpos y códigos de estado en directo',
  'popup.tour.debugModeStreams': 'WebSockets y SSE',
  'popup.tour.debugModeStreamsHint': '— inspecciona y edita los mensajes transmitidos en continuo',
  'popup.tour.debugModeScripts': 'Scripts y almacenamiento',
  'popup.tour.debugModeScriptsHint': '— inyecta scripts, inspecciona cookies y almacenamiento',
  'popup.tour.statusTitle': 'Estado del sistema',
  'popup.tour.statusSubtitle':
    'Haz clic en el punto para ver un desglose de salud de Sync, Reglas, Solicitudes, Permisos, Secretos y Live.',
  'popup.tour.statusGreen': 'Verde',
  'popup.tour.statusGreenDesc': '— todo está en buen estado',
  'popup.tour.statusYellow': 'Amarillo',
  'popup.tour.statusYellowDesc': '— un subsistema informa de una advertencia',
  'popup.tour.statusRed': 'Rojo',
  'popup.tour.statusRedDesc': '— un subsistema ha fallado',
  'popup.tour.growTitle': 'Ayúdanos a crecer',
  'popup.tour.growSubtitle': 'Ayúdanos a crecer y a llegar a más desarrolladores.',
  'popup.tour.starGithub': 'Danos una estrella en GitHub',
  'popup.tour.recommend': 'Recomiéndanos a tus amigos y colegas',
  'popup.tour.growHint': 'Encuentra todo esto cuando quieras bajo la campana.',

  // ── DevTools feature bullets (tour step 4 + Debug Network panel) ───
  'popup.devtools.featureModify': 'Modifica encabezados, solicitudes y respuestas',
  'popup.devtools.featureTabs': 'Paneles de metadatos de solicitud con varias pestañas',
  'popup.devtools.featureSearch': 'Búsqueda y filtros avanzados',
  'popup.devtools.featureDock': 'Paneles laterales de arrastrar y soltar',
  'popup.devtools.addOverride': '+ Añadir/Sobrescribir',

  // ── Debug Network panel ────────────────────────────────────────────
  'popup.debug.title': 'Depuración de red',
  'popup.debug.step1': 'Abre las DevTools del navegador',
  'popup.debug.step1Safari': 'Abre el inspector web',
  'popup.debug.notSafari': 'No la página de inicio ni una pestaña vacía (las extensiones están bloqueadas ahí).',
  'popup.debug.menuGlyphAriaSafari': 'Abrir el menú Desarrollo → Mostrar el inspector web',
  'popup.debug.tabGlyphAriaSafari':
    'Inspector web acoplado con la pestaña Open Headers seleccionada — barras laterales, lista de red y paneles divididos con varias pestañas',
  'popup.debug.menuGlyphDevelop': 'Desarrollo',
  'popup.debug.menuGlyphShowWebInspector': 'Mostrar el inspector web',
  'popup.devtools.featureModifySafari': 'Modifica los encabezados de solicitud',
  'popup.debug.step1a': 'En una página normal, p. ej.',
  'popup.debug.notPrefix': 'No',
  'popup.debug.notSuffix': 'ni una pestaña nueva (las extensiones están bloqueadas ahí).',
  'popup.debug.onPlatform': 'en {platform}',
  'popup.debug.menuHintSafari':
    'Activa antes Desarrollo — Safari → Ajustes → Avanzado → «Mostrar funciones para desarrolladores web».',
  'popup.debug.clickThePrefix': 'Haz clic en la pestaña',
  'popup.debug.clickTheSuffix': '',
  'popup.debug.overflowPrefix': 'Última pestaña — puede ocultarse en el menú',
  'popup.debug.overflowSuffix': 'de desbordamiento.',
  'popup.debug.step3': 'Superpotencia tu depuración',
  'popup.debug.menuGlyphAria': 'Abrir el menú Ver → Desarrollador → Herramientas para desarrolladores',
  'popup.debug.tabGlyphAria':
    'DevTools acopladas con la pestaña Open Headers seleccionada — barras laterales, lista de red y paneles divididos con varias pestañas',
  // Menu-glyph mock labels — the browser's own menu rows, which the
  // browser localizes, so the mock localizes with them.
  'popup.debug.menuGlyphDeveloper': 'Desarrollador',
  'popup.debug.menuGlyphDeveloperTools': 'Herramientas para desarrolladores',
} as const satisfies Catalog;
