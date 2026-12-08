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
  'popup.home.devtoolsInBrowserFact': 'Reglas y solicitudes, dentro de las DevTools del navegador',
  'popup.home.inspect': 'Inspeccionar esta pestaña',
  'popup.home.inspectUnavailable': 'Esta página no se puede inspeccionar.',
  'popup.home.inspectAsk.body':
    'Con el modo de depuración activo, la ventana también muestra los cuerpos de respuesta y la consola, y el ' +
    'navegador muestra este aviso en todas las pestañas.',
  'popup.home.inspectAsk.turnOn': 'Activar e inspeccionar',
  'popup.home.inspectAsk.without': 'Inspeccionar sin él',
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
  'popup.tour.migrateOr': 'o',
  'popup.tour.migrateButton': 'Migrar desde otra herramienta',
  'popup.tour.lead': 'Dos cosas por las que la gente se queda.',
  'popup.tour.leadTime': 'Treinta segundos para cada una.',
  'popup.tour.interceptorSays': 'Cambia lo que tu navegador envía y recibe.',
  'popup.tour.requestsSays': 'Crea y envía tus propias solicitudes.',
  'popup.tour.interceptorText':
    'Las reglas cambian lo que una página envía y recibe. El panel de DevTools muestra cada solicitud de la pestaña y marca las que una regla cambió.',
  'popup.tour.requestsText':
    'Crea y envía tus propias solicitudes, guardadas en colecciones. Los workflows las encadenan en pasos y las ejecutan a mano o de forma programada.',
  'popup.tour.pageYouAreOn': 'la página en la que estás',
  'popup.tour.ruleName': 'Añadir encabezado · Authorization',
  'popup.tour.ruleEffect': 'Cada solicitud que envía esta página ahora lo lleva',
  'popup.tour.panelLive': 'esta pestaña, en vivo',
  'popup.tour.everyHour': 'Cada hora',
  'popup.tour.stepLogin': 'Iniciar sesión',
  'popup.tour.stepProfile': 'Obtener perfil',
  'popup.tour.stepOrders': 'Revisar pedidos',
  'popup.tour.tryRuleHere': 'Pruébalo: Nueva regla para este sitio',
  'popup.tour.tryRule': 'Pruébalo: Nueva regla',
  'popup.tour.tryRequest': 'Pruébalo: Nueva solicitud',
  'popup.tour.workspaceTitle': 'Todo vive en el espacio de trabajo',
  'popup.tour.workspaceText':
    'Una pestaña propia, con todo dentro. Este botón lo abre — o cambia a él si ya está abierto.',
  'popup.tour.alsoThere': 'También allí',

  // ── DevTools feature bullets (Debug Network panel) ───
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
