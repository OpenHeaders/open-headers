/**
 * Workbench chrome — the shell plane — French. Mirrors
 * `catalogs/en/workbench-chrome.ts` key for key. Reuses the fr mints:
 * `Flux d'activité` + `palette de commandes` + the shortcut action
 * labels (fr/workbench-settings-defs-keyboard), the layout-menu
 * vocabulary and switch-behavior option labels
 * (fr/workbench-settings-defs), donor phrasing (fr/shared-chrome),
 * sidebar rule-type nouns and pause plane `Suspendre`/`Reprendre`
 * (fr/workbench-chrome-sidebar), rule kickers as entity names
 * (fr/workbench-editors-rule), header-op vocabulary (`Ajouter à la
 * suite`, `Retirer`, `Fusionner`), Override = `Substituer`. Raw by
 * design: `Docs` / `Params` tab names (gRPC precedent), auth scheme
 * and body-mode enums (Basic, Bearer Token, Form data, raw, GraphQL),
 * Chrome ResourceType values (Page, Frame, Fetch/XHR, Script), DNR /
 * AND / DOM / L4 / L7 / TCP / TLS / RTT / regex / `handshake` (m.),
 * `workflow` / `workbench` / `shell` / `Vault` / `Live` loanwords,
 * footer key caps (↑↓ / ← / → / ↵ / esc) and the {chord} / {unit} /
 * {units} holes.
 */

import { formatMessage, plural } from '../../runtime';
import type { Catalog } from '../../types';

