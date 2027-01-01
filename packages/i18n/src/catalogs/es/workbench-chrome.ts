/**
 * Workbench chrome — the shell plane — Spanish. Mirrors
 * `catalogs/en/workbench-chrome.ts` key for key; extends the es
 * register contract (`es/shared.ts`). Reuses the es mints: `flujo de
 * actividad` + `paleta de comandos` + the shortcut action labels
 * (es/workbench-settings-defs-keyboard), the layout-menu wording
 * quoted verbatim from the shipped `es/panel.ts` twin (`Mostrar los
 * nombres de las ventanas de herramientas`, `Compacta (abajo
 * fijado)`, masculine {unit}/{units} per the chrome-workspace
 * precedent), rule-type nouns from the shipped `popup.ruleType.*`
 * set, pause/pin vocabulary (`fijar`; unpin = `Desfijar`, minted
 * here), circuit labels quoted from es/workbench-live (`Reintentar`,
 * `Restablecer el circuito`), header ops (`Añadir / Reemplazar`,
 * `Anexar`, `Quitar`, `Fusionar`), Override = `Sustituir`, peers =
 * `pares`, badge = `insignia`, pill = `píldora`, `ámbito` (variable
 * scope) vs `alcance` (debug reach) two-word law, «Sin entorno»
 * runtime quote (S57). MINTS: scratch = `provisional` (the sidebar
 * badge word as entity prefix); splitter = `divisor`, unsplit =
 * `Deshacer la división`.
 * Raw by design: `Docs` / `Params` tab names (gRPC precedent), auth
 * scheme and body-mode enums (Basic, Bearer Token, Form data, raw,
 * GraphQL), Chrome ResourceType values (Page, Frame, Fetch/XHR,
 * Script), DNR / AND / DOM / L4 / L7 / TCP / TLS / RTT / regex /
 * `handshake` (m.), `workflow` / `workbench` / `shell` / `Vault` /
 * `Live` / `build` (m.) loanwords, footer key caps (↑↓ / ← / → / ↵ /
 * esc) and the {chord} / {unit} / {units} holes.
 */

import { formatMessage, plural } from '../../runtime';
import type { Catalog } from '../../types';

