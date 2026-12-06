/**
 * Popup namespace — Romanian. Mirrors `catalogs/en/popup.ts` key for
 * key; see that file for the namespace rules and English boundary.
 * Extends the ro register contract (`ro/shared.ts`). Mints: cerere
 * potrivită = matched request; declanșare = fire ({count} declanșări /
 * de declanșări); evidence chips umbrită = shadowed (detectarea
 * umbririi = shadow detection) / confirmată = confirmed / indirectă =
 * fallback / silențioasă = silent / potrivită = matched — short
 * feminine forms agreeing with cerere; delivery chips: live raw / cache
 * / sw raw; Livrare = delivery (column); Dovadă = evidence (column);
 * tur ghidat = tour guide; insignă = badge; arbitraj = arbitration;
 * domeniu asociat = related domain; Desktop = the Desktop tag (raw as
 * the ledger's aplicația desktop); Regulă goală = blank rule (carried);
 * meniul suplimentar = overflow menu; the exclude chip prefix = Excl.;
 * Inițiator = initiator (condition label); modul Depanare = Debug mode
 * (carried); în timp real = live traffic prose (Live stays the raw
 * product noun); Panou lateral = side panel (carried); ciornă = draft.
 * Count lines with a verb that would need to agree take a colon frame
 * (declanșate: {count}; Potrivite: 3 din 5 reguli). Rule-type option
 * labels translate (product vocabulary); resource-type parity labels
 * stay literal in the components. Chip sandwiches keep a structural `—`
 * after a label chip (the hint fragments); the `[chip] tab` sandwiches
 * read the chip as an apposition (fila [OH] / fila „Open Headers”) with
 * an EMPTY suffix (the de precedent). Browser-menu mocks quote the
 * browsers' own ro UI (Chrome Vizualizare → Dezvoltator → Instrumente
 * pentru dezvoltatori, Safari Configurări → Avansate → Afișează
 * funcționalitățile pentru dezvoltatorii web); the status-popover
 * subsystem names (Sync, Rules, …) ride verbatim raw. The desktop-watch
 * tooltip quotes the settings row „Permiteți aplicației desktop să vadă
 * acest browser” and the desktop panel „Trafic” — the ro settings file
 * and panel-network quote THESE values verbatim when they land.
 */

import { plural } from '../../runtime';
import type { Catalog } from '../../types';

