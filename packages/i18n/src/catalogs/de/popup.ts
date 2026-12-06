/**
 * Popup namespace — German. Mirrors `catalogs/en/popup.ts` key for
 * key; see that file for the namespace rules and English boundary.
 * Extends the de register contract (`de/shared.ts`). Mints: rule fire
 * = auslösen / Auslösung (f.); matched request = getroffene Anfrage
 * (Treffer family; rules greifen); shadowed evidence chip = verdeckt
 * (shadow detection = Verdeckungserkennung); fallback evidence chip =
 * indirekt; silent chip = stumm; delivery chips: live raw / Cache /
 * raw sw; expand = aufklappen / collapse = zuklappen; side panel =
 * Seitenpanel (shared-components precedent); tour = Tour (f.); Delay
 * = Verzögerung (shared-conflicts precedent); Query Param =
 * Query-Parameter; Add Rule = Regel hinzufügen; ground truth =
 * Ground Truth raw (f.); overflow menu = Überlaufmenü; exclude
 * chip prefix = Exkl.; header-op quotes copy the de mints
 * (Überschreiben); browser-menu mocks quote the browsers' own de UI
 * (Chrome Entwicklertools, Safari Einstellungen/Entwickler).
 */

import { plural } from '../../runtime';
import type { Catalog } from '../../types';

