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
  'popup.home.devtoolsInBrowserFact': 'Reguli și cereri, în DevTools din browser',
  'popup.home.inspect': 'Inspectați această filă',
  'popup.home.inspectUnavailable': 'Această pagină nu poate fi inspectată.',
  'popup.home.inspectAsk.body':
    'Cu modul Depanare activ, fereastra afișează și corpurile răspunsurilor și consola, iar browserul afișează ' +
    'acest banner pe fiecare filă.',
  'popup.home.inspectAsk.turnOn': 'Activați și inspectați',
  'popup.home.inspectAsk.without': 'Inspectați fără el',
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
  'popup.tour.migrateOr': 'sau',
  'popup.tour.migrateButton': 'Migrare de la alt instrument',
  'popup.tour.lead': 'Două lucruri pentru care oamenii rămân.',
  'popup.tour.leadTime': 'Treizeci de secunde pentru fiecare.',
  'popup.tour.interceptorSays': 'Schimbați ce trimite și ce primește browserul dvs.',
  'popup.tour.requestsSays': 'Construiți și trimiteți propriile cereri.',
  'popup.tour.interceptorText':
    'Regulile schimbă ce trimite și ce primește o pagină. Panoul DevTools listează fiecare cerere a filei și le marchează pe cele schimbate de o regulă.',
  'popup.tour.requestsText':
    'Construiți și trimiteți propriile cereri, salvate în colecții. Fluxurile de lucru le leagă în pași și le rulează manual sau după un program.',
  'popup.tour.pageYouAreOn': 'pagina pe care vă aflați',
  'popup.tour.ruleName': 'Adăugare antet · Authorization',
  'popup.tour.ruleEffect': 'Fiecare cerere trimisă de această pagină îl poartă acum',
  'popup.tour.panelLive': 'această filă, în direct',
  'popup.tour.everyHour': 'La fiecare oră',
  'popup.tour.stepLogin': 'Autentificare',
  'popup.tour.stepProfile': 'Obținere profil',
  'popup.tour.stepOrders': 'Verificare comenzi',
  'popup.tour.tryRuleHere': 'Încercați: regulă nouă pentru acest site',
  'popup.tour.tryRule': 'Încercați: regulă nouă',
  'popup.tour.tryRequest': 'Încercați: cerere nouă',
  'popup.tour.workspaceTitle': 'Totul se află în spațiul de lucru',
  'popup.tour.workspaceText':
    'O filă proprie, cu totul în ea. Acest buton o deschide — sau comută la ea dacă este deja deschisă.',
  'popup.tour.alsoThere': 'Tot acolo',

  // ── DevTools feature bullets (Debug Network panel) ───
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