export const popup = {
  // ── Header ─────────────────────────────────────────────────────────
  'popup.header.switchFailed': 'Vizualizarea nu a putut fi comutată',
  'popup.header.switchToSidePanel': 'Comutare la panoul lateral (rămâne deschis în timp ce navigați)',
  'popup.header.switchToPopup': 'Comutare la modul fereastră popup (clic în bara de instrumente)',
  'popup.header.rulesResumed': 'Executarea regulilor a fost reluată',
  'popup.header.rulesPaused': 'Executarea regulilor a fost pusă în pauză',
  'popup.header.resumeRules': 'Reluare executare reguli',
  'popup.header.pauseRules': 'Pauză pentru toate regulile (setările individuale ale regulilor se păstrează)',
  'popup.header.openSettings': 'Deschidere setări',
  'popup.header.notifications': 'Notificări',
  'popup.header.openNotifications': 'Deschidere notificări',
  'popup.header.activeWorkspace': 'Spațiu de lucru activ: {name}',

  // ── Shared status vocabulary ───────────────────────────────────────
  'popup.status.active': 'Activ',
  'popup.status.paused': 'În pauză',

  // ── Home ───────────────────────────────────────────────────────────
  'popup.home.openWorkspace': 'Deschidere spațiu de lucru',
  'popup.home.openWorkspaceHint': 'Comută la fila sa dacă este deja deschis',
  'popup.home.open': 'Deschidere',
  'popup.home.noRules': 'Nicio regulă încă',
  'popup.home.rulesOnTab': ({ rules, applying }, locale) =>
    `${plural(locale, Number(rules), { one: '{count} regulă', few: '{count} reguli', other: '{count} de reguli' })} · ${plural(locale, Number(applying), { one: '{count} se aplică acestei file', few: '{count} se aplică acestei file', other: '{count} se aplică acestei file' })}`,
  'popup.home.requestsFact': ({ requests, collections }, locale) =>
    `${plural(locale, Number(requests), { one: '{count} cerere', few: '{count} cereri', other: '{count} de cereri' })} · ${plural(locale, Number(collections), { one: '{count} colecție', few: '{count} colecții', other: '{count} de colecții' })}`,
  'popup.home.workflowsFact': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} flux de lucru',
      few: '{count} fluxuri de lucru',
      other: '{count} de fluxuri de lucru',
    }),
  'popup.home.noWorkflows': 'Niciun flux de lucru încă',
  'popup.home.devtoolsFact': 'Fiecare cerere a acestei file, în timp real',
  'popup.home.inspect': 'Inspectați această filă',
  'popup.home.inspectShort': 'Inspectați',

  // ── Footer ─────────────────────────────────────────────────────────
  'popup.footer.tagline': 'Așa cum ar trebui să fie',
  'popup.footer.keyboardShortcuts': 'Scurtături de tastatură',
  'popup.footer.systemStatus': 'Sistem',

  // ── Desktop watch privacy indicator ────────────────────────────────
  'popup.desktopWatch.label': 'Vizualizare de pe desktop',
  'popup.desktopWatch.tooltip':
    'Aplicația desktop Open Headers vizualizează în acest moment acest browser în panoul său „Trafic”. Apăsați pentru a deschide Setările — „Permiteți aplicației desktop să vadă acest browser” este comutatorul de oprire.',
  'popup.desktopWatch.aria': 'Aplicația desktop vizualizează acest browser — deschidere setări',

  // ── Condition vocabulary (rule condition field labels) ─────────────
  'popup.conditions.short.urlFilter': 'URL',
  'popup.conditions.short.urlRegex': 'Regex',
  'popup.conditions.short.requestDomains': 'Domeniu',
  'popup.conditions.short.excludeRequestDomains': 'Excl. domeniu',
  'popup.conditions.short.initiatorDomains': 'De la',
  'popup.conditions.short.excludeInitiatorDomains': 'Excl. de la',
  'popup.conditions.short.requestMethods': 'Metodă',
  'popup.conditions.short.excludeRequestMethods': 'Excl. metodă',
  'popup.conditions.short.resourceTypes': 'Resursă',
  'popup.conditions.short.excludeResourceTypes': 'Excl. resursă',
  'popup.conditions.short.domainType': 'Tip domeniu',
  'popup.conditions.short.responseHeader': 'Antet răsp.',
  'popup.conditions.short.excludeResponseHeader': 'Excl. antet răsp.',

  // ── Add Rule palette ───────────────────────────────────────────────
  'popup.palette.blankRule': 'Regulă goală',
  'popup.palette.searchPlaceholder': 'Căutați tipuri de reguli și șabloane…',
  'popup.palette.noMatches': 'Nicio potrivire pentru „{query}”',

  // ── Keyboard shortcuts overlay + registry descriptions ─────────────
  'popup.shortcuts.title': 'Scurtături de tastatură',
  'popup.shortcuts.press': 'apăsați',
  'popup.shortcuts.or': 'sau',
  'popup.shortcuts.toClose': 'pentru închidere',
  'popup.shortcuts.groupNavigation': 'Navigare',
  'popup.shortcuts.groupActions': 'Acțiuni',
  'popup.shortcuts.groupBrowser': 'Browser',
  'popup.shortcuts.groupTour': 'Tur ghidat',
  'popup.shortcuts.openExtension': 'Deschidere extensie',
  'popup.shortcuts.customize': 'Personalizare scurtătură extensie ↗',
  'popup.shortcuts.toggleDebugMode': 'Comutare mod Depanare',
  'popup.shortcuts.addRule': 'Adăugare regulă nouă',
  'popup.shortcuts.openWorkspace': 'Deschidere spațiu de lucru',
  'popup.shortcuts.openSettings': 'Deschidere setări',
  'popup.shortcuts.toggleSurface': 'Comutare fereastră popup / panou lateral',
  'popup.shortcuts.toggleRulesPause': 'Pauză / reluare toate regulile',
  'popup.shortcuts.cycleTheme': 'Schimbare temă',
  'popup.shortcuts.toggleCompactMode': 'Mod compact',
  'popup.shortcuts.toggleShortcutsHelp': 'Acest panou',
  'popup.shortcuts.openTourGuide': 'Deschidere tur ghidat',

  // ── Onboarding tour ────────────────────────────────────────────────
  'popup.tour.stepIndicator': 'Pasul {current} din {total}',
  'popup.tour.previous': 'Înapoi',
  'popup.tour.next': 'Înainte',
  'popup.tour.finish': 'Finalizare',
  'popup.tour.welcomeTitle': 'Bun venit la Open Headers',
  'popup.tour.welcomeSubtitle': 'Interceptați și modificați traficul HTTP în timp real.',
  'popup.tour.modify': 'Modificați',
  'popup.tour.modifyDesc': 'Antete, cookie-uri, tokenuri de autentificare, CORS, conținut util',
  'popup.tour.route': 'Direcționați',
  'popup.tour.routeDesc': 'Redirecționați cereri, blocați trackere, rescrieți adrese URL',
  'popup.tour.debug': 'Depanați',
  'popup.tour.debugDesc': 'Inspectați cereri în timp real, injectați scripturi, suprascrieți răspunsuri',
  'popup.tour.migrateSwitching': 'Treceți de la',
  'popup.tour.migrateOr': 'sau',
  'popup.tour.migrateButton': 'Migrare de la alt instrument',
  'popup.tour.workspaceTitle': 'Spațiul dvs. de lucru',
  'popup.tour.workspaceSubtitle': 'Editorul complet — se deschide în propria filă.',
  'popup.tour.workspaceRequests': 'Client API',
  'popup.tour.workspaceRequestsHint': '— creați, trimiteți și salvați cereri API',
  'popup.tour.workspaceWorkflows': 'Fluxuri de lucru',
  'popup.tour.workspaceWorkflowsHint': '— înlănțuiți cereri în rulări automate',
  'popup.tour.workspaceEnvs': 'Medii și variabile',
  'popup.tour.workspaceEnvsHint': '— plus importuri, reguli și sincronizare în echipă',
  'popup.tour.devtoolsTitle': 'Depanare rețea în DevTools',
  'popup.tour.devtoolsTitleSafari': 'Depanare rețea în inspectorul web',
  'popup.tour.findThePrefixSafari': 'Găsiți fila',
  'popup.tour.findTheSuffixSafari': 'în inspectorul web:',
  'popup.tour.findThePrefix': 'Găsiți fila',
  'popup.tour.findTheSuffix': 'în DevTools:',
  'popup.tour.devtoolsHint': 'Apăsați acest buton oricând pentru instrucțiuni de configurare.',
  'popup.tour.shortcutsTitle': 'Toate scurtăturile de tastatură',
  'popup.tour.shortcutsSubtitle': 'Fereastra popup poate fi navigată complet de la tastatură.',
  'popup.tour.pressLabel': 'Apăsați',
  'popup.tour.shortcutsHint': 'oricând pentru a vedea toate scurtăturile',
  'popup.tour.debugModeTitle': 'Modul Depanare',
  'popup.tour.debugModeSubtitle': 'Control complet asupra traficului browserului în timp real.',
  'popup.tour.debugModeReqRes': 'Cereri și răspunsuri',
  'popup.tour.debugModeReqResHint': '— rescrieți antete, corpuri și coduri de stare în timp real',
  'popup.tour.debugModeStreams': 'WebSocket și SSE',
  'popup.tour.debugModeStreamsHint': '— inspectați și editați mesajele transmise în flux',
  'popup.tour.debugModeScripts': 'Scripturi și stocare',
  'popup.tour.debugModeScriptsHint': '— injectați scripturi, inspectați cookie-uri și stocarea',
  'popup.tour.statusTitle': 'Starea sistemului',
  'popup.tour.statusSubtitle':
    'Apăsați punctul pentru o defalcare a stării subsistemelor Sync, Rules, Requests, Permissions, Secrets și Live.',
  'popup.tour.statusGreen': 'Verde',
  'popup.tour.statusGreenDesc': '— totul funcționează',
  'popup.tour.statusYellow': 'Galben',
  'popup.tour.statusYellowDesc': '— un subsistem raportează un avertisment',
  'popup.tour.statusRed': 'Roșu',
  'popup.tour.statusRedDesc': '— un subsistem a eșuat',
  'popup.tour.growTitle': 'Ajutați-ne să creștem',
  'popup.tour.growSubtitle': 'Ajutați-ne să creștem și să ajungem la mai mulți dezvoltatori.',
  'popup.tour.starGithub': 'Dați-ne o stea pe GitHub',
  'popup.tour.recommend': 'Recomandați-ne prietenilor și colegilor',
  'popup.tour.growHint': 'Le găsiți oricând sub clopoțel.',

  // ── DevTools feature bullets (tour step 4 + Debug Network panel) ───
  'popup.devtools.featureModify': 'Modificare antete, cereri și răspunsuri',
  'popup.devtools.featureTabs': 'Panouri de metadate ale cererii cu file multiple',
  'popup.devtools.featureSearch': 'Căutare și filtrare avansată',
  'popup.devtools.featureDock': 'Panouri laterale cu tragere și plasare',
  'popup.devtools.addOverride': '+ Adăugare/Suprascriere',

  // ── Debug Network panel ────────────────────────────────────────────
  'popup.debug.title': 'Depanare rețea',
  'popup.debug.step1': 'Deschideți DevTools în browser',
  'popup.debug.step1Safari': 'Deschideți inspectorul web',
  'popup.debug.notSafari': 'Nu pe pagina de start sau într-o filă goală (extensiile sunt blocate acolo).',
  'popup.debug.menuGlyphAriaSafari': 'Deschideți meniul Dezvoltare → Afișează inspectorul web',
  'popup.debug.tabGlyphAriaSafari':
    'Inspectorul web andocat cu fila Open Headers selectată — bare laterale, listă de rețea și panouri divizate cu file multiple',
  'popup.debug.menuGlyphDevelop': 'Dezvoltare',
  'popup.debug.menuGlyphShowWebInspector': 'Afișează inspectorul web',
  'popup.devtools.featureModifySafari': 'Modificare antete de cerere',
  'popup.debug.step1a': 'Pe o pagină obișnuită, de ex.',
  'popup.debug.notPrefix': 'Nu pe',
  'popup.debug.notSuffix': 'sau într-o filă nouă (extensiile sunt blocate acolo).',
  'popup.debug.onPlatform': 'pe {platform}',
  'popup.debug.menuHintSafari':
    'Activați mai întâi meniul Dezvoltare — Safari → Configurări → Avansate → „Afișează funcționalitățile pentru dezvoltatorii web”.',
  'popup.debug.clickThePrefix': 'Apăsați fila',
  'popup.debug.clickTheSuffix': '',
  'popup.debug.overflowPrefix': 'Ultima filă — se poate ascunde în spatele butonului',
  'popup.debug.overflowSuffix': 'din meniul suplimentar.',
  'popup.debug.step3': 'Supraalimentați-vă depanarea',
  'popup.debug.menuGlyphAria': 'Deschideți meniul Vizualizare → Dezvoltator → Instrumente pentru dezvoltatori',
  'popup.debug.tabGlyphAria':
    'DevTools andocat cu fila Open Headers selectată — bare laterale, listă de rețea și panouri divizate cu file multiple',
  // Menu-glyph mock labels — the browser's own menu rows, which the
  // browser localizes, so the mock localizes with them.
  'popup.debug.menuGlyphDeveloper': 'Dezvoltator',
  'popup.debug.menuGlyphDeveloperTools': 'Instrumente pentru dezvoltatori',
} as const satisfies Catalog;
