/**
 * Popup namespace — French. Mirrors `catalogs/en/popup.ts` key for
 * key; see that file for the namespace rules and English boundary.
 */

import { plural } from '../../runtime';
import type { Catalog } from '../../types';

export const popup = {
  // ── Header ─────────────────────────────────────────────────────────
  'popup.header.switchFailed': 'Impossible de changer de vue',
  'popup.header.switchToSidePanel': 'Passer en panneau latéral (reste ouvert pendant la navigation)',
  'popup.header.switchToPopup': "Passer en mode popup (clic sur la barre d'outils)",
  'popup.header.rulesResumed': 'Exécution des règles reprise',
  'popup.header.rulesPaused': 'Exécution des règles suspendue',
  'popup.header.resumeRules': "Reprendre l'exécution des règles",
  'popup.header.pauseRules': 'Suspendre toutes les règles (préserve les réglages individuels)',
  'popup.header.openSettings': 'Ouvrir les paramètres',
  'popup.header.notifications': 'Notifications',
  'popup.header.openNotifications': 'Ouvrir les notifications',
  'popup.header.activeWorkspace': 'Espace de travail actif : {name}',

  // ── Shared status vocabulary ───────────────────────────────────────
  'popup.status.active': 'Actif',
  'popup.status.paused': 'Suspendu',

  // ── Home ───────────────────────────────────────────────────────────
  'popup.home.openWorkspace': "Ouvrir l'espace de travail",
  'popup.home.openWorkspaceHint': "Bascule vers son onglet s'il est déjà ouvert",
  'popup.home.open': 'Ouvrir',
  'popup.home.noRules': "Aucune règle pour l'instant",
  'popup.home.rulesOnTab': ({ rules, applying }, locale) =>
    `${plural(locale, Number(rules), { one: '{count} règle', many: '{count} règles', other: '{count} règles' })} · ${plural(locale, Number(applying), { one: "{count} s'applique à cet onglet", many: "{count} s'appliquent à cet onglet", other: "{count} s'appliquent à cet onglet" })}`,
  'popup.home.requestsFact': ({ requests, collections }, locale) =>
    `${plural(locale, Number(requests), { one: '{count} requête', many: '{count} requêtes', other: '{count} requêtes' })} · ${plural(locale, Number(collections), { one: '{count} collection', many: '{count} collections', other: '{count} collections' })}`,
  'popup.home.workflowsFact': ({ count }, locale) =>
    plural(locale, Number(count), { one: '{count} workflow', many: '{count} workflows', other: '{count} workflows' }),
  'popup.home.noWorkflows': 'Aucun workflow pour le moment',
  'popup.home.devtoolsFact': 'Chaque requête de cet onglet, en direct',
  'popup.home.devtoolsInBrowserFact': 'Règles et requêtes, dans les DevTools du navigateur',
  'popup.home.inspect': 'Inspecter cet onglet',
  'popup.home.inspectUnavailable': 'Cette page ne peut pas être inspectée.',
  'popup.home.inspectAsk.body':
    'Avec le mode débogage actif, la fenêtre affiche aussi les corps de réponse et la console, et le navigateur ' +
    'affiche ce bandeau sur tous les onglets.',
  'popup.home.inspectAsk.turnOn': 'Activer et inspecter',
  'popup.home.inspectAsk.without': 'Inspecter sans',
  'popup.home.inspectShort': 'Inspecter',

  // ── Footer ─────────────────────────────────────────────────────────
  'popup.footer.tagline': 'Comme il se doit',
  'popup.footer.keyboardShortcuts': 'Raccourcis clavier',
  'popup.footer.systemStatus': 'Système',

  // ── Desktop watch privacy indicator ────────────────────────────────
  'popup.desktopWatch.label': 'Bureau en observation',
  'popup.desktopWatch.tooltip':
    "L'application de bureau Open Headers observe actuellement ce navigateur dans son panneau Trafic. Cliquez pour " +
    "ouvrir les paramètres — « Laisser l'application de bureau voir ce navigateur » est l'interrupteur.",
  'popup.desktopWatch.aria': "L'application de bureau observe ce navigateur — ouvrir les paramètres",

  // ── Condition vocabulary (rule condition field labels) ─────────────
  'popup.conditions.short.urlFilter': 'URL',
  'popup.conditions.short.urlRegex': 'Regex',
  'popup.conditions.short.requestDomains': 'Domaine',
  'popup.conditions.short.excludeRequestDomains': 'Excl domaine',
  'popup.conditions.short.initiatorDomains': 'Origine',
  'popup.conditions.short.excludeInitiatorDomains': 'Excl origine',
  'popup.conditions.short.requestMethods': 'Méthode',
  'popup.conditions.short.excludeRequestMethods': 'Excl méthode',
  'popup.conditions.short.resourceTypes': 'Ressource',
  'popup.conditions.short.excludeResourceTypes': 'Excl ressource',
  'popup.conditions.short.domainType': 'Type de domaine',
  'popup.conditions.short.responseHeader': 'En-tête rép.',
  'popup.conditions.short.excludeResponseHeader': 'Excl en-tête rép.',

  // ── Add Rule palette ───────────────────────────────────────────────
  'popup.palette.blankRule': 'Règle vierge',
  'popup.palette.searchPlaceholder': 'Rechercher types de règles et modèles…',
  'popup.palette.noMatches': 'Aucun résultat pour « {query} »',

  // ── Keyboard shortcuts overlay + registry descriptions ─────────────
  'popup.shortcuts.title': 'Raccourcis clavier',
  'popup.shortcuts.press': 'appuyez sur',
  'popup.shortcuts.or': 'ou',
  'popup.shortcuts.toClose': 'pour fermer',
  'popup.shortcuts.groupNavigation': 'Navigation',
  'popup.shortcuts.groupActions': 'Actions',
  'popup.shortcuts.groupBrowser': 'Navigateur',
  'popup.shortcuts.groupTour': 'Visite guidée',
  'popup.shortcuts.openExtension': "Ouvrir l'extension",
  'popup.shortcuts.customize': "Personnaliser le raccourci de l'extension ↗",
  'popup.shortcuts.toggleDebugMode': 'Basculer le mode débogage',
  'popup.shortcuts.addRule': 'Ajouter une règle',
  'popup.shortcuts.openWorkspace': "Ouvrir l'espace de travail",
  'popup.shortcuts.openSettings': 'Ouvrir les paramètres',
  'popup.shortcuts.toggleSurface': 'Basculer popup / panneau latéral',
  'popup.shortcuts.toggleRulesPause': 'Suspendre / reprendre toutes les règles',
  'popup.shortcuts.cycleTheme': 'Changer de thème',
  'popup.shortcuts.toggleCompactMode': 'Mode compact',
  'popup.shortcuts.toggleShortcutsHelp': 'Ce panneau',
  'popup.shortcuts.openTourGuide': 'Ouvrir la visite guidée',

  // ── Onboarding tour ────────────────────────────────────────────────
  'popup.tour.stepIndicator': 'Étape {current} sur {total}',
  'popup.tour.previous': 'Précédent',
  'popup.tour.next': 'Suivant',
  'popup.tour.finish': 'Terminer',
  'popup.tour.welcomeTitle': 'Bienvenue dans Open Headers',
  'popup.tour.migrateOr': 'ou',
  'popup.tour.migrateButton': 'Migrer depuis un autre outil',
  'popup.tour.lead': 'Deux choses pour lesquelles on reste.',
  'popup.tour.leadTime': 'Trente secondes pour chacune.',
  'popup.tour.interceptorSays': 'Modifiez ce que votre navigateur envoie et reçoit.',
  'popup.tour.requestsSays': 'Créez et envoyez vos propres requêtes.',
  'popup.tour.interceptorText':
    "Les règles modifient ce qu'une page envoie et reçoit. Le panneau DevTools liste chaque requête de l'onglet et marque celles qu'une règle a modifiées.",
  'popup.tour.requestsText':
    'Créez et envoyez vos propres requêtes, enregistrées dans des collections. Les workflows les enchaînent en étapes et les exécutent à la main ou selon une planification.',
  'popup.tour.pageYouAreOn': 'la page où vous êtes',
  'popup.tour.ruleName': 'Ajouter un en-tête · Authorization',
  'popup.tour.ruleEffect': 'Chaque requête envoyée par cette page le porte désormais',
  'popup.tour.panelLive': 'cet onglet, en direct',
  'popup.tour.everyHour': 'Toutes les heures',
  'popup.tour.stepLogin': 'Connexion',
  'popup.tour.stepProfile': 'Obtenir le profil',
  'popup.tour.stepOrders': 'Vérifier les commandes',
  'popup.tour.tryRuleHere': 'Essayer : nouvelle règle pour ce site',
  'popup.tour.tryRule': 'Essayer : nouvelle règle',
  'popup.tour.tryRequest': 'Essayer : nouvelle requête',
  'popup.tour.workspaceTitle': "Tout se trouve dans l'espace de travail",
  'popup.tour.workspaceText':
    "Un onglet à part, avec tout dedans. Ce bouton l'ouvre — ou bascule vers lui s'il est déjà ouvert.",
  'popup.tour.alsoThere': 'Aussi sur place',

  // ── DevTools feature bullets (Debug Network panel) ───
  'popup.devtools.featureModify': 'Modifiez en-têtes, requêtes et réponses',
  'popup.devtools.featureTabs': 'Panneaux de métadonnées de requête multi-onglets',
  'popup.devtools.featureSearch': 'Recherche et filtres avancés',
  'popup.devtools.featureDock': 'Panneaux latéraux à glisser-déposer',
  'popup.devtools.addOverride': '+ Ajouter/Remplacer',

  // ── Debug Network panel ────────────────────────────────────────────
  'popup.debug.title': 'Débogage réseau',
  'popup.debug.step1': 'Ouvrez les DevTools du navigateur',
  'popup.debug.step1Safari': "Ouvrez l'inspecteur web",
  'popup.debug.notSafari': 'Pas la page de démarrage ni un onglet vide (les extensions y sont bloquées).',
  'popup.debug.menuGlyphAriaSafari': "Ouvrir le menu Développement → Afficher l'inspecteur web",
  'popup.debug.tabGlyphAriaSafari':
    "Inspecteur web ancré avec l'onglet Open Headers sélectionné — barres latérales, liste réseau et panneaux partagés multi-onglets",
  'popup.debug.menuGlyphDevelop': 'Développement',
  'popup.debug.menuGlyphShowWebInspector': "Afficher l'inspecteur web",
  'popup.devtools.featureModifySafari': 'Modifiez les en-têtes de requête',
  'popup.debug.step1a': 'Sur une page normale, p. ex.',
  'popup.debug.notPrefix': 'Pas',
  'popup.debug.notSuffix': 'ni un nouvel onglet (les extensions y sont bloquées).',
  'popup.debug.onPlatform': 'sur {platform}',
  'popup.debug.menuHintSafari':
    "Activez d'abord Développement — Safari → Réglages → Avancés → « Afficher les fonctionnalités pour les développeurs web ».",
  'popup.debug.clickThePrefix': "Cliquez sur l'onglet",
  'popup.debug.clickTheSuffix': '',
  'popup.debug.overflowPrefix': 'Dernier onglet — il peut se cacher dans le menu',
  'popup.debug.overflowSuffix': 'de dépassement.',
  'popup.debug.step3': 'Boostez votre débogage',
  'popup.debug.menuGlyphAria': 'Ouvrir le menu Affichage → Développeur → Outils de développement',
  'popup.debug.tabGlyphAria':
    "DevTools ancrés avec l'onglet Open Headers sélectionné — barres latérales, liste réseau et panneaux partagés multi-onglets",
  // Menu-glyph mock labels — the browser's own menu rows, which the
  // browser localizes, so the mock localizes with them.
  'popup.debug.menuGlyphDeveloper': 'Développeur',
  'popup.debug.menuGlyphDeveloperTools': 'Outils de développement',
} as const satisfies Catalog;