export const workbenchChrome = {
  // ── Tab strip: context menu ─────────────────────────────────────────
  'workbench.tabbar.menu.duplicateTab': "Dupliquer l'onglet",
  'workbench.tabbar.menu.close': 'Fermer',
  'workbench.tabbar.menu.closeOther': 'Fermer les autres onglets',
  'workbench.tabbar.menu.closeAll': 'Fermer tous les onglets',
  'workbench.tabbar.menu.closeUnmodified': 'Fermer les onglets non modifiés',
  'workbench.tabbar.menu.closeLeft': 'Fermer les onglets à gauche',
  'workbench.tabbar.menu.closeRight': 'Fermer les onglets à droite',
  'workbench.tabbar.menu.splitAndMove': 'Scinder et déplacer',
  'workbench.tabbar.menu.right': 'À droite',
  'workbench.tabbar.menu.left': 'À gauche',
  'workbench.tabbar.menu.down': 'En bas',
  'workbench.tabbar.menu.up': 'En haut',
  'workbench.tabbar.menu.moveOpposite': 'Déplacer vers le groupe opposé',
  'workbench.tabbar.menu.changeSplitterOrientation': "Changer l'orientation du séparateur",
  'workbench.tabbar.menu.unsplit': 'Annuler la scission',
  'workbench.tabbar.menu.unsplitAll': 'Annuler toutes les scissions',

  // ── Tab strip: close guard confirms (useTabLifecycle) ───────────────
  // The dialog bodies follow a bolded tab label in the JSX, so they key
  // as the sentence remainder.
  'workbench.tabbar.closeGuard.unsavedTitle': 'Enregistrer les modifications ?',
  'workbench.tabbar.closeGuard.unsavedBody':
    'comporte des modifications non enregistrées. Enregistrez-les pour ne pas perdre votre travail.',
  'workbench.tabbar.closeGuard.dontSave': 'Ne pas enregistrer',
  'workbench.tabbar.closeGuard.cancel': 'Annuler',
  'workbench.tabbar.closeGuard.save': 'Enregistrer les modifications',
  'workbench.tabbar.closeGuard.noSaveTitle': 'Fermer cet onglet ?',
  'workbench.tabbar.closeGuard.noSaveBody': 'comporte des modifications qui ne sont pas enregistrées.',
  'workbench.tabbar.closeGuard.closeTab': 'Fermer l’onglet',
  'workbench.tabbar.closeGuard.draftTitle': 'Abandonner le brouillon ?',
  'workbench.tabbar.closeGuard.draftBody':
    "n'a pas encore été publié. L'abandonner supprime le brouillon ; le garder le laisse dans votre barre " +
    'latérale pour le terminer plus tard.',
  'workbench.tabbar.closeGuard.discard': 'Abandonner',
  'workbench.tabbar.closeGuard.keep': 'Garder comme brouillon',

  // ── Tab strip: bar chrome + search overlay ──────────────────────────
  'workbench.tabbar.createApiRequest': 'Créer une requête API',
  'workbench.tabbar.createRule': 'Créer une règle',
  'workbench.tabbar.createItem': 'Créer un élément',
  'workbench.tabbar.searchTabs': 'Rechercher dans les onglets',
  'workbench.tabbar.search.placeholder': 'Rechercher dans les onglets...',
  'workbench.tabbar.search.noMatch': 'Aucun onglet ouvert ne correspond à votre recherche',
  'workbench.tabbar.search.noOpenTabs': 'Aucun onglet ouvert',
  'workbench.tabbar.search.noClosedMatch': 'Aucun onglet fermé ne correspond à votre recherche',
  'workbench.tabbar.search.recentlyClosed': 'Récemment fermés ({count})',
  'workbench.tabbar.search.recentlyClosedFiltered': 'Récemment fermés ({matched} sur {total})',
  'workbench.tabbar.envPinnedAria': 'Environnement épinglé',
  'workbench.tabbar.fromExample': 'depuis « {name} »',

  // ── Scratch segment labels (tab tooltip + breadcrumb bar) ───────────
  'workbench.scratch.request': 'Requête provisoire',
  'workbench.scratch.rule': 'Règle provisoire',
  'workbench.scratch.variable': 'Variable provisoire',
  'workbench.scratch.workflow': 'Workflow provisoire',

  // ── Shell: command palette ──────────────────────────────────────────
  'workbench.shell.commandPalette.collectionsDivider': 'Collections',
  'workbench.shell.commandPalette.searchInGroup': 'Rechercher dans {name}...',
  'workbench.shell.commandPalette.placeholder': 'Recherchez règles, collections, ou tapez > pour les commandes...',
  'workbench.shell.commandPalette.noResults': 'Aucun résultat',
  'workbench.shell.commandPalette.emptyHint': 'Tapez pour rechercher ou > pour les commandes',
  'workbench.shell.commandPalette.footer.navigate': '↑↓ naviguer',
  'workbench.shell.commandPalette.footer.back': '← retour',
  'workbench.shell.commandPalette.footer.open': '→ ouvrir',
  'workbench.shell.commandPalette.footer.select': '↵ sélectionner',
  'workbench.shell.commandPalette.footer.close': 'esc fermer',
  'workbench.shell.commandPalette.group.rules': 'Règles',
  'workbench.shell.commandPalette.group.templates': 'Modèles',
  'workbench.shell.commandPalette.group.requests': 'Requêtes',
  'workbench.shell.commandPalette.group.systemTemplates': 'Modèles système',
  'workbench.shell.commandPalette.group.settings': 'Paramètres',
  'workbench.shell.commandPalette.section.create': 'Créer',
  'workbench.shell.commandPalette.section.commands': 'Commandes',
  'workbench.shell.commandPalette.section.variables': 'Variables',
  'workbench.shell.commandPalette.cmd.createItem': 'Créer un élément...',
  'workbench.shell.commandPalette.cmd.newRuleType': 'Nouvelle {type}',
  'workbench.shell.commandPalette.cmd.toggleLeftSidebar': 'Basculer la barre latérale gauche',
  'workbench.shell.commandPalette.cmd.toggleRightSidebar': 'Basculer la barre latérale droite',
  'workbench.shell.commandPalette.cmd.toggleBottomPanel': 'Basculer le panneau inférieur',
  'workbench.shell.commandPalette.cmd.toggleActivityFeed': "Basculer le flux d'activité",
  'workbench.shell.commandPalette.cmd.openActivityMonitor': "Ouvrir le moniteur d'activité",
  'workbench.shell.commandPalette.cmd.keyboardShortcuts': 'Raccourcis clavier',
  'workbench.shell.commandPalette.cmd.openSettings': 'Ouvrir les paramètres',
  'workbench.shell.commandPalette.cmd.openWorkspaceVariables': "Ouvrir les variables d'espace de travail",
  'workbench.shell.commandPalette.cmd.openVault': 'Ouvrir le Vault',
  'workbench.shell.commandPalette.cmd.openTrustedRoots': 'Ouvrir les certificats de confiance',
  'workbench.shell.commandPalette.cmd.openLiveVariables': 'Ouvrir les variables Live',
  'workbench.shell.commandPalette.cmd.openPackageLibrary': 'Ouvrir la bibliothèque de packages',
  'workbench.shell.commandPalette.cmd.openRulesFile': 'Ouvrir les règles de spécification',
  'workbench.shell.commandPalette.cmd.openEnvironment': "Ouvrir l'environnement : {name}",

  // ── Shell: top bar (search button, layout menu, panel toggles) ──────
  'workbench.shell.topbar.search': 'Rechercher ou exécuter une commande...',
  'workbench.shell.topbar.layout.bottomLayout': 'Disposition du panneau inférieur',
  'workbench.shell.topbar.layout.alignCenter': 'Centré (imbriqué)',
  'workbench.shell.topbar.layout.alignLeft': 'Gauche',
  'workbench.shell.topbar.layout.alignRight': 'Droite',
  'workbench.shell.topbar.layout.alignJustify': 'Justifié (pleine largeur)',
  'workbench.shell.topbar.layout.splitColumns': 'Côte à côte',
  'workbench.shell.topbar.layout.splitRows': 'Empilés',
  'workbench.shell.topbar.layout.showToolWindowNames': "Afficher les noms des fenêtres d'outils",
  'workbench.shell.topbar.layout.activityBarLayout': "Disposition de la barre d'activité",
  'workbench.shell.topbar.layout.sidebarProportional': 'Proportionnelle (moitiés égales)',
  'workbench.shell.topbar.layout.sidebarCompact': 'Compacte (bas épinglé)',
  'workbench.shell.topbar.layout.sidebarStacked': 'Empilée (tout en haut)',
  'workbench.shell.topbar.layout.sidebarDynamic': 'Dynamique (suit les hauteurs des panneaux)',
  'workbench.shell.topbar.layout.defaultLayoutDonor': '{unit} de disposition par défaut',
  'workbench.shell.topbar.layout.inheritsDefault': 'Hérite de la disposition par défaut',
  'workbench.shell.topbar.layout.donorTooltip':
    'Ce {unit} est le défaut — les nouveaux {units} héritent de cette disposition.',
  'workbench.shell.topbar.layout.nonDonorTooltip':
    'Un autre {unit} est le défaut — les nouveaux {units} héritent de sa disposition.',
  'workbench.shell.topbar.layout.resetToDefaults': 'Rétablir la disposition par défaut',
  'workbench.shell.topbar.layout.restoreHidden': "Restaurer les outils masqués de la barre d'activité",
  'workbench.shell.topbar.toggle.leftSidebar': 'Barre latérale gauche',
  'workbench.shell.topbar.toggle.bottomPanel': 'Panneau inférieur',
  'workbench.shell.topbar.toggle.rightSidebar': 'Barre latérale droite',
  'workbench.shell.topbar.bottomAlign.center': 'Panneau inférieur : centré (imbriqué)',
  'workbench.shell.topbar.bottomAlign.left': 'Panneau inférieur : aligné à gauche',
  'workbench.shell.topbar.bottomAlign.right': 'Panneau inférieur : aligné à droite',
  'workbench.shell.topbar.bottomAlign.justify': 'Panneau inférieur : pleine largeur',
  'workbench.shell.topbar.bottomAlign.chooseAria': "Choisir l'alignement du panneau inférieur",
  'workbench.shell.topbar.layoutOptions': 'Options de disposition',
  'workbench.shell.topbar.appMenu': 'Menu',

  // ── Shell: status bar ───────────────────────────────────────────────
  'workbench.shell.statusbar.theme.light': 'Clair',
  'workbench.shell.statusbar.theme.dark': 'Sombre',
  'workbench.shell.statusbar.theme.auto': 'Auto',
  'workbench.shell.statusbar.systemStatus': 'Système',

  // ── Shell: activity bar ─────────────────────────────────────────────
  'workbench.shell.activityBar.hideLabels': 'Masquer les libellés',
  'workbench.shell.activityBar.showLabels': 'Afficher les libellés',

  // ── Shell: editor empty state ───────────────────────────────────────
  'workbench.shell.empty.createRule': 'Créer une règle',
  'workbench.shell.empty.createRuleDesc': 'En-têtes, redirections, blocage et plus',
  'workbench.shell.empty.createVariable': 'Créer une variable',
  'workbench.shell.empty.createVariableDesc': 'Environnement, espace de travail, live et plus',
  'workbench.shell.empty.createRequest': 'Créer une requête API',
  'workbench.shell.empty.createRequestDesc': 'HTTP, gRPC, WebSocket et plus',
  'workbench.shell.empty.createWorkflow': 'Créer un workflow',
  'workbench.shell.empty.createWorkflowDesc': 'Enchaînez et planifiez des requêtes API',
  'workbench.shell.empty.import': 'Importer',
  'workbench.shell.empty.importDesc': 'Curl, HAR, Postman et plus',
  'workbench.shell.empty.migrate': 'Migrer depuis un autre outil',
  'workbench.shell.empty.migrateDesc': 'Apportez vos données Postman, Insomnia ou Bruno',
  'workbench.shell.empty.browseTemplates': 'Parcourir tous les modèles…',
  'workbench.shell.empty.varEnvironment': "Variable d'environnement",
  'workbench.shell.empty.varWorkspace': "Variable d'espace de travail",
  'workbench.shell.empty.varLive': 'Variable live',
  'workbench.shell.empty.varVault': 'Secret du vault',
  'workbench.shell.empty.varCollection': 'Variable de collection',
  'workbench.shell.empty.varCollectionTooltip':
    "Les variables de collection se créent depuis l'intérieur d'une collection.",
  'workbench.shell.empty.adminNoWorkspace':
    "Vous êtes connecté en tant qu'administrateur du serveur sans aucun workspace accordé. Les données de workspace restent hors de portée tant qu'aucun accès n'existe — y compris un accès que vous vous accordez vous-même.",
  'workbench.shell.empty.adminOpenServerAdmin': "Ouvrir l'administration",
  'workbench.shell.empty.adminOpenServerAdminDesc': 'Gérer les utilisateurs, les accès et le serveur',

  // ── Shell: environment selector ─────────────────────────────────────
  'workbench.shell.envSelector.noEnvironment': 'Aucun environnement',
  'workbench.shell.envSelector.defaultPill': 'DÉFAUT',
  'workbench.shell.envSelector.defaultTooltip':
    "L'environnement par défaut est sélectionné automatiquement pendant le travail avec la collection.",
  'workbench.shell.envSelector.openEnv': 'Modifier les variables',
  'workbench.shell.envSelector.pinToTab': 'Épingler à cet onglet',
  'workbench.shell.envSelector.unpinFromTab': 'Désépingler de cet onglet',
  'workbench.shell.envSelector.pinToTabDesc': "Bascule vers cet environnement chaque fois que l'onglet a le focus.",
  'workbench.shell.envSelector.pinToCollection': 'Épingler à la collection',
  'workbench.shell.envSelector.unpinFromCollection': 'Désépingler de la collection',
  'workbench.shell.envSelector.pinToCollectionDesc':
    'Affiche cet environnement dans la liste épinglée de la collection.',
  'workbench.shell.envSelector.pinAria': "Épingler l'environnement",
  'workbench.shell.envSelector.setCollectionDefault': 'Définir comme défaut de la collection',
  'workbench.shell.envSelector.clearCollectionDefault': 'Effacer le défaut de la collection',
  'workbench.shell.envSelector.searchPlaceholder': 'Rechercher des environnements…',
  'workbench.shell.envSelector.modeLabel': 'Mode : {mode}',
  'workbench.shell.envSelector.switchBehavior.title': 'Lors du passage entre les collections',
  'workbench.shell.envSelector.switchBehavior.keep': "Garder l'environnement sélectionné",
  'workbench.shell.envSelector.switchBehavior.keepDesc':
    "Votre sélection reste en place à travers les collections et tout ce qu'elles contiennent.",
  'workbench.shell.envSelector.switchBehavior.applyDefaults': 'Appliquer les défauts des collections',
  'workbench.shell.envSelector.switchBehavior.applyDefaultsDesc':
    "Les défauts prennent la main à l'intérieur. Votre dernier choix manuel est restauré ailleurs.",
  'workbench.shell.envSelector.switchBehavior.follow': 'Suivre chaque collection',
  'workbench.shell.envSelector.switchBehavior.followDesc':
    "Les collections dotées d'un défaut y basculent (et mémorisent vos choix). Les autres ne basculent pas.",
  'workbench.shell.envSelector.switchBehavior.aria': "Comportement de changement d'environnement",
  'workbench.shell.envSelector.pinnedBanner':
    "Épinglé à l'onglet courant — choisir un environnement déplace l'épingle.",
  'workbench.shell.envSelector.unpin': 'Désépingler',
  'workbench.shell.envSelector.createNew': 'Créer un nouvel environnement',
  'workbench.shell.envSelector.pinnedSection': 'Épinglés à cette collection',
  'workbench.shell.envSelector.othersSection': 'Autres environnements',
  'workbench.shell.envSelector.noMatches': 'Aucun environnement correspondant',
  'workbench.shell.envSelector.footer.vault': 'Vault',
  'workbench.shell.envSelector.footer.collection': 'Collection',
  'workbench.shell.envSelector.footer.workspace': 'Espace de travail',
  'workbench.shell.envSelector.footer.live': 'Live',
  'workbench.shell.envSelector.triggerAriaActive': 'Environnement actif : {name}',
  'workbench.shell.envSelector.triggerAriaActivePinned': 'Environnement actif : {name} (épinglé par cet onglet)',
  'workbench.shell.envSelector.triggerAriaNone': 'Aucun environnement sélectionné',
  'workbench.shell.envSelector.triggerAriaNonePinned': 'Aucun environnement sélectionné (épinglé par cet onglet)',

  // ── Shell: breadcrumb root nouns ────────────────────────────────────
  'workbench.shell.breadcrumbs.settings': 'Paramètres',
  'workbench.shell.breadcrumbs.whatsNew': 'Nouveautés',
  'workbench.shell.breadcrumbs.workspaces': 'Espaces de travail',
  'workbench.shell.breadcrumbs.serverAdmin': 'Administration',
  'workbench.shell.breadcrumbs.environments': 'Environnements',
  'workbench.shell.breadcrumbs.specs': 'Spécifications',
  'workbench.shell.breadcrumbs.mocks': 'Mocks',
  'workbench.shell.breadcrumbs.workspaceVariables': "Variables d'espace de travail",
  'workbench.shell.breadcrumbs.vault': 'Vault',
  'workbench.shell.breadcrumbs.packageLibrary': 'Bibliothèque de packages',
  'workbench.shell.breadcrumbs.rules': 'Règles',
  'workbench.shell.breadcrumbs.requests': 'Requêtes',
  'workbench.shell.breadcrumbs.templates': 'Modèles',
  'workbench.shell.breadcrumbs.apiRequests': 'Requêtes API',
  'workbench.shell.breadcrumbs.workflows': 'Workflows',
  'workbench.shell.breadcrumbs.liveVariables': 'Variables Live',

  // ── Shell: fallback entity labels ───────────────────────────────────
  'workbench.shell.fallback.workflow': 'Workflow',
  'workbench.shell.fallback.template': 'Modèle',
  'workbench.shell.fallback.environment': 'Environnement',

  // ── Shell: tab-label compositions + draft seeds. Singleton tab
  // labels resolve live through the breadcrumb root nouns; only copy
  // with no breadcrumb twin lives here. Draft seeds persist as entity
  // names BY DESIGN (V5 fresh start) — keyed at mint time. ────────────
  'workbench.shell.tabLabel.newRequest': 'Nouvelle requête',
  'workbench.shell.tabLabel.newGrpcRequest': 'Nouvelle requête gRPC',
  'workbench.shell.tabLabel.newWebSocketRequest': 'Nouvelle requête WebSocket',
  'workbench.shell.tabLabel.newSocketIoRequest': 'Nouvelle requête Socket.IO',
  'workbench.shell.tabLabel.newMqttRequest': 'Nouvelle requête MQTT',
  'workbench.shell.tabLabel.newGraphqlRequest': 'Nouvelle requête GraphQL',
  'workbench.shell.tabLabel.newWorkflow': 'Nouveau workflow',
  'workbench.shell.tabLabel.newLiveVariable': 'Nouvelle variable live',

  // ── Shell: App glue — workspace-switch toast, dirty-close confirm,
  // create-flow toasts. `{unit}` interpolates the host-vocabulary
  // instance noun (tab / window). ─────────────────────────────────────
  'workbench.shell.appGlue.switchedTo': 'Ce {unit} est passé à',
  'workbench.shell.appGlue.andMadeActive': " et l'a activé",
  'workbench.shell.appGlue.discardTitle': 'Abandonner les brouillons non enregistrés ?',
  'workbench.shell.appGlue.discardBody':
    "Changer d'espace de travail fermera les onglets d'éditeur comportant des modifications non enregistrées.",
  'workbench.shell.appGlue.discardOk': 'Changer et abandonner',
  'workbench.shell.appGlue.cancel': 'Annuler',
  'workbench.shell.toast.createEnvironmentFailed': "Impossible de créer l'environnement",
  'workbench.shell.toast.noActiveWorkspace': 'Aucun espace de travail actif',
  'workbench.shell.toast.createRuleFailed': 'Impossible de créer la règle',
  'workbench.shell.toast.gitHeadBranch': '« {workspace} » est maintenant sur la branche {branch} côté back-end',
  'workbench.shell.toast.gitHeadDetached': '« {workspace} » est maintenant détaché sur {sha} côté back-end',

  // ── Save: collection modal chrome ───────────────────────────────────
  'workbench.save.title': 'ENREGISTRER',
  'workbench.save.newFolder': 'Nouveau dossier',
  'workbench.save.newFolderTooltip': 'Nouveau dossier ({chord})',
  'workbench.save.newCollection': 'Nouvelle collection',
  'workbench.save.newCollectionTooltip': 'Nouvelle collection ({chord})',
  'workbench.save.cancel': 'Annuler',
  'workbench.save.save': 'Enregistrer',
  'workbench.save.selectCollectionFirst': "Sélectionnez d'abord une collection",
  'workbench.save.enterName': 'Saisissez un nom',
  'workbench.save.saveWithChord': 'Enregistrer ({chord})',
  'workbench.save.footer.navigate': '↑↓ naviguer',
  'workbench.save.footer.open': '→ ouvrir',
  'workbench.save.footer.back': '← retour',
  'workbench.save.footer.new': '{chord} nouveau',
  'workbench.save.footer.save': '{chord} enregistrer',
  'workbench.save.footer.close': 'esc fermer',
  'workbench.save.nameLabel': 'Nom',
  'workbench.save.saveTo': 'Enregistrer dans ',
  'workbench.save.rootCrumb': 'Règles locales',
  'workbench.save.searchFolders': 'Rechercher des dossiers',
  'workbench.save.searchCollections': 'Rechercher une collection',
  'workbench.save.nameYourCollection': 'Nommez votre collection',
  'workbench.save.create': 'Créer',
  'workbench.save.noCollections': 'Aucune collection pour le moment.',
  'workbench.save.noMatchingCollections': 'Aucune collection correspondante.',
  'workbench.save.createCollection': 'Créer une collection',
  'workbench.save.orPressPrefix': 'ou appuyez sur',
  'workbench.save.nameYourFolder': 'Nommez votre dossier',
  'workbench.save.folderEmpty': 'Ce dossier est vide.',
  'workbench.save.collectionEmpty': 'Cette collection est vide.',
  'workbench.save.pressPrefix': 'Appuyez sur',
  'workbench.save.pressMiddle': 'pour enregistrer ici, ou',
  'workbench.save.pressSuffix': 'pour un nouveau dossier.',

  // ── Save: as-template step ──────────────────────────────────────────
  'workbench.save.template.title': 'Enregistrer comme modèle utilisateur',
  'workbench.save.template.next': 'Suivant',
  'workbench.save.template.intro': 'Enregistrez la configuration actuelle de {type} comme modèle réutilisable.',
  'workbench.save.template.iconLabel': 'Icône',
  'workbench.save.template.nameLabel': 'Nom *',
  'workbench.save.template.namePlaceholder': 'Nom de mon modèle',
  'workbench.save.template.descriptionLabel': 'Description',
  'workbench.save.template.descriptionPlaceholder': 'Que fait ce modèle ? (facultatif)',
  'workbench.save.template.includeConditions': 'Inclure les conditions',
  'workbench.save.template.includeActions': 'Inclure les actions',
  'workbench.save.template.ruleFallback': 'Règle',

  // ── Save: per-surface rule-type vocabulary ──────────────────────────
  'workbench.save.ruleType.header': 'En-tête',
  'workbench.save.ruleType.block': 'Blocage',
  'workbench.save.ruleType.redirect': 'Redirection',
  'workbench.save.ruleType.queryParam': 'Paramètre de requête',
  'workbench.save.ruleType.inject': 'Injection',
  'workbench.save.ruleType.delay': 'Délai',
  'workbench.save.ruleType.requestBody': 'Corps de requête API',
  'workbench.save.ruleType.response': 'Réponse API',

  // ── Shell: rule-type entity names ('New {name}' draft seeds, command
  //    palette scope column + New-rule rows). Draft names persist as
  //    entity names — keyed at mint time (V5 fresh start, no back-compat). ─
  'workbench.shell.ruleTypeName.header': "Règle d'en-tête",
  'workbench.shell.ruleTypeName.block': 'Règle de blocage',
  'workbench.shell.ruleTypeName.redirect': 'Règle de redirection',
  'workbench.shell.ruleTypeName.queryParam': 'Règle de paramètre de requête',
  'workbench.shell.ruleTypeName.inject': "Règle d'injection",
  'workbench.shell.ruleTypeName.delay': 'Règle de délai',
  'workbench.shell.ruleTypeName.requestBody': 'Règle de corps de requête API',
  'workbench.shell.ruleTypeName.response': 'Règle de réponse API',
  'workbench.shell.ruleTypeName.ws': 'Règle WebSocket',
  'workbench.shell.ruleTypeName.sse': 'Règle SSE',
  'workbench.shell.ruleTypeName.auth': "Règle d'authentification",
  'workbench.shell.ruleTypeName.fallback': 'Règle',
  'workbench.shell.ruleTypeName.draftName': 'Nouvelle {name}',

  // ── Tool-window registry (activity bars, dock tab strips, restore
  //    rows, drag previews) ───────────────────────────────────────────
  'workbench.toolWindows.serverAdmin': 'Administration',
  'workbench.toolWindows.httpRules': 'Intercepteur navigateur',
  'workbench.toolWindows.apiRequests': 'Requêtes API',
  'workbench.toolWindows.workflows': 'Workflows',
  'workbench.toolWindows.notifications': 'Notifications',
  'workbench.toolWindows.docs': 'Docs',
  'workbench.toolWindows.specPreview': 'Aperçu de la spécification',
  'workbench.toolWindows.varScope': 'Portée des variables',
  'workbench.toolWindows.variables': 'Variables',
  'workbench.toolWindows.workflowStatus': 'Statut des workflows',
  'workbench.toolWindows.activity': 'Activité',
  'workbench.toolWindows.activityTooltip': "Flux d'activité — modifications entrantes des pairs",
  'workbench.toolWindows.activityMonitor': "Moniteur d'activité",
  'workbench.toolWindows.trafficMonitor': 'Trafic',
  'workbench.toolWindows.terminal': 'Terminal',
  'workbench.toolWindows.git': 'Git · Gestion de versions',
  'workbench.toolWindows.versionControl': 'Gestion de versions',

  // ── Tool-window `(i)` info popovers. `{{live.*}}` / `{{name}}`
  //    reference chips compose raw in JSX between the keyed prefix/
  //    suffix fragments; the Notifications entry stays on the shared
  //    NOTIFICATIONS_PANEL_INFO corpus (panel co-consumer, Phase D). ───
  'workbench.toolWindows.info.serverAdmin.summary':
    "Les utilisateurs et leurs accès, les appareils appairés, les liaisons de dépôts et le journal d'audit.",
  'workbench.toolWindows.info.serverAdmin.workspaceSummary':
    'Qui fait partie de cet espace de travail, qui peut le voir et ce que chaque rôle peut faire.',
  'workbench.toolWindows.info.httpRules.summary':
    'Créez des règles qui réécrivent les requêtes sortantes et les réponses entrantes. Les règles vivent dans ' +
    'des collections et peuvent injecter des valeurs depuis les variables, le vault et les workflows Live.',
  'workbench.toolWindows.info.httpRules.ruleTypesHeading': 'Types de règles',
  'workbench.toolWindows.info.workflows.summaryPrefix':
    'Un producteur de variables à rafraîchissement planifié : une chaîne de requêtes plus une règle ' +
    "d'extraction. Sa sortie apparaît comme une référence",
  'workbench.toolWindows.info.workflows.summarySuffix': 'utilisable partout où une variable est acceptée.',
  'workbench.toolWindows.info.docs.summary':
    'Documentation intégrée pour les règles, variables, workflows et le workbench lui-même — consultez sans ' +
    "quitter l'application.",
  'workbench.toolWindows.info.specPreview.summary':
    'La partie de la spécification ouverte où se trouve votre curseur, lue comme documentation du texte actuel.',
  'workbench.toolWindows.info.varScope.summaryPrefix':
    "Les variables référencées par l'onglet actif et chaque portée contre laquelle elles se résolvent. Une " +
    'référence nue',
  'workbench.toolWindows.info.varScope.summaryMiddle':
    "descend l'ordre de priorité ci-dessous ; les références à espace de noms comme",
  'workbench.toolWindows.info.varScope.summarySuffix': 'ciblent directement une portée.',
  'workbench.toolWindows.info.varScope.priorityHeading': 'Ordre de priorité',
  'workbench.toolWindows.info.varScope.vaultLabel': 'Vault',
  'workbench.toolWindows.info.varScope.vaultDesc':
    'Secrets par utilisateur, jamais synchronisés — priorité la plus haute.',
  'workbench.toolWindows.info.varScope.environmentLabel': 'Environnement',
  'workbench.toolWindows.info.varScope.environmentDesc':
    "L'environnement actif, avec repli sur l'environnement par défaut.",
  'workbench.toolWindows.info.varScope.collectionLabel': 'Collection',
  'workbench.toolWindows.info.varScope.collectionDesc': "La collection de l'entité active.",
  'workbench.toolWindows.info.varScope.workspaceLabel': 'Espace de travail',
  'workbench.toolWindows.info.varScope.workspaceDesc':
    "Partagées dans tout l'espace de travail — priorité la plus basse.",
  'workbench.toolWindows.info.varScope.namespacedHeading': 'À espace de noms',
  'workbench.toolWindows.info.varScope.liveLabel': 'Live',
  'workbench.toolWindows.info.varScope.liveDescPrefix': 'Adossées à un workflow ; accessibles uniquement via',
  'workbench.toolWindows.info.varScope.liveDescSuffix': ', résolues depuis la dernière exécution.',
  'workbench.toolWindows.info.variables.summary':
    'Le catalogue des variables — tout ce qui est défini à travers les environnements, les collections, ' +
    "l'espace de travail et le vault. Utilisez Portée pour voir ce qui est réellement en portée pour l'onglet " +
    'actif.',
  'workbench.toolWindows.info.variables.typesHeading': 'Types de variables',
  'workbench.toolWindows.info.variables.vaultDesc':
    'Secrets par utilisateur — stockés localement, jamais synchronisés.',
  'workbench.toolWindows.info.variables.environmentDesc': "Définies par environnement ; l'actif fournit les valeurs.",
  'workbench.toolWindows.info.variables.collectionDesc':
    "Définies sur une collection ; s'appliquent aux entités qu'elle contient.",
  'workbench.toolWindows.info.variables.workspaceDesc': "Partagées dans tout l'espace de travail.",
  'workbench.toolWindows.info.variables.liveDescPrefix': 'Valeurs produites par des workflows, référencées comme',
  'workbench.toolWindows.info.variables.liveDescSuffix': '.',
  'workbench.toolWindows.info.apiRequests.summary':
    "Les requêtes API enregistrées et les environnements dans lesquels elles s'exécutent, organisés en " +
    'collections et dossiers.',
  'workbench.toolWindows.info.apiRequests.editorHeading': 'Éditeur de requête',
  'workbench.toolWindows.info.apiRequests.docsLabel': 'Docs',
  'workbench.toolWindows.info.apiRequests.docsDesc': 'Notes libres pour la requête — Markdown pris en charge.',
  'workbench.toolWindows.info.apiRequests.paramsLabel': 'Params',
  'workbench.toolWindows.info.apiRequests.paramsDesc': "Paramètres de requête ajoutés à l'URL de la requête.",
  'workbench.toolWindows.info.apiRequests.authorizationLabel': 'Autorisation',
  'workbench.toolWindows.info.apiRequests.authorizationDesc':
    "Hériter du parent, Basic, Bearer Token, API Key ou OAuth 2.0 — appliquée à l'envoi.",
  'workbench.toolWindows.info.apiRequests.headersLabel': 'En-têtes',
  'workbench.toolWindows.info.apiRequests.headersDesc':
    "En-têtes de requête, avec les références de variables résolues à l'envoi.",
  'workbench.toolWindows.info.apiRequests.bodyLabel': 'Corps',
  'workbench.toolWindows.info.apiRequests.bodyDesc':
    'Form data, URL-encoded, raw (Text, JavaScript, JSON, HTML, XML) ou GraphQL.',
  'workbench.toolWindows.info.apiRequests.scriptsLabel': 'Scripts',
  'workbench.toolWindows.info.apiRequests.scriptsDesc': 'Hooks JavaScript pré-requête et post-réponse.',
  'workbench.toolWindows.info.apiRequests.settingsLabel': 'Paramètres',
  'workbench.toolWindows.info.apiRequests.settingsDesc':
    'Comportement par requête — vérification SSL, redirections et plus.',
  'workbench.toolWindows.info.workflowStatus.summary':
    'Tableau de bord du disjoncteur par workflow — état, échecs consécutifs, ouvertures et compte à rebours ' +
    'de la prochaine tentative, avec les actions manuelles Réessayer et Réinitialiser le circuit.',
  'workbench.toolWindows.info.activity.summary':
    "Flux des modifications entrantes des pairs à l'échelle de l'espace de travail, avec mises en évidence " +
    'du classifieur pour les rotations de champs sensibles, les élargissements de portée de permission et ' +
    'les supplantations de modifications locales.',
  'workbench.terminal.sessionEnded': 'Session terminée',
  'workbench.terminal.restart': 'Relancer le shell',
  'workbench.terminal.tabLocal': 'Local',
  'workbench.terminal.tabLocalN': 'Local ({n})',
  'workbench.terminal.newTab': 'Nouvel onglet de terminal',
  'workbench.terminal.newTabWithProfile': 'Nouvel onglet depuis un profil',
  'workbench.terminal.closeTab': 'Fermer l’onglet',
  'workbench.terminal.openTui': 'TUI',
  'workbench.terminal.closeConfirm.title': 'Processus en cours d’exécution',
  'workbench.terminal.closeConfirm.bodyPrefix': 'Un processus s’exécute encore dans ',
  'workbench.terminal.closeConfirm.bodySuffix': '. L’interrompre ?',
  'workbench.terminal.closeConfirm.ok': 'Interrompre',
  'workbench.terminal.closeConfirm.bodyMany':
    'Des processus s’exécutent encore dans {count} des onglets à fermer. Les interrompre ?',
  'workbench.terminal.menu.rename': 'Renommer',
  'workbench.terminal.rename.title': 'Renommer l’onglet',
  'workbench.terminal.settings': 'Paramètres',
  'workbench.terminal.cliGate.title': 'Connecter la CLI OpenHeaders',
  'workbench.terminal.cliGate.body':
    "Le mode TUI s'appuie sur l'outil en ligne de commande oh, qui n'est pas encore connecté à cette application.",
  'workbench.terminal.cliGate.bodyInfo.title': 'Connexion CLI',
  'workbench.terminal.cliGate.bodyInfo.summary':
    "La connexion crée un jeton d'accès et l'écrit dans {path}. La CLI oh lit ce fichier pour " +
    "s'authentifier auprès du démon local — après la connexion, oh fonctionne dans n'importe quel terminal " +
    'de cette machine. Annuler ne crée aucun jeton.',
  'workbench.terminal.cliGate.enableMcp': 'Activer le serveur MCP',
  'workbench.terminal.cliGate.enableMcpRider':
    'Tant que le point de terminaison est désactivé, la TUI signale le démon comme injoignable. Décochez ' +
    'pour ne créer que le jeton.',
  'workbench.terminal.cliGate.ok': 'Connecter et ouvrir',
  'workbench.terminal.cliGate.installTitle': 'Installer la CLI OpenHeaders',
  'workbench.terminal.cliGate.installBody':
    "Le mode TUI s'appuie sur l'outil en ligne de commande oh, qui n'est pas encore installé sur cette " +
    "machine. Exécutez ceci dans n'importe quel terminal pour l'installer, puis rouvrez le mode TUI :",
  'workbench.terminal.cliGate.installOk': 'Ouvrir un terminal',
  'workbench.terminal.cliGate.openSettings': 'Ouvrir les paramètres',
  'workbench.toolWindows.info.trafficMonitor.summary':
    'La vue unifiée du trafic en direct — choisissez une source dans la liste : un onglet de navigateur connecté ' +
    '(l’extension diffuse son trafic en direct) ou le Proxy système (tout outil de cette machine pointé vers ' +
    'le port du proxy local). Les deux s’affichent avec le même journal réseau que le panneau DevTools ; rien ' +
    'n’est diffusé tant qu’aucune source n’est sélectionnée. Les sessions enregistrées vivent sous SESSIONS — ' +
    'nommées et classées automatiquement à leur fin ; cliquez-en une pour la rejouer dans un onglet.',
  'workbench.toolWindows.info.activityMonitor.summary':
    'Ce que cette application exécute en ce moment et ce que coûte chaque partie — ses propres processus, avec ' +
    "leur CPU et leur mémoire. Les valeurs s'actualisent tant que ce panneau est affiché, et rien de tout cela " +
    'ne quitte cet appareil.',
  'workbench.activityMonitor.group.overview': 'Aperçu',
  'workbench.activityMonitor.group.processes': 'Processus',
  'workbench.activityMonitor.column.cpu': 'CPU',
  'workbench.activityMonitor.info.cpu':
    'Une part de toute la machine — 100 % correspond à tous les cœurs. Un moniteur qui compte par cœur affiche des valeurs plus élevées.',
  'workbench.activityMonitor.column.memory': 'Mémoire',
  'workbench.activityMonitor.info.memory': 'La mémoire physique que le processus occupe en ce moment.',
  'workbench.activityMonitor.info.memoryFootprint':
    'L’empreinte mémoire, comme la compte le moniteur de ce système — ce qui est imputé au seul processus, mémoire compressée comprise.',
  'workbench.activityMonitor.info.memoryPrivateWorkingSet':
    'La plage de travail privée, comme la compte le moniteur de ce système — la mémoire physique que seul ce processus occupe.',
  'workbench.activityMonitor.column.started': 'Démarré',
  'workbench.activityMonitor.column.pid': 'PID',
  'workbench.activityMonitor.info.pid':
    "L'identifiant de processus du système d'exploitation — pour l'informatique et le support.",
  'workbench.activityMonitor.process.window': "Fenêtre de l'éditeur",
  'workbench.activityMonitor.process.engine': 'Open Headers',
  'workbench.activityMonitor.process.graphics': 'Graphismes',
  'workbench.activityMonitor.process.network': 'Réseau',
  'workbench.activityMonitor.process.scriptSandbox': 'Sandbox de scripts · Mode sûr',
  'workbench.activityMonitor.process.scriptRuntime': "Environnement d'exécution des scripts · Mode développeur",
  'workbench.activityMonitor.process.http3Helper': 'Assistant HTTP/3',
  'workbench.activityMonitor.process.other': 'Autres ({count})',
  'workbench.activityMonitor.process.unknown': 'Processus inconnu',
  'workbench.activityMonitor.process.ended': 'Terminés ({count})',
  'workbench.activityMonitor.info.exampleCaption': 'Exemple',
  'workbench.activityMonitor.info.ownerTotal': 'Une ligne qui se déplie additionne tout ce qui s’exécute en dessous.',
  'workbench.activityMonitor.info.started': 'Le moment où le processus a démarré — une date une fois ce jour passé.',
  'workbench.activityMonitor.info.processes': 'Les processus de l’application et ce que coûte chacun.',
  'workbench.activityMonitor.info.ended':
    'Sous Terminés restent ceux qui se sont terminés au cours de la dernière heure.',
  'workbench.activityMonitor.info.running': 'Ce que l’application maintient en cours d’exécution en arrière-plan.',
  'workbench.activityMonitor.info.runningDetail':
    'Un point creux signifie désactivé. La flèche ouvre l’endroit où il se gère.',
  'workbench.activityMonitor.unreadable': "Les processus n'ont pas pu être lus.",
  'workbench.activityMonitor.group.running': 'En cours',
  'workbench.activityMonitor.service.syncServer': 'Serveur de synchronisation',
  'workbench.activityMonitor.service.workflows': 'Workflows',
  'workbench.activityMonitor.service.git': 'Git',
  'workbench.activityMonitor.service.mcpServer': 'Serveur MCP',
  'workbench.activityMonitor.service.proxyCapture': 'Proxy de capture',
  'workbench.activityMonitor.service.mocks': 'Mocks',
  'workbench.activityMonitor.facts.on': 'activé',
  'workbench.activityMonitor.facts.off': 'désactivé',
  'workbench.activityMonitor.facts.notListening': "n'écoute pas sur {address}",
  'workbench.activityMonitor.facts.peersNone': 'personne de connecté',
  'workbench.activityMonitor.facts.peersConnected': 'connectés : {count} — {names}',
  'workbench.activityMonitor.facts.workflowsScheduled': 'planifiés : {count}',
  'workbench.activityMonitor.facts.workflowsNext': 'prochain {when}',
  'workbench.activityMonitor.facts.workflowsNone': 'aucun planifié',
  'workbench.activityMonitor.facts.gitBound': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} espace de travail lié',
      many: '{count} espaces de travail liés',
      other: '{count} espaces de travail liés',
    }),
  'workbench.activityMonitor.facts.gitWatching': 'surveillance des modifications',
  'workbench.activityMonitor.facts.gitWatchingCount': 'surveillance des modifications : {count}',
  'workbench.activityMonitor.facts.gitNone': 'aucun espace de travail lié',
  'workbench.activityMonitor.facts.port': 'port {port}',
  'workbench.activityMonitor.facts.ports': 'ports {ports}',
  'workbench.activityMonitor.facts.mocksRunning': 'en cours : {count}',
  'workbench.activityMonitor.facts.mocksNone': 'aucun en cours',
  'workbench.activityMonitor.peer.extension': 'Extension {browser}',
  'workbench.activityMonitor.peer.extensionUnknown': 'Extension de navigateur',
  'workbench.activityMonitor.reveal': 'Ouvrir {target}',
  'workbench.activityMonitor.info.overview': "Tous les processus de l'application, additionnés.",
  'workbench.activityMonitor.info.memoryUpperBound':
    'Une borne supérieure — la mémoire que les processus partagent est comptée une fois pour chacun.',
  'workbench.activityMonitor.summary.processCount': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} processus',
      many: '{count} processus',
      other: '{count} processus',
    }),
  'workbench.activityMonitor.summary.uptime': 'actif depuis {duration}',
  'workbench.activityMonitor.summary.range': 'dernières {duration}',
  'workbench.activityMonitor.info.cpuScale':
    'Tous les graphiques CPU partagent une même échelle — le haut correspond à toute la machine.',
  'workbench.activityMonitor.ended': 'terminé : {time}',
  'workbench.activityMonitor.peak': 'pic {percent}',
  'workbench.toolWindows.info.terminal.summary':
    'Un terminal intégré qui exécute votre shell dans un vrai pty — tout ce qui tourne dans un terminal ' +
    "autonome tourne ici, y compris la CLI oh contre l'application locale.",
  'workbench.toolWindows.info.git.summary':
    "L'historique des commits de la liaison Git de cet espace de travail — la chronologie de l'espace " +
    "de travail avec, par commit, les fichiers modifiés, la paternité et l'historique par fichier.",

  // ── Git tool window (log view) ───────────────────────────────────
  'workbench.gitLog.filterPlaceholder': 'Texte ou hash',
  'workbench.gitLog.filter.regex': 'Expression régulière',
  'workbench.gitLog.filter.matchCase': 'Respecter la casse',
  'workbench.gitLog.chip.branch': 'Branche',
  'workbench.gitLog.chip.tag': 'Tag',
  'workbench.gitLog.chip.user': 'Utilisateur',
  'workbench.gitLog.chip.date': 'Date',
  'workbench.gitLog.chip.paths': 'Chemins',
  'workbench.gitLog.menu.select': 'Sélectionner…',
  'workbench.gitLog.menu.selectInTree': "Sélectionner dans l'arborescence…",
  'workbench.gitLog.paths.treeTitle': 'Sélectionner les chemins à filtrer',
  'workbench.gitLog.paths.treeTruncated':
    "L'arborescence contient plus de fichiers que ceux listés ici. Utilisez Sélectionner… pour saisir les autres.",
  'workbench.gitLog.menu.favorites': 'Favoris',
  'workbench.gitLog.menu.clearHint': 'Appuyez sur {key} pour effacer le filtre',
  'workbench.gitLog.select.hint':
    'Sélectionnez une ou plusieurs valeurs séparées par | ou des retours à la ligne ; {key} pour terminer',
  'workbench.gitLog.select.hintLines':
    'Sélectionnez une ou plusieurs valeurs séparées par des retours à la ligne ; {key} pour terminer',
  'workbench.gitLog.select.unknown': 'Aucune branche ni aucun tag nommé {names}',
  'workbench.gitLog.user.me': 'moi',
  'workbench.gitLog.date.last24h': 'Dernières 24 heures',
  'workbench.gitLog.date.last7d': '7 derniers jours',
  'workbench.gitLog.date.title': 'Filtrer par date',
  'workbench.gitLog.date.since': 'Depuis',
  'workbench.gitLog.date.until': "Jusqu'à",
  'workbench.gitLog.modal.ok': 'OK',
  'workbench.gitLog.modal.cancel': 'Annuler',
  'workbench.gitLog.graphOptions': 'Options du graphe',
  'workbench.gitLog.sort.heading': 'Tri',
  'workbench.gitLog.sort.byDate': 'Par date de commit',
  'workbench.gitLog.sort.topo': 'Topologique',
  'workbench.gitLog.options.heading': 'Options',
  'workbench.gitLog.options.firstParent': 'Premier parent',
  'workbench.gitLog.options.noMerges': 'Sans merges',
  'workbench.gitLog.branchActions.heading': 'Actions de branche',
  'workbench.gitLog.branchActions.collapseLinear': 'Replier les branches linéaires',
  'workbench.gitLog.branchActions.expandLinear': 'Déplier les branches linéaires',
  'workbench.gitLog.cherryPick': 'Cherry-pick',
  'workbench.gitLog.viewOptions': "Options d'affichage",
  'workbench.gitLog.show.heading': 'Afficher',
  'workbench.gitLog.show.compactRefs': 'Vue compacte des références',
  'workbench.gitLog.show.tagNames': 'Noms des tags',
  'workbench.gitLog.show.longEdges': 'Arêtes longues',
  'workbench.gitLog.show.commitTimestamp': 'Horodatage du commit',
  'workbench.gitLog.show.refsOnLeft': 'Références à gauche',
  'workbench.gitLog.show.columns': 'Colonnes',
  'workbench.gitLog.columns.author': 'Auteur',
  'workbench.gitLog.columns.hash': 'Hash',
  'workbench.gitLog.columns.date': 'Date',
  'workbench.gitLog.columns.signature': 'Signature GPG',
  'workbench.gitLog.signature.good': 'Signature vérifiée',
  'workbench.gitLog.signature.unverified': "Signé — la signature n'a pas pu être vérifiée",
  'workbench.gitLog.signature.bad': "Signé — la signature n'est pas valide",
  'workbench.gitLog.signature.signer': 'Signataire : {signer}',
  'workbench.gitLog.signature.key': 'Clé : {key}',
  'workbench.gitLog.highlight.heading': 'Surligner',
  'workbench.gitLog.highlight.myCommits': 'Mes commits',
  'workbench.gitLog.highlight.mergeCommits': 'Commits de merge',
  'workbench.gitLog.highlight.currentBranch': 'Branche courante',
  'workbench.gitLog.highlight.notCherryPicked': 'Commits non cherry-pickés',
  'workbench.gitLog.goTo': 'Aller au hash/branche/tag',
  'workbench.gitLog.goTo.placeholder': 'Hash, branche ou tag',
  'workbench.gitLog.goTo.notFound': 'Aucun commit, branche ou tag de ce nom.',
  'workbench.gitLog.goTo.notListed':
    'Ce commit n’est pas dans cette liste : un filtre ou la portée des branches l’exclut.',
  'workbench.gitLog.details.showDiff': 'Afficher le diff',
  'workbench.gitLog.details.revertSelected': 'Annuler les modifications sélectionnées',
  'workbench.gitLog.viewMode.heading': "Mode d'affichage",
  'workbench.gitLog.viewMode.workspace': 'Espace de travail',
  'workbench.gitLog.viewMode.files': 'Fichiers',
  'workbench.gitLog.viewMode.tooltip': "Mode d'affichage : {mode}",
  'workbench.gitLog.details.groupFilesByDirectory': 'Grouper les fichiers par répertoire',
  'workbench.gitLog.details.layout': 'Disposition',
  'workbench.gitLog.details.showDetails': 'Afficher les détails',
  'workbench.gitLog.details.showDiffPreview': 'Aperçu du diff',

  // ── Proxy capture tool window (control strip) ──────────────────
  'workbench.proxyCapture.running': 'En cours · :{port}',
  'workbench.proxyCapture.stopped': 'Arrêté',
  'workbench.proxyCapture.start': 'Démarrer',
  'workbench.proxyCapture.stop': 'Arrêter',
  'workbench.proxyCapture.port': 'Port',
  'workbench.proxyCapture.scope': 'Périmètre de déchiffrement',
  'workbench.proxyCapture.optionsAria': 'Réglages du Proxy système',
  'workbench.proxyCapture.scopePlaceholder': 'example.com, *.example.com',
  'workbench.proxyCapture.scopeHint':
    'Seuls les hôtes listés sont déchiffrés ; tout le reste du trafic HTTPS passe en tunnel opaque.',
  'workbench.proxyCapture.scopeSaved': 'Périmètre de déchiffrement mis à jour',
  'workbench.proxyCapture.scopeFailed': 'Impossible de mettre à jour le périmètre : {message}',
  'workbench.proxyCapture.startFailed': 'Impossible de démarrer le proxy : {message}',
  'workbench.proxyCapture.emptyRunning': 'En attente de trafic proxifié…',
  'workbench.proxyCapture.emptyRunningHint':
    'Pointez n’importe quelle application — outils CLI, scripts, autre appareil — vers http://127.0.0.1:{port} pour ' +
    'capturer ses requêtes',
  'workbench.proxyCapture.emptyStopped': 'Le proxy est arrêté',
  'workbench.proxyCapture.emptyStoppedHint': 'Démarrez le proxy pour commencer à capturer le trafic',
  'workbench.proxyCapture.noCa':
    'Aucune AC approuvée — le HTTP en clair est capturé en entier ; le HTTPS reste un tunnel opaque tant qu’elle ' +
    'n’est pas installée.',
  'workbench.proxyCapture.noCaAction': 'Installer l’AC',
  'workbench.proxyCapture.routing': 'Router les navigateurs',
  'workbench.proxyCapture.routingFailed': 'Impossible de mettre à jour le routage : {message}',
  'workbench.proxyCapture.routingActiveLead':
    'Ces navigateurs envoient désormais les hôtes du périmètre de déchiffrement par le proxy de capture ; tout le ' +
    'reste reste en direct.',
  'workbench.proxyCapture.routingCaveat':
    'HTTP/3 retombe en HTTP/2 ou 1.1 sur les hôtes routés, et les points de terminaison à certificat épinglé ' +
    'peuvent échouer.',
  'workbench.proxyCapture.routingInactive': 'Les navigateurs routent les hôtes du périmètre dès que le proxy tourne.',
  'workbench.proxyCapture.routingUnsupported': '{agent} · non pris en charge',
  'workbench.proxyCapture.scopeInfo.exampleCaption': 'Exemple de périmètre',
  'workbench.proxyCapture.scopeInfo.exampleDecrypted': 'déchiffré',
  'workbench.proxyCapture.scopeInfo.exampleOpaque': 'tunnel opaque',
  'workbench.proxyCapture.scopeInfo.summary':
    'Seuls les hôtes listés sont déchiffrés (TLS) et inspectés — toute autre connexion HTTPS transite en tunnel ' +
    'opaque, jamais interceptée.',
  'workbench.proxyCapture.scopeInfo.description':
    'Une liste vide ne déchiffre rien : l’interception est toujours un choix explicite, hôte par hôte.',
  'workbench.proxyCapture.scopeInfo.patternsHeading': 'Motifs',
  'workbench.proxyCapture.scopeInfo.exactDesc': 'Nom d’hôte exact — correspond à l’apex uniquement.',
  'workbench.proxyCapture.scopeInfo.wildcardDesc': 'Tout sous-domaine — jamais l’apex lui-même.',
  'workbench.proxyCapture.scopeInfo.ipDesc': 'Un littéral IP correspond exactement.',
  'workbench.proxyCapture.routingInfo.exampleCaption': 'Exemple de routage',
  'workbench.proxyCapture.routingInfo.summary':
    'Les navigateurs connectés envoient les hôtes du périmètre de déchiffrement à travers le proxy de capture — ' +
    'aucun réglage proxy de l’OS, aucune configuration manuelle ; tout le reste reste en direct. Surtout pour les ' +
    'navigateurs impossibles à surveiller ou à déboguer directement.',
  'workbench.proxyCapture.routingInfo.description':
    'Le routage persiste jusqu’à ce que vous le désactiviez — un redémarrage de l’application ou une coupure de ' +
    'connexion ne laisse jamais le navigateur bloqué derrière un proxy mort.',
  'workbench.proxyCapture.routingInfo.behaviorHeading': 'Comportement',
  'workbench.proxyCapture.routingInfo.appliedDesc':
    'Les navigateurs Chromium appliquent un PAC généré ; Firefox route requête par requête.',
  'workbench.proxyCapture.routingInfo.failoverDesc':
    'Si le port de capture est injoignable, le trafic bascule en connexion directe — un trou de capture, jamais une ' +
    'navigation cassée.',
  'workbench.proxyCapture.routingInfo.h3Desc':
    'Les hôtes routés retombent de HTTP/3 vers HTTP/2 ou 1.1 ; les points de terminaison à épinglage de certificat ' +
    'peuvent échouer pendant le routage.',
  'workbench.proxyCapture.routingPopoverHint':
    'Route les hôtes du périmètre de déchiffrement des navigateurs connectés à travers le proxy de capture. ' +
    'Surtout pour les navigateurs impossibles à surveiller ou à déboguer directement — un onglet observable ' +
    'obtient davantage via le mode Débogage sur sa ligne.',

  // ── Fenêtre d’outils Réseau en direct (observabilité, phase 1) ──────
  'workbench.trafficMonitor.browserConnected': 'Navigateurs connectés : {count}',
  'workbench.trafficMonitor.noBrowser': 'Aucun navigateur connecté',
  'workbench.trafficMonitor.untitledTab': 'Onglet sans titre',
  'workbench.trafficMonitor.closeSourceTab': 'Fermer l’onglet',
  'workbench.trafficMonitor.railSideToRight': 'Déplacer les sources vers la droite',
  'workbench.trafficMonitor.railSideToLeft': 'Déplacer les sources vers la gauche',
  'workbench.trafficMonitor.extensionVersion': 'v{version}',
  'workbench.trafficMonitor.emptyWatching': 'En attente de trafic…',
  'workbench.trafficMonitor.emptyWatchingHint':
    'Naviguez dans l’onglet surveillé — ses requêtes apparaissent ici en direct',
  'workbench.trafficMonitor.browserTabs': 'Onglets du navigateur',
  'workbench.trafficMonitor.windowLabel': 'Fenêtre {n}',
  'workbench.trafficMonitor.proxySystem': 'Proxy · Système',
  'workbench.trafficMonitor.systemProxy': 'Proxy système',
  'workbench.trafficMonitor.systemProxyHint':
    'Trafic hors navigateur et non observable — tout ce qui est routé par le port de capture : outils CLI, ' +
    'applications natives, autres appareils',
  'workbench.trafficMonitor.emptyNoSource': 'Aucune source sélectionnée',
  'workbench.trafficMonitor.emptyNoSourceHint':
    'Choisissez dans la liste des sources un onglet de navigateur ou le Proxy système pour suivre son trafic',
  'workbench.trafficMonitor.debugTab': 'Déboguer cet onglet — fidélité maximale : corps, en-têtes exacts, timings',
  'workbench.trafficMonitor.debugAttached':
    'Onglet en cours de débogage — fidélité maximale via le débogueur du navigateur',
  'workbench.trafficMonitor.debugPinned': 'Épinglé pour le débogage — s’attache dès que le mode Débogage est activé',
  'workbench.trafficMonitor.debugPinAria': 'Basculer le débogage de cet onglet',
  'workbench.trafficMonitor.debugModeHint':
    'Mode Débogage — attache le débogueur du navigateur aux onglets du périmètre et épinglés pour obtenir corps et ' +
    'en-têtes exacts. Le navigateur affiche un bandeau sur chaque onglet attaché.',
  'workbench.trafficMonitor.captureAria': 'Options de capture pour cette source',
  'workbench.trafficMonitor.captureMenuStart': 'Démarrer la capture',
  'workbench.trafficMonitor.captureMenuStartHint':
    'Conserve le trafic récent de cette source : les agents IA connectés peuvent le lire (valeurs sensibles ' +
    'masquées), et « Enregistrer la session » l’enregistre sur disque. Regarder la vue en direct ici ne le ' +
    'nécessite jamais.',
  'workbench.trafficMonitor.captureAdvanced': 'Avancé',
  'workbench.trafficMonitor.captureDebugOptionHint':
    'Fidélité maximale via le débogueur du navigateur — corps de réponse et en-têtes exacts. Le navigateur affiche ' +
    'un bandeau de débogage.',
  'workbench.trafficMonitor.captureSaveOption': 'Enregistrer la session',
  'workbench.trafficMonitor.captureSaveOptionHint':
    'Enregistre la capture dans l’archive de sessions chiffrée sur cet ordinateur',
  'workbench.trafficMonitor.captureMenuStop': 'Arrêter la capture',
  'workbench.trafficMonitor.captureMenuStopRecordingHint': 'Termine l’enregistrement et conserve la session',
  'workbench.trafficMonitor.sessionsTitle': 'Sessions',
  'workbench.trafficMonitor.noBrowsersHint':
    "Aucun navigateur connecté. Ouvrez un navigateur avec l'extension installée, ou installez-la :",
  'workbench.trafficMonitor.installExtension': "Installer l'extension {browser}",
  'workbench.trafficMonitor.watchConsentOff': 'Vue désactivée',
  'workbench.trafficMonitor.watchConsentOffHint':
    "L'extension de ce navigateur n'autorise pas l'application de bureau à voir son trafic, son stockage ni sa " +
    "console. Les règles et la synchronisation continuent de fonctionner. Activez « Laisser l'application de " +
    "bureau voir ce navigateur » dans les paramètres de l'extension pour l'observer ici.",
  'workbench.trafficMonitor.watchConsentOffEmpty': 'La vue en direct est désactivée dans ce navigateur',
  'workbench.trafficMonitor.watchConsentOffEmptyHint':
    "Activez « Laisser l'application de bureau voir ce navigateur » dans les paramètres de l'extension pour " +
    'observer ici le trafic, le stockage et la console de cet onglet',

  // ── La section SESSIONS du rail (l'archive des sessions, dans le rail) ──
  'workbench.trafficSessions.empty': 'Aucune session enregistrée pour l’instant',
  'workbench.trafficSessions.emptyHint':
    'Capturez une source dans le panneau Trafic avec « Enregistrer la session » activé — les sessions ' +
    'enregistrées arrivent ici',
  'workbench.trafficSessions.stateRecording': 'Enregistrement',
  'workbench.trafficSessions.stateSealing': 'Scellement…',
  'workbench.trafficSessions.move': 'Déplacer vers un dossier',
  'workbench.trafficSessions.moveNew': 'Nouveau dossier…',
  'workbench.trafficSessions.moveNone': 'Retirer du dossier',
  'workbench.trafficSessions.deleteTitle': 'Supprimer cette session ?',
  'workbench.trafficSessions.deleteBody':
    '« {name} » et toutes les données enregistrées que seule cette session référence sont supprimées du disque.',
  'workbench.trafficSessions.deleteOk': 'Supprimer',
  'workbench.trafficSessions.deleteGroupTitle': 'Supprimer « {name} » ?',
  'workbench.trafficSessions.deleteGroupBody':
    'Ses {count} sessions et toutes les données enregistrées que seules elles référencent sont supprimées du disque.',

  // ── Onglet de relecture de session (C6) ─────────────────────────────
  'workbench.sessionReplay.empty': 'Cette session n’a enregistré aucune requête',
  'workbench.sessionReplay.emptyHint':
    'La source était capturée, mais aucun trafic ne l’a traversée pendant l’enregistrement',
  'workbench.sessionReplay.unavailableTitle': 'Impossible d’ouvrir cette session',
  'workbench.sessionReplay.unavailableBody':
    'Les données enregistrées sont manquantes ou endommagées, ou elles sont chiffrées avec une clé que cette application ne détient plus.',
  'workbench.gitLog.refresh': 'Actualiser',
  'workbench.gitLog.empty':
    'Aucun commit pour le moment — les commits arrivent selon la cadence configurée, ou committez manuellement dans Paramètres › Git.',
  'workbench.gitLog.logTab': 'Log : {branch}',
  'workbench.gitLog.logTabAll': 'Log',
  'workbench.gitLog.searchTab': 'Recherche : {text}',
  'workbench.gitLog.closeTab': "Fermer l'onglet",
  'workbench.gitLog.newLogTab': 'Nouvel onglet Log',
  'workbench.gitLog.tabMenu': 'Options des onglets',
  'workbench.gitLog.console.tab': 'Console',
  'workbench.gitLog.console.show': 'Afficher la console Git',
  'workbench.gitLog.console.empty': "Les commandes Git exécutées par l'application dans ce dépôt apparaîtront ici.",
  'workbench.gitLog.tabMenu.settings': 'Paramètres',
  'workbench.gitLog.options.showOnDoubleClick': 'Afficher au double-clic',
  'workbench.gitLog.options.showOnDoubleClick.diff': 'Diff',
  'workbench.gitLog.options.showOnDoubleClick.source': 'Source',
  'workbench.gitLog.options.closeAll': 'Tout fermer',
  'workbench.gitLog.console.softWrap': 'Retour à la ligne',
  'workbench.gitLog.console.scrollToEnd': 'Aller à la fin',
  'workbench.gitLog.console.clearAll': 'Tout effacer',
  'workbench.gitLog.console.foldOptions': 'Replier les options',
  'workbench.gitLog.console.shortenPaths': 'Raccourcir les chemins',
  'workbench.gitLog.noMatches': 'Aucun commit ne correspond aux filtres',
  'workbench.gitLog.resetFilters': 'Réinitialiser les filtres',
  'workbench.gitLog.loading': 'Chargement des commits…',
  'workbench.gitLog.selectCommit': 'Sélectionnez un commit pour voir ses modifications',
  'workbench.gitLog.noneSelected': 'Aucun commit sélectionné',
  'workbench.gitLog.commitsSelected': '{count} commits sélectionnés',
  'workbench.gitLog.loadFailed': "Impossible de charger l'historique : {detail}",
  'workbench.gitLog.patternTimeout':
    "L'expression régulière a manqué de temps avant d'atteindre tout l'historique. Essayez-en une plus simple.",
  'workbench.gitLog.authorLine': '{author} <{email}> le {date}',
  'workbench.gitLog.coAuthors': 'Co-écrit par {authors}',
  'workbench.gitLog.filesHeading': 'Fichiers modifiés',
  'workbench.gitLog.filesCount': '{count} fichiers',
  'workbench.gitLog.noFilesChanged': 'Aucun fichier modifié',
  'workbench.gitLog.parents.changesTo': 'Modifications par rapport à {sha} {subject}',
  'workbench.gitLog.parents.merged': 'Fusionnés avec des conflits',
  'workbench.gitLog.parents.noneMerged': 'Aucun conflit fusionné',
  'workbench.gitLog.expandAll': 'Tout développer',
  'workbench.gitLog.collapseAll': 'Tout réduire',
  'workbench.gitLog.date.today': 'Aujourd’hui {time}',
  'workbench.gitLog.date.yesterday': 'Hier {time}',
  'workbench.gitLog.diff.title': 'Diff — {path}',
  'workbench.gitLog.diff.binary': 'Fichier binaire — pas d’aperçu texte.',
  'workbench.gitLog.diff.tooLarge': 'Fichier trop volumineux pour l’aperçu ({size} Ko).',
  'workbench.gitDiff.previous': 'Différence précédente',
  'workbench.gitDiff.next': 'Différence suivante',
  'workbench.gitDiff.previousFile': 'Fichier précédent',
  'workbench.gitDiff.nextFile': 'Fichier suivant',
  'workbench.gitDiff.include': 'Inclure dans le commit',
  'workbench.gitDiff.revert': 'Annuler la modification',
  'workbench.gitDiff.revert.changed': 'Rien n’a été écrit : le fichier a changé depuis la lecture de ce diff.',
  'workbench.gitDiff.revert.failed': 'Impossible d’écrire le fichier : {detail}',
  'workbench.gitDiff.count.included': '{differences}, incluses : {included}',
  'workbench.gitDiff.taken': '{taken} sur {total} modifications',
  'workbench.gitDiff.files': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} fichier',
      many: '{count} fichiers',
      other: '{count} fichiers',
    }),
  'workbench.gitDiff.collapse': 'Replier les fragments inchangés',
  'workbench.gitDiff.count.none': 'Aucune différence',
  'workbench.gitDiff.count.different': 'Les contenus sont différents',
  'workbench.gitDiff.count': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} différence',
      many: '{count} différences',
      other: '{count} différences',
    }),
  'workbench.gitDiff.viewer.heading': 'Visionneuse',
  'workbench.gitDiff.viewer.sideBySide': 'Visionneuse côte à côte',
  'workbench.gitDiff.viewer.unified': 'Visionneuse unifiée',
  'workbench.gitDiff.settings': 'Paramètres',
  'workbench.gitDiff.settings.alignChanges': 'Aligner les modifications dans la vue côte à côte',
  'workbench.gitDiff.settings.syncScroll': 'Synchroniser le défilement',
  'workbench.gitDiff.settings.separateWindow': 'Afficher le diff dans une fenêtre séparée',
  'workbench.gitDiff.ignore.heading': 'Ignorer les différences',
  'workbench.gitDiff.ignore.none': 'Aucune',
  'workbench.gitDiff.ignore.trim': 'Supprimer les espaces en début et en fin de ligne',
  'workbench.gitDiff.ignore.whitespace': 'Ignorer les espaces',
  'workbench.gitDiff.ignore.whitespaceAndEmptyLines': 'Ignorer les espaces et les lignes vides',
  'workbench.gitDiff.ignore.formatting': 'Ignorer la mise en forme',
  'workbench.gitDiff.highlight.heading': 'Mise en évidence des différences',
  'workbench.gitDiff.highlight.lines': 'Lignes',
  'workbench.gitDiff.highlight.words': 'Mots',
  'workbench.gitDiff.highlight.split': 'Modifications scindées',
  'workbench.gitDiff.highlight.characters': 'Caractères',
  'workbench.gitDiff.highlight.none': 'Aucune',
  'workbench.gitDiff.appearance': 'Apparence',
  'workbench.gitDiff.appearance.showWhitespaces': 'Afficher les espaces',
  'workbench.gitDiff.appearance.showLineNumbers': 'Afficher les numéros de ligne',
  'workbench.gitDiff.appearance.showIndentGuides': 'Afficher les guides d’indentation',
  'workbench.gitDiff.appearance.softWrap': 'Retour à la ligne automatique',
  'workbench.gitDiff.help': 'Aide',
  'workbench.gitDiff.notice.hide': 'Masquer',
  'workbench.gitDiff.notice.identical': 'Les contenus sont identiques',
  'workbench.gitDiff.notice.lineSeparators': 'Les contenus ne diffèrent que par les séparateurs de ligne',
  'workbench.gitDiff.notice.ignored': 'Les contenus n’ont que des différences ignorées',
  'workbench.gitDiff.fold': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} ligne inchangée',
      many: '{count} lignes inchangées',
      other: '{count} lignes inchangées',
    }),
  'workbench.gitDiff.fold.expand': 'Développer',
  'workbench.gitDiff.readOnly': 'Lecture seule',
  'workbench.gitDiff.side.workingTree': 'Arbre de travail',
  'workbench.gitDiff.loadFailed': 'Impossible de charger le diff : {detail}',
  'workbench.gitLog.rail.hide': 'Masquer les branches Git',
  'workbench.gitLog.rail.show': 'Afficher les branches Git',
  'workbench.gitLog.rail.branchesStrip': 'Branches',
  'workbench.gitLog.rail.newBranch': 'Nouvelle branche',
  'workbench.gitLog.rail.updateSelected': 'Mettre à jour la sélection (Fast-Forward)',
  'workbench.gitLog.rail.deleteBranch': 'Supprimer la branche',
  'workbench.gitLog.rail.compareWithCurrent': 'Comparer avec la branche actuelle',
  'workbench.gitLog.rail.showMyBranches': 'Afficher mes branches',
  'workbench.gitLog.rail.fetch': 'Récupérer',
  'workbench.gitLog.rail.toggleFavorite': 'Ajouter/retirer des favoris',
  'workbench.gitLog.rail.navigateToHead': 'Aller à la tête de la branche sélectionnée dans le journal',
  'workbench.gitLog.rail.paneSettings': 'Paramètres du volet des branches',
  'workbench.gitLog.rail.singleClickHeading': 'Au simple clic',
  'workbench.gitLog.rail.singleClickFilter': 'Mettre à jour le filtre de branche',
  'workbench.gitLog.rail.singleClickNavigate': 'Aller à la tête de la branche dans le journal',
  'workbench.gitLog.rail.showTags': 'Afficher les tags',
  'workbench.gitLog.rail.groupByPrefix': 'Grouper les branches par préfixe',
  'workbench.gitLog.rail.expandAll': 'Tout développer',
  'workbench.gitLog.rail.collapseAll': 'Tout réduire',
  'workbench.gitLog.rail.moreActions': 'Autres actions',
  'workbench.gitLog.createBranch.title': 'Créer une branche depuis {from}',
  'workbench.gitLog.createBranch.nameLabel': 'Nom de la branche :',
  'workbench.gitLog.createBranch.checkout': 'Basculer sur la branche',
  'workbench.gitLog.createBranch.overwrite': 'Écraser la branche existante',
  'workbench.gitLog.createBranch.create': 'Créer',
  'workbench.gitLog.createBranch.cancel': 'Annuler',
  'workbench.gitLog.createBranch.exists': 'La branche {name} existe déjà — cochez Écraser pour la réinitialiser.',
  'workbench.gitLog.createBranch.failed': 'Impossible de créer la branche : {detail}',
  'workbench.gitLog.createBranch.checkedOut': 'Nouvelle branche {branch} créée depuis {from} et extraite',
  'workbench.gitLog.createTag.title': 'Créer un tag sur {sha}',
  'workbench.gitLog.createTag.nameLabel': 'Nom du tag :',
  'workbench.gitLog.createTag.create': 'Créer',
  'workbench.gitLog.createTag.exists': 'Le tag {name} existe déjà.',
  'workbench.gitLog.createTag.failed': 'Impossible de créer le tag : {detail}',
  'workbench.gitLog.createTag.created': 'Tag {name} créé sur {sha}',
  'workbench.gitLog.createPatch.copied': 'Patch copié dans le presse-papiers',
  'workbench.gitLog.createPatch.failed': 'Impossible de créer le patch : {detail}',
  'workbench.gitLog.createPatch.empty':
    'Rien à mettre dans un patch : un commit de fusion n’a pas de modifications propres.',
  'workbench.gitLog.createPatch.tooLarge': 'Le patch est trop volumineux pour être créé ici.',
  'workbench.gitLog.deleteBranch.deleted': 'Branche supprimée : {branch}',
  'workbench.gitLog.deleteBranch.restore': 'Restaurer',
  'workbench.gitLog.deleteBranch.failed': 'Impossible de supprimer la branche : {detail}',
  'workbench.gitLog.deleteTag.deleted': 'Tag supprimé : {name}',
  'workbench.gitLog.deleteTag.failed': 'Impossible de supprimer le tag : {detail}',
  'workbench.gitLog.pushTag.pushed': 'Tag {name} poussé vers {remote}',
  'workbench.gitLog.pushTag.upToDate': '{remote} a déjà le tag {name}',
  'workbench.gitLog.pushTag.failed': 'Impossible de pousser le tag : {detail}',
  'workbench.gitLog.pushTag.exists': 'Le dépôt distant a un autre tag nommé {name}.',
  'workbench.gitLog.pushTag.severalRemotes':
    'Plusieurs dépôts distants sont définis et la branche actuelle n’en suit aucun.',
  'workbench.gitLog.updateBranch.noUpstream': '{branch} n’a pas de branche amont pour la mise à jour.',
  'workbench.gitLog.updateBranch.failed': 'Impossible de mettre à jour {branch} : {detail}',
  'workbench.gitLog.pull.noUpstream': 'La branche actuelle n’a pas de branche amont pour le pull.',
  'workbench.gitLog.fetch.noRemote': 'Aucun dépôt distant configuré.',
  'workbench.gitLog.fetch.failed': 'Échec de la récupération : {detail}',
  'workbench.gitRemotes.title': 'Dépôts distants Git',
  'workbench.gitRemotes.name': 'Nom',
  'workbench.gitRemotes.url': 'URL',
  'workbench.gitRemotes.empty': 'Aucun dépôt distant configuré.',
  'workbench.gitRemotes.add': 'Ajouter un dépôt distant',
  'workbench.gitRemotes.edit': 'Modifier le dépôt distant',
  'workbench.gitRemotes.remove': 'Supprimer le dépôt distant',
  'workbench.gitRemotes.define.title': 'Définir un dépôt distant',
  'workbench.gitRemotes.define.fetch': 'Récupérer le dépôt distant',
  'workbench.gitRemotes.define.nameEmpty': 'Saisissez un nom de dépôt distant.',
  'workbench.gitRemotes.define.nameInvalid':
    'Un nom de dépôt distant utilise des lettres, des chiffres, des points, des tirets et des traits de soulignement.',
  'workbench.gitRemotes.define.urlEmpty': 'Saisissez une URL.',
  'workbench.gitRemotes.define.urlInvalid': 'Une URL ne peut pas commencer par un tiret.',
  'workbench.gitRemotes.define.urlRefused': 'Seule une URL https, http, ssh ou git peut être définie depuis ici.',
  'workbench.gitRemotes.exists': 'Le dépôt distant {name} existe déjà.',
  'workbench.gitRemotes.unknown': 'Le dépôt distant {name} n’existe plus.',
  'workbench.gitRemotes.failed': 'Impossible de mettre à jour les dépôts distants : {detail}',
  'workbench.gitRemotes.listFailed': 'Impossible de lire les dépôts distants : {detail}',
  'workbench.gitRemotes.removeConfirm': 'Supprimer le dépôt distant {name} ?',
  'workbench.gitRemotes.removeConfirmBody': 'Ses branches de suivi distantes sont également supprimées.',
  'workbench.gitRemotes.removeOk': 'Supprimer',
  'workbench.gitLog.shallow.tag': 'Clone superficiel',
  'workbench.gitLog.shallow.tooltip':
    'Ce clone a un historique tronqué. Le journal et la comparaison s’arrêtent à la limite, et un pull ou un merge qui la dépasse traite chaque fichier distant comme modifié. Exécutez git fetch --unshallow pour le compléter.',
  'workbench.gitLog.compareTab': 'Comparer : {a} et {b}',
  'workbench.gitLog.compare.onlyIn': 'Commits présents dans {a} mais absents de {b}',
  'workbench.gitLog.compare.containsAll': '{a} contient tous les commits de {b}',
  'workbench.gitLog.compare.failed': 'Impossible de comparer : {detail}',
  'workbench.gitLog.refMenu.checkout': 'Checkout',
  'workbench.gitLog.refMenu.newBranchFrom': 'Nouvelle branche depuis {name}…',
  'workbench.gitLog.refMenu.checkoutAndRebase': 'Checkout et rebase sur {current}',
  'workbench.gitLog.refMenu.compareWithCurrent': 'Comparer avec la branche courante',
  'workbench.gitLog.refMenu.showDiffWithWorkingTree': 'Afficher le diff avec l’arbre de travail',
  'workbench.gitLog.refMenu.rebaseCurrentOnto': 'Rebase de la branche courante sur {name}',
  'workbench.gitLog.refMenu.mergeIntoCurrent': 'Fusionner {name} dans {current}',
  'workbench.gitLog.refMenu.update': 'Mettre à jour (Fast-Forward)',
  'workbench.gitLog.refMenu.updateCurrent': 'Mettre à jour (Pull)',
  'workbench.gitLog.refMenu.push': 'Pousser…',
  'workbench.gitLog.refMenu.pushTag': 'Pousser',
  'workbench.gitLog.refMenu.rename': 'Renommer…',
  'workbench.gitLog.refMenu.delete': 'Supprimer',
  'workbench.gitLog.commitMenu.copyRevision': 'Copier le numéro de révision',
  'workbench.gitLog.commitMenu.createPatch': 'Créer un patch…',
  'workbench.gitLog.commitMenu.copyAsPatch': 'Copier comme patch dans le presse-papiers',
  'workbench.gitLog.commitMenu.checkoutRevision': 'Checkout de la révision',
  'workbench.gitLog.commitMenu.compareWithLocal': 'Comparer avec la copie locale',
  'workbench.gitLog.commitMenu.revert': 'Annuler le commit (revert)',
  'workbench.gitLog.commitMenu.goToChild': 'Aller au commit enfant',
  'workbench.gitLog.commitMenu.goToParent': 'Aller au commit parent',
  'workbench.gitBranch.widget.aria': 'Branche Git : {branch}',
  'workbench.gitBranch.widget.detached': 'HEAD · {sha}',
  'workbench.gitBranch.widget.behind': 'Commits entrants : {count}',
  'workbench.gitBranch.widget.ahead': 'Commits sortants : {count}',
  'workbench.gitBranch.widget.operation.rebase': 'Rebase en cours sur {branch}',
  'workbench.gitBranch.widget.operation.merge': 'Fusion en cours sur {branch}',
  'workbench.gitBranch.widget.operation.cherryPick': 'Cherry-pick en cours sur {branch}',
  'workbench.gitBranch.widget.operation.revert': 'Revert en cours sur {branch}',
  'workbench.gitBranch.widget.operation.bisect': 'Bisect en cours sur {branch}',
  'workbench.gitBranch.placeholder.label': 'Git',
  'workbench.gitBranch.placeholder.local.body':
    'Conservez cet espace de travail dans un dossier, en fichiers texte, et travaillez dessus avec Git : commit, branches, pull et push.',
  'workbench.gitBranch.placeholder.local.action': 'Lier un dossier…',
  'workbench.gitBranch.placeholder.desktop.body':
    "Conservez un espace de travail dans un dépôt Git et faites vos commits, branches, pull et push depuis l'application de bureau.",
  'workbench.gitBranch.placeholder.server.body':
    "Ce serveur peut conserver un espace de travail dans un dossier Git qui lui est propre. Les fenêtres Git et Commit sont dans l'application de bureau.",
  'workbench.gitBranch.placeholder.server.action': 'Ouvrir Administration › Git',
  'workbench.gitBranch.abort.rebase': 'Abandonner le rebase',
  'workbench.gitBranch.abort.merge': 'Abandonner la fusion',
  'workbench.gitBranch.abort.cherryPick': 'Abandonner le cherry-pick',
  'workbench.gitBranch.abort.revert': 'Abandonner le revert',
  'workbench.gitBranch.abort.bisect': 'Terminer le bisect',
  'workbench.gitBranch.abort.confirmBody':
    'La branche et ses fichiers reviennent à leur état de départ. Ce qui a été résolu depuis est abandonné.',
  'workbench.gitBranch.abort.done': 'La branche est revenue à son état de départ',
  'workbench.gitBranch.abort.failed': 'Abandon impossible : {detail}',
  'workbench.gitBranch.popup.search': 'Rechercher des branches et des actions',
  'workbench.gitBranch.popup.settings': 'Paramètres du menu des branches',
  'workbench.gitBranch.popup.noMatches': 'Aucune branche ni action ne correspond',
  'workbench.gitBranch.action.updateWorkspace': 'Mettre à jour l’espace de travail (Pull)',
  'workbench.gitBranch.action.commit': 'Commit…',
  'workbench.gitBranch.action.push': 'Push…',
  'workbench.gitBranch.action.newBranch': 'Nouvelle branche…',
  'workbench.gitBranch.action.checkoutRevision': 'Checkout du tag ou de la révision…',
  'workbench.gitBranch.checkoutRevision.title': 'Checkout du tag ou de la révision',
  'workbench.gitLog.jumpToSource.noEditor': 'Aucun éditeur pour {path}',
  'workbench.gitBranch.group.recent': 'Récentes',
  'workbench.gitPush.title': 'Pousser les commits vers {folder}',
  'workbench.gitPush.noUpstream': "l'upstream est défini au premier push",
  'workbench.gitPush.nothing': 'Tout est à jour. Rien à pousser.',
  'workbench.gitPush.detached': 'HEAD est détaché. Basculez sur une branche pour pousser.',
  'workbench.gitPush.push': 'Pousser',
  'workbench.gitPush.cancel': 'Annuler',
  'workbench.gitPush.tags.label': 'Pousser les tags :',
  'workbench.gitPush.tags.all': 'Tous',
  'workbench.gitPush.tags.branch': 'Branche courante',
  'workbench.gitPush.tags.sent': 'Tags poussés : {count}',
  'workbench.gitPush.tags.exists': 'Non poussés, le dépôt distant a un autre tag de ce nom : {names}',
  'workbench.gitPush.tags.failed': 'Impossible de pousser les tags : {detail}',
  'workbench.gitPush.rejected.title': 'Push refusé',
  'workbench.gitPush.rejected.body':
    'Le push de la branche actuelle « {branch} » a été refusé. Les modifications distantes doivent être fusionnées avant de pousser.',
  'workbench.gitPush.rejected.merge': 'Fusionner',
  'workbench.gitPush.failed': 'Impossible de lister les commits à pousser : {detail}',
  'workbench.gitBranch.pushNoPermission':
    'Le dépôt distant a refusé le push : permission manquante. « Commit et Push » dans la fenêtre Commit peut publier le travail sur une nouvelle branche.',
  'workbench.gitLog.switch.checkedOut': 'Checkout de {branch} effectué',
  'workbench.gitLog.switch.failed': 'Impossible de faire le checkout de {branch} : {detail}',
  'workbench.gitLog.switch.dirtyTitle': 'Vous avez des modifications non commitées',
  'workbench.gitLog.switch.dirtyBody': ({ count, branch }, locale) =>
    formatMessage(
      plural(locale, Number(count), {
        one: 'Commitez, remisez ou abandonnez {count} modification non commitée avant de basculer vers {branch}.',
        many: 'Commitez, remisez ou abandonnez {count} modifications non commitées avant de basculer vers {branch}.',
        other: 'Commitez, remisez ou abandonnez {count} modifications non commitées avant de basculer vers {branch}.',
      }),
      { branch: String(branch) },
    ),
  'workbench.gitLog.switch.commit': 'Commiter puis basculer',
  'workbench.gitLog.switch.stash': 'Remiser puis basculer',
  'workbench.gitLog.switch.discard': 'Abandonner les modifications',
  'workbench.gitLog.switch.discardConfirm.title': 'Abandonner les modifications non commitées ?',
  'workbench.gitLog.switch.discardConfirm.body':
    'Toutes les modifications non commitées sont supprimées, y compris les nouveaux fichiers. Cette action est irréversible.',
  'workbench.gitLog.switch.discardConfirm.ok': 'Abandonner',
  'workbench.gitLog.merge.done': '{ref} fusionnée dans {branch} ({sha})',
  'workbench.gitLog.merge.upToDate': '{branch} contient déjà {ref}',
  'workbench.gitLog.merge.doneShallow':
    '{ref} fusionnée dans {branch}. Le clone superficiel masque l’historique commun, chaque fichier de {ref} a donc été traité comme modifié.',
  'workbench.gitLog.merge.doneUnrelated':
    '{ref} fusionnée dans {branch}. Les historiques n’ont aucun commit commun, chaque fichier de {ref} a donc été traité comme modifié.',
  'workbench.gitLog.merge.failed': 'Impossible de fusionner {ref} : {detail}',
  'workbench.gitLog.keptLocal':
    'Les deux côtés ont modifié {files}. Votre version a été conservée et la modification entrante n’a pas été appliquée.',
  'workbench.gitLog.indexLocked': 'Un autre processus Git utilise ce dépôt. Réessayez dans un instant.',
  'workbench.gitLog.applyCommit.picked': 'Cherry-pick terminé',
  'workbench.gitLog.applyCommit.reverted': 'Revert terminé',
  'workbench.gitLog.working.cherryPick': 'Cherry-pick de {commit} en cours…',
  'workbench.gitLog.working.revert': 'Revert de {commit} en cours…',
  'workbench.gitLog.working.checkout': 'Checkout de {branch} en cours…',
  'workbench.gitLog.working.patch': 'Création du patch…',
  'workbench.gitLog.working.fetch': 'Récupération en cours…',
  'workbench.gitLog.working.pull': 'Pull en cours…',
  'workbench.gitLog.working.merge': 'Fusion de {ref} en cours…',
  'workbench.gitLog.working.update': 'Mise à jour de {branch}…',
  'workbench.gitLog.working.push': 'Push en cours…',
  'workbench.gitLog.working.commit': 'Commit en cours…',
  'workbench.gitLog.working.add': 'Ajout au VCS…',
  'workbench.gitLog.working.ignore': 'Mise à jour des fichiers ignorés…',
  'workbench.gitLog.working.rollback': 'Annulation des modifications…',
  'workbench.gitLog.working.delete': 'Suppression…',
  'workbench.gitLog.working.deleteBranch': 'Suppression de {branch}…',
  'workbench.gitLog.working.restoreBranch': 'Restauration de {branch}…',
  'workbench.gitLog.working.createBranch': 'Création de {branch}…',
  'workbench.gitLog.working.createTag': 'Création du tag {name}…',
  'workbench.gitLog.working.deleteTag': 'Suppression du tag {name}…',
  'workbench.gitLog.working.restoreTag': 'Restauration du tag {name}…',
  'workbench.gitLog.working.revertChange': 'Annulation d’une modification…',
  'workbench.gitLog.working.pushTag': 'Push du tag {name} en cours…',
  'workbench.gitLog.working.addRemote': 'Ajout du dépôt distant {name}…',
  'workbench.gitLog.working.updateRemote': 'Mise à jour du dépôt distant {name}…',
  'workbench.gitLog.working.removeRemote': 'Suppression du dépôt distant {name}…',
  'workbench.gitLog.working.checkRemote': "Vérification de l'URL…",
  'workbench.gitLog.working.resolveForcePush': "Résolution de l'historique réécrit…",
  'workbench.gitLog.applyCommit.pickFailed': 'Impossible de faire le cherry-pick de {commit} : {detail}',
  'workbench.gitLog.applyCommit.revertFailed': 'Impossible d’annuler {commit} : {detail}',
  'workbench.gitLog.applyCommit.pickEmpty':
    'Rien à reprendre de {commit} : la branche contient déjà cette modification.',
  'workbench.gitLog.applyCommit.revertEmpty':
    'Rien à annuler dans {commit} : la branche ne contient plus cette modification.',
  'workbench.gitLog.applyCommit.conflicts':
    'La branche et le commit {commit} ont tous deux modifié {files}. Rien n’a été appliqué.',
  'workbench.gitLog.applyCommit.conflictsTooLarge':
    'La branche et le commit {commit} ont tous deux modifié {files}, et les fichiers sont trop volumineux pour être résolus ici. Rien n’a été appliqué.',
  'workbench.gitLog.applyCommit.unsupported':
    'Le commit {commit} n’a pas de modification unique à appliquer : c’est un merge ou le premier commit.',
  'workbench.gitLog.applyCommit.leftOut':
    'Une partie de la modification a été laissée de côté, car la branche ne lui correspond pas : {files}.',
  'workbench.gitLog.applyCommit.localFirst':
    'Vos modifications non commitées dans {files} ont d’abord été enregistrées dans un commit distinct.',
  'workbench.gitLog.applyCommit.localChanges.title': 'Commiter d’abord vos modifications dans ces fichiers ?',
  'workbench.gitLog.applyCommit.localChanges.body':
    'Le commit {commit} modifie des fichiers qui contiennent vos modifications non commitées. Ces modifications sont d’abord enregistrées dans un commit distinct. Le reste de vos modifications non commitées ne change pas.',
  'workbench.gitLog.applyCommit.localChanges.okPick': 'Commiter puis cherry-pick',
  'workbench.gitLog.applyCommit.localChanges.okRevert': 'Commiter puis revert',
  'workbench.gitLog.localChanges.pullBody':
    'Le pull modifie des fichiers qui contiennent vos modifications non commitées. Ces modifications sont d’abord enregistrées dans un commit distinct, l’historique les conserve donc quoi qu’apporte le pull. Le reste de vos modifications non commitées ne change pas.',
  'workbench.gitLog.localChanges.mergeBody':
    'La fusion de {ref} modifie des fichiers qui contiennent vos modifications non commitées. Ces modifications sont d’abord enregistrées dans un commit distinct, l’historique les conserve donc quoi qu’apporte la fusion. Le reste de vos modifications non commitées ne change pas.',
  'workbench.gitLog.localChanges.okPull': 'Commiter puis pull',
  'workbench.gitLog.localChanges.okMerge': 'Commiter puis fusionner',
  'workbench.gitLog.applyCommit.resolvePickTitle': 'Cherry-pick de {commit} : résoudre les conflits',
  'workbench.gitLog.applyCommit.resolveRevertTitle': 'Revert de {commit} : résoudre les conflits',
  'workbench.gitLog.applyCommit.resolveStale':
    'La branche a changé pendant que vous résolviez les conflits. Vérifiez-les à nouveau.',
  'workbench.gitLog.resolve.pullTitle': 'Pull : résoudre les conflits',
  'workbench.gitLog.resolve.mergeTitle': 'Fusion de {ref} : résoudre les conflits',
  'workbench.gitLog.resolve.filesBody':
    'Les deux côtés ont modifié ces fichiers. Rien n’a encore été écrit. Acceptez un côté pour les valeurs que les deux ont modifiées, ou examinez chaque conflit vous-même.',
  'workbench.gitLog.resolve.review': 'Examiner les conflits',
  'workbench.gitLog.resolve.keepMine': 'Garder la mienne',
  'workbench.gitLog.resolve.otherFiles': 'Fichiers',
  'workbench.gitLog.resolve.partDetails': 'Détails',
  'workbench.gitLog.resolve.partSecretNames': 'Noms des secrets',
  'workbench.gitLog.resolve.partSecretValues': 'Valeurs des secrets',
  'workbench.gitLog.resolve.workspaceFile': 'Espace de travail',
  'workbench.gitLog.resolve.tooLarge':
    'Les deux côtés ont modifié {files}, et les fichiers sont trop volumineux pour être résolus ici. Rien n’a été modifié.',
  'workbench.gitLog.forcePush.title': 'L’historique distant a été réécrit',
  'workbench.gitLog.forcePush.body':
    'La branche distante ne contient plus l’historique synchronisé la dernière fois ({sha}). Pull, push et fusion attendent votre choix — rien ne change tant que vous n’avez pas décidé.',
  'workbench.gitLog.forcePush.abandon': 'Abandonner les changements locaux',
  'workbench.gitLog.forcePush.abandonConfirm.title': 'Abandonner les changements locaux ?',
  'workbench.gitLog.forcePush.abandonConfirm.body':
    'Les commits locaux depuis la dernière synchronisation sont abandonnés et l’historique distant réécrit devient l’état du workspace.',
  'workbench.gitLog.forcePush.abandonConfirm.ok': 'Abandonner',
  'workbench.gitLog.forcePush.rescue': 'Préserver sur une branche de secours',
  'workbench.gitLog.forcePush.reapply': 'Réappliquer par-dessus',
  'workbench.gitLog.forcePush.resolved': 'Historique réécrit accepté ({sha})',
  'workbench.gitLog.forcePush.rescued': 'Historique local préservé sur {branch}',
  'workbench.gitLog.forcePush.failed': 'Résolution impossible : {detail}',
  'workbench.gitLog.fileMenu.showDiff': 'Afficher le diff',
  'workbench.gitLog.fileMenu.showHistory': 'Afficher l’historique',
  'workbench.gitLog.fileMenu.showCurrentRevision': 'Afficher la révision courante',
  'workbench.gitLog.fileMenu.jumpToSource': 'Aller à la source',
  'workbench.gitLog.fileHistory.title': 'Historique : {path}',
  'workbench.gitLog.fileHistory.empty': 'Aucun commit ne touche ce fichier.',
  'workbench.gitLog.fileHistory.failed': 'Impossible de lire l’historique : {detail}',

  // ── Commit tool window ───────────────────────────────────────────
  'workbench.toolWindows.commit': 'Git · Commit',
  'workbench.toolWindows.info.commit.summary':
    'Committez les modifications de la liaison Git de cet espace de travail — arborescence de ' +
    'modifications cochable, message de commit, et Commit / Commit et pousser avec votre propre identité ' +
    'git et vos hooks.',
  'workbench.commitTool.groups.changes': 'Modifications',
  'workbench.commitTool.oneFile': '1 fichier',
  'workbench.commitTool.oneDirectory': '1 répertoire',
  'workbench.commitTool.directoriesCount': '{count} répertoires',
  'workbench.commitTool.dirsAndFiles': '{dirs} et {files}',
  'workbench.commitTool.renamedFrom': '- renommé depuis {name}',
  'workbench.commitTool.groups.unversioned': 'Fichiers non versionnés',
  'workbench.commitTool.groups.ignored': 'Fichiers ignorés',
  'workbench.commitTool.refresh': 'Actualiser',
  'workbench.commitTool.rollback': 'Annuler les modifications…',
  'workbench.commitTool.shelve': 'Mettre de côté silencieusement',
  'workbench.commitTool.show': 'Afficher',
  'workbench.commitTool.ignoredFiles': 'Fichiers ignorés',
  'workbench.commitTool.selectOpened': 'Sélectionner le fichier ouvert dans la vue des modifications',
  'workbench.commitTool.amend': 'Amender',
  'workbench.commitTool.historyTooltip': 'Historique des messages de commit',
  'workbench.commitTool.historyEmpty': 'Aucun message committé pour l’instant',
  'workbench.commitTool.messagePlaceholder': 'Message de commit',
  'workbench.commitTool.commit': 'Commit',
  'workbench.commitTool.commitAndPush': 'Commit et pousser',
  'workbench.commitTool.amendCommit': 'Amender le commit',
  'workbench.commitTool.amendCommitAndPush': 'Amender le commit et pousser',
  'workbench.commitTool.amendBy': 'Par',
  'workbench.commitTool.optionsTooltip': 'Afficher les options de commit',
  'workbench.commitTool.options.gitSection': 'Git',
  'workbench.commitTool.options.signOff': 'Commit avec sign-off',
  'workbench.commitTool.options.runGitHooks': 'Exécuter les hooks Git',
  'workbench.commitTool.counter.modified': '{count} modifié(s)',
  'workbench.commitTool.counter.added': '{count} ajouté(s)',
  'workbench.commitTool.counter.deleted': '{count} supprimé(s)',
  'workbench.commitTool.nothingToCommit': 'Aucune modification dans les fichiers sélectionnés',
  'workbench.commitTool.committed': 'Commit {sha} créé',
  'workbench.commitTool.detached.message':
    'HEAD détaché sur {sha} — un commit fait ici n’appartient à aucune branche. Créez une branche pour conserver ce travail.',
  'workbench.commitTool.detached.newBranch': 'Nouvelle branche depuis HEAD…',
  'workbench.commitTool.menu.commitFile': 'Commit du fichier…',
  'workbench.commitTool.menu.commitFiles': 'Valider les fichiers…',
  'workbench.commitTool.menu.commitDirectory': 'Commit du répertoire…',
  'workbench.commitTool.menu.commit': 'Commit…',
  'workbench.commitTool.menu.moveToChangelist': 'Déplacer vers une autre liste de modifications…',
  'workbench.commitTool.menu.showDiff': 'Afficher les différences',
  'workbench.commitTool.menu.showDiffNewTab': 'Afficher les différences dans un nouvel onglet',
  'workbench.commitTool.menu.jumpToSource': 'Aller à la source',
  'workbench.commitTool.menu.delete': 'Supprimer…',
  'workbench.commitTool.menu.addToVcs': 'Ajouter au VCS',
  'workbench.commitTool.menu.addToGitignore': 'Ajouter à .gitignore',
  'workbench.commitTool.menu.excludeFile': '.git/info/exclude',
  'workbench.commitTool.menu.newChangelist': 'Nouvelle liste de modifications…',
  'workbench.commitTool.menu.editChangelist': 'Modifier la liste de modifications…',
  'workbench.commitTool.menu.createPatch': 'Créer un patch à partir des modifications locales…',
  'workbench.commitTool.menu.copyPatch': 'Copier comme patch dans le presse-papiers',
  'workbench.commitTool.menu.shelveChanges': 'Mettre de côté les modifications…',
  'workbench.commitTool.menu.localHistory': 'Historique local',
  'workbench.commitTool.menu.localHistoryShow': "Afficher l'historique…",
  'workbench.commitTool.menu.showProjectHistory': "Afficher l'historique du projet…",
  'workbench.commitTool.menu.recentChanges': 'Modifications récentes',
  'workbench.commitTool.menu.putLabel': 'Ajouter un libellé…',
  'workbench.commitTool.menu.git': 'Git',
  'workbench.commitTool.menu.add': 'Ajouter',
  'workbench.commitTool.menu.compareRevision': 'Comparer avec la révision…',
  'workbench.commitTool.menu.compareBranch': 'Comparer avec une branche ou un tag…',
  'workbench.commitTool.menu.showHistory': "Afficher l'historique",
  'workbench.commitTool.menu.showCurrentRevision': 'Afficher la révision actuelle',
  'workbench.commitTool.menu.push': 'Pousser…',
  'workbench.commitTool.menu.pull': 'Pull…',
  'workbench.commitTool.menu.fetch': 'Récupérer',
  'workbench.commitTool.menu.merge': 'Fusionner…',
  'workbench.commitTool.menu.rebase': 'Rebaser…',
  'workbench.commitTool.menu.branches': 'Branches…',
  'workbench.commitTool.menu.newBranch': 'Nouvelle branche…',
  'workbench.commitTool.menu.newTag': 'Nouveau tag…',
  'workbench.commitTool.menu.resetHead': 'Réinitialiser HEAD…',
  'workbench.commitTool.menu.stash': 'Remiser les modifications…',
  'workbench.commitTool.menu.unstash': 'Restaurer les modifications remisées…',
  'workbench.commitTool.menu.github': 'GitHub',
  'workbench.commitTool.menu.manageRemotes': 'Gérer les dépôts distants…',
  'workbench.commitTool.menu.clone': 'Cloner…',
  'workbench.commitTool.menu.comparePickerTitle': 'Comparer avec une branche ou un tag',
  'workbench.commitTool.menu.comparePickerSearch': 'Rechercher branches et tags',
  'workbench.commitTool.menu.comparePickerEmpty': 'Aucune référence correspondante',
  'workbench.commitTool.menu.pullUpToDate': 'Déjà à jour',
  'workbench.commitTool.menu.pullDone': 'Pull terminé',
  'workbench.commitTool.menu.pullDoneShallow':
    'Pull terminé. Le clone superficiel masque l’historique commun, chaque fichier distant a donc été traité comme modifié.',
  'workbench.commitTool.menu.pullDoneUnrelated':
    'Pull terminé. Les historiques n’ont aucun commit commun, chaque fichier distant a donc été traité comme modifié.',
  'workbench.commitTool.menu.pullFailed': 'Échec du pull : {detail}',
  'workbench.commitTool.menu.ignoreFailed': "Impossible de mettre à jour le fichier d'exclusion : {detail}",
  'workbench.commitTool.menu.addToVcsFailed': "Impossible d'ajouter au VCS : {detail}",
  'workbench.commitTool.menu.deleteFailed': 'Impossible de supprimer : {detail}',
  'workbench.commitTool.delete.confirmTitle': 'Supprimer {files} ?',
  'workbench.commitTool.delete.confirmBody':
    "Les fichiers sont supprimés du disque. Un fichier suivi apparaît comme supprimé jusqu'au commit ; un fichier non versionné disparaît.",
  'workbench.commitTool.delete.ok': 'Supprimer',
  'workbench.commitTool.menu.rollbackFailed': "Impossible d'annuler : {detail}",
  'workbench.commitTool.rollbackChanges.title': 'Annuler les modifications',
  'workbench.commitTool.rollbackChanges.deleteAdded': 'Supprimer les copies locales des fichiers ajoutés',
  'workbench.commitTool.rollbackChanges.irreversible': 'Les modifications annulées ne peuvent pas être récupérées',
  'workbench.commitTool.rollbackChanges.rollback': 'Annuler les modifications',
  'workbench.commitTool.rollbackChanges.close': 'Fermer',
  'workbench.commitTool.menu.stopIgnoring': 'Ne plus ignorer',
  'workbench.commitTool.ignoreSourceGlobal': 'global',
  'workbench.commitTool.menu.fetchDone': 'Récupération terminée',
  'workbench.commitTool.pushed': 'Poussé',
  'workbench.commitTool.nothingToPush': 'Rien à pousser',
  'workbench.commitTool.errors.notARepo': 'Cet espace de travail n’a pas de dépôt Git',
  'workbench.commitTool.errors.gitUnavailable': 'Git n’est pas disponible sur cette machine',
  'workbench.commitTool.errors.emptyMessage': 'Saisissez un message de commit',
  'workbench.commitTool.errors.noPaths': 'Sélectionnez au moins un fichier à committer',
  'workbench.commitTool.errors.amendUnborn': 'Il n’y a pas encore de commit à amender',
  'workbench.commitTool.errors.amendMerge': 'Les commits de fusion ne peuvent pas être amendés',
  'workbench.commitTool.errors.amendPushed':
    'HEAD est déjà poussé vers son upstream — amender réécrirait un historique publié',
  'workbench.commitTool.errors.stageFailed': 'Impossible d’indexer les fichiers sélectionnés',
  'workbench.commitTool.errors.commitFailed': 'Échec du commit',
  'workbench.commitTool.errors.pushFailed': 'Échec du push',
  'workbench.commitTool.errors.pushRejected':
    'Le dépôt distant a de nouveaux commits — faites un pull d’abord, puis poussez à nouveau.',
  'workbench.commitTool.errors.historyRewritten':
    'L’historique distant a été réécrit — résolvez-le d’abord dans le bandeau.',
  'workbench.commitTool.pushNoPermission.title': 'Pas d’accès en écriture',
  'workbench.commitTool.pushNoPermission.body':
    'Ce dépôt distant est en lecture seule pour vous. Vos commits restent locaux ; publiez-les sur une nouvelle branche et ouvrez une merge request depuis votre hébergeur git.',
  'workbench.commitTool.pushNoPermission.placeholder': 'nom-de-branche',
  'workbench.commitTool.pushNoPermission.button': 'Pousser comme nouvelle branche',
  'workbench.commitTool.pushNoPermission.pushed': 'Branche {branch} poussée',
  'workbench.gitLog.refs.search': 'Branche ou tag',
  'workbench.gitLog.refs.head': 'HEAD (branche actuelle)',
  'workbench.gitLog.refs.headDetached': 'HEAD · {sha} (détaché)',
  'workbench.gitLog.refs.local': 'Locales',
  'workbench.gitLog.refs.remote': 'Distantes',
  'workbench.gitLog.refs.tags': 'Tags',
  'workbench.gitLog.refs.empty': 'Les branches apparaissent après le premier commit.',

  // ── Shared markdown widgets (toolbar + highlighted code block) ──────
  'workbench.markdown.heading': 'Titre',
  'workbench.markdown.bold': 'Gras',
  'workbench.markdown.italic': 'Italique',
  'workbench.markdown.strikethrough': 'Barré',
  'workbench.markdown.codeBlock': 'Bloc de code',
  'workbench.markdown.link': 'Lien',
  'workbench.markdown.bulletedList': 'Liste à puces',
  'workbench.markdown.numberedList': 'Liste numérotée',
  'workbench.markdown.table': 'Tableau',
  'workbench.markdown.copyCode': 'Copier le code',
  'workbench.markdown.copied': 'Copié',

  // ── Two-tone icon picker ────────────────────────────────────────────
  'workbench.iconPicker.searchPlaceholder': 'Rechercher des icônes...',

  // ── Template editor ─────────────────────────────────────────────────
  'workbench.templateEditor.toast.saved': 'Modèle enregistré',
  'workbench.templateEditor.toast.saveFailed': "Impossible d'enregistrer le modèle",
  'workbench.templateEditor.notFound': 'Modèle introuvable',
  'workbench.templateEditor.namePlaceholder': 'Nom du modèle',
  'workbench.templateEditor.descriptionPlaceholder': 'Description (facultatif)',
  'workbench.templateEditor.includeConditions': 'Inclure les conditions',
  'workbench.templateEditor.includeActions': 'Inclure les actions',
  'workbench.templateEditor.conditionsTitle': 'Conditions',

  // ── What's New tab ──────────────────────────────────────────────────
  'workbench.whatsNew.title': "Nouveautés d'Open Headers {version}",
  'workbench.whatsNew.noNotes': 'Ce build est livré sans notes de version.',
  'workbench.whatsNew.historyTitle': 'Versions précédentes',
  'workbench.whatsNew.historyShowNotes': 'Afficher les notes',
  'workbench.whatsNew.historyHideNotes': 'Masquer les notes',
  'workbench.whatsNew.historyNotesUnavailable': 'Impossible de charger les notes de version.',
  'workbench.whatsNew.historyBetaTag': 'Bêta',
  'workbench.whatsNew.historySecurityTag': 'Sécurité',

  // ── Keyboard shortcuts: SHORTCUTS registry action names + the docs
  // cheatsheet chrome around them. Chords, key caps (?, ⌘, Ctrl) and
  // the regions diagram internals stay raw. ──────────────────────────
  'workbench.shortcuts.action.toggleLeftSidebar': 'Basculer la barre latérale gauche',
  'workbench.shortcuts.action.toggleRightSidebar': 'Basculer la barre latérale droite',
  'workbench.shortcuts.action.toggleBottomPanel': 'Basculer le panneau inférieur',
  'workbench.shortcuts.action.toggleActivityFeed': "Basculer le flux d'activité",
  'workbench.shortcuts.action.terminalNewTab': 'Nouvel onglet de terminal',
  'workbench.shortcuts.action.closeTab': "Fermer l'onglet",
  'workbench.shortcuts.action.newTab': 'Nouvel onglet',
  'workbench.shortcuts.action.prevTab': 'Onglet précédent',
  'workbench.shortcuts.action.nextTab': 'Onglet suivant',
  'workbench.shortcuts.action.tabSearch': 'Rechercher dans les onglets',
  'workbench.shortcuts.action.commandPalette': 'Palette de commandes',
  'workbench.shortcuts.action.focusFilter': 'Focus sur le filtre de la section active',
  'workbench.shortcuts.action.focusLeftSidebar': 'Focus sur la barre latérale gauche',
  'workbench.shortcuts.action.focusEditor': "Focus sur l'éditeur",
  'workbench.shortcuts.action.focusRightSidebar': 'Focus sur la barre latérale droite',
  'workbench.shortcuts.action.focusBottomPanel': 'Focus sur le panneau inférieur',
  'workbench.shortcuts.action.save': 'Enregistrer',
  'workbench.shortcuts.action.newRule': 'Créer un élément',
  'workbench.shortcuts.action.import': 'Importer',
  'workbench.shortcuts.action.showShortcuts': 'Raccourcis clavier',
  'workbench.shortcuts.action.openSettings': 'Ouvrir les paramètres',
  'workbench.shortcuts.action.find': "Rechercher dans l'éditeur",
  'workbench.shortcuts.action.replace': "Remplacer dans l'éditeur",
  'workbench.shortcuts.action.formatCode': 'Formater le code',
  'workbench.shortcuts.category.panels': 'Panneaux',
  'workbench.shortcuts.category.tabs': 'Onglets',
  'workbench.shortcuts.category.navigation': 'Navigation',
  'workbench.shortcuts.category.actions': 'Actions',
  'workbench.shortcuts.allSurfacesTitle': 'Toutes les surfaces',
  'workbench.shortcuts.toggleDebugMode': 'Basculer le mode débogage',
  'workbench.shortcuts.goToTab': "Aller à l'onglet 1–9 (9 = dernier)",
  'workbench.shortcuts.introPrefix': 'Appuyez sur',
  'workbench.shortcuts.introMiddle': 'à tout moment pour venir ici. Les raccourcis utilisent',
  'workbench.shortcuts.introSuffix': 'comme touche de modification.',
  'workbench.shortcuts.regionsCaption': 'Quatre combinaisons placent votre focus dans une des quatre régions du shell.',

  // ── Docs navigator plane: area names, group labels + section
  // titles/summaries from the workbench DOC_AREAS registry (raw-or-key DocSection
  // idiom). Section body corpus + diagrams are their own station. ────
  'workbench.docs.nav.area.openHeaders': 'Open Headers',
  'workbench.docs.nav.area.workbench': "L'éditeur d'espace de travail",
  'workbench.docs.nav.area.openHeaders.summary': "Ce qu'est le produit, comment il se compare et ce qui a été livré.",
  'workbench.docs.nav.area.httpRules.summary':
    'Des règles qui modifient les requêtes et les réponses des pages visitées.',
  'workbench.docs.nav.area.variables.summary':
    'Des valeurs que lisent aussi bien les règles que les requêtes et les workflows.',
  'workbench.docs.nav.area.workbench.summary': 'La fenêtre elle-même : ses onglets, son état, ses touches.',
  'workbench.docs.nav.area.apiRequests.summary':
    'Des requêtes que vous composez et envoyez vous-même, enregistrées dans des collections.',
  'workbench.docs.nav.area.workflows.summary':
    'Des requêtes enregistrées enchaînées en étapes, exécutées à la main ou selon une planification.',
  'workbench.docs.nav.group.concepts': 'Concepts',
  'workbench.docs.nav.group.modifyRequests': 'Modifier les requêtes',
  'workbench.docs.nav.group.modifyResponses': 'Modifier les réponses',
  'workbench.docs.nav.group.runCode': 'Exécuter du code',
  'workbench.docs.nav.group.reference': 'Référence',
  'workbench.docs.nav.paradigm.title': 'Ce que nous faisons (différemment)',
  'workbench.docs.nav.paradigm.summary':
    'Une extension de navigateur qui fait ce qui exigeait autrefois un proxy, un binaire de bureau ou un ' +
    'compte cloud.',
  'workbench.docs.nav.comparison.title': 'Comment nous nous comparons',
  'workbench.docs.nav.comparison.summary':
    'Où se situe Open Headers face aux plateformes cloud, aux proxys de bureau et aux extensions limitées ' +
    'aux en-têtes.',
  'workbench.docs.nav.roadmap.title': 'Chaque surface, livrée',
  'workbench.docs.nav.roadmap.summary':
    'Les jalons livrés — espaces de travail Git, application de bureau, serveur MCP, serveur auto-hébergé, CLI, ' +
    'application web, importateurs.',
  'workbench.docs.nav.conditions.title': 'Conditions',
  'workbench.docs.nav.conditions.summary':
    "Filtres à correspondance AND qui conditionnent chaque règle — domaines, motifs d'URL, méthodes, en-têtes.",
  'workbench.docs.nav.actions.title': 'Actions',
  'workbench.docs.nav.actions.summary':
    "La moitié « agir » d'une règle — modifier la requête, modifier la réponse ou exécuter du code. Se " +
    'combine aux conditions.',
  'workbench.docs.nav.apiRequestsOverview.title': "Vue d'ensemble",
  'workbench.docs.nav.apiRequestsOverview.summary':
    "Où sont rangées les requêtes, avec quoi on en configure une, et ce qu'elle peut faire.",
  'workbench.docs.nav.workflowsOverview.title': "Vue d'ensemble",
  'workbench.docs.nav.workflowsOverview.summary':
    "Ce qu'est un workflow, ce que fait une étape, et comment se lit une exécution.",
  'workbench.docs.nav.variables.title': 'Variables',
  'workbench.docs.nav.variables.summary':
    'Cinq portées de variables — vault, environnement, collection, espace de travail, live — et comment les ' +
    'références se résolvent.',
  'workbench.docs.nav.requestTracking.title': 'Suivi des requêtes',
  'workbench.docs.nav.requestTracking.summary':
    'Comment les requêtes correspondantes sont observées, enregistrées et affichées comme pastilles dans le ' +
    'popup.',
  'workbench.docs.nav.execution.title': "Comment les règles s'exécutent",
  'workbench.docs.nav.execution.summary':
    "Les deux moteurs (DNR et à base de scripts) qui décident où chaque règle s'applique.",
  'workbench.docs.nav.multiTab.title': 'Comportement multi-onglets',
  'workbench.docs.nav.multiTab.summary':
    "Ce qui se synchronise entre les onglets d'espace de travail (les données) et ce qui reste par onglet " +
    '(disposition, brouillons).',
  'workbench.docs.nav.systemStatus.title': 'État du système',
  'workbench.docs.nav.systemStatus.summary':
    'La pastille feu tricolore — ce que rapporte chaque sous-système et ce que signifient rouge / jaune / vert.',
  'workbench.docs.nav.debugMode.title': 'Mode débogage',
  'workbench.docs.nav.debugMode.summary':
    "S'attacher au protocole de débogage du navigateur — une portée plus profonde pour les requêtes, " +
    "l'injection et l'environnement d'onglet.",
  'workbench.docs.nav.headerActions.title': "Actions d'en-tête",
  'workbench.docs.nav.headerActions.summary':
    'Ajouter, remplacer, ajouter à la suite, retirer ou fusionner les en-têtes de requête et de réponse.',
  'workbench.docs.nav.block.title': 'Blocage',
  'workbench.docs.nav.block.summary': 'Annuler les requêtes correspondantes au niveau de la couche réseau.',
  'workbench.docs.nav.redirect.title': 'Redirection',
  'workbench.docs.nav.redirect.summary':
    'Envoyer les requêtes correspondantes vers une autre URL — statique ou substituée par regex.',
  'workbench.docs.nav.queryParam.title': 'Paramètres de requête',
  'workbench.docs.nav.queryParam.summary':
    "Ajouter, remplacer ou retirer des paramètres de requête d'URL avant que la requête parte.",
  'workbench.docs.nav.requestBody.title': 'Corps de requête',
  'workbench.docs.nav.requestBody.summary':
    'Substituer ou transformer les corps fetch / XHR sortants — statiques, dynamiques ou filtrés par GraphQL.',
  'workbench.docs.nav.response.title': 'Modifier la réponse',
  'workbench.docs.nav.response.summary':
    'Mock ou modification des réponses API — corps, statut et en-têtes synthétiques ou transformés.',
  'workbench.docs.nav.inject.title': 'Injecter JS / CSS',
  'workbench.docs.nav.inject.summary':
    'Exécuter du JavaScript ou du CSS dans le contexte de la page — avant les scripts de la page ou une fois ' +
    'le DOM prêt.',
  'workbench.docs.nav.delay.title': 'Délai',
  'workbench.docs.nav.delay.summary':
    'Ajouter une latence artificielle aux navigations et aux fetch / XHR initiés par JS.',
  'workbench.docs.nav.resourceTypes.title': 'Types de ressources',
  'workbench.docs.nav.resourceTypes.summary':
    'Table de correspondance des valeurs ResourceType de Chrome — Page, Frame, Fetch/XHR, Script et les autres.',
  'workbench.docs.nav.keyboardShortcuts.title': 'Raccourcis clavier',
  'workbench.docs.nav.keyboardShortcuts.summary':
    'Chaque raccourci du workbench, groupé par surface — panneaux, onglets, navigation, actions.',
  'workbench.docs.nav.limitations.title': 'Limitations',
  'workbench.docs.nav.limitations.summary':
    'Les surprises connues en un seul endroit — visibilité DevTools, portée des scripts, correspondance ' +
    "d'en-têtes, Fusionner.",

  // ── Copy-as-snippet toasts (sidebar row menu + request editor ⋯) ────
  'workbench.copySnippet.copied': 'Copié en {format}',
  'workbench.copySnippet.failed': 'Copie impossible',
  'workbench.copySnippet.failedDetail': 'Copie impossible : {message}',
  'workbench.copySnippet.copiedWithReferences':
    'Copié en {format} : {references} écrit sous forme de référence ; la valeur d’un gestionnaire de secrets n’entre jamais dans une commande copiée.',

  // ── Report Issue dialog (Help menu, Settings › About) ───────────
  'workbench.support.title.bug': 'Signaler un problème',
  'workbench.support.title.feature': 'Demande de fonctionnalité',
  'workbench.support.kind.bug': 'Rapport de bug',
  'workbench.support.kind.feature': 'Demande de fonctionnalité',
  'workbench.support.field.title': 'Titre',
  'workbench.support.field.steps': 'Étapes pour reproduire',
  'workbench.support.field.steps.hint':
    'Les étapes pour reproduire le problème de façon fiable, avec le résultat constaté et le résultat attendu.',
  'workbench.support.field.description': 'Description',
  'workbench.support.field.description.hint':
    'Le flux de travail que vous cherchez à accomplir et le comportement souhaité.',
  'workbench.support.field.markdownHint':
    'Markdown est pris en charge ; vous pourrez modifier l’issue et ajouter des captures sur GitHub.',
  'workbench.support.facts.include': 'Inclure les informations système',
  'workbench.support.facts.show': 'afficher',
  'workbench.support.facts.hide': 'masquer',
  'workbench.support.facts.unavailable':
    'Les informations système ne sont pas disponibles sur cet hôte ; renseignez la version et la plateforme sur GitHub.',
  'workbench.support.logs.notice':
    'Les journaux ne sont pas inclus. Joignez le paquet de diagnostic à l’issue sur GitHub si cela aide.',
  'workbench.support.logs.saveBundle': 'Télécharger le paquet de diagnostic anonymisé…',
  'workbench.support.trimmed.rows':
    'Certaines lignes système ont été omises pour garder le lien court ; le paquet de diagnostic les contient toutes.',
  'workbench.support.trimmed.facts':
    'Les informations système ont été omises pour garder le lien court ; le paquet de diagnostic les contient.',
  'workbench.support.overBudget':
    'Le texte est trop long pour un lien prérempli. Raccourcissez-le ici et ajoutez le reste sur GitHub.',
  'workbench.support.preview': 'Prévisualiser sur GitHub',
} as const satisfies Catalog;