export const workbenchChrome = {
  // ── Tab strip: context menu ─────────────────────────────────────────
  'workbench.tabbar.menu.duplicateTab': 'Duplicar la pestaña',
  'workbench.tabbar.menu.close': 'Cerrar',
  'workbench.tabbar.menu.closeOther': 'Cerrar las demás pestañas',
  'workbench.tabbar.menu.closeAll': 'Cerrar todas las pestañas',
  'workbench.tabbar.menu.closeUnmodified': 'Cerrar las pestañas sin modificar',
  'workbench.tabbar.menu.closeLeft': 'Cerrar las pestañas a la izquierda',
  'workbench.tabbar.menu.closeRight': 'Cerrar las pestañas a la derecha',
  'workbench.tabbar.menu.splitAndMove': 'Dividir y mover',
  'workbench.tabbar.menu.right': 'A la derecha',
  'workbench.tabbar.menu.left': 'A la izquierda',
  'workbench.tabbar.menu.down': 'Abajo',
  'workbench.tabbar.menu.up': 'Arriba',
  'workbench.tabbar.menu.moveOpposite': 'Mover al grupo opuesto',
  'workbench.tabbar.menu.changeSplitterOrientation': 'Cambiar la orientación del divisor',
  'workbench.tabbar.menu.unsplit': 'Deshacer la división',
  'workbench.tabbar.menu.unsplitAll': 'Deshacer todas las divisiones',

  // ── Tab strip: close guard confirms (useTabLifecycle) ───────────────
  // The dialog bodies follow a bolded tab label in the JSX, so they key
  // as the sentence remainder.
  'workbench.tabbar.closeGuard.unsavedTitle': '¿Guardar los cambios?',
  'workbench.tabbar.closeGuard.unsavedBody': 'tiene cambios sin guardar. Guárdalos para no perder tu trabajo.',
  'workbench.tabbar.closeGuard.dontSave': 'No guardar',
  'workbench.tabbar.closeGuard.cancel': 'Cancelar',
  'workbench.tabbar.closeGuard.save': 'Guardar los cambios',
  'workbench.tabbar.closeGuard.noSaveTitle': '¿Cerrar esta pestaña?',
  'workbench.tabbar.closeGuard.noSaveBody': 'tiene cambios que no se han guardado.',
  'workbench.tabbar.closeGuard.closeTab': 'Cerrar pestaña',
  'workbench.tabbar.closeGuard.draftTitle': '¿Descartar el borrador?',
  'workbench.tabbar.closeGuard.draftBody':
    'aún no se ha publicado. Descartarlo elimina el borrador; conservarlo lo deja en tu barra lateral para ' +
    'terminarlo más tarde.',
  'workbench.tabbar.closeGuard.discard': 'Descartar',
  'workbench.tabbar.closeGuard.keep': 'Conservar como borrador',

  // ── Tab strip: bar chrome + search overlay ──────────────────────────
  'workbench.tabbar.createApiRequest': 'Crear una solicitud API',
  'workbench.tabbar.createRule': 'Crear una regla',
  'workbench.tabbar.createItem': 'Crear elemento',
  'workbench.tabbar.searchTabs': 'Buscar en las pestañas',
  'workbench.tabbar.search.placeholder': 'Buscar en las pestañas...',
  'workbench.tabbar.search.noMatch': 'Ninguna pestaña abierta coincide con tu búsqueda',
  'workbench.tabbar.search.noOpenTabs': 'No hay pestañas abiertas',
  'workbench.tabbar.search.noClosedMatch': 'Ninguna pestaña cerrada coincide con tu búsqueda',
  'workbench.tabbar.search.recentlyClosed': 'Cerradas recientemente ({count})',
  'workbench.tabbar.search.recentlyClosedFiltered': 'Cerradas recientemente ({matched} de {total})',
  'workbench.tabbar.envPinnedAria': 'Entorno fijado',
  'workbench.tabbar.fromExample': 'desde «{name}»',

  // ── Scratch segment labels (tab tooltip + breadcrumb bar) ───────────
  'workbench.scratch.request': 'Solicitud provisional',
  'workbench.scratch.rule': 'Regla provisional',
  'workbench.scratch.variable': 'Variable provisional',
  'workbench.scratch.workflow': 'Workflow provisional',

  // ── Shell: command palette ──────────────────────────────────────────
  'workbench.shell.commandPalette.collectionsDivider': 'Colecciones',
  'workbench.shell.commandPalette.searchInGroup': 'Buscar en {name}...',
  'workbench.shell.commandPalette.placeholder': 'Busca reglas, colecciones o escribe > para los comandos...',
  'workbench.shell.commandPalette.noResults': 'No se encontraron resultados',
  'workbench.shell.commandPalette.emptyHint': 'Escribe para buscar o > para los comandos',
  'workbench.shell.commandPalette.footer.navigate': '↑↓ navegar',
  'workbench.shell.commandPalette.footer.back': '← atrás',
  'workbench.shell.commandPalette.footer.open': '→ abrir',
  'workbench.shell.commandPalette.footer.select': '↵ seleccionar',
  'workbench.shell.commandPalette.footer.close': 'esc cerrar',
  'workbench.shell.commandPalette.group.rules': 'Reglas',
  'workbench.shell.commandPalette.group.templates': 'Plantillas',
  'workbench.shell.commandPalette.group.requests': 'Solicitudes',
  'workbench.shell.commandPalette.group.systemTemplates': 'Plantillas de sistema',
  'workbench.shell.commandPalette.group.settings': 'Configuración',
  'workbench.shell.commandPalette.section.create': 'Crear',
  'workbench.shell.commandPalette.section.commands': 'Comandos',
  'workbench.shell.commandPalette.section.variables': 'Variables',
  'workbench.shell.commandPalette.cmd.createItem': 'Crear elemento...',
  'workbench.shell.commandPalette.cmd.newRuleType': 'Nueva {type}',
  'workbench.shell.commandPalette.cmd.toggleLeftSidebar': 'Alternar la barra lateral izquierda',
  'workbench.shell.commandPalette.cmd.toggleRightSidebar': 'Alternar la barra lateral derecha',
  'workbench.shell.commandPalette.cmd.toggleBottomPanel': 'Alternar el panel inferior',
  'workbench.shell.commandPalette.cmd.toggleActivityFeed': 'Alternar el flujo de actividad',
  'workbench.shell.commandPalette.cmd.openActivityMonitor': 'Abrir el monitor de actividad',
  'workbench.shell.commandPalette.cmd.keyboardShortcuts': 'Atajos de teclado',
  'workbench.shell.commandPalette.cmd.openSettings': 'Abrir la configuración',
  'workbench.shell.commandPalette.cmd.openWorkspaceVariables': 'Abrir las variables del espacio de trabajo',
  'workbench.shell.commandPalette.cmd.openVault': 'Abrir el Vault',
  'workbench.shell.commandPalette.cmd.openTrustedRoots': 'Abrir los certificados de confianza',
  'workbench.shell.commandPalette.cmd.openLiveVariables': 'Abrir las variables Live',
  'workbench.shell.commandPalette.cmd.openPackageLibrary': 'Abrir la biblioteca de paquetes',
  'workbench.shell.commandPalette.cmd.openRulesFile': 'Abrir las reglas de especificación',
  'workbench.shell.commandPalette.cmd.openEnvironment': 'Abrir el entorno: {name}',

  // ── Shell: top bar (search button, layout menu, panel toggles) ──────
  'workbench.shell.topbar.search': 'Busca o ejecuta un comando...',
  'workbench.shell.topbar.layout.bottomLayout': 'Disposición del panel inferior',
  'workbench.shell.topbar.layout.alignCenter': 'Centrado (anidado)',
  'workbench.shell.topbar.layout.alignLeft': 'Izquierda',
  'workbench.shell.topbar.layout.alignRight': 'Derecha',
  'workbench.shell.topbar.layout.alignJustify': 'Justificado (ancho completo)',
  'workbench.shell.topbar.layout.splitColumns': 'Lado a lado',
  'workbench.shell.topbar.layout.splitRows': 'Apilados',
  'workbench.shell.topbar.layout.showToolWindowNames': 'Mostrar los nombres de las ventanas de herramientas',
  'workbench.shell.topbar.layout.activityBarLayout': 'Disposición de la barra de actividad',
  'workbench.shell.topbar.layout.sidebarProportional': 'Proporcional (mitades iguales)',
  'workbench.shell.topbar.layout.sidebarCompact': 'Compacta (abajo fijado)',
  'workbench.shell.topbar.layout.sidebarStacked': 'Apilada (todo arriba)',
  'workbench.shell.topbar.layout.sidebarDynamic': 'Dinámica (sigue las alturas de los paneles)',
  'workbench.shell.topbar.layout.defaultLayoutDonor': '{unit} de disposición predeterminada',
  'workbench.shell.topbar.layout.inheritsDefault': 'Hereda la disposición predeterminada',
  'workbench.shell.topbar.layout.donorTooltip':
    'Este {unit} es el predeterminado — los nuevos {units} heredan esta disposición.',
  'workbench.shell.topbar.layout.nonDonorTooltip':
    'Otro {unit} es el predeterminado — los nuevos {units} heredan de allí.',
  'workbench.shell.topbar.layout.resetToDefaults': 'Restablecer la disposición predeterminada',
  'workbench.shell.topbar.layout.restoreHidden': 'Restaurar las herramientas ocultas de la barra de actividad',
  'workbench.shell.topbar.toggle.leftSidebar': 'Barra lateral izquierda',
  'workbench.shell.topbar.toggle.bottomPanel': 'Panel inferior',
  'workbench.shell.topbar.toggle.rightSidebar': 'Barra lateral derecha',
  'workbench.shell.topbar.bottomAlign.center': 'Panel inferior: centrado (anidado)',
  'workbench.shell.topbar.bottomAlign.left': 'Panel inferior: alineado a la izquierda',
  'workbench.shell.topbar.bottomAlign.right': 'Panel inferior: alineado a la derecha',
  'workbench.shell.topbar.bottomAlign.justify': 'Panel inferior: ancho completo',
  'workbench.shell.topbar.bottomAlign.chooseAria': 'Elegir la alineación del panel inferior',
  'workbench.shell.topbar.layoutOptions': 'Opciones de disposición',
  'workbench.shell.topbar.appMenu': 'Menú',

  // ── Shell: status bar ───────────────────────────────────────────────
  'workbench.shell.statusbar.theme.light': 'Claro',
  'workbench.shell.statusbar.theme.dark': 'Oscuro',
  'workbench.shell.statusbar.theme.auto': 'Auto',
  'workbench.shell.statusbar.systemStatus': 'Sistema',

  // ── Shell: activity bar ─────────────────────────────────────────────
  'workbench.shell.activityBar.hideLabels': 'Ocultar las etiquetas',
  'workbench.shell.activityBar.showLabels': 'Mostrar las etiquetas',

  // ── Shell: editor empty state ───────────────────────────────────────
  'workbench.shell.empty.createRule': 'Crear regla',
  'workbench.shell.empty.createRuleDesc': 'Encabezados, redirecciones, bloqueo y más',
  'workbench.shell.empty.createVariable': 'Crear variable',
  'workbench.shell.empty.createVariableDesc': 'Entorno, espacio de trabajo, live y más',
  'workbench.shell.empty.createRequest': 'Crear solicitud API',
  'workbench.shell.empty.createRequestDesc': 'HTTP, gRPC, WebSocket y más',
  'workbench.shell.empty.createWorkflow': 'Crear workflow',
  'workbench.shell.empty.createWorkflowDesc': 'Encadena y programa solicitudes API',
  'workbench.shell.empty.import': 'Importar',
  'workbench.shell.empty.importDesc': 'Curl, HAR, Postman y más',
  'workbench.shell.empty.migrate': 'Migrar desde otra herramienta',
  'workbench.shell.empty.migrateDesc': 'Trae tus datos de Postman, Insomnia o Bruno',
  'workbench.shell.empty.browseTemplates': 'Explorar todas las plantillas…',
  'workbench.shell.empty.varEnvironment': 'Variable de entorno',
  'workbench.shell.empty.varWorkspace': 'Variable del espacio de trabajo',
  'workbench.shell.empty.varLive': 'Variable live',
  'workbench.shell.empty.varVault': 'Secreto del vault',
  'workbench.shell.empty.varCollection': 'Variable de colección',
  'workbench.shell.empty.varCollectionTooltip': 'Las variables de colección se crean desde dentro de una colección.',
  'workbench.shell.empty.adminNoWorkspace':
    'Has iniciado sesión como administrador del servidor sin ningún workspace concedido. Los datos de workspace quedan fuera de alcance hasta que exista una concesión — incluida una que te otorgues a ti mismo.',
  'workbench.shell.empty.adminOpenServerAdmin': 'Abrir Administración',
  'workbench.shell.empty.adminOpenServerAdminDesc': 'Gestiona usuarios, concesiones y el servidor',

  // ── Shell: environment selector ─────────────────────────────────────
  'workbench.shell.envSelector.noEnvironment': 'Sin entorno',
  'workbench.shell.envSelector.defaultPill': 'POR DEFECTO',
  'workbench.shell.envSelector.defaultTooltip':
    'El entorno por defecto se selecciona automáticamente mientras trabajas con la colección.',
  'workbench.shell.envSelector.openEnv': 'Editar variables',
  'workbench.shell.envSelector.pinToTab': 'Fijar a esta pestaña',
  'workbench.shell.envSelector.unpinFromTab': 'Desfijar de esta pestaña',
  'workbench.shell.envSelector.pinToTabDesc': 'Cambia a este entorno cada vez que la pestaña recibe el foco.',
  'workbench.shell.envSelector.pinToCollection': 'Fijar a la colección',
  'workbench.shell.envSelector.unpinFromCollection': 'Desfijar de la colección',
  'workbench.shell.envSelector.pinToCollectionDesc': 'Muestra este entorno en la lista de fijados de la colección.',
  'workbench.shell.envSelector.pinAria': 'Fijar el entorno',
  'workbench.shell.envSelector.setCollectionDefault': 'Definir como por defecto de la colección',
  'workbench.shell.envSelector.clearCollectionDefault': 'Quitar el por defecto de la colección',
  'workbench.shell.envSelector.searchPlaceholder': 'Buscar entornos…',
  'workbench.shell.envSelector.modeLabel': 'Modo: {mode}',
  'workbench.shell.envSelector.switchBehavior.title': 'Al cambiar entre colecciones',
  'workbench.shell.envSelector.switchBehavior.keep': 'Mantener el entorno seleccionado',
  'workbench.shell.envSelector.switchBehavior.keepDesc':
    'Tu selección se mantiene a través de las colecciones y de todo lo que contienen.',
  'workbench.shell.envSelector.switchBehavior.applyDefaults': 'Aplicar los valores por defecto de las colecciones',
  'workbench.shell.envSelector.switchBehavior.applyDefaultsDesc':
    'Los valores por defecto toman el mando mientras estás dentro. Tu última elección manual se restaura en el ' +
    'resto.',
  'workbench.shell.envSelector.switchBehavior.follow': 'Seguir cada colección',
  'workbench.shell.envSelector.switchBehavior.followDesc':
    'Las colecciones que tienen un entorno por defecto cambian a él (y recuerdan tus elecciones). Las demás no ' +
    'cambian.',
  'workbench.shell.envSelector.switchBehavior.aria': 'Comportamiento al cambiar de entorno',
  'workbench.shell.envSelector.pinnedBanner': 'Fijado a la pestaña actual — elegir un entorno mueve la fijación.',
  'workbench.shell.envSelector.unpin': 'Desfijar',
  'workbench.shell.envSelector.createNew': 'Crear un entorno nuevo',
  'workbench.shell.envSelector.pinnedSection': 'Fijados a esta colección',
  'workbench.shell.envSelector.othersSection': 'Otros entornos',
  'workbench.shell.envSelector.noMatches': 'Ningún entorno coincidente',
  'workbench.shell.envSelector.footer.vault': 'Vault',
  'workbench.shell.envSelector.footer.collection': 'Colección',
  'workbench.shell.envSelector.footer.workspace': 'Espacio de trabajo',
  'workbench.shell.envSelector.footer.live': 'Live',
  'workbench.shell.envSelector.triggerAriaActive': 'Entorno activo: {name}',
  'workbench.shell.envSelector.triggerAriaActivePinned': 'Entorno activo: {name} (fijado por esta pestaña)',
  'workbench.shell.envSelector.triggerAriaNone': 'Ningún entorno seleccionado',
  'workbench.shell.envSelector.triggerAriaNonePinned': 'Ningún entorno seleccionado (fijado por esta pestaña)',

  // ── Shell: breadcrumb root nouns ────────────────────────────────────
  'workbench.shell.breadcrumbs.settings': 'Configuración',
  'workbench.shell.breadcrumbs.whatsNew': 'Novedades',
  'workbench.shell.breadcrumbs.workspaces': 'Espacios de trabajo',
  'workbench.shell.breadcrumbs.serverAdmin': 'Administración',
  'workbench.shell.breadcrumbs.environments': 'Entornos',
  'workbench.shell.breadcrumbs.specs': 'Especificaciones',
  'workbench.shell.breadcrumbs.mocks': 'Mocks',
  'workbench.shell.breadcrumbs.workspaceVariables': 'Variables del espacio de trabajo',
  'workbench.shell.breadcrumbs.vault': 'Vault',
  'workbench.shell.breadcrumbs.packageLibrary': 'Biblioteca de paquetes',
  'workbench.shell.breadcrumbs.rules': 'Reglas',
  'workbench.shell.breadcrumbs.requests': 'Solicitudes',
  'workbench.shell.breadcrumbs.templates': 'Plantillas',
  'workbench.shell.breadcrumbs.apiRequests': 'Solicitudes API',
  'workbench.shell.breadcrumbs.workflows': 'Workflows',
  'workbench.shell.breadcrumbs.liveVariables': 'Variables Live',

  // ── Shell: fallback entity labels ───────────────────────────────────
  'workbench.shell.fallback.workflow': 'Workflow',
  'workbench.shell.fallback.template': 'Plantilla',
  'workbench.shell.fallback.environment': 'Entorno',

  // ── Shell: tab-label compositions + draft seeds. Singleton tab
  // labels resolve live through the breadcrumb root nouns; only copy
  // with no breadcrumb twin lives here. Draft seeds persist as entity
  // names BY DESIGN (V5 fresh start) — keyed at mint time. ────────────
  'workbench.shell.tabLabel.newRequest': 'Nueva solicitud',
  'workbench.shell.tabLabel.newGrpcRequest': 'Nueva solicitud gRPC',
  'workbench.shell.tabLabel.newWebSocketRequest': 'Nueva solicitud WebSocket',
  'workbench.shell.tabLabel.newSocketIoRequest': 'Nueva solicitud Socket.IO',
  'workbench.shell.tabLabel.newMqttRequest': 'Nueva solicitud MQTT',
  'workbench.shell.tabLabel.newGraphqlRequest': 'Nueva solicitud GraphQL',
  'workbench.shell.tabLabel.newWorkflow': 'Nuevo workflow',
  'workbench.shell.tabLabel.newLiveVariable': 'Nueva variable live',

  // ── Shell: App glue — workspace-switch toast, dirty-close confirm,
  // create-flow toasts. `{unit}` interpolates the host-vocabulary
  // instance noun (tab / window). ─────────────────────────────────────
  'workbench.shell.appGlue.switchedTo': 'Este {unit} ha cambiado a',
  'workbench.shell.appGlue.andMadeActive': ' y lo ha activado',
  'workbench.shell.appGlue.discardTitle': '¿Descartar los borradores sin guardar?',
  'workbench.shell.appGlue.discardBody':
    'Cambiar de espacio de trabajo cerrará las pestañas del editor con cambios sin guardar.',
  'workbench.shell.appGlue.discardOk': 'Cambiar y descartar',
  'workbench.shell.appGlue.cancel': 'Cancelar',
  'workbench.shell.toast.createEnvironmentFailed': 'No se pudo crear el entorno',
  'workbench.shell.toast.noActiveWorkspace': 'No hay espacio de trabajo activo',
  'workbench.shell.toast.createRuleFailed': 'No se pudo crear la regla',
  'workbench.shell.toast.gitHeadBranch': '"{workspace}" ahora está en la rama {branch} en el back-end',
  'workbench.shell.toast.gitHeadDetached': '"{workspace}" ahora está desacoplado en {sha} en el back-end',

  // ── Save: collection modal chrome ───────────────────────────────────
  'workbench.save.title': 'GUARDAR',
  'workbench.save.newFolder': 'Nueva carpeta',
  'workbench.save.newFolderTooltip': 'Nueva carpeta ({chord})',
  'workbench.save.newCollection': 'Nueva colección',
  'workbench.save.newCollectionTooltip': 'Nueva colección ({chord})',
  'workbench.save.cancel': 'Cancelar',
  'workbench.save.save': 'Guardar',
  'workbench.save.selectCollectionFirst': 'Selecciona primero una colección',
  'workbench.save.enterName': 'Introduce un nombre',
  'workbench.save.saveWithChord': 'Guardar ({chord})',
  'workbench.save.footer.navigate': '↑↓ navegar',
  'workbench.save.footer.open': '→ abrir',
  'workbench.save.footer.back': '← atrás',
  'workbench.save.footer.new': '{chord} nuevo',
  'workbench.save.footer.save': '{chord} guardar',
  'workbench.save.footer.close': 'esc cerrar',
  'workbench.save.nameLabel': 'Nombre',
  'workbench.save.saveTo': 'Guardar en ',
  'workbench.save.rootCrumb': 'Reglas locales',
  'workbench.save.searchFolders': 'Buscar carpetas',
  'workbench.save.searchCollections': 'Buscar una colección',
  'workbench.save.nameYourCollection': 'Ponle nombre a tu colección',
  'workbench.save.create': 'Crear',
  'workbench.save.noCollections': 'Aún no hay colecciones.',
  'workbench.save.noMatchingCollections': 'No hay colecciones coincidentes.',
  'workbench.save.createCollection': 'Crear colección',
  'workbench.save.orPressPrefix': 'o pulsa',
  'workbench.save.nameYourFolder': 'Ponle nombre a tu carpeta',
  'workbench.save.folderEmpty': 'Esta carpeta está vacía.',
  'workbench.save.collectionEmpty': 'Esta colección está vacía.',
  'workbench.save.pressPrefix': 'Pulsa',
  'workbench.save.pressMiddle': 'para guardar aquí, o',
  'workbench.save.pressSuffix': 'para una carpeta nueva.',

  // ── Save: as-template step ──────────────────────────────────────────
  'workbench.save.template.title': 'Guardar como plantilla de usuario',
  'workbench.save.template.next': 'Siguiente',
  'workbench.save.template.intro': 'Guarda la configuración actual de {type} como una plantilla reutilizable.',
  'workbench.save.template.iconLabel': 'Icono',
  'workbench.save.template.nameLabel': 'Nombre *',
  'workbench.save.template.namePlaceholder': 'El nombre de mi plantilla',
  'workbench.save.template.descriptionLabel': 'Descripción',
  'workbench.save.template.descriptionPlaceholder': '¿Qué hace esta plantilla? (opcional)',
  'workbench.save.template.includeConditions': 'Incluir las condiciones',
  'workbench.save.template.includeActions': 'Incluir las acciones',
  'workbench.save.template.ruleFallback': 'Regla',

  // ── Save: per-surface rule-type vocabulary ──────────────────────────
  'workbench.save.ruleType.header': 'Encabezado',
  'workbench.save.ruleType.block': 'Bloquear',
  'workbench.save.ruleType.redirect': 'Redirigir',
  'workbench.save.ruleType.queryParam': 'Parámetro de consulta',
  'workbench.save.ruleType.inject': 'Inyectar',
  'workbench.save.ruleType.delay': 'Retraso',
  'workbench.save.ruleType.requestBody': 'Cuerpo de solicitud API',
  'workbench.save.ruleType.response': 'Respuesta API',

  // ── Shell: rule-type entity names ('New {name}' draft seeds, command
  //    palette scope column + New-rule rows). Draft names persist as
  //    entity names — keyed at mint time (V5 fresh start, no back-compat). ─
  'workbench.shell.ruleTypeName.header': 'Regla de encabezado',
  'workbench.shell.ruleTypeName.block': 'Regla de bloqueo',
  'workbench.shell.ruleTypeName.redirect': 'Regla de redirección',
  'workbench.shell.ruleTypeName.queryParam': 'Regla de parámetro de consulta',
  'workbench.shell.ruleTypeName.inject': 'Regla de inyección',
  'workbench.shell.ruleTypeName.delay': 'Regla de retraso',
  'workbench.shell.ruleTypeName.requestBody': 'Regla de cuerpo de solicitud API',
  'workbench.shell.ruleTypeName.response': 'Regla de respuesta API',
  'workbench.shell.ruleTypeName.ws': 'Regla WebSocket',
  'workbench.shell.ruleTypeName.sse': 'Regla SSE',
  'workbench.shell.ruleTypeName.auth': 'Regla de autenticación',
  'workbench.shell.ruleTypeName.fallback': 'Regla',
  'workbench.shell.ruleTypeName.draftName': 'Nueva {name}',

  // ── Tool-window registry (activity bars, dock tab strips, restore
  //    rows, drag previews) ───────────────────────────────────────────
  'workbench.toolWindows.serverAdmin': 'Administración',
  'workbench.toolWindows.httpRules': 'Browser Interceptor',
  'workbench.toolWindows.apiRequests': 'Solicitudes API',
  'workbench.toolWindows.workflows': 'Workflows',
  'workbench.toolWindows.notifications': 'Notificaciones',
  'workbench.toolWindows.docs': 'Docs',
  'workbench.toolWindows.specPreview': 'Vista previa de la especificación',
  'workbench.toolWindows.varScope': 'Ámbito de las variables',
  'workbench.toolWindows.variables': 'Variables',
  'workbench.toolWindows.workflowStatus': 'Estado de los workflows',
  'workbench.toolWindows.activity': 'Actividad',
  'workbench.toolWindows.activityTooltip': 'Flujo de actividad — cambios entrantes de los pares',
  'workbench.toolWindows.activityMonitor': 'Monitor de actividad',
  'workbench.toolWindows.trafficMonitor': 'Tráfico',
  'workbench.toolWindows.terminal': 'Terminal',
  'workbench.toolWindows.git': 'Git · Control de versiones',
  'workbench.toolWindows.versionControl': 'Control de versiones',

  // ── Tool-window `(i)` info popovers. `{{live.*}}` / `{{name}}`
  //    reference chips compose raw in JSX between the keyed prefix/
  //    suffix fragments; the Notifications entry stays on the shared
  //    NOTIFICATIONS_PANEL_INFO corpus (panel co-consumer, Phase D). ───
  'workbench.toolWindows.info.serverAdmin.summary':
    'Los usuarios y sus accesos, los dispositivos emparejados, los enlaces de ' +
    'repositorios y el registro de auditoría.',
  'workbench.toolWindows.info.serverAdmin.workspaceSummary':
    'Quién está en este espacio de trabajo, quién puede verlo y qué puede hacer cada rol.',
  'workbench.toolWindows.info.httpRules.summary':
    'Crea reglas que reescriben las solicitudes salientes y las respuestas entrantes. Las reglas viven en ' +
    'colecciones y pueden inyectar valores desde las variables, el vault y los workflows live.',
  'workbench.toolWindows.info.httpRules.ruleTypesHeading': 'Tipos de reglas',
  'workbench.toolWindows.info.workflows.summaryPrefix':
    'Un productor de variables con actualización programada: una cadena de solicitudes más una regla de ' +
    'extracción. Su salida aparece como una referencia',
  'workbench.toolWindows.info.workflows.summarySuffix': 'utilizable allí donde se acepte una variable.',
  'workbench.toolWindows.info.docs.summary':
    'Documentación integrada para las reglas, las variables, los workflows y el propio workbench — consulta ' +
    'sin salir de la aplicación.',
  'workbench.toolWindows.info.specPreview.summary':
    'La parte de la especificación abierta donde está tu cursor, leída como documentación del texto tal como está.',
  'workbench.toolWindows.info.varScope.summaryPrefix':
    'Las variables que referencia la pestaña activa y cada ámbito contra el que se resuelven. Una referencia ' +
    'simple',
  'workbench.toolWindows.info.varScope.summaryMiddle':
    'recae por el orden de prioridad de abajo; las referencias con espacio de nombres como',
  'workbench.toolWindows.info.varScope.summarySuffix': 'apuntan directamente a un solo ámbito.',
  'workbench.toolWindows.info.varScope.priorityHeading': 'Orden de prioridad',
  'workbench.toolWindows.info.varScope.vaultLabel': 'Vault',
  'workbench.toolWindows.info.varScope.vaultDesc': 'Secretos por usuario, nunca sincronizados — la prioridad más alta.',
  'workbench.toolWindows.info.varScope.environmentLabel': 'Entorno',
  'workbench.toolWindows.info.varScope.environmentDesc': 'El entorno activo, que recae en el entorno por defecto.',
  'workbench.toolWindows.info.varScope.collectionLabel': 'Colección',
  'workbench.toolWindows.info.varScope.collectionDesc': 'La colección de la entidad activa.',
  'workbench.toolWindows.info.varScope.workspaceLabel': 'Espacio de trabajo',
  'workbench.toolWindows.info.varScope.workspaceDesc':
    'Compartidas por todo el espacio de trabajo — la prioridad más baja.',
  'workbench.toolWindows.info.varScope.namespacedHeading': 'Con espacio de nombres',
  'workbench.toolWindows.info.varScope.liveLabel': 'Live',
  'workbench.toolWindows.info.varScope.liveDescPrefix': 'Respaldadas por un workflow; accesibles solo vía',
  'workbench.toolWindows.info.varScope.liveDescSuffix': ', resueltas desde la última ejecución.',
  'workbench.toolWindows.info.variables.summary':
    'El catálogo de variables — todo lo definido en los entornos, las colecciones, el espacio de trabajo y el ' +
    'vault. Usa Ámbito para ver qué está realmente en ámbito para la pestaña activa.',
  'workbench.toolWindows.info.variables.typesHeading': 'Tipos de variables',
  'workbench.toolWindows.info.variables.vaultDesc':
    'Secretos por usuario — almacenados localmente, nunca sincronizados.',
  'workbench.toolWindows.info.variables.environmentDesc': 'Definidas por entorno; el activo aporta los valores.',
  'workbench.toolWindows.info.variables.collectionDesc':
    'Definidas en una colección; se aplican a las entidades que contiene.',
  'workbench.toolWindows.info.variables.workspaceDesc': 'Compartidas por todo el espacio de trabajo.',
  'workbench.toolWindows.info.variables.liveDescPrefix': 'Valores producidos por workflows, referenciados como',
  'workbench.toolWindows.info.variables.liveDescSuffix': '.',
  'workbench.toolWindows.info.apiRequests.summary':
    'Las solicitudes API guardadas y los entornos contra los que se ejecutan, organizados en colecciones y ' +
    'carpetas.',
  'workbench.toolWindows.info.apiRequests.editorHeading': 'Editor de solicitudes',
  'workbench.toolWindows.info.apiRequests.docsLabel': 'Docs',
  'workbench.toolWindows.info.apiRequests.docsDesc': 'Notas libres para la solicitud — admite Markdown.',
  'workbench.toolWindows.info.apiRequests.paramsLabel': 'Params',
  'workbench.toolWindows.info.apiRequests.paramsDesc': 'Parámetros de consulta anexados a la URL de la solicitud.',
  'workbench.toolWindows.info.apiRequests.authorizationLabel': 'Autorización',
  'workbench.toolWindows.info.apiRequests.authorizationDesc':
    'Heredar del padre, Basic, Bearer Token, API Key u OAuth 2.0 — se aplica al enviar.',
  'workbench.toolWindows.info.apiRequests.headersLabel': 'Encabezados',
  'workbench.toolWindows.info.apiRequests.headersDesc':
    'Encabezados de la solicitud, con las referencias a variables resueltas al enviar.',
  'workbench.toolWindows.info.apiRequests.bodyLabel': 'Cuerpo',
  'workbench.toolWindows.info.apiRequests.bodyDesc':
    'Form data, URL-encoded, raw (Text, JavaScript, JSON, HTML, XML) o GraphQL.',
  'workbench.toolWindows.info.apiRequests.scriptsLabel': 'Scripts',
  'workbench.toolWindows.info.apiRequests.scriptsDesc': 'Hooks de JavaScript pre-solicitud y post-respuesta.',
  'workbench.toolWindows.info.apiRequests.settingsLabel': 'Configuración',
  'workbench.toolWindows.info.apiRequests.settingsDesc':
    'Comportamiento por solicitud — verificación SSL, redirecciones y más.',
  'workbench.toolWindows.info.workflowStatus.summary':
    'Panel de control del disyuntor por workflow — estado, fallos consecutivos, aperturas y cuenta atrás del ' +
    'siguiente intento, con las acciones manuales Reintentar y Restablecer el circuito.',
  'workbench.toolWindows.info.activity.summary':
    'Flujo de cambios entrantes de los pares a escala del espacio de trabajo, con realces del clasificador ' +
    'para rotaciones de campos sensibles, ampliaciones de ámbito de permisos y supersesiones de ediciones ' +
    'locales.',
  'workbench.terminal.sessionEnded': 'Sesión finalizada',
  'workbench.terminal.restart': 'Reiniciar el shell',
  'workbench.terminal.tabLocal': 'Local',
  'workbench.terminal.tabLocalN': 'Local ({n})',
  'workbench.terminal.newTab': 'Nueva pestaña de terminal',
  'workbench.terminal.newTabWithProfile': 'Nueva pestaña desde un perfil',
  'workbench.terminal.closeTab': 'Cerrar pestaña',
  'workbench.terminal.openTui': 'TUI',
  'workbench.terminal.closeConfirm.title': 'Proceso en ejecución',
  'workbench.terminal.closeConfirm.bodyPrefix': 'Todavía se está ejecutando un proceso en ',
  'workbench.terminal.closeConfirm.bodySuffix': '. ¿Terminarlo?',
  'workbench.terminal.closeConfirm.ok': 'Terminar',
  'workbench.terminal.closeConfirm.bodyMany':
    'Todavía se están ejecutando procesos en {count} de las pestañas que se van a cerrar. ¿Terminarlos?',
  'workbench.terminal.menu.rename': 'Renombrar',
  'workbench.terminal.rename.title': 'Renombrar pestaña',
  'workbench.terminal.settings': 'Configuración',
  'workbench.terminal.cliGate.title': 'Conectar la CLI de OpenHeaders',
  'workbench.terminal.cliGate.body':
    'El modo TUI funciona con la herramienta de línea de comandos oh, que aún no está conectada a esta aplicación.',
  'workbench.terminal.cliGate.bodyInfo.title': 'Conexión de la CLI',
  'workbench.terminal.cliGate.bodyInfo.summary':
    'Conectar crea un token de acceso y lo escribe en {path}. La CLI oh lee ese archivo para autenticarse ' +
    'ante el daemon local — después de conectar, oh funciona en cualquier terminal de esta máquina. ' +
    'Cancelar no crea ningún token.',
  'workbench.terminal.cliGate.enableMcp': 'Activar el servidor MCP',
  'workbench.terminal.cliGate.enableMcpRider':
    'Mientras el endpoint está desactivado, la TUI informa de que el daemon es inalcanzable. Desmarca para ' +
    'crear solo el token.',
  'workbench.terminal.cliGate.ok': 'Conectar y abrir',
  'workbench.terminal.cliGate.installTitle': 'Instalar la CLI de OpenHeaders',
  'workbench.terminal.cliGate.installBody':
    'El modo TUI funciona con la herramienta de línea de comandos oh, que aún no está instalada en esta ' +
    'máquina. Ejecuta esto en cualquier terminal para instalarla y vuelve a abrir el modo TUI:',
  'workbench.terminal.cliGate.installOk': 'Abrir un terminal',
  'workbench.terminal.cliGate.openSettings': 'Abrir la configuración',
  'workbench.toolWindows.info.trafficMonitor.summary':
    'La vista unificada del tráfico en vivo: elige una fuente de la lista, una pestaña de navegador conectada ' +
    '(la extensión transmite su tráfico en vivo) o el Proxy del sistema (cualquier herramienta de esta máquina ' +
    'apuntada al puerto del proxy local). Ambas usan el mismo registro de red del panel DevTools; no se transmite ' +
    'nada hasta que se selecciona una fuente. Las sesiones guardadas viven bajo SESIONES — se nombran y archivan ' +
    'automáticamente al terminar; haz clic en una para reproducirla en una pestaña.',
  'workbench.toolWindows.info.activityMonitor.summary':
    'Lo que esta aplicación está ejecutando ahora mismo y lo que cuesta cada parte — sus propios procesos, con ' +
    'su CPU y su memoria. Las cifras se actualizan mientras este panel está a la vista, y nada de esto sale de ' +
    'este dispositivo.',
  'workbench.activityMonitor.group.overview': 'Resumen',
  'workbench.activityMonitor.group.processes': 'Procesos',
  'workbench.activityMonitor.column.cpu': 'CPU',
  'workbench.activityMonitor.info.cpu':
    'Una parte de toda la máquina — el 100 % son todos los núcleos. Un monitor que cuenta por núcleo muestra cifras más altas.',
  'workbench.activityMonitor.column.memory': 'Memoria',
  'workbench.activityMonitor.info.memory': 'La memoria física que el proceso ocupa ahora mismo.',
  'workbench.activityMonitor.info.memoryFootprint':
    'La huella de memoria, tal como la cuenta el monitor de este sistema — lo que se atribuye solo al proceso, incluida la memoria comprimida.',
  'workbench.activityMonitor.info.memoryPrivateWorkingSet':
    'El espacio de trabajo privado, tal como lo cuenta el monitor de este sistema — la memoria física que solo ocupa este proceso.',
  'workbench.activityMonitor.column.started': 'Iniciado',
  'workbench.activityMonitor.column.pid': 'PID',
  'workbench.activityMonitor.info.pid': 'El ID de proceso del sistema operativo — para TI y soporte.',
  'workbench.activityMonitor.process.window': 'Ventana del editor',
  'workbench.activityMonitor.process.engine': 'Open Headers',
  'workbench.activityMonitor.process.graphics': 'Gráficos',
  'workbench.activityMonitor.process.network': 'Red',
  'workbench.activityMonitor.process.scriptSandbox': 'Sandbox de scripts · Modo seguro',
  'workbench.activityMonitor.process.scriptRuntime': 'Entorno de scripts · Modo desarrollador',
  'workbench.activityMonitor.process.http3Helper': 'Asistente HTTP/3',
  'workbench.activityMonitor.process.other': 'Otros ({count})',
  'workbench.activityMonitor.process.unknown': 'Proceso desconocido',
  'workbench.activityMonitor.process.ended': 'Finalizados ({count})',
  'workbench.activityMonitor.info.exampleCaption': 'Ejemplo',
  'workbench.activityMonitor.info.ownerTotal': 'Una fila que se despliega suma todo lo que se ejecuta por debajo.',
  'workbench.activityMonitor.info.started': 'Cuándo se inició el proceso — una fecha cuando ese día ya ha pasado.',
  'workbench.activityMonitor.info.processes': 'Los procesos propios de la aplicación y lo que cuesta cada uno.',
  'workbench.activityMonitor.info.ended': 'En Finalizados quedan los que terminaron en la última hora.',
  'workbench.activityMonitor.info.running': 'Lo que la aplicación mantiene en ejecución en segundo plano.',
  'workbench.activityMonitor.info.runningDetail':
    'Un punto hueco significa inactivo. La flecha abre el lugar donde se gestiona.',
  'workbench.activityMonitor.unreadable': 'No se han podido leer los procesos.',
  'workbench.activityMonitor.group.running': 'En ejecución',
  'workbench.activityMonitor.service.syncServer': 'Servidor de sincronización',
  'workbench.activityMonitor.service.workflows': 'Workflows',
  'workbench.activityMonitor.service.git': 'Git',
  'workbench.activityMonitor.service.mcpServer': 'Servidor MCP',
  'workbench.activityMonitor.service.proxyCapture': 'Proxy de captura',
  'workbench.activityMonitor.service.mocks': 'Mocks',
  'workbench.activityMonitor.facts.on': 'activo',
  'workbench.activityMonitor.facts.off': 'inactivo',
  'workbench.activityMonitor.facts.notListening': 'no escucha en {address}',
  'workbench.activityMonitor.facts.peersNone': 'nadie conectado',
  'workbench.activityMonitor.facts.peersConnected': 'conectados: {count} — {names}',
  'workbench.activityMonitor.facts.workflowsScheduled': 'programados: {count}',
  'workbench.activityMonitor.facts.workflowsNext': 'próximo {when}',
  'workbench.activityMonitor.facts.workflowsNone': 'ninguno programado',
  'workbench.activityMonitor.facts.gitBound': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} espacio de trabajo vinculado',
      many: '{count} espacios de trabajo vinculados',
      other: '{count} espacios de trabajo vinculados',
    }),
  'workbench.activityMonitor.facts.gitWatching': 'observando cambios',
  'workbench.activityMonitor.facts.gitWatchingCount': 'observando cambios: {count}',
  'workbench.activityMonitor.facts.gitNone': 'ningún espacio de trabajo vinculado',
  'workbench.activityMonitor.facts.port': 'puerto {port}',
  'workbench.activityMonitor.facts.ports': 'puertos {ports}',
  'workbench.activityMonitor.facts.mocksRunning': 'en ejecución: {count}',
  'workbench.activityMonitor.facts.mocksNone': 'ninguno en ejecución',
  'workbench.activityMonitor.peer.extension': 'Extensión de {browser}',
  'workbench.activityMonitor.peer.extensionUnknown': 'Extensión del navegador',
  'workbench.activityMonitor.reveal': 'Abrir {target}',
  'workbench.activityMonitor.info.overview': 'Todos los procesos de la aplicación, sumados.',
  'workbench.activityMonitor.info.memoryUpperBound':
    'Un límite superior — la memoria que los procesos comparten se cuenta una vez por cada uno.',
  'workbench.activityMonitor.summary.processCount': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} proceso',
      many: '{count} procesos',
      other: '{count} procesos',
    }),
  'workbench.activityMonitor.summary.uptime': 'en marcha desde hace {duration}',
  'workbench.activityMonitor.summary.range': 'últimos {duration}',
  'workbench.activityMonitor.info.cpuScale':
    'Todos los gráficos de CPU comparten una escala — el tope es toda la máquina.',
  'workbench.activityMonitor.ended': 'finalizado: {time}',
  'workbench.activityMonitor.peak': 'pico {percent}',
  'workbench.toolWindows.info.terminal.summary':
    'Un terminal integrado que ejecuta tu shell en un pty real — todo lo que puedas ejecutar en un terminal ' +
    'independiente funciona aquí, incluida la CLI oh contra la aplicación local.',
  'workbench.toolWindows.info.git.summary':
    'El historial de commits de la vinculación Git de este espacio de trabajo — la cronología del espacio ' +
    'de trabajo con los archivos modificados por commit, la autoría y el historial por archivo.',

  // ── Proxy capture tool window (control strip) ──────────────────
  'workbench.proxyCapture.running': 'En ejecución · :{port}',
  'workbench.proxyCapture.stopped': 'Detenido',
  'workbench.proxyCapture.start': 'Iniciar',
  'workbench.proxyCapture.stop': 'Detener',
  'workbench.proxyCapture.port': 'Puerto',
  'workbench.proxyCapture.scope': 'Ámbito de descifrado',
  'workbench.proxyCapture.optionsAria': 'Ajustes del Proxy del sistema',
  'workbench.proxyCapture.scopePlaceholder': 'example.com, *.example.com',
  'workbench.proxyCapture.scopeHint':
    'Solo se descifran los hosts listados; el resto del tráfico HTTPS pasa como túnel opaco.',
  'workbench.proxyCapture.scopeSaved': 'Ámbito de descifrado actualizado',
  'workbench.proxyCapture.scopeFailed': 'No se pudo actualizar el ámbito: {message}',
  'workbench.proxyCapture.startFailed': 'No se pudo iniciar el proxy: {message}',
  'workbench.proxyCapture.emptyRunning': 'Esperando tráfico a través del proxy…',
  'workbench.proxyCapture.emptyRunningHint':
    'Apunta cualquier aplicación — herramientas CLI, scripts, otro dispositivo — a http://127.0.0.1:{port} para ' +
    'capturar sus solicitudes',
  'workbench.proxyCapture.emptyStopped': 'El proxy está detenido',
  'workbench.proxyCapture.emptyStoppedHint': 'Inicia el proxy para empezar a capturar tráfico',
  'workbench.proxyCapture.noCa':
    'Ninguna CA de confianza: el HTTP plano se captura por completo; el HTTPS sigue siendo un túnel opaco hasta ' +
    'que la instales.',
  'workbench.proxyCapture.noCaAction': 'Instalar CA',
  'workbench.proxyCapture.routing': 'Enrutar navegadores',
  'workbench.proxyCapture.routingFailed': 'No se pudo actualizar el enrutamiento: {message}',
  'workbench.proxyCapture.routingActiveLead':
    'Estos navegadores ahora envían los hosts del ámbito de descifrado a través del proxy de captura; todo lo ' +
    'demás va directo.',
  'workbench.proxyCapture.routingCaveat':
    'HTTP/3 cae a HTTP/2 o 1.1 en los hosts enrutados, y los endpoints con certificado fijado pueden fallar.',
  'workbench.proxyCapture.routingInactive':
    'Los navegadores enrutan los hosts del ámbito cuando el proxy está en marcha.',
  'workbench.proxyCapture.routingUnsupported': '{agent} · no compatible',
  'workbench.proxyCapture.scopeInfo.exampleCaption': 'Ejemplo de alcance',
  'workbench.proxyCapture.scopeInfo.exampleDecrypted': 'descifrado',
  'workbench.proxyCapture.scopeInfo.exampleOpaque': 'túnel opaco',
  'workbench.proxyCapture.scopeInfo.summary':
    'Solo los hosts listados se descifran (TLS) y se inspeccionan; cualquier otra conexión HTTPS pasa como un túnel ' +
    'opaco, nunca interceptada.',
  'workbench.proxyCapture.scopeInfo.description':
    'Una lista vacía no descifra nada: la interceptación siempre es una elección explícita, host por host.',
  'workbench.proxyCapture.scopeInfo.patternsHeading': 'Patrones',
  'workbench.proxyCapture.scopeInfo.exactDesc': 'Nombre de host exacto: coincide solo con el ápex.',
  'workbench.proxyCapture.scopeInfo.wildcardDesc': 'Cualquier subdominio, nunca el ápex en sí.',
  'workbench.proxyCapture.scopeInfo.ipDesc': 'Un literal IP coincide exactamente.',
  'workbench.proxyCapture.routingInfo.exampleCaption': 'Ejemplo de enrutamiento',
  'workbench.proxyCapture.routingInfo.summary':
    'Los navegadores conectados envían los hosts del ámbito de descifrado a través del proxy de captura: sin ajustes ' +
    'de proxy del sistema, sin configuración manual; todo lo demás va directo. Sobre todo para navegadores que no ' +
    'puedes observar ni depurar directamente.',
  'workbench.proxyCapture.routingInfo.description':
    'El enrutamiento persiste hasta que lo desactives: un reinicio de la aplicación o un corte de conexión nunca ' +
    'deja al navegador atascado tras un proxy muerto.',
  'workbench.proxyCapture.routingInfo.behaviorHeading': 'Comportamiento',
  'workbench.proxyCapture.routingInfo.appliedDesc':
    'Los navegadores Chromium aplican un PAC generado; Firefox enruta petición a petición.',
  'workbench.proxyCapture.routingInfo.failoverDesc':
    'Si el puerto de captura no responde, el tráfico vuelve a la conexión directa: un hueco de captura, nunca una ' +
    'navegación rota.',
  'workbench.proxyCapture.routingInfo.h3Desc':
    'Los hosts enrutados caen de HTTP/3 a HTTP/2 o 1.1; los endpoints con certificado fijado pueden fallar mientras ' +
    'están enrutados.',
  'workbench.proxyCapture.routingPopoverHint':
    'Enruta los hosts del ámbito de descifrado de los navegadores conectados a través del proxy de captura. ' +
    'Sobre todo para navegadores que no puedes observar ni depurar directamente: una pestaña observable obtiene ' +
    'más con el modo Depuración en su fila.',

  // ── Ventana de herramientas Red en vivo (observabilidad, fase 1) ────
  'workbench.trafficMonitor.browserConnected': 'Navegadores conectados: {count}',
  'workbench.trafficMonitor.noBrowser': 'Ningún navegador conectado',
  'workbench.trafficMonitor.untitledTab': 'Pestaña sin título',
  'workbench.trafficMonitor.closeSourceTab': 'Cerrar pestaña',
  'workbench.trafficMonitor.railSideToRight': 'Mover las fuentes al lado derecho',
  'workbench.trafficMonitor.railSideToLeft': 'Mover las fuentes al lado izquierdo',
  'workbench.trafficMonitor.extensionVersion': 'v{version}',
  'workbench.trafficMonitor.emptyWatching': 'Esperando tráfico…',
  'workbench.trafficMonitor.emptyWatchingHint': 'Navega en la pestaña observada: sus solicitudes aparecen aquí en vivo',
  'workbench.trafficMonitor.browserTabs': 'Pestañas del navegador',
  'workbench.trafficMonitor.windowLabel': 'Ventana {n}',
  'workbench.trafficMonitor.proxySystem': 'Proxy · Sistema',
  'workbench.trafficMonitor.systemProxy': 'Proxy del sistema',
  'workbench.trafficMonitor.systemProxyHint':
    'Tráfico fuera del navegador y no observable: todo lo enrutado por el puerto de captura — herramientas CLI, ' +
    'aplicaciones nativas, otros dispositivos',
  'workbench.trafficMonitor.emptyNoSource': 'Ninguna fuente seleccionada',
  'workbench.trafficMonitor.emptyNoSourceHint':
    'Elige en la lista de fuentes una pestaña del navegador o el Proxy del sistema para ver su tráfico',
  'workbench.trafficMonitor.debugTab': 'Depurar esta pestaña: fidelidad completa — cuerpos, cabeceras exactas, tiempos',
  'workbench.trafficMonitor.debugAttached':
    'Depurando esta pestaña: fidelidad completa mediante el depurador del navegador',
  'workbench.trafficMonitor.debugPinned': 'Fijada para depurar: se adjunta cuando el modo Depuración esté activado',
  'workbench.trafficMonitor.debugPinAria': 'Alternar la depuración de esta pestaña',
  'workbench.trafficMonitor.debugModeHint':
    'Modo Depuración: adjunta el depurador del navegador a las pestañas del ámbito y fijadas para obtener cuerpos y ' +
    'cabeceras exactas. El navegador muestra un aviso en cada pestaña adjuntada.',
  'workbench.trafficMonitor.captureAria': 'Opciones de captura para esta fuente',
  'workbench.trafficMonitor.captureMenuStart': 'Iniciar captura',
  'workbench.trafficMonitor.captureMenuStartHint':
    'Conserva el tráfico reciente de esta fuente: los agentes de IA conectados pueden leerlo (valores sensibles ' +
    'enmascarados) y «Guardar sesión» lo graba en disco. Ver la vista en directo aquí nunca lo requiere.',
  'workbench.trafficMonitor.captureAdvanced': 'Avanzado',
  'workbench.trafficMonitor.captureDebugOptionHint':
    'Fidelidad completa mediante el depurador del navegador: cuerpos de respuesta y encabezados exactos. El ' +
    'navegador muestra un aviso de depuración.',
  'workbench.trafficMonitor.captureSaveOption': 'Guardar sesión',
  'workbench.trafficMonitor.captureSaveOptionHint': 'Graba la captura en el archivo de sesiones cifrado de este equipo',
  'workbench.trafficMonitor.captureMenuStop': 'Detener captura',
  'workbench.trafficMonitor.captureMenuStopRecordingHint': 'Termina la grabación y conserva la sesión',
  'workbench.trafficMonitor.sessionsTitle': 'Sesiones',
  'workbench.trafficMonitor.noBrowsersHint':
    'No hay navegadores conectados. Abre un navegador con la extensión instalada, o instálala:',
  'workbench.trafficMonitor.installExtension': 'Instalar la extensión de {browser}',
  'workbench.trafficMonitor.watchConsentOff': 'Vista desactivada',
  'workbench.trafficMonitor.watchConsentOffHint':
    'La extensión de este navegador no permite que la aplicación de escritorio vea su tráfico, almacenamiento ni ' +
    'consola. Las reglas y la sincronización siguen funcionando. Activa «Permitir que la aplicación de escritorio ' +
    'vea este navegador» en los ajustes de la extensión para observarlo aquí.',
  'workbench.trafficMonitor.watchConsentOffEmpty': 'La vista en vivo está desactivada en este navegador',
  'workbench.trafficMonitor.watchConsentOffEmptyHint':
    'Activa «Permitir que la aplicación de escritorio vea este navegador» en los ajustes de la extensión para ' +
    'observar aquí el tráfico, el almacenamiento y la consola de esta pestaña',

  // ── La sección SESIONES del raíl (el archivo de sesiones) ───────────
  'workbench.trafficSessions.empty': 'Aún no hay sesiones guardadas',
  'workbench.trafficSessions.emptyHint':
    'Captura una fuente en el panel de Tráfico con «Guardar sesión» activado — las sesiones guardadas llegan aquí',
  'workbench.trafficSessions.stateRecording': 'Grabando',
  'workbench.trafficSessions.stateSealing': 'Sellando…',
  'workbench.trafficSessions.move': 'Mover a carpeta',
  'workbench.trafficSessions.moveNew': 'Nueva carpeta…',
  'workbench.trafficSessions.moveNone': 'Quitar de la carpeta',
  'workbench.trafficSessions.deleteTitle': '¿Eliminar esta sesión?',
  'workbench.trafficSessions.deleteBody':
    '«{name}» y los datos grabados que solo esta sesión referencia se eliminan del disco.',
  'workbench.trafficSessions.deleteOk': 'Eliminar',
  'workbench.trafficSessions.deleteGroupTitle': '¿Eliminar «{name}»?',
  'workbench.trafficSessions.deleteGroupBody':
    'Sus {count} sesiones y los datos grabados que solo ellas referencian se eliminan del disco.',

  // ── Pestaña de reproducción de sesión (C6) ──────────────────────────
  'workbench.sessionReplay.empty': 'Esta sesión no registró ninguna solicitud',
  'workbench.sessionReplay.emptyHint': 'La fuente estaba capturada, pero no la cruzó tráfico durante la grabación',
  'workbench.sessionReplay.unavailableTitle': 'No se pudo abrir esta sesión',
  'workbench.sessionReplay.unavailableBody':
    'Los datos grabados faltan o están dañados, o están cifrados con una clave que esta aplicación ya no posee.',

  // ── Git tool window (log view) ───────────────────────────────────
  'workbench.gitLog.filterPlaceholder': 'Texto o hash',
  'workbench.gitLog.filter.regex': 'Expresión regular',
  'workbench.gitLog.filter.matchCase': 'Coincidir mayúsculas',
  'workbench.gitLog.chip.branch': 'Rama',
  'workbench.gitLog.chip.tag': 'Etiqueta',
  'workbench.gitLog.chip.user': 'Usuario',
  'workbench.gitLog.chip.date': 'Fecha',
  'workbench.gitLog.chip.paths': 'Rutas',
  'workbench.gitLog.menu.select': 'Seleccionar…',
  'workbench.gitLog.menu.selectInTree': 'Seleccionar en el árbol…',
  'workbench.gitLog.paths.treeTitle': 'Seleccionar rutas para filtrar',
  'workbench.gitLog.paths.treeTruncated':
    'El árbol contiene más archivos de los que se muestran aquí. Usa Seleccionar… para escribir los demás.',
  'workbench.gitLog.menu.favorites': 'Favoritos',
  'workbench.gitLog.menu.clearHint': 'Pulsa {key} para borrar el filtro',
  'workbench.gitLog.select.hint':
    'Selecciona uno o más valores separados por | o saltos de línea; usa {key} para terminar',
  'workbench.gitLog.select.hintLines':
    'Selecciona uno o más valores separados por saltos de línea; usa {key} para terminar',
  'workbench.gitLog.select.unknown': 'No hay ninguna rama ni etiqueta llamada {names}',
  'workbench.gitLog.user.me': 'yo',
  'workbench.gitLog.date.last24h': 'Últimas 24 horas',
  'workbench.gitLog.date.last7d': 'Últimos 7 días',
  'workbench.gitLog.date.title': 'Filtrar por fecha',
  'workbench.gitLog.date.since': 'Desde',
  'workbench.gitLog.date.until': 'Hasta',
  'workbench.gitLog.modal.ok': 'Aceptar',
  'workbench.gitLog.modal.cancel': 'Cancelar',
  'workbench.gitLog.graphOptions': 'Opciones del grafo',
  'workbench.gitLog.sort.heading': 'Ordenar',
  'workbench.gitLog.sort.byDate': 'Por fecha de commit',
  'workbench.gitLog.sort.topo': 'Topológicamente',
  'workbench.gitLog.options.heading': 'Opciones',
  'workbench.gitLog.options.firstParent': 'Primer padre',
  'workbench.gitLog.options.noMerges': 'Sin merges',
  'workbench.gitLog.branchActions.heading': 'Acciones de rama',
  'workbench.gitLog.branchActions.collapseLinear': 'Plegar ramas lineales',
  'workbench.gitLog.branchActions.expandLinear': 'Desplegar ramas lineales',
  'workbench.gitLog.cherryPick': 'Cherry-pick',
  'workbench.gitLog.viewOptions': 'Opciones de vista',
  'workbench.gitLog.show.heading': 'Mostrar',
  'workbench.gitLog.show.compactRefs': 'Vista compacta de referencias',
  'workbench.gitLog.show.tagNames': 'Nombres de etiquetas',
  'workbench.gitLog.show.longEdges': 'Aristas largas',
  'workbench.gitLog.show.commitTimestamp': 'Marca de tiempo del commit',
  'workbench.gitLog.show.refsOnLeft': 'Referencias a la izquierda',
  'workbench.gitLog.show.columns': 'Columnas',
  'workbench.gitLog.columns.author': 'Autor',
  'workbench.gitLog.columns.hash': 'Hash',
  'workbench.gitLog.columns.date': 'Fecha',
  'workbench.gitLog.columns.signature': 'Firma GPG',
  'workbench.gitLog.signature.good': 'Firma verificada',
  'workbench.gitLog.signature.unverified': 'Firmado: no se pudo verificar la firma',
  'workbench.gitLog.signature.bad': 'Firmado: la firma no es válida',
  'workbench.gitLog.signature.signer': 'Firmante: {signer}',
  'workbench.gitLog.signature.key': 'Clave: {key}',
  'workbench.gitLog.highlight.heading': 'Resaltar',
  'workbench.gitLog.highlight.myCommits': 'Mis commits',
  'workbench.gitLog.highlight.mergeCommits': 'Commits de merge',
  'workbench.gitLog.highlight.currentBranch': 'Rama actual',
  'workbench.gitLog.highlight.notCherryPicked': 'Commits sin cherry-pick',
  'workbench.gitLog.goTo': 'Ir a hash/rama/etiqueta',
  'workbench.gitLog.goTo.placeholder': 'Hash, rama o etiqueta',
  'workbench.gitLog.goTo.notFound': 'No hay ningún commit, rama o etiqueta con ese nombre.',
  'workbench.gitLog.goTo.notListed': 'Ese commit no está en esta lista: un filtro o el ámbito de ramas lo deja fuera.',
  'workbench.gitLog.details.showDiff': 'Mostrar diff',
  'workbench.gitLog.details.revertSelected': 'Revertir cambios seleccionados',
  'workbench.gitLog.viewMode.heading': 'Modo de vista',
  'workbench.gitLog.viewMode.workspace': 'Espacio de trabajo',
  'workbench.gitLog.viewMode.files': 'Archivos',
  'workbench.gitLog.viewMode.tooltip': 'Modo de vista: {mode}',
  'workbench.gitLog.details.groupFilesByDirectory': 'Agrupar archivos por directorio',
  'workbench.gitLog.details.layout': 'Diseño',
  'workbench.gitLog.details.showDetails': 'Mostrar detalles',
  'workbench.gitLog.details.showDiffPreview': 'Vista previa del diff',
  'workbench.gitLog.refresh': 'Actualizar',
  'workbench.gitLog.empty':
    'Aún no hay commits — los commits llegan según la cadencia configurada, o haz commit manualmente en Configuración › Git.',
  'workbench.gitLog.logTab': 'Log: {branch}',
  'workbench.gitLog.logTabAll': 'Log',
  'workbench.gitLog.searchTab': 'Búsqueda: {text}',
  'workbench.gitLog.closeTab': 'Cerrar pestaña',
  'workbench.gitLog.newLogTab': 'Nueva pestaña de Log',
  'workbench.gitLog.tabMenu': 'Opciones de pestañas',
  'workbench.gitLog.console.tab': 'Consola',
  'workbench.gitLog.console.show': 'Mostrar la consola Git',
  'workbench.gitLog.console.empty': 'Los comandos Git que la aplicación ejecute en este repositorio aparecerán aquí.',
  'workbench.gitLog.tabMenu.settings': 'Ajustes',
  'workbench.gitLog.options.showOnDoubleClick': 'Mostrar al hacer doble clic',
  'workbench.gitLog.options.showOnDoubleClick.diff': 'Diff',
  'workbench.gitLog.options.showOnDoubleClick.source': 'Código fuente',
  'workbench.gitLog.options.closeAll': 'Cerrar todo',
  'workbench.gitLog.console.softWrap': 'Ajuste de línea',
  'workbench.gitLog.console.scrollToEnd': 'Ir al final',
  'workbench.gitLog.console.clearAll': 'Borrar todo',
  'workbench.gitLog.console.foldOptions': 'Plegar opciones',
  'workbench.gitLog.console.shortenPaths': 'Acortar rutas',
  'workbench.gitLog.noMatches': 'Ningún commit coincide con los filtros',
  'workbench.gitLog.resetFilters': 'Restablecer filtros',
  'workbench.gitLog.loading': 'Cargando los commits…',
  'workbench.gitLog.selectCommit': 'Selecciona un commit para ver sus cambios',
  'workbench.gitLog.noneSelected': 'Ningún commit seleccionado',
  'workbench.gitLog.commitsSelected': '{count} commits seleccionados',
  'workbench.gitLog.loadFailed': 'No se pudo cargar el historial: {detail}',
  'workbench.gitLog.patternTimeout':
    'La expresión regular se quedó sin tiempo antes de recorrer todo el historial. Prueba con una más sencilla.',
  'workbench.gitLog.authorLine': '{author} <{email}> el {date}',
  'workbench.gitLog.coAuthors': 'Coautoría de {authors}',
  'workbench.gitLog.filesHeading': 'Archivos modificados',
  'workbench.gitLog.filesCount': '{count} archivos',
  'workbench.gitLog.noFilesChanged': 'Ningún archivo modificado',
  'workbench.gitLog.parents.changesTo': 'Cambios respecto a {sha} {subject}',
  'workbench.gitLog.parents.merged': 'Fusionados con conflictos',
  'workbench.gitLog.parents.noneMerged': 'Sin conflictos fusionados',
  'workbench.gitLog.expandAll': 'Expandir todo',
  'workbench.gitLog.collapseAll': 'Contraer todo',
  'workbench.gitLog.date.today': 'Hoy {time}',
  'workbench.gitLog.date.yesterday': 'Ayer {time}',
  'workbench.gitLog.diff.title': 'Diff — {path}',
  'workbench.gitLog.diff.binary': 'Archivo binario: sin vista previa de texto.',
  'workbench.gitLog.diff.tooLarge': 'Archivo demasiado grande para la vista previa ({size} KB).',
  'workbench.gitDiff.previous': 'Diferencia anterior',
  'workbench.gitDiff.next': 'Diferencia siguiente',
  'workbench.gitDiff.previousFile': 'Archivo anterior',
  'workbench.gitDiff.nextFile': 'Archivo siguiente',
  'workbench.gitDiff.include': 'Incluir en el commit',
  'workbench.gitDiff.revert': 'Revertir',
  'workbench.gitDiff.revert.changed': 'No se escribió nada: el archivo cambió después de leer este diff.',
  'workbench.gitDiff.revert.failed': 'No se pudo escribir el archivo: {detail}',
  'workbench.gitDiff.count.included': '{differences}, incluidas: {included}',
  'workbench.gitDiff.taken': '{taken} de {total} cambios',
  'workbench.gitDiff.files': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} archivo',
      many: '{count} archivos',
      other: '{count} archivos',
    }),
  'workbench.gitDiff.collapse': 'Contraer los fragmentos sin cambios',
  'workbench.gitDiff.count.none': 'Sin diferencias',
  'workbench.gitDiff.count.different': 'Los contenidos son diferentes',
  'workbench.gitDiff.count': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} diferencia',
      many: '{count} diferencias',
      other: '{count} diferencias',
    }),
  'workbench.gitDiff.viewer.heading': 'Visor',
  'workbench.gitDiff.viewer.sideBySide': 'Visor en paralelo',
  'workbench.gitDiff.viewer.unified': 'Visor unificado',
  'workbench.gitDiff.settings': 'Ajustes',
  'workbench.gitDiff.settings.alignChanges': 'Alinear los cambios en el visor en paralelo',
  'workbench.gitDiff.settings.syncScroll': 'Sincronizar el desplazamiento',
  'workbench.gitDiff.settings.separateWindow': 'Mostrar el diff en una ventana aparte',
  'workbench.gitDiff.ignore.heading': 'Ignorar diferencias',
  'workbench.gitDiff.ignore.none': 'Ninguna',
  'workbench.gitDiff.ignore.trim': 'Recortar los espacios en blanco',
  'workbench.gitDiff.ignore.whitespace': 'Ignorar los espacios en blanco',
  'workbench.gitDiff.ignore.whitespaceAndEmptyLines': 'Ignorar los espacios en blanco y las líneas vacías',
  'workbench.gitDiff.ignore.formatting': 'Ignorar el formato',
  'workbench.gitDiff.highlight.heading': 'Resaltar diferencias',
  'workbench.gitDiff.highlight.lines': 'Líneas',
  'workbench.gitDiff.highlight.words': 'Palabras',
  'workbench.gitDiff.highlight.split': 'Cambios divididos',
  'workbench.gitDiff.highlight.characters': 'Caracteres',
  'workbench.gitDiff.highlight.none': 'Ninguno',
  'workbench.gitDiff.appearance': 'Apariencia',
  'workbench.gitDiff.appearance.showWhitespaces': 'Mostrar los espacios en blanco',
  'workbench.gitDiff.appearance.showLineNumbers': 'Mostrar los números de línea',
  'workbench.gitDiff.appearance.showIndentGuides': 'Mostrar las guías de sangría',
  'workbench.gitDiff.appearance.softWrap': 'Ajuste de línea',
  'workbench.gitDiff.help': 'Ayuda',
  'workbench.gitDiff.notice.hide': 'Ocultar',
  'workbench.gitDiff.notice.identical': 'Los contenidos son idénticos',
  'workbench.gitDiff.notice.lineSeparators': 'Los contenidos solo difieren en los separadores de línea',
  'workbench.gitDiff.notice.ignored': 'Los contenidos solo tienen diferencias ignoradas',
  'workbench.gitDiff.fold': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} línea sin cambios',
      many: '{count} líneas sin cambios',
      other: '{count} líneas sin cambios',
    }),
  'workbench.gitDiff.fold.expand': 'Expandir',
  'workbench.gitDiff.readOnly': 'Solo lectura',
  'workbench.gitDiff.side.workingTree': 'Árbol de trabajo',
  'workbench.gitDiff.loadFailed': 'No se pudo cargar el diff: {detail}',
  'workbench.gitLog.rail.hide': 'Ocultar ramas de Git',
  'workbench.gitLog.rail.show': 'Mostrar ramas de Git',
  'workbench.gitLog.rail.branchesStrip': 'Ramas',
  'workbench.gitLog.rail.newBranch': 'Nueva rama',
  'workbench.gitLog.rail.updateSelected': 'Actualizar selección (Fast-Forward)',
  'workbench.gitLog.rail.deleteBranch': 'Eliminar rama',
  'workbench.gitLog.rail.compareWithCurrent': 'Comparar con la actual',
  'workbench.gitLog.rail.showMyBranches': 'Mostrar mis ramas',
  'workbench.gitLog.rail.fetch': 'Recuperar',
  'workbench.gitLog.rail.toggleFavorite': 'Marcar/desmarcar como favorita',
  'workbench.gitLog.rail.navigateToHead': 'Ir en el registro a la cabeza de la rama seleccionada',
  'workbench.gitLog.rail.paneSettings': 'Ajustes del panel de ramas',
  'workbench.gitLog.rail.singleClickHeading': 'Con un solo clic',
  'workbench.gitLog.rail.singleClickFilter': 'Actualizar el filtro de rama',
  'workbench.gitLog.rail.singleClickNavigate': 'Ir en el registro a la cabeza de la rama',
  'workbench.gitLog.rail.showTags': 'Mostrar etiquetas',
  'workbench.gitLog.rail.groupByPrefix': 'Agrupar ramas por prefijo',
  'workbench.gitLog.rail.expandAll': 'Expandir todo',
  'workbench.gitLog.rail.collapseAll': 'Contraer todo',
  'workbench.gitLog.rail.moreActions': 'Más acciones',
  'workbench.gitLog.createBranch.title': 'Crear rama desde {from}',
  'workbench.gitLog.createBranch.nameLabel': 'Nombre de la rama:',
  'workbench.gitLog.createBranch.checkout': 'Cambiar a la rama',
  'workbench.gitLog.createBranch.overwrite': 'Sobrescribir la rama existente',
  'workbench.gitLog.createBranch.create': 'Crear',
  'workbench.gitLog.createBranch.cancel': 'Cancelar',
  'workbench.gitLog.createBranch.exists': 'La rama {name} ya existe — marca Sobrescribir para restablecerla.',
  'workbench.gitLog.createBranch.failed': 'No se pudo crear la rama: {detail}',
  'workbench.gitLog.createBranch.checkedOut': 'Nueva rama {branch} creada desde {from} y activada',
  'workbench.gitLog.createTag.title': 'Crear etiqueta en {sha}',
  'workbench.gitLog.createTag.nameLabel': 'Nombre de la etiqueta:',
  'workbench.gitLog.createTag.create': 'Crear',
  'workbench.gitLog.createTag.exists': 'La etiqueta {name} ya existe.',
  'workbench.gitLog.createTag.failed': 'No se pudo crear la etiqueta: {detail}',
  'workbench.gitLog.createTag.created': 'Etiqueta {name} creada en {sha}',
  'workbench.gitLog.createPatch.copied': 'Parche copiado al portapapeles',
  'workbench.gitLog.createPatch.failed': 'No se pudo crear el parche: {detail}',
  'workbench.gitLog.createPatch.empty':
    'No hay nada que incluir en un parche: un commit de fusión no tiene cambios propios.',
  'workbench.gitLog.createPatch.tooLarge': 'El parche es demasiado grande para crearlo aquí.',
  'workbench.gitLog.deleteBranch.deleted': 'Rama eliminada: {branch}',
  'workbench.gitLog.deleteBranch.restore': 'Restaurar',
  'workbench.gitLog.deleteBranch.failed': 'No se pudo eliminar la rama: {detail}',
  'workbench.gitLog.deleteTag.deleted': 'Etiqueta eliminada: {name}',
  'workbench.gitLog.deleteTag.failed': 'No se pudo eliminar la etiqueta: {detail}',
  'workbench.gitLog.pushTag.pushed': 'Etiqueta {name} enviada a {remote}',
  'workbench.gitLog.pushTag.upToDate': '{remote} ya tiene la etiqueta {name}',
  'workbench.gitLog.pushTag.failed': 'No se pudo enviar la etiqueta: {detail}',
  'workbench.gitLog.pushTag.exists': 'El remoto tiene otra etiqueta llamada {name}.',
  'workbench.gitLog.pushTag.severalRemotes': 'Hay varios remotos definidos y la rama actual no sigue ninguno.',
  'workbench.gitLog.updateBranch.noUpstream': '{branch} no tiene rama remota configurada para actualizar.',
  'workbench.gitLog.updateBranch.failed': 'No se pudo actualizar {branch}: {detail}',
  'workbench.gitLog.pull.noUpstream': 'La rama actual no tiene rama remota configurada de la que hacer pull.',
  'workbench.gitLog.fetch.noRemote': 'No hay remotos configurados.',
  'workbench.gitLog.fetch.failed': 'Error al recuperar: {detail}',
  'workbench.gitRemotes.title': 'Remotos de Git',
  'workbench.gitRemotes.name': 'Nombre',
  'workbench.gitRemotes.url': 'URL',
  'workbench.gitRemotes.empty': 'No hay remotos configurados.',
  'workbench.gitRemotes.add': 'Añadir remoto',
  'workbench.gitRemotes.edit': 'Editar remoto',
  'workbench.gitRemotes.remove': 'Eliminar remoto',
  'workbench.gitRemotes.define.title': 'Definir remoto',
  'workbench.gitRemotes.define.fetch': 'Recuperar el remoto',
  'workbench.gitRemotes.define.nameEmpty': 'Introduce un nombre de remoto.',
  'workbench.gitRemotes.define.nameInvalid':
    'Un nombre de remoto usa letras, dígitos, puntos, guiones y guiones bajos.',
  'workbench.gitRemotes.define.urlEmpty': 'Introduce una URL.',
  'workbench.gitRemotes.define.urlInvalid': 'Una URL no puede empezar por un guion.',
  'workbench.gitRemotes.define.urlRefused': 'Desde aquí solo se puede indicar una URL https, http, ssh o git.',
  'workbench.gitRemotes.exists': 'El remoto {name} ya existe.',
  'workbench.gitRemotes.unknown': 'El remoto {name} ya no existe.',
  'workbench.gitRemotes.failed': 'No se pudieron actualizar los remotos: {detail}',
  'workbench.gitRemotes.listFailed': 'No se pudieron leer los remotos: {detail}',
  'workbench.gitRemotes.removeConfirm': '¿Eliminar el remoto {name}?',
  'workbench.gitRemotes.removeConfirmBody': 'Sus ramas de seguimiento remoto también se eliminan.',
  'workbench.gitRemotes.removeOk': 'Eliminar',
  'workbench.gitLog.shallow.tag': 'Clon superficial',
  'workbench.gitLog.shallow.tooltip':
    'Este clon tiene un historial truncado. El registro y la comparación se detienen en el límite, y un pull o merge que lo sobrepase trata cada archivo remoto como modificado. Ejecuta git fetch --unshallow para completarlo.',
  'workbench.gitLog.compareTab': 'Comparar: {a} y {b}',
  'workbench.gitLog.compare.onlyIn': 'Commits que existen en {a} pero no en {b}',
  'workbench.gitLog.compare.containsAll': '{a} contiene todos los commits de {b}',
  'workbench.gitLog.compare.failed': 'No se pudo comparar: {detail}',
  'workbench.gitLog.refMenu.checkout': 'Checkout',
  'workbench.gitLog.refMenu.newBranchFrom': 'Nueva rama desde {name}…',
  'workbench.gitLog.refMenu.checkoutAndRebase': 'Checkout y rebase sobre {current}',
  'workbench.gitLog.refMenu.compareWithCurrent': 'Comparar con la actual',
  'workbench.gitLog.refMenu.showDiffWithWorkingTree': 'Mostrar diff con el árbol de trabajo',
  'workbench.gitLog.refMenu.rebaseCurrentOnto': 'Rebase de la actual sobre {name}',
  'workbench.gitLog.refMenu.mergeIntoCurrent': 'Fusionar {name} en {current}',
  'workbench.gitLog.refMenu.update': 'Actualizar (Fast-Forward)',
  'workbench.gitLog.refMenu.updateCurrent': 'Actualizar (Pull)',
  'workbench.gitLog.refMenu.push': 'Push…',
  'workbench.gitLog.refMenu.pushTag': 'Push',
  'workbench.gitLog.refMenu.rename': 'Renombrar…',
  'workbench.gitLog.refMenu.delete': 'Eliminar',
  'workbench.gitLog.commitMenu.copyRevision': 'Copiar número de revisión',
  'workbench.gitLog.commitMenu.createPatch': 'Crear parche…',
  'workbench.gitLog.commitMenu.copyAsPatch': 'Copiar como parche al portapapeles',
  'workbench.gitLog.commitMenu.checkoutRevision': 'Checkout de la revisión',
  'workbench.gitLog.commitMenu.compareWithLocal': 'Comparar con la copia local',
  'workbench.gitLog.commitMenu.revert': 'Revertir commit',
  'workbench.gitLog.commitMenu.goToChild': 'Ir al commit hijo',
  'workbench.gitLog.commitMenu.goToParent': 'Ir al commit padre',
  'workbench.gitBranch.widget.aria': 'Rama de Git: {branch}',
  'workbench.gitBranch.widget.detached': 'HEAD · {sha}',
  'workbench.gitBranch.widget.behind': 'Commits entrantes: {count}',
  'workbench.gitBranch.widget.ahead': 'Commits salientes: {count}',
  'workbench.gitBranch.widget.operation.rebase': 'Rebase en curso en {branch}',
  'workbench.gitBranch.widget.operation.merge': 'Merge en curso en {branch}',
  'workbench.gitBranch.widget.operation.cherryPick': 'Cherry-pick en curso en {branch}',
  'workbench.gitBranch.widget.operation.revert': 'Reversión en curso en {branch}',
  'workbench.gitBranch.widget.operation.bisect': 'Bisect en curso en {branch}',
  'workbench.gitBranch.placeholder.label': 'Git',
  'workbench.gitBranch.placeholder.local.body':
    'Guarda este espacio de trabajo en una carpeta como archivos de texto y trabaja en él con Git: commit, ramas, pull y push.',
  'workbench.gitBranch.placeholder.local.action': 'Vincular una carpeta…',
  'workbench.gitBranch.placeholder.desktop.body':
    'Guarda un espacio de trabajo en un repositorio de Git y haz commit, ramas, pull y push desde la aplicación de escritorio.',
  'workbench.gitBranch.placeholder.server.body':
    'Este servidor puede guardar un espacio de trabajo en una carpeta de Git propia. Las ventanas Git y Commit están en la aplicación de escritorio.',
  'workbench.gitBranch.placeholder.server.action': 'Abrir Administración › Git',
  'workbench.gitBranch.abort.rebase': 'Abortar rebase',
  'workbench.gitBranch.abort.merge': 'Abortar merge',
  'workbench.gitBranch.abort.cherryPick': 'Abortar cherry-pick',
  'workbench.gitBranch.abort.revert': 'Abortar reversión',
  'workbench.gitBranch.abort.bisect': 'Terminar bisect',
  'workbench.gitBranch.abort.confirmBody':
    'La rama y sus archivos vuelven a como estaban al empezar. Lo resuelto desde entonces se descarta.',
  'workbench.gitBranch.abort.done': 'La rama volvió a su estado inicial',
  'workbench.gitBranch.abort.failed': 'No se pudo abortar: {detail}',
  'workbench.gitBranch.popup.search': 'Buscar ramas y acciones',
  'workbench.gitBranch.popup.settings': 'Ajustes del menú de ramas',
  'workbench.gitBranch.popup.noMatches': 'Ninguna rama ni acción coincide',
  'workbench.gitBranch.action.updateWorkspace': 'Actualizar espacio de trabajo (Pull)',
  'workbench.gitBranch.action.commit': 'Commit…',
  'workbench.gitBranch.action.push': 'Push…',
  'workbench.gitBranch.action.newBranch': 'Nueva rama…',
  'workbench.gitBranch.action.checkoutRevision': 'Checkout de la etiqueta o la revisión…',
  'workbench.gitBranch.checkoutRevision.title': 'Checkout de la etiqueta o la revisión',
  'workbench.gitLog.jumpToSource.noEditor': 'No hay editor para {path}',
  'workbench.gitBranch.group.recent': 'Recientes',
  'workbench.gitPush.title': 'Enviar commits a {folder}',
  'workbench.gitPush.noUpstream': 'el upstream se establece con el primer push',
  'workbench.gitPush.nothing': 'Todo está actualizado. Nada que enviar.',
  'workbench.gitPush.detached': 'HEAD está separado. Cambia a una rama para enviar.',
  'workbench.gitPush.push': 'Enviar',
  'workbench.gitPush.cancel': 'Cancelar',
  'workbench.gitPush.tags.label': 'Enviar etiquetas:',
  'workbench.gitPush.tags.all': 'Todas',
  'workbench.gitPush.tags.branch': 'Rama actual',
  'workbench.gitPush.tags.sent': 'Etiquetas enviadas: {count}',
  'workbench.gitPush.tags.exists': 'No enviadas, el remoto tiene otra etiqueta con ese nombre: {names}',
  'workbench.gitPush.tags.failed': 'No se pudieron enviar las etiquetas: {detail}',
  'workbench.gitPush.rejected.title': 'Push rechazado',
  'workbench.gitPush.rejected.body':
    'El push de la rama actual "{branch}" fue rechazado. Los cambios remotos deben fusionarse antes de enviar.',
  'workbench.gitPush.rejected.merge': 'Fusionar',
  'workbench.gitPush.failed': 'No se pudieron listar los commits a enviar: {detail}',
  'workbench.gitBranch.pushNoPermission':
    'El remoto rechazó el push: sin permiso. «Commit y Push» en la ventana Commit puede publicar el trabajo como una rama nueva.',
  'workbench.gitLog.switch.checkedOut': 'Checkout de {branch} realizado',
  'workbench.gitLog.switch.failed': 'No se pudo hacer checkout de {branch}: {detail}',
  'workbench.gitLog.switch.dirtyTitle': 'Tienes cambios sin commit',
  'workbench.gitLog.switch.dirtyBody': ({ count, branch }, locale) =>
    formatMessage(
      plural(locale, Number(count), {
        one: 'Haz commit, guarda en stash o descarta {count} cambio sin commit antes de cambiar a {branch}.',
        many: 'Haz commit, guarda en stash o descarta {count} cambios sin commit antes de cambiar a {branch}.',
        other: 'Haz commit, guarda en stash o descarta {count} cambios sin commit antes de cambiar a {branch}.',
      }),
      { branch: String(branch) },
    ),
  'workbench.gitLog.switch.commit': 'Commit y cambiar',
  'workbench.gitLog.switch.stash': 'Stash y cambiar',
  'workbench.gitLog.switch.discard': 'Descartar cambios',
  'workbench.gitLog.switch.discardConfirm.title': '¿Descartar los cambios sin commit?',
  'workbench.gitLog.switch.discardConfirm.body':
    'Se eliminan todos los cambios sin commit, incluidos los archivos nuevos. Esta acción no se puede deshacer.',
  'workbench.gitLog.switch.discardConfirm.ok': 'Descartar',
  'workbench.gitLog.merge.done': '{ref} fusionada en {branch} ({sha})',
  'workbench.gitLog.merge.upToDate': '{branch} ya contiene {ref}',
  'workbench.gitLog.merge.doneShallow':
    '{ref} fusionada en {branch}. El clon superficial oculta el historial común, así que cada archivo de {ref} se trató como cambiado.',
  'workbench.gitLog.merge.doneUnrelated':
    '{ref} fusionada en {branch}. Los historiales no comparten ningún commit, así que cada archivo de {ref} se trató como cambiado.',
  'workbench.gitLog.merge.failed': 'No se pudo fusionar {ref}: {detail}',
  'workbench.gitLog.keptLocal':
    'Ambos lados modificaron {files}. Se conservó tu versión y no se aplicó el cambio entrante.',
  'workbench.gitLog.indexLocked':
    'Otro proceso de Git está usando este repositorio. Vuelve a intentarlo en un momento.',
  'workbench.gitLog.applyCommit.picked': 'Cherry-pick completado',
  'workbench.gitLog.applyCommit.reverted': 'Reversión completada',
  'workbench.gitLog.working.cherryPick': 'Haciendo cherry-pick de {commit}…',
  'workbench.gitLog.working.revert': 'Revirtiendo {commit}…',
  'workbench.gitLog.working.checkout': 'Haciendo checkout de {branch}…',
  'workbench.gitLog.working.patch': 'Creando parche…',
  'workbench.gitLog.working.fetch': 'Recuperando…',
  'workbench.gitLog.working.pull': 'Haciendo pull…',
  'workbench.gitLog.working.merge': 'Fusionando {ref}…',
  'workbench.gitLog.working.update': 'Actualizando {branch}…',
  'workbench.gitLog.working.push': 'Enviando…',
  'workbench.gitLog.working.commit': 'Haciendo commit…',
  'workbench.gitLog.working.add': 'Añadiendo al VCS…',
  'workbench.gitLog.working.ignore': 'Actualizando los archivos ignorados…',
  'workbench.gitLog.working.rollback': 'Revirtiendo…',
  'workbench.gitLog.working.delete': 'Eliminando…',
  'workbench.gitLog.working.deleteBranch': 'Eliminando {branch}…',
  'workbench.gitLog.working.restoreBranch': 'Restaurando {branch}…',
  'workbench.gitLog.working.createBranch': 'Creando {branch}…',
  'workbench.gitLog.working.createTag': 'Creando la etiqueta {name}…',
  'workbench.gitLog.working.deleteTag': 'Eliminando la etiqueta {name}…',
  'workbench.gitLog.working.restoreTag': 'Restaurando la etiqueta {name}…',
  'workbench.gitLog.working.revertChange': 'Revirtiendo un cambio…',
  'workbench.gitLog.working.pushTag': 'Enviando la etiqueta {name}…',
  'workbench.gitLog.working.addRemote': 'Añadiendo el remoto {name}…',
  'workbench.gitLog.working.updateRemote': 'Actualizando el remoto {name}…',
  'workbench.gitLog.working.removeRemote': 'Eliminando el remoto {name}…',
  'workbench.gitLog.working.checkRemote': 'Comprobando la URL…',
  'workbench.gitLog.working.resolveForcePush': 'Resolviendo el historial reescrito…',
  'workbench.gitLog.applyCommit.pickFailed': 'No se pudo hacer cherry-pick de {commit}: {detail}',
  'workbench.gitLog.applyCommit.revertFailed': 'No se pudo revertir {commit}: {detail}',
  'workbench.gitLog.applyCommit.pickEmpty': 'Nada que aplicar de {commit}: la rama ya tiene este cambio.',
  'workbench.gitLog.applyCommit.revertEmpty': 'Nada que revertir de {commit}: la rama ya no tiene este cambio.',
  'workbench.gitLog.applyCommit.conflicts': 'La rama y el commit {commit} modificaron {files}. No se aplicó nada.',
  'workbench.gitLog.applyCommit.conflictsTooLarge':
    'La rama y el commit {commit} modificaron {files}, y los archivos son demasiado grandes para resolverlos aquí. No se aplicó nada.',
  'workbench.gitLog.applyCommit.unsupported':
    'El commit {commit} no tiene un único cambio que aplicar: es un merge o el primer commit.',
  'workbench.gitLog.applyCommit.leftOut': 'Parte del cambio se omitió porque la rama no coincide con él: {files}.',
  'workbench.gitLog.applyCommit.localFirst':
    'Tus cambios sin commit en {files} se guardaron primero, en un commit propio.',
  'workbench.gitLog.applyCommit.localChanges.title': '¿Hacer primero commit de tus cambios en estos archivos?',
  'workbench.gitLog.applyCommit.localChanges.body':
    'El commit {commit} modifica archivos que tienen cambios tuyos sin commit. Esos cambios se guardan primero, en un commit propio. El resto de tus cambios sin commit queda como está.',
  'workbench.gitLog.applyCommit.localChanges.okPick': 'Commit y cherry-pick',
  'workbench.gitLog.applyCommit.localChanges.okRevert': 'Commit y revertir',
  'workbench.gitLog.localChanges.pullBody':
    'El pull modifica archivos que tienen cambios tuyos sin commit. Esos cambios se guardan primero, en un commit propio, así que el historial los conserva traiga lo que traiga el pull. El resto de tus cambios sin commit queda como está.',
  'workbench.gitLog.localChanges.mergeBody':
    'La fusión de {ref} modifica archivos que tienen cambios tuyos sin commit. Esos cambios se guardan primero, en un commit propio, así que el historial los conserva traiga lo que traiga la fusión. El resto de tus cambios sin commit queda como está.',
  'workbench.gitLog.localChanges.okPull': 'Commit y pull',
  'workbench.gitLog.localChanges.okMerge': 'Commit y fusionar',
  'workbench.gitLog.applyCommit.resolvePickTitle': 'Cherry-pick de {commit}: resolver conflictos',
  'workbench.gitLog.applyCommit.resolveRevertTitle': 'Reversión de {commit}: resolver conflictos',
  'workbench.gitLog.applyCommit.resolveStale': 'La rama cambió mientras resolvías los conflictos. Revísalos de nuevo.',
  'workbench.gitLog.resolve.pullTitle': 'Pull: resolver conflictos',
  'workbench.gitLog.resolve.mergeTitle': 'Fusión de {ref}: resolver conflictos',
  'workbench.gitLog.resolve.filesBody':
    'Ambos lados modificaron estos archivos. Todavía no se ha escrito nada. Acepta un lado para los valores que ambos cambiaron, o revisa cada conflicto tú mismo.',
  'workbench.gitLog.resolve.review': 'Revisar conflictos',
  'workbench.gitLog.resolve.keepMine': 'Conservar el mío',
  'workbench.gitLog.resolve.otherFiles': 'Archivos',
  'workbench.gitLog.resolve.partDetails': 'Detalles',
  'workbench.gitLog.resolve.partSecretNames': 'Nombres de secretos',
  'workbench.gitLog.resolve.partSecretValues': 'Valores de secretos',
  'workbench.gitLog.resolve.workspaceFile': 'Espacio de trabajo',
  'workbench.gitLog.resolve.tooLarge':
    'Ambos lados modificaron {files}, y los archivos son demasiado grandes para resolverlos aquí. No se cambió nada.',
  'workbench.gitLog.forcePush.title': 'El historial remoto fue reescrito',
  'workbench.gitLog.forcePush.body':
    'La rama remota ya no contiene el historial sincronizado por última vez ({sha}). Pull, push y fusión esperan a que elijas — nada cambia hasta que decidas.',
  'workbench.gitLog.forcePush.abandon': 'Abandonar los cambios locales',
  'workbench.gitLog.forcePush.abandonConfirm.title': '¿Abandonar los cambios locales?',
  'workbench.gitLog.forcePush.abandonConfirm.body':
    'Los commits locales desde la última sincronización se descartan y el historial remoto reescrito pasa a ser el estado del workspace.',
  'workbench.gitLog.forcePush.abandonConfirm.ok': 'Abandonar',
  'workbench.gitLog.forcePush.rescue': 'Preservar en una rama de rescate',
  'workbench.gitLog.forcePush.reapply': 'Reaplicar encima',
  'workbench.gitLog.forcePush.resolved': 'Historial reescrito aceptado ({sha})',
  'workbench.gitLog.forcePush.rescued': 'Historial local preservado en {branch}',
  'workbench.gitLog.forcePush.failed': 'No se pudo resolver: {detail}',
  'workbench.gitLog.fileMenu.showDiff': 'Mostrar diff',
  'workbench.gitLog.fileMenu.showHistory': 'Mostrar historial',
  'workbench.gitLog.fileMenu.showCurrentRevision': 'Mostrar revisión actual',
  'workbench.gitLog.fileMenu.jumpToSource': 'Ir al código fuente',
  'workbench.gitLog.fileHistory.title': 'Historial: {path}',
  'workbench.gitLog.fileHistory.empty': 'Ningún commit toca este archivo.',
  'workbench.gitLog.fileHistory.failed': 'No se pudo leer el historial: {detail}',

  // ── Commit tool window ───────────────────────────────────────────
  'workbench.toolWindows.commit': 'Git · Commit',
  'workbench.toolWindows.info.commit.summary':
    'Confirma cambios de la vinculación Git de este espacio de trabajo: árbol de cambios marcable, ' +
    'mensaje de commit y Commit / Commit y push con tu propia identidad git y tus hooks.',
  'workbench.commitTool.groups.changes': 'Cambios',
  'workbench.commitTool.oneFile': '1 archivo',
  'workbench.commitTool.oneDirectory': '1 directorio',
  'workbench.commitTool.directoriesCount': '{count} directorios',
  'workbench.commitTool.dirsAndFiles': '{dirs} y {files}',
  'workbench.commitTool.renamedFrom': '- renombrado desde {name}',
  'workbench.commitTool.groups.unversioned': 'Archivos sin versionar',
  'workbench.commitTool.groups.ignored': 'Archivos ignorados',
  'workbench.commitTool.refresh': 'Actualizar',
  'workbench.commitTool.rollback': 'Revertir…',
  'workbench.commitTool.shelve': 'Apartar silenciosamente',
  'workbench.commitTool.show': 'Mostrar',
  'workbench.commitTool.ignoredFiles': 'Archivos ignorados',
  'workbench.commitTool.selectOpened': 'Seleccionar el archivo abierto en la vista de cambios',
  'workbench.commitTool.amend': 'Enmendar',
  'workbench.commitTool.historyTooltip': 'Historial de mensajes de commit',
  'workbench.commitTool.historyEmpty': 'Aún no hay mensajes confirmados',
  'workbench.commitTool.messagePlaceholder': 'Mensaje de commit',
  'workbench.commitTool.commit': 'Commit',
  'workbench.commitTool.commitAndPush': 'Commit y push',
  'workbench.commitTool.amendCommit': 'Enmendar commit',
  'workbench.commitTool.amendCommitAndPush': 'Enmendar commit y push',
  'workbench.commitTool.amendBy': 'Por',
  'workbench.commitTool.optionsTooltip': 'Mostrar opciones de commit',
  'workbench.commitTool.options.gitSection': 'Git',
  'workbench.commitTool.options.signOff': 'Commit con sign-off',
  'workbench.commitTool.options.runGitHooks': 'Ejecutar hooks de Git',
  'workbench.commitTool.counter.modified': '{count} modificado(s)',
  'workbench.commitTool.counter.added': '{count} añadido(s)',
  'workbench.commitTool.counter.deleted': '{count} eliminado(s)',
  'workbench.commitTool.nothingToCommit': 'No hay cambios en los archivos seleccionados',
  'workbench.commitTool.committed': 'Commit {sha} creado',
  'workbench.commitTool.detached.message':
    'HEAD separado en {sha}: un commit hecho aquí no pertenece a ninguna rama. Crea una rama para conservar este trabajo.',
  'workbench.commitTool.detached.newBranch': 'Nueva rama desde HEAD…',
  'workbench.commitTool.menu.commitFile': 'Commit del archivo…',
  'workbench.commitTool.menu.commitFiles': 'Confirmar archivos…',
  'workbench.commitTool.menu.commitDirectory': 'Commit del directorio…',
  'workbench.commitTool.menu.commit': 'Commit…',
  'workbench.commitTool.menu.moveToChangelist': 'Mover a otra lista de cambios…',
  'workbench.commitTool.menu.showDiff': 'Mostrar diferencias',
  'workbench.commitTool.menu.showDiffNewTab': 'Mostrar diferencias en una pestaña nueva',
  'workbench.commitTool.menu.jumpToSource': 'Ir al código fuente',
  'workbench.commitTool.menu.delete': 'Eliminar…',
  'workbench.commitTool.menu.addToVcs': 'Añadir al VCS',
  'workbench.commitTool.menu.addToGitignore': 'Añadir a .gitignore',
  'workbench.commitTool.menu.excludeFile': '.git/info/exclude',
  'workbench.commitTool.menu.newChangelist': 'Nueva lista de cambios…',
  'workbench.commitTool.menu.editChangelist': 'Editar lista de cambios…',
  'workbench.commitTool.menu.createPatch': 'Crear parche a partir de los cambios locales…',
  'workbench.commitTool.menu.copyPatch': 'Copiar como parche al portapapeles',
  'workbench.commitTool.menu.shelveChanges': 'Archivar cambios…',
  'workbench.commitTool.menu.localHistory': 'Historial local',
  'workbench.commitTool.menu.localHistoryShow': 'Mostrar historial…',
  'workbench.commitTool.menu.showProjectHistory': 'Mostrar historial del proyecto…',
  'workbench.commitTool.menu.recentChanges': 'Cambios recientes',
  'workbench.commitTool.menu.putLabel': 'Añadir etiqueta…',
  'workbench.commitTool.menu.git': 'Git',
  'workbench.commitTool.menu.add': 'Añadir',
  'workbench.commitTool.menu.compareRevision': 'Comparar con revisión…',
  'workbench.commitTool.menu.compareBranch': 'Comparar con rama o etiqueta…',
  'workbench.commitTool.menu.showHistory': 'Mostrar historial',
  'workbench.commitTool.menu.showCurrentRevision': 'Mostrar revisión actual',
  'workbench.commitTool.menu.push': 'Push…',
  'workbench.commitTool.menu.pull': 'Pull…',
  'workbench.commitTool.menu.fetch': 'Recuperar',
  'workbench.commitTool.menu.merge': 'Fusionar…',
  'workbench.commitTool.menu.rebase': 'Rebasar…',
  'workbench.commitTool.menu.branches': 'Ramas…',
  'workbench.commitTool.menu.newBranch': 'Nueva rama…',
  'workbench.commitTool.menu.newTag': 'Nueva etiqueta…',
  'workbench.commitTool.menu.resetHead': 'Restablecer HEAD…',
  'workbench.commitTool.menu.stash': 'Guardar cambios en stash…',
  'workbench.commitTool.menu.unstash': 'Recuperar cambios del stash…',
  'workbench.commitTool.menu.github': 'GitHub',
  'workbench.commitTool.menu.manageRemotes': 'Gestionar remotos…',
  'workbench.commitTool.menu.clone': 'Clonar…',
  'workbench.commitTool.menu.comparePickerTitle': 'Comparar con rama o etiqueta',
  'workbench.commitTool.menu.comparePickerSearch': 'Buscar ramas y etiquetas',
  'workbench.commitTool.menu.comparePickerEmpty': 'Sin referencias coincidentes',
  'workbench.commitTool.menu.pullUpToDate': 'Ya está actualizado',
  'workbench.commitTool.menu.pullDone': 'Pull completado',
  'workbench.commitTool.menu.pullDoneShallow':
    'Pull completado. El clon superficial oculta el historial común, así que cada archivo remoto se trató como modificado.',
  'workbench.commitTool.menu.pullDoneUnrelated':
    'Pull completado. Los historiales no comparten ningún commit, así que cada archivo remoto se trató como modificado.',
  'workbench.commitTool.menu.pullFailed': 'Error en el pull: {detail}',
  'workbench.commitTool.menu.ignoreFailed': 'No se pudo actualizar el archivo de exclusión: {detail}',
  'workbench.commitTool.menu.addToVcsFailed': 'No se pudo añadir al VCS: {detail}',
  'workbench.commitTool.menu.deleteFailed': 'No se pudo eliminar: {detail}',
  'workbench.commitTool.delete.confirmTitle': '¿Eliminar {files}?',
  'workbench.commitTool.delete.confirmBody':
    'Los archivos se eliminan del disco. Un archivo versionado aparece como eliminado hasta el commit; un archivo no versionado desaparece.',
  'workbench.commitTool.delete.ok': 'Eliminar',
  'workbench.commitTool.menu.rollbackFailed': 'No se pudo revertir: {detail}',
  'workbench.commitTool.rollbackChanges.title': 'Revertir cambios',
  'workbench.commitTool.rollbackChanges.deleteAdded': 'Eliminar las copias locales de los archivos añadidos',
  'workbench.commitTool.rollbackChanges.irreversible': 'Los cambios revertidos no se pueden recuperar',
  'workbench.commitTool.rollbackChanges.rollback': 'Revertir',
  'workbench.commitTool.rollbackChanges.close': 'Cerrar',
  'workbench.commitTool.menu.stopIgnoring': 'Dejar de ignorar',
  'workbench.commitTool.ignoreSourceGlobal': 'global',
  'workbench.commitTool.menu.fetchDone': 'Recuperación completada',
  'workbench.commitTool.pushed': 'Enviado',
  'workbench.commitTool.nothingToPush': 'Nada que enviar',
  'workbench.commitTool.errors.notARepo': 'Este espacio de trabajo no tiene repositorio Git',
  'workbench.commitTool.errors.gitUnavailable': 'Git no está disponible en esta máquina',
  'workbench.commitTool.errors.emptyMessage': 'Escribe un mensaje de commit',
  'workbench.commitTool.errors.noPaths': 'Selecciona al menos un archivo para confirmar',
  'workbench.commitTool.errors.amendUnborn': 'Todavía no hay ningún commit que enmendar',
  'workbench.commitTool.errors.amendMerge': 'Los commits de fusión no se pueden enmendar',
  'workbench.commitTool.errors.amendPushed':
    'HEAD ya está enviado a su upstream: enmendar reescribiría un historial publicado',
  'workbench.commitTool.errors.stageFailed': 'No se pudieron preparar los archivos seleccionados',
  'workbench.commitTool.errors.commitFailed': 'El commit falló',
  'workbench.commitTool.errors.pushFailed': 'El push falló',
  'workbench.commitTool.errors.pushRejected':
    'El remoto tiene commits nuevos — haz pull primero y vuelve a hacer push.',
  'workbench.commitTool.errors.historyRewritten': 'El historial remoto fue reescrito — resuélvelo primero en el aviso.',
  'workbench.commitTool.pushNoPermission.title': 'Sin acceso de escritura',
  'workbench.commitTool.pushNoPermission.body':
    'Este remoto es de solo lectura para ti. Tus commits se quedan en local; publícalos como una rama nueva y abre una merge request desde tu servidor git.',
  'workbench.commitTool.pushNoPermission.placeholder': 'nombre-de-rama',
  'workbench.commitTool.pushNoPermission.button': 'Enviar como rama nueva',
  'workbench.commitTool.pushNoPermission.pushed': 'Rama {branch} enviada',
  'workbench.gitLog.refs.search': 'Rama o etiqueta',
  'workbench.gitLog.refs.head': 'HEAD (rama actual)',
  'workbench.gitLog.refs.headDetached': 'HEAD · {sha} (separado)',
  'workbench.gitLog.refs.local': 'Locales',
  'workbench.gitLog.refs.remote': 'Remotas',
  'workbench.gitLog.refs.tags': 'Etiquetas',
  'workbench.gitLog.refs.empty': 'Las ramas aparecen tras el primer commit.',

  // ── Shared markdown widgets (toolbar + highlighted code block) ──────
  'workbench.markdown.heading': 'Título',
  'workbench.markdown.bold': 'Negrita',
  'workbench.markdown.italic': 'Cursiva',
  'workbench.markdown.strikethrough': 'Tachado',
  'workbench.markdown.codeBlock': 'Bloque de código',
  'workbench.markdown.link': 'Enlace',
  'workbench.markdown.bulletedList': 'Lista con viñetas',
  'workbench.markdown.numberedList': 'Lista numerada',
  'workbench.markdown.table': 'Tabla',
  'workbench.markdown.copyCode': 'Copiar el código',
  'workbench.markdown.copied': 'Copiado',

  // ── Two-tone icon picker ────────────────────────────────────────────
  'workbench.iconPicker.searchPlaceholder': 'Buscar iconos...',

  // ── Template editor ─────────────────────────────────────────────────
  'workbench.templateEditor.toast.saved': 'Plantilla guardada',
  'workbench.templateEditor.toast.saveFailed': 'No se pudo guardar la plantilla',
  'workbench.templateEditor.notFound': 'Plantilla no encontrada',
  'workbench.templateEditor.namePlaceholder': 'Nombre de la plantilla',
  'workbench.templateEditor.descriptionPlaceholder': 'Descripción (opcional)',
  'workbench.templateEditor.includeConditions': 'Incluir las condiciones',
  'workbench.templateEditor.includeActions': 'Incluir las acciones',
  'workbench.templateEditor.conditionsTitle': 'Condiciones',

  // ── What's New tab ──────────────────────────────────────────────────
  'workbench.whatsNew.title': 'Novedades de Open Headers {version}',
  'workbench.whatsNew.noNotes': 'Este build se distribuye sin notas de la versión.',
  'workbench.whatsNew.historyTitle': 'Versiones anteriores',
  'workbench.whatsNew.historyShowNotes': 'Mostrar las notas',
  'workbench.whatsNew.historyHideNotes': 'Ocultar las notas',
  'workbench.whatsNew.historyNotesUnavailable': 'No se pudieron cargar las notas de la versión.',
  'workbench.whatsNew.historyBetaTag': 'Beta',
  'workbench.whatsNew.historySecurityTag': 'Seguridad',

  // ── Keyboard shortcuts: SHORTCUTS registry action names + the docs
  // cheatsheet chrome around them. Chords, key caps (?, ⌘, Ctrl) and
  // the regions diagram internals stay raw. ──────────────────────────
  'workbench.shortcuts.action.toggleLeftSidebar': 'Alternar la barra lateral izquierda',
  'workbench.shortcuts.action.toggleRightSidebar': 'Alternar la barra lateral derecha',
  'workbench.shortcuts.action.toggleBottomPanel': 'Alternar el panel inferior',
  'workbench.shortcuts.action.toggleActivityFeed': 'Alternar el flujo de actividad',
  'workbench.shortcuts.action.terminalNewTab': 'Nueva pestaña de terminal',
  'workbench.shortcuts.action.closeTab': 'Cerrar la pestaña',
  'workbench.shortcuts.action.newTab': 'Nueva pestaña',
  'workbench.shortcuts.action.prevTab': 'Pestaña anterior',
  'workbench.shortcuts.action.nextTab': 'Pestaña siguiente',
  'workbench.shortcuts.action.tabSearch': 'Buscar en las pestañas',
  'workbench.shortcuts.action.commandPalette': 'Paleta de comandos',
  'workbench.shortcuts.action.focusFilter': 'Enfocar el filtro de la sección activa',
  'workbench.shortcuts.action.focusLeftSidebar': 'Enfocar la barra lateral izquierda',
  'workbench.shortcuts.action.focusEditor': 'Enfocar el editor',
  'workbench.shortcuts.action.focusRightSidebar': 'Enfocar la barra lateral derecha',
  'workbench.shortcuts.action.focusBottomPanel': 'Enfocar el panel inferior',
  'workbench.shortcuts.action.save': 'Guardar',
  'workbench.shortcuts.action.newRule': 'Crear elemento',
  'workbench.shortcuts.action.import': 'Importar',
  'workbench.shortcuts.action.showShortcuts': 'Atajos de teclado',
  'workbench.shortcuts.action.openSettings': 'Abrir la configuración',
  'workbench.shortcuts.action.find': 'Buscar en el editor',
  'workbench.shortcuts.action.replace': 'Reemplazar en el editor',
  'workbench.shortcuts.action.formatCode': 'Formatear el código',
  'workbench.shortcuts.category.panels': 'Paneles',
  'workbench.shortcuts.category.tabs': 'Pestañas',
  'workbench.shortcuts.category.navigation': 'Navegación',
  'workbench.shortcuts.category.actions': 'Acciones',
  'workbench.shortcuts.allSurfacesTitle': 'Todas las superficies',
  'workbench.shortcuts.toggleDebugMode': 'Alternar el modo de depuración',
  'workbench.shortcuts.goToTab': 'Ir a la pestaña 1–9 (9 = la última)',
  'workbench.shortcuts.introPrefix': 'Pulsa',
  'workbench.shortcuts.introMiddle': 'en cualquier momento para saltar aquí. Los atajos usan',
  'workbench.shortcuts.introSuffix': 'como tecla modificadora.',
  'workbench.shortcuts.regionsCaption': 'Cuatro combinaciones colocan tu foco en una de las cuatro regiones del shell.',

  // ── Docs navigator plane: area names, group labels + section
  // titles/summaries from the workbench DOC_AREAS registry (raw-or-key DocSection
  // idiom). Section body corpus + diagrams are their own station. ────
  'workbench.docs.nav.area.openHeaders': 'Open Headers',
  'workbench.docs.nav.area.workbench': 'El editor del espacio de trabajo',
  'workbench.docs.nav.area.openHeaders.summary': 'Qué es el producto, cómo se compara y qué se ha publicado.',
  'workbench.docs.nav.area.httpRules.summary':
    'Reglas que cambian las solicitudes y respuestas de las páginas visitadas.',
  'workbench.docs.nav.area.variables.summary':
    'Valores que leen por igual las reglas, las solicitudes y los workflows.',
  'workbench.docs.nav.area.workbench.summary': 'La ventana en sí: sus pestañas, su estado, sus teclas.',
  'workbench.docs.nav.area.apiRequests.summary': 'Solicitudes que creas y envías tú, guardadas en colecciones.',
  'workbench.docs.nav.area.workflows.summary':
    'Solicitudes guardadas encadenadas en pasos, ejecutadas a mano o según una programación.',
  'workbench.docs.nav.group.concepts': 'Conceptos',
  'workbench.docs.nav.group.modifyRequests': 'Modificar solicitudes',
  'workbench.docs.nav.group.modifyResponses': 'Modificar respuestas',
  'workbench.docs.nav.group.runCode': 'Ejecutar código',
  'workbench.docs.nav.group.reference': 'Referencia',
  'workbench.docs.nav.paradigm.title': 'Qué hacemos (de forma diferente)',
  'workbench.docs.nav.paradigm.summary':
    'Una extensión de navegador que hace lo que antes exigía un proxy, un binario de escritorio o una cuenta ' +
    'en la nube.',
  'workbench.docs.nav.comparison.title': 'Cómo nos comparamos',
  'workbench.docs.nav.comparison.summary':
    'Cómo se sitúa Open Headers frente a las plataformas en la nube, los proxies de escritorio y las ' +
    'extensiones de solo encabezados.',
  'workbench.docs.nav.roadmap.title': 'Cada superficie, entregada',
  'workbench.docs.nav.roadmap.summary':
    'Los hitos entregados — espacios de trabajo Git, aplicación de escritorio, servidor MCP, servidor autoalojado, CLI, ' +
    'aplicación web, importadores.',
  'workbench.docs.nav.conditions.title': 'Condiciones',
  'workbench.docs.nav.conditions.summary':
    'Filtros de coincidencia AND que condicionan cada regla — dominios, patrones de URL, métodos, encabezados.',
  'workbench.docs.nav.actions.title': 'Acciones',
  'workbench.docs.nav.actions.summary':
    'La mitad «hacer» de una regla — modificar la solicitud, modificar la respuesta o ejecutar código. Se ' +
    'combina con las condiciones.',
  'workbench.docs.nav.apiRequestsOverview.title': 'Resumen',
  'workbench.docs.nav.apiRequestsOverview.summary':
    'Dónde se guardan las solicitudes, con qué se configura una y qué puede hacer.',
  'workbench.docs.nav.workflowsOverview.title': 'Resumen',
  'workbench.docs.nav.workflowsOverview.summary': 'Qué es un workflow, qué hace un paso y cómo se lee una ejecución.',
  'workbench.docs.nav.variables.title': 'Variables',
  'workbench.docs.nav.variables.summary':
    'Cinco ámbitos de variables — vault, entorno, colección, espacio de trabajo, live — y cómo se resuelven ' +
    'las referencias.',
  'workbench.docs.nav.requestTracking.title': 'Seguimiento de solicitudes',
  'workbench.docs.nav.requestTracking.summary':
    'Cómo las solicitudes coincidentes se observan, se registran y se muestran como insignias en el popup.',
  'workbench.docs.nav.execution.title': 'Cómo se ejecutan las reglas',
  'workbench.docs.nav.execution.summary':
    'Los dos motores (DNR y basado en scripts) que deciden dónde se aplica cada regla.',
  'workbench.docs.nav.multiTab.title': 'Comportamiento multipestaña',
  'workbench.docs.nav.multiTab.summary':
    'Qué se sincroniza entre las pestañas del espacio de trabajo (los datos) y qué queda por pestaña ' +
    '(disposición, borradores).',
  'workbench.docs.nav.systemStatus.title': 'Estado del sistema',
  'workbench.docs.nav.systemStatus.summary':
    'La píldora de semáforo — qué informa cada subsistema y qué significan el rojo / amarillo / verde.',
  'workbench.docs.nav.debugMode.title': 'Modo de depuración',
  'workbench.docs.nav.debugMode.summary':
    'Conectarse al protocolo de depuración del navegador — un alcance más profundo para las solicitudes, la ' +
    'inyección y el entorno de la pestaña.',
  'workbench.docs.nav.headerActions.title': 'Acciones de encabezado',
  'workbench.docs.nav.headerActions.summary':
    'Añadir, reemplazar, anexar, quitar o fusionar encabezados de solicitud y de respuesta.',
  'workbench.docs.nav.block.title': 'Bloquear',
  'workbench.docs.nav.block.summary': 'Cancelar las solicitudes coincidentes en la capa de red.',
  'workbench.docs.nav.redirect.title': 'Redirigir',
  'workbench.docs.nav.redirect.summary':
    'Enviar las solicitudes coincidentes a una URL distinta — estática o sustituida por regex.',
  'workbench.docs.nav.queryParam.title': 'Parámetros de consulta',
  'workbench.docs.nav.queryParam.summary':
    'Añadir, reemplazar o quitar parámetros de consulta de la URL antes de que la solicitud salga.',
  'workbench.docs.nav.requestBody.title': 'Cuerpo de la solicitud',
  'workbench.docs.nav.requestBody.summary':
    'Sustituir o transformar los cuerpos fetch / XHR salientes — estáticos, dinámicos o filtrados por GraphQL.',
  'workbench.docs.nav.response.title': 'Modificar la respuesta',
  'workbench.docs.nav.response.summary':
    'Simular o modificar respuestas API — cuerpo, estado y encabezados sintéticos o transformados.',
  'workbench.docs.nav.inject.title': 'Inyectar JS / CSS',
  'workbench.docs.nav.inject.summary':
    'Ejecutar JavaScript o CSS en el contexto de la página — antes de los scripts de la página o con el DOM ' +
    'ya listo.',
  'workbench.docs.nav.delay.title': 'Retraso',
  'workbench.docs.nav.delay.summary':
    'Añadir latencia artificial a las navegaciones y a los fetch / XHR iniciados por JS.',
  'workbench.docs.nav.resourceTypes.title': 'Tipos de recursos',
  'workbench.docs.nav.resourceTypes.summary':
    'Tabla de consulta de los valores ResourceType de Chrome — Page, Frame, Fetch/XHR, Script y el resto.',
  'workbench.docs.nav.keyboardShortcuts.title': 'Atajos de teclado',
  'workbench.docs.nav.keyboardShortcuts.summary':
    'Todos los atajos del workbench, agrupados por superficie — paneles, pestañas, navegación, acciones.',
  'workbench.docs.nav.limitations.title': 'Limitaciones',
  'workbench.docs.nav.limitations.summary':
    'Las sorpresas conocidas en un solo lugar — visibilidad en DevTools, alcance de los scripts, coincidencia ' +
    'de encabezados, Fusionar.',

  // ── Copy-as-snippet toasts (sidebar row menu + request editor ⋯) ────
  'workbench.copySnippet.copied': 'Copiado como {format}',
  'workbench.copySnippet.failed': 'No se pudo copiar',
  'workbench.copySnippet.failedDetail': 'No se pudo copiar: {message}',
  'workbench.copySnippet.copiedWithReferences':
    'Copiado como {format}: {references} escrito como referencia; el valor de un gestor de secretos nunca entra en un comando copiado.',

  // ── Report Issue dialog (Help menu, Settings › About) ───────────
  'workbench.support.title.bug': 'Informar de un problema',
  'workbench.support.title.feature': 'Solicitud de función',
  'workbench.support.kind.bug': 'Informe de error',
  'workbench.support.kind.feature': 'Solicitud de función',
  'workbench.support.field.title': 'Título',
  'workbench.support.field.steps': 'Pasos para reproducirlo',
  'workbench.support.field.steps.hint':
    'Los pasos para reproducir el problema de forma fiable, con el resultado real y el esperado.',
  'workbench.support.field.description': 'Descripción',
  'workbench.support.field.description.hint':
    'El flujo de trabajo que intenta conseguir y el comportamiento que le gustaría ver.',
  'workbench.support.field.markdownHint': 'Se admite Markdown; en GitHub podrá editar el issue y añadir capturas.',
  'workbench.support.facts.include': 'Incluir información del sistema',
  'workbench.support.facts.show': 'mostrar',
  'workbench.support.facts.hide': 'ocultar',
  'workbench.support.facts.unavailable':
    'La información del sistema no está disponible en este host; indique la versión y la plataforma en GitHub.',
  'workbench.support.logs.notice':
    'Los registros no se incluyen. Adjunte el paquete de diagnóstico al issue en GitHub si ayuda.',
  'workbench.support.logs.saveBundle': 'Descargar paquete de diagnóstico anonimizado…',
  'workbench.support.trimmed.rows':
    'Se omitieron algunas filas del sistema para que el enlace sea corto; el paquete de diagnóstico las contiene todas.',
  'workbench.support.trimmed.facts':
    'Se omitió la información del sistema para que el enlace sea corto; el paquete de diagnóstico la contiene.',
  'workbench.support.overBudget':
    'El texto es demasiado largo para un enlace prerrellenado. Acórtelo aquí y añada el resto en GitHub.',
  'workbench.support.preview': 'Previsualizar en GitHub',
} as const satisfies Catalog;