export const popup = {
  // ── Header ─────────────────────────────────────────────────────────
  'popup.header.switchFailed': 'Ansicht konnte nicht gewechselt werden',
  'popup.header.switchToSidePanel': 'Zum Seitenpanel wechseln (bleibt beim Surfen geöffnet)',
  'popup.header.switchToPopup': 'Zum Popup-Modus wechseln (Klick in der Symbolleiste)',
  'popup.header.rulesResumed': 'Regelausführung fortgesetzt',
  'popup.header.rulesPaused': 'Regelausführung pausiert',
  'popup.header.resumeRules': 'Regelausführung fortsetzen',
  'popup.header.pauseRules': 'Alle Regeln pausieren (die Einstellungen einzelner Regeln bleiben erhalten)',
  'popup.header.openSettings': 'Einstellungen öffnen',
  'popup.header.notifications': 'Benachrichtigungen',
  'popup.header.openNotifications': 'Benachrichtigungen öffnen',
  'popup.header.activeWorkspace': 'Aktiver Arbeitsbereich: {name}',

  // ── Shared status vocabulary ───────────────────────────────────────
  'popup.status.active': 'Aktiv',
  'popup.status.paused': 'Pausiert',

  // ── Home ───────────────────────────────────────────────────────────
  'popup.home.openWorkspace': 'Arbeitsbereich öffnen',
  'popup.home.openWorkspaceHint': 'Wechselt zu seinem Tab, wenn er geöffnet ist',
  'popup.home.open': 'Öffnen',
  'popup.home.noRules': 'Noch keine Regeln',
  'popup.home.rulesOnTab': ({ rules, applying }, locale) =>
    `${plural(locale, Number(rules), { one: '{count} Regel', other: '{count} Regeln' })} · ${plural(locale, Number(applying), { one: '{count} greift auf diesem Tab', other: '{count} greifen auf diesem Tab' })}`,
  'popup.home.requestsFact': ({ requests, collections }, locale) =>
    `${plural(locale, Number(requests), { one: '{count} Anfrage', other: '{count} Anfragen' })} · ${plural(locale, Number(collections), { one: '{count} Sammlung', other: '{count} Sammlungen' })}`,
  'popup.home.workflowsFact': ({ count }, locale) =>
    plural(locale, Number(count), { one: '{count} Workflow', other: '{count} Workflows' }),
  'popup.home.noWorkflows': 'Noch keine Workflows',
  'popup.home.devtoolsFact': 'Jede Anfrage dieses Tabs, live',
  'popup.home.inspect': 'Diesen Tab untersuchen',
  'popup.home.inspectShort': 'Untersuchen',

  // ── Footer ─────────────────────────────────────────────────────────
  'popup.footer.tagline': 'Wie es sein sollte',
  'popup.footer.keyboardShortcuts': 'Tastenkürzel',
  'popup.footer.systemStatus': 'System',

  // ── Desktop watch privacy indicator ────────────────────────────────
  'popup.desktopWatch.label': 'Desktop sieht zu',
  'popup.desktopWatch.tooltip':
    'Die Desktop-App von Open Headers betrachtet diesen Browser gerade in ihrem Traffic-Panel. Klicke, um die ' +
    'Einstellungen zu öffnen — „Desktop-App darf diesen Browser einsehen“ ist der Aus-Schalter.',
  'popup.desktopWatch.aria': 'Die Desktop-App betrachtet diesen Browser — Einstellungen öffnen',

  // ── Condition vocabulary (rule condition field labels) ─────────────
  'popup.conditions.short.urlFilter': 'URL',
  'popup.conditions.short.urlRegex': 'Regex',
  'popup.conditions.short.requestDomains': 'Domain',
  'popup.conditions.short.excludeRequestDomains': 'Exkl. Domain',
  'popup.conditions.short.initiatorDomains': 'Von',
  'popup.conditions.short.excludeInitiatorDomains': 'Exkl. Von',
  'popup.conditions.short.requestMethods': 'Methode',
  'popup.conditions.short.excludeRequestMethods': 'Exkl. Methode',
  'popup.conditions.short.resourceTypes': 'Ressource',
  'popup.conditions.short.excludeResourceTypes': 'Exkl. Ressource',
  'popup.conditions.short.domainType': 'Domain-Typ',
  'popup.conditions.short.responseHeader': 'Antw.-Header',
  'popup.conditions.short.excludeResponseHeader': 'Exkl. Antw.-Header',

  // ── Add Rule palette ───────────────────────────────────────────────
  'popup.palette.blankRule': 'Leere Regel',
  'popup.palette.searchPlaceholder': 'Regeltypen und Vorlagen durchsuchen…',
  'popup.palette.noMatches': 'Keine Treffer für „{query}“',

  // ── Keyboard shortcuts overlay + registry descriptions ─────────────
  'popup.shortcuts.title': 'Tastenkürzel',
  'popup.shortcuts.press': 'drücke',
  'popup.shortcuts.or': 'oder',
  'popup.shortcuts.toClose': 'zum Schließen',
  'popup.shortcuts.groupNavigation': 'Navigation',
  'popup.shortcuts.groupActions': 'Aktionen',
  'popup.shortcuts.groupBrowser': 'Browser',
  'popup.shortcuts.groupTour': 'Tour',
  'popup.shortcuts.openExtension': 'Erweiterung öffnen',
  'popup.shortcuts.customize': 'Kürzel der Erweiterung anpassen ↗',
  'popup.shortcuts.toggleDebugMode': 'Debug-Modus umschalten',
  'popup.shortcuts.addRule': 'Neue Regel hinzufügen',
  'popup.shortcuts.openWorkspace': 'Arbeitsbereich öffnen',
  'popup.shortcuts.openSettings': 'Einstellungen öffnen',
  'popup.shortcuts.toggleSurface': 'Popup / Seitenpanel umschalten',
  'popup.shortcuts.toggleRulesPause': 'Alle Regeln pausieren / fortsetzen',
  'popup.shortcuts.cycleTheme': 'Design durchschalten',
  'popup.shortcuts.toggleCompactMode': 'Kompaktmodus',
  'popup.shortcuts.toggleShortcutsHelp': 'Dieses Panel',
  'popup.shortcuts.openTourGuide': 'Tour öffnen',

  // ── Onboarding tour ────────────────────────────────────────────────
  'popup.tour.stepIndicator': 'Schritt {current} von {total}',
  'popup.tour.previous': 'Zurück',
  'popup.tour.next': 'Weiter',
  'popup.tour.finish': 'Fertig',
  'popup.tour.welcomeTitle': 'Willkommen bei Open Headers',
  'popup.tour.welcomeSubtitle': 'HTTP-Verkehr in Echtzeit abfangen und verändern.',
  'popup.tour.modify': 'Verändern',
  'popup.tour.modifyDesc': 'Header, Cookies, Auth-Tokens, CORS, Payloads',
  'popup.tour.route': 'Umleiten',
  'popup.tour.routeDesc': 'Anfragen umleiten, Tracker blockieren, URLs umschreiben',
  'popup.tour.debug': 'Debuggen',
  'popup.tour.debugDesc': 'Live-Anfragen inspizieren, Skripte injizieren, Antworten überschreiben',
  'popup.tour.migrateSwitching': 'Du kommst von',
  'popup.tour.migrateOr': 'oder',
  'popup.tour.migrateButton': 'Von einem anderen Tool migrieren',
  'popup.tour.workspaceTitle': 'Dein Arbeitsbereich',
  'popup.tour.workspaceSubtitle': 'Der vollständige Editor — öffnet sich in einem eigenen Tab.',
  'popup.tour.workspaceRequests': 'API-Client',
  'popup.tour.workspaceRequestsHint': '— API-Anfragen erstellen, senden und speichern',
  'popup.tour.workspaceWorkflows': 'Workflows',
  'popup.tour.workspaceWorkflowsHint': '— Anfragen zu automatisierten Läufen verketten',
  'popup.tour.workspaceEnvs': 'Umgebungen und Variablen',
  'popup.tour.workspaceEnvsHint': '— plus Importe, Regeln und Team-Sync',
  'popup.tour.devtoolsTitle': 'Netzwerk in den DevTools debuggen',
  'popup.tour.devtoolsTitleSafari': 'Netzwerk in den Web-Informationen debuggen',
  'popup.tour.findThePrefixSafari': 'Finde den Tab',
  'popup.tour.findTheSuffixSafari': 'in den Web-Informationen:',
  'popup.tour.findThePrefix': 'Finde den Tab',
  'popup.tour.findTheSuffix': 'in den DevTools:',
  'popup.tour.devtoolsHint': 'Klicke jederzeit auf diesen Button für die Einrichtung.',
  'popup.tour.shortcutsTitle': 'Alle Tastenkürzel',
  'popup.tour.shortcutsSubtitle': 'Das Popup ist vollständig per Tastatur bedienbar.',
  'popup.tour.pressLabel': 'Drücke',
  'popup.tour.shortcutsHint': 'jederzeit, um jedes Kürzel zu sehen',
  'popup.tour.debugModeTitle': 'Debug-Modus',
  'popup.tour.debugModeSubtitle': 'Volle Kontrolle über den Live-Browserverkehr.',
  'popup.tour.debugModeReqRes': 'Anfragen und Antworten',
  'popup.tour.debugModeReqResHint': '— Header, Bodys und Statuscodes live umschreiben',
  'popup.tour.debugModeStreams': 'WebSockets und SSE',
  'popup.tour.debugModeStreamsHint': '— gestreamte Nachrichten inspizieren und bearbeiten',
  'popup.tour.debugModeScripts': 'Skripte und Speicher',
  'popup.tour.debugModeScriptsHint': '— Skripte injizieren, Cookies und Speicher inspizieren',
  'popup.tour.statusTitle': 'Systemstatus',
  'popup.tour.statusSubtitle':
    'Klicke auf den Punkt für eine Zustandsübersicht über Sync, Regeln, Anfragen, Berechtigungen, Secrets und Live.',
  'popup.tour.statusGreen': 'Grün',
  'popup.tour.statusGreenDesc': '— alles in Ordnung',
  'popup.tour.statusYellow': 'Gelb',
  'popup.tour.statusYellowDesc': '— ein Subsystem meldet eine Warnung',
  'popup.tour.statusRed': 'Rot',
  'popup.tour.statusRedDesc': '— ein Subsystem ist ausgefallen',
  'popup.tour.growTitle': 'Hilf uns zu wachsen',
  'popup.tour.growSubtitle': 'Hilf uns zu wachsen und mehr Entwickler zu erreichen.',
  'popup.tour.starGithub': 'Gib uns einen Stern auf GitHub',
  'popup.tour.recommend': 'Empfiehl uns deinen Freunden und Kollegen',
  'popup.tour.growHint': 'Das alles findest du jederzeit unter der Glocke.',

  // ── DevTools feature bullets (tour step 4 + Debug Network panel) ───
  'popup.devtools.featureModify': 'Header, Anfragen und Antworten verändern',
  'popup.devtools.featureTabs': 'Anfrage-Metadaten-Panels mit mehreren Tabs',
  'popup.devtools.featureSearch': 'Erweiterte Suche und Filter',
  'popup.devtools.featureDock': 'Seitenpanels per Drag & Drop',
  'popup.devtools.addOverride': '+ Hinzufügen/Überschreiben',

  // ── Debug Network panel ────────────────────────────────────────────
  'popup.debug.title': 'Netzwerk-Debugging',
  'popup.debug.step1': 'Öffne die DevTools des Browsers',
  'popup.debug.step1Safari': 'Öffne die Web-Informationen',
  'popup.debug.notSafari': 'Nicht die Startseite oder ein leerer Tab (Erweiterungen sind dort blockiert).',
  'popup.debug.menuGlyphAriaSafari': 'Menü Entwickler → Web-Informationen einblenden öffnen',
  'popup.debug.tabGlyphAriaSafari':
    'Angedockte Web-Informationen mit ausgewähltem Tab „Open Headers“ — Seitenleisten, Netzwerkliste und geteilte Panels mit mehreren Tabs',
  'popup.debug.menuGlyphDevelop': 'Entwickler',
  'popup.debug.menuGlyphShowWebInspector': 'Web-Informationen einblenden',
  'popup.devtools.featureModifySafari': 'Anfrage-Header verändern',
  'popup.debug.step1a': 'Auf einer normalen Seite, z. B.',
  'popup.debug.notPrefix': 'Nicht',
  'popup.debug.notSuffix': 'oder ein neuer Tab (Erweiterungen sind dort blockiert).',
  'popup.debug.onPlatform': 'auf {platform}',
  'popup.debug.menuHintSafari':
    'Aktiviere zuerst Entwickler — Safari → Einstellungen → Erweitert → „Funktionen für Webentwickler anzeigen“.',
  'popup.debug.clickThePrefix': 'Klicke auf den Tab',
  'popup.debug.clickTheSuffix': '',
  'popup.debug.overflowPrefix': 'Letzter Tab — versteckt sich womöglich im',
  'popup.debug.overflowSuffix': 'Überlaufmenü.',
  'popup.debug.step3': 'Lade dein Debugging auf',
  'popup.debug.menuGlyphAria': 'Menü Ansicht → Entwickler → Entwicklertools öffnen',
  'popup.debug.tabGlyphAria':
    'Angedockte DevTools mit ausgewähltem Tab „Open Headers“ — Seitenleisten, Netzwerkliste und geteilte Panels mit mehreren Tabs',
  // Menu-glyph mock labels — the browser's own menu rows, which the
  // browser localizes, so the mock localizes with them.
  'popup.debug.menuGlyphDeveloper': 'Entwickler',
  'popup.debug.menuGlyphDeveloperTools': 'Entwicklertools',
} as const satisfies Catalog;
