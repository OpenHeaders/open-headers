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
  'popup.home.inspect': 'Inspecter cet onglet',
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
  'popup.tour.welcomeSubtitle': 'Interceptez et modifiez le trafic HTTP en temps réel.',
  'popup.tour.modify': 'Modifier',
  'popup.tour.modifyDesc': "En-têtes, cookies, jetons d'authentification, CORS, charges utiles",
  'popup.tour.route': 'Router',
  'popup.tour.routeDesc': 'Redirigez des requêtes, bloquez des traqueurs, réécrivez des URL',
  'popup.tour.debug': 'Déboguer',
  'popup.tour.debugDesc': 'Inspectez les requêtes en direct, injectez des scripts, remplacez les réponses',
  'popup.tour.migrateSwitching': 'Vous venez de',
  'popup.tour.migrateOr': 'ou',
  'popup.tour.migrateButton': 'Migrer depuis un autre outil',
  'popup.tour.workspaceTitle': 'Votre espace de travail',
  'popup.tour.workspaceSubtitle': "L'éditeur complet — s'ouvre dans son propre onglet.",
  'popup.tour.workspaceRequests': 'Client API',
  'popup.tour.workspaceRequestsHint': '— créez, envoyez et enregistrez des requêtes API',
  'popup.tour.workspaceWorkflows': 'Workflows',
  'popup.tour.workspaceWorkflowsHint': '— enchaînez des requêtes en exécutions automatisées',
  'popup.tour.workspaceEnvs': 'Environnements et variables',
  'popup.tour.workspaceEnvsHint': "— plus imports, règles et synchronisation d'équipe",
  'popup.tour.devtoolsTitle': 'Déboguer le réseau dans les DevTools',
  'popup.tour.devtoolsTitleSafari': "Déboguer le réseau dans l'inspecteur web",
  'popup.tour.findThePrefixSafari': "Trouvez l'onglet",
  'popup.tour.findTheSuffixSafari': "dans l'inspecteur web :",
  'popup.tour.findThePrefix': "Trouvez l'onglet",
  'popup.tour.findTheSuffix': 'dans les DevTools :',
  'popup.tour.devtoolsHint': 'Cliquez sur ce bouton à tout moment pour la configuration.',
  'popup.tour.shortcutsTitle': 'Tous les raccourcis clavier',
  'popup.tour.shortcutsSubtitle': 'Le popup se pilote entièrement au clavier.',
  'popup.tour.pressLabel': 'Appuyez sur',
  'popup.tour.shortcutsHint': 'à tout moment pour voir tous les raccourcis',
  'popup.tour.debugModeTitle': 'Mode débogage',
  'popup.tour.debugModeSubtitle': 'Contrôle total du trafic navigateur en direct.',
  'popup.tour.debugModeReqRes': 'Requêtes et réponses',
  'popup.tour.debugModeReqResHint': '— réécrivez en-têtes, corps et codes de statut en direct',
  'popup.tour.debugModeStreams': 'WebSockets et SSE',
  'popup.tour.debugModeStreamsHint': '— inspectez et modifiez les messages diffusés en continu',
  'popup.tour.debugModeScripts': 'Scripts et stockage',
  'popup.tour.debugModeScriptsHint': '— injectez des scripts, inspectez cookies et stockage',
  'popup.tour.statusTitle': 'État du système',
  'popup.tour.statusSubtitle':
    'Cliquez sur le point pour un bilan de santé : Sync, Règles, Requêtes, Permissions, Secrets et Live.',
  'popup.tour.statusGreen': 'Vert',
  'popup.tour.statusGreenDesc': '— tout est sain',
  'popup.tour.statusYellow': 'Jaune',
  'popup.tour.statusYellowDesc': '— un sous-système signale un avertissement',
  'popup.tour.statusRed': 'Rouge',
  'popup.tour.statusRedDesc': '— un sous-système est en échec',
  'popup.tour.growTitle': 'Aidez-nous à grandir',
  'popup.tour.growSubtitle': 'Aidez-nous à grandir et à toucher plus de développeurs.',
  'popup.tour.starGithub': 'Donnez-nous une étoile sur GitHub',
  'popup.tour.recommend': 'Recommandez-nous à vos amis et collègues',
  'popup.tour.growHint': 'Retrouvez tout cela à tout moment sous la cloche.',

  // ── DevTools feature bullets (tour step 4 + Debug Network panel) ───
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
