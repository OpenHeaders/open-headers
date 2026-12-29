/**
 * Workbench chrome — the navigator plane — French. Mirrors
 * `catalogs/en/workbench-chrome-sidebar.ts` key for key. Reuses the
 * sidebar mints recorded in `fr/workbench-docs-variables.ts`
 * (`Variables d'espace de travail`, `Variables Live`,
 * `Environnements`, `Variables`, `Vault` raw) and the
 * script-packages title (`Bibliothèque de packages`). `workflow` and
 * `package` stay as dev loanwords (m.); pause vocabulary follows
 * popup (`Suspendre`/`Reprendre`/`Suspendue`); badges are invariant
 * lowercase markers in the workbench-variables register (`brouillon`,
 * `inactif`); Override = `substitution`. Entity names, collection
 * names, and counts ride raw inside keyed values.
 */

import { formatMessage, plural } from '../../runtime';
import type { Catalog } from '../../types';

export const workbenchChromeSidebar = {
  // ── Sidebar: section headers (caps in the value) ────────────────────
  'workbench.sidebar.section.rules': 'RÈGLES',
  'workbench.sidebar.section.templates': 'MODÈLES',
  'workbench.sidebar.section.requests': 'REQUÊTES',
  'workbench.sidebar.section.workflows': 'WORKFLOWS',
  'workbench.sidebar.section.environments': 'ENVIRONNEMENTS',
  'workbench.sidebar.section.vault': 'VAULT',
  'workbench.sidebar.section.workspaceVariables': "VARIABLES D'ESPACE DE TRAVAIL",
  'workbench.sidebar.section.liveVariables': 'VARIABLES LIVE',
  'workbench.sidebar.section.packageLibrary': 'BIBLIOTHÈQUE DE PACKAGES',
  'workbench.sidebar.section.specs': 'SPÉCIFICATIONS',
  'workbench.sidebar.section.mocks': 'MOCKS',

  // ── Sidebar: per-view header title ──────────────────────────────────
  'workbench.sidebar.view.httpRules': 'Intercepteur navigateur',
  'workbench.sidebar.view.apiRequests': 'Requêtes API',
  'workbench.sidebar.view.workflows': 'Workflows',
  'workbench.sidebar.view.variables': 'Variables',

  // ── Sidebar: header action cluster ──────────────────────────────────
  'workbench.sidebar.header.newRule': 'Nouvelle règle',
  'workbench.sidebar.header.addRequest': 'Ajouter une requête',
  'workbench.sidebar.header.createNewEnvironment': 'Créer un nouvel environnement',
  'workbench.sidebar.header.createNewSpec': 'Créer une nouvelle spécification',
  'workbench.sidebar.header.createNewMock': 'Créer un nouveau mock',
  'workbench.sidebar.header.newWorkflow': 'Nouveau workflow',
  'workbench.sidebar.header.newTemplateCollection': 'Nouvelle collection de modèles',
  'workbench.sidebar.header.exportSelected': 'Exporter la sélection ({count})…',
  'workbench.sidebar.header.exportSelectedAria': 'Exporter les {count} éléments sélectionnés',
  'workbench.sidebar.header.clearSelection': 'Effacer la sélection',
  'workbench.sidebar.header.clearSelectionAria': "Effacer la sélection d'export",
  'workbench.sidebar.header.selectOpenedTab': "Sélectionner l'onglet ouvert",
  'workbench.sidebar.header.selectOpenedTabAria': "Sélectionner l'onglet ouvert",
  'workbench.sidebar.header.expandAll': 'Tout développer',
  'workbench.sidebar.header.expandAllAria': 'Tout développer',
  'workbench.sidebar.header.collapseAll': 'Tout réduire',
  'workbench.sidebar.header.collapseAllAria': 'Tout réduire',
  'workbench.sidebar.behavior.title': 'Comportement',
  'workbench.sidebar.behavior.openEntriesSingleClick': "Ouvrir les entrées d'un simple clic",
  'workbench.sidebar.behavior.openCollectionsSingleClick': "Ouvrir les collections d'un simple clic",
  'workbench.sidebar.behavior.openFoldersSingleClick': "Ouvrir les dossiers d'un simple clic",
  'workbench.sidebar.behavior.alwaysSelectOpened': "Toujours sélectionner l'onglet ouvert",
  'workbench.sidebar.appearance.title': 'Apparence',
  'workbench.sidebar.appearance.showIndentGuides': "Afficher les guides d'indentation",
  'workbench.sidebar.dnd.itemsCount': ({ count }, locale) =>
    plural(locale, Number(count), { one: '{count} élément', many: '{count} éléments', other: '{count} éléments' }),
  'workbench.sidebar.toast.itemsMoved': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} élément déplacé',
      many: '{count} éléments déplacés',
      other: '{count} éléments déplacés',
    }),
  'workbench.sidebar.toast.moveFailed': 'Échec du déplacement',
  'workbench.sidebar.filterPlaceholder': 'Filtrer',

  // ── Sidebar : barre de recherche rapide (à la demande, double mode) ──
  'workbench.sidebar.menu.search': 'Rechercher',
  'workbench.sidebar.search.searchPlaceholder': 'Rechercher',
  'workbench.sidebar.search.modeSearch': 'Recherche : surligner les lignes correspondantes',
  'workbench.sidebar.search.modeFilter': 'Filtre : masquer les lignes sans correspondance',
  'workbench.sidebar.search.noMatches': 'Aucune correspondance',
  'workbench.sidebar.search.close': 'Fermer la recherche',

  // ── Sidebar: container + row menus ──────────────────────────────────
  'workbench.sidebar.menu.newCollection': 'Nouvelle collection',
  'workbench.sidebar.menu.newRequest': 'Nouvelle requête',
  'workbench.sidebar.menu.import': 'Importer…',
  'workbench.sidebar.menu.addRule': 'Ajouter une règle',
  'workbench.sidebar.menu.addRequest': 'Ajouter une requête',
  'workbench.sidebar.menu.addFolder': 'Ajouter un dossier',
  'workbench.sidebar.menu.rename': 'Renommer',
  'workbench.sidebar.menu.editVariables': 'Modifier les variables',
  'workbench.sidebar.menu.createWorkflow': 'Créer un workflow…',
  'workbench.sidebar.menu.export': 'Exporter…',
  'workbench.sidebar.menu.stopTrusting': 'Ne plus faire confiance sur cet appareil',
  'workbench.sidebar.menu.delete': 'Supprimer',
  'workbench.sidebar.menu.duplicate': 'Dupliquer',
  'workbench.sidebar.menu.copyAs': 'Copier en',
  'workbench.sidebar.menu.copyAsCurl': 'cURL',
  'workbench.sidebar.menu.copyAsFetch': 'fetch',
  'workbench.sidebar.menu.convertToGraphql': 'Convertir en requête GraphQL',
  'workbench.sidebar.menu.pauseCollection': 'Suspendre la collection',
  'workbench.sidebar.menu.unpauseCollection': 'Reprendre la collection',
  'workbench.sidebar.menu.pauseFolder': 'Suspendre le dossier',
  'workbench.sidebar.menu.unpauseFolder': 'Reprendre le dossier',
  'workbench.sidebar.menu.resetCollectionPauseOverride': 'Réinitialiser la substitution de suspension de la collection',
  'workbench.sidebar.menu.resetFolderPauseOverride': 'Réinitialiser la substitution de suspension du dossier',
  'workbench.sidebar.menu.clearNestedPauseOverrides': 'Effacer les substitutions de suspension imbriquées',

  // ── Sidebar: row badges + hover actions ─────────────────────────────
  'workbench.sidebar.badge.paused': 'suspendue',
  'workbench.sidebar.badge.draft': 'brouillon',
  'workbench.sidebar.badge.unresolved': 'non résolu',
  'workbench.sidebar.badge.noValue': 'pas encore de valeur',
  'workbench.sidebar.badge.off': 'inactif',
  'workbench.sidebar.badge.incomplete': 'incomplet',
  'workbench.sidebar.badge.needsUpdate': 'mise à jour requise',
  'workbench.sidebar.badge.scratch': 'provisoire',
  'workbench.sidebar.badge.notTrusted': 'non approuvée',
  'workbench.sidebar.badge.specDrift': 'modifiée',
  'workbench.sidebar.badge.dirtyAria': 'modifications non enregistrées',
  'workbench.sidebar.rule.enable': 'Activer la règle',
  'workbench.sidebar.rule.disable': 'Désactiver la règle',
  'workbench.sidebar.env.setActive': 'Définir comme actif',
  'workbench.sidebar.env.setInactive': 'Définir comme inactif',
  'workbench.sidebar.env.setDefault': 'Définir par défaut',
  'workbench.sidebar.env.unsetDefault': 'Ne plus définir par défaut',
  'workbench.sidebar.workflow.bindingsCount': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} var',
      many: '{count} vars',
      other: '{count} vars',
    }),
  'workbench.sidebar.workflow.bindingsTooltip': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} variable live liée à ce workflow',
      many: '{count} variables live liées à ce workflow',
      other: '{count} variables live liées à ce workflow',
    }),

  // ── Sidebar: empty placeholders ─────────────────────────────────────
  'workbench.sidebar.placeholder.folderEmptyTitle': 'Le dossier est vide',
  'workbench.sidebar.placeholder.collectionEmptyTitle': 'La collection est vide',
  'workbench.sidebar.placeholder.requestsEmptyTitle': 'Aucune requête pour le moment',
  'workbench.sidebar.placeholder.templatesEmptyTitle': 'Aucun modèle pour le moment',
  'workbench.sidebar.placeholder.addRuleOrFolder': 'Ajoutez une règle ou un dossier pour commencer.',
  'workbench.sidebar.placeholder.addRequestOrFolder': 'Ajoutez une requête ou un dossier pour commencer.',
  'workbench.sidebar.placeholder.templateFolderEmptyMessage': 'Enregistrez une règle comme modèle pour le remplir.',
  'workbench.sidebar.placeholder.templatesEmptyMessage': "Enregistrez une règle comme modèle depuis l'éditeur.",
  'workbench.sidebar.placeholder.addRule': 'Ajouter une règle',
  'workbench.sidebar.placeholder.addFolder': 'Ajouter un dossier',
  'workbench.sidebar.placeholder.addRequest': 'Ajouter une requête',
  'workbench.sidebar.empty.rules': 'Aucune règle pour le moment',
  'workbench.sidebar.empty.rulesHint': 'Créez une collection pour y ranger vos règles.',
  'workbench.sidebar.empty.requestsHint': 'Créez une collection pour y ranger vos requêtes.',
  'workbench.sidebar.empty.requestsHintSample': 'Créez une collection ou partez de l’exemple.',
  'workbench.sidebar.empty.environments': 'Aucun environnement pour le moment',
  'workbench.sidebar.empty.environmentsHint': 'Un jeu de valeurs pour vos variables.',
  'workbench.sidebar.empty.mocks': 'Aucun mock pour le moment',
  'workbench.sidebar.empty.mocksHint': 'Un mock répond à la place d’un serveur.',
  'workbench.sidebar.empty.workflows': 'Aucun workflow pour le moment',
  'workbench.sidebar.empty.workflowsHint': 'Un workflow enchaîne des requêtes enregistrées.',
  'workbench.sidebar.empty.specs': 'Aucune spécification pour le moment',
  'workbench.sidebar.empty.specsHint': 'Une spécification décrit une API.',
  'workbench.sidebar.empty.newCollection': 'Nouvelle collection',
  'workbench.sidebar.empty.newEnvironment': 'Nouvel environnement',
  'workbench.sidebar.empty.newMock': 'Nouveau mock',
  'workbench.sidebar.empty.newSpec': 'Nouvelle spécification',
  'workbench.sidebar.empty.sampleCollection': 'Collection d’exemple',

  // ── Sidebar: templates view ─────────────────────────────────────────
  'workbench.sidebar.templates.systemGroup': 'Modèles système',
  'workbench.sidebar.ruleType.header': 'En-tête',
  'workbench.sidebar.ruleType.block': 'Blocage',
  'workbench.sidebar.ruleType.redirect': 'Redirection',
  'workbench.sidebar.ruleType.queryParam': 'Paramètre de requête',
  'workbench.sidebar.ruleType.inject': 'Injection',
  'workbench.sidebar.ruleType.delay': 'Délai',
  'workbench.sidebar.ruleType.requestBody': 'Corps de requête API',
  'workbench.sidebar.ruleType.response': 'Réponse API',
  'workbench.sidebar.ruleType.ws': 'WebSocket',
  'workbench.sidebar.ruleType.sse': 'SSE',
  'workbench.sidebar.ruleType.auth': 'Authentification',

  // ── Sidebar: variables-view singleton rows ──────────────────────────
  'workbench.sidebar.singleton.vault': 'Vault',
  'workbench.sidebar.singleton.workspaceVariables': "Variables d'espace de travail",
  'workbench.sidebar.singleton.liveVariables': 'Variables Live',
  'workbench.sidebar.singleton.packageLibrary': 'Bibliothèque de packages',
  'workbench.sidebar.singleton.rulesFile': 'Règles de spécification',

  // ── Sidebar: default entity names ───────────────────────────────────
  'workbench.sidebar.defaults.newFolder': 'Nouveau dossier',

  // ── Sidebar: confirm-delete modal + toasts ──────────────────────────
  'workbench.sidebar.confirmDelete.title': "Supprimer l'élément ?",
  'workbench.sidebar.confirmDelete.bodyPrefix': 'Voulez-vous vraiment supprimer ',
  'workbench.sidebar.confirmDelete.bodySuffix': ' ? Cette action est irréversible.',
  'workbench.sidebar.confirmDelete.ok': 'Supprimer',
  'workbench.sidebar.toast.toggleRuleFailed': 'Impossible de basculer la règle',
  'workbench.sidebar.toast.renameExampleFailed': "Impossible de renommer l'exemple",
  'workbench.sidebar.toast.duplicateExampleFailed': "Impossible de dupliquer l'exemple",
  'workbench.sidebar.toast.deleteExampleFailed': "Impossible de supprimer l'exemple",
  'workbench.sidebar.toast.createRequestCollectionFailed': 'Impossible de créer la collection de requêtes',
  'workbench.sidebar.toast.createEnvironmentFailed': "Impossible de créer l'environnement",
  'workbench.sidebar.toast.createSpecFailed': 'Impossible de créer la spécification',
  'workbench.sidebar.toast.renameSpecFailed': 'Impossible de renommer la spécification',
  'workbench.sidebar.toast.deleteSpecFailed': 'Impossible de supprimer la spécification',
  'workbench.sidebar.toast.deleteRulesFileFailed': 'Impossible de supprimer les règles de spécification',
  'workbench.sidebar.toast.createMockFailed': 'Impossible de créer le mock',
  'workbench.sidebar.toast.renameMockFailed': 'Impossible de renommer le mock',
  'workbench.sidebar.toast.duplicateMockFailed': 'Impossible de dupliquer le mock',
  'workbench.sidebar.toast.deleteMockFailed': 'Impossible de supprimer le mock',

  // ── Sidebar: folder drag-and-drop ───────────────────────────────────

  // ── Activity feed panel + cards ─────────────────────────────────────
  'workbench.activityFeed.reverted': 'Modification annulée',
  'workbench.activityFeed.revertFailed': "Échec de l'annulation : {reason}",
  'workbench.activityFeed.emptyTitle': 'Aucune activité pour le moment',
  'workbench.activityFeed.emptyHint': 'Les modifications entrantes des pairs apparaîtront ici.',
  'workbench.activityFeed.view': 'Voir',
  'workbench.activityFeed.mute': 'Ignorer',
  'workbench.activityFeed.unmute': 'Ne plus ignorer',
  'workbench.activityFeed.muteTip':
    "Supprime les prochaines lignes d'activité entrante pour cette entité. Les lignes passées sont conservées.",
  'workbench.activityFeed.unmuteTip': "Cesse de supprimer l'activité entrante pour cette entité.",
  'workbench.activityFeed.revert': 'Annuler',
  'workbench.activityFeed.revertTip':
    "Applique l'inverse de cette modification. Émet une nouvelle mutation qui ramène l'entité à son état " +
    "d'avant la réception.",
  'workbench.activityFeed.revertUnavailableDelete':
    'Les suppressions sont définitives et ne peuvent pas être annulées (§7.2 delete-wins).',
  'workbench.activityFeed.revertUnavailable': 'Cette modification ne peut pas être annulée.',
  'workbench.activityFeed.revertUnavailableParentGone': "Le dossier d'origine de cet élément n'existe plus.",
  'workbench.activityFeed.kind.created': 'Créée',
  'workbench.activityFeed.kind.createdTip': "Une nouvelle entité est arrivée d'un pair.",
  'workbench.activityFeed.kind.edited': 'Modifiée',
  'workbench.activityFeed.kind.editedTip': 'Un pair a modifié des champs de cette entité.',
  'workbench.activityFeed.kind.deleted': 'Supprimée',
  'workbench.activityFeed.kind.deletedTip': 'Un pair a supprimé cette entité.',
  'workbench.activityFeed.kind.superseded': 'Modification locale supplantée',
  'workbench.activityFeed.kind.supersededTip': 'Une mutation entrante a supplanté votre modification locale en cours.',
  'workbench.activityFeed.kind.sensitiveRotation': "Rotation d'un champ sensible",
  'workbench.activityFeed.kind.sensitiveRotationTip':
    'Un champ sensible (secret / jeton / en-tête sensible) a été remplacé.',
  'workbench.activityFeed.kind.scopeWidened': 'Portée élargie',
  'workbench.activityFeed.kind.scopeWidenedTip':
    'Une condition de la règle a été assouplie — la règle correspond désormais à un ensemble URL/méthode plus large.',
  'workbench.activityFeed.kind.agentObserved': 'Lecture par agent',
  'workbench.activityFeed.kind.agentObservedTip':
    "Un agent a lu du trafic en direct via le palier MCP observe — des projections caviardées d'une source armée.",
  'workbench.activityFeed.kind.rehomed': 'Déplacé à la racine de la collection',
  'workbench.activityFeed.kind.rehomedTip':
    'Son dossier a été supprimé ou déplacé dans lui-même par un autre pair ; cet élément a été rattaché à la racine de la collection.',
  'workbench.activityFeed.rawRead': 'Non caviardé',
  'workbench.activityFeed.rawReadTip':
    'Cette lecture a projeté les valeurs brutes — l’autorisation de lecture non caviardée des sessions était activée dans Outils › Trafic.',
  'workbench.activityFeed.source.fromOthers': 'Des autres',
  'workbench.activityFeed.source.notAccepted': 'Non acceptées',
  'workbench.activityFeed.notAccepted.kept': 'Conservées sur cet appareil pendant 30 jours.',
  'workbench.activityFeed.notAccepted.readOnly': 'Vous pouvez seulement lire cet espace de travail.',
  'workbench.activityFeed.notAccepted.canEditAgain': 'Vous pouvez de nouveau modifier cet espace de travail.',
  'workbench.activityFeed.notAccepted.open': 'Ouvrir',
  'workbench.activityFeed.notAccepted.openDeletedSince':
    'Non ouverte : l’élément a été supprimé sur le serveur entre-temps.',
  'workbench.activityFeed.notAccepted.openNothingToShow':
    'Élément ouvert tel qu’enregistré : l’éditeur n’affiche rien de cette modification.',
  'workbench.activityFeed.notAccepted.openTypingKept':
    'Non affichée : cet onglet contient des modifications non enregistrées, qui ont été conservées.',
  'workbench.activityFeed.notAccepted.openFailed': 'Impossible d’ouvrir cette modification.',
  'workbench.activityFeed.notAccepted.copied': 'Copié en JSON',
  'workbench.activityFeed.notAccepted.copyFailed': 'Impossible de copier cette modification.',
  'workbench.activityFeed.notAccepted.applyAgain': 'Appliquer à nouveau',
  'workbench.activityFeed.notAccepted.applyAll': 'Tout appliquer',
  'workbench.activityFeed.notAccepted.deletedSince':
    'Non appliquée : l’élément a été supprimé sur le serveur entre-temps.',
  'workbench.activityFeed.notAccepted.notApplied': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} modification n’a pas été appliquée et reste ici.',
      many: '{count} modifications n’ont pas été appliquées et restent ici.',
      other: '{count} modifications n’ont pas été appliquées et restent ici.',
    }),
  'workbench.activityFeed.notAccepted.discard': 'Abandonner',
  'workbench.activityFeed.notAccepted.discardAll': 'Tout abandonner',
  'workbench.activityFeed.notAccepted.discardAllConfirm': 'Abandonner toutes les modifications conservées ici ?',
  'workbench.activityFeed.notAccepted.discardFailed': 'Abandon impossible : rien n’a été supprimé.',
  'workbench.activityFeed.notAccepted.emptyTitle': 'Rien de conservé',
  'workbench.activityFeed.notAccepted.emptyHint':
    'Une modification que le serveur n’accepte pas est conservée ici pendant 30 jours.',
  'workbench.activityFeed.notAccepted.told.title': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} modification non acceptée',
      many: '{count} modifications non acceptées',
      other: '{count} modifications non acceptées',
    }),
  'workbench.activityFeed.notAccepted.told.copyTitle': 'Espace de travail conservé comme votre propre copie',
  'workbench.activityFeed.notAccepted.told.show': 'Afficher',
  'workbench.activityFeed.notAccepted.told.notifTitle': ({ count, name }, locale) =>
    formatMessage(
      plural(locale, Number(count), {
        one: '{count} modification non acceptée dans « {name} »',
        many: '{count} modifications non acceptées dans « {name} »',
        other: '{count} modifications non acceptées dans « {name} »',
      }),
      { name: String(name) },
    ),
  'workbench.activityFeed.notAccepted.told.notifBody': 'Annulé ici et conservé sur cet appareil pendant 30 jours.',
  'workbench.activityFeed.notAccepted.told.copyNotifTitle': '« {name} » conservé comme votre propre copie',
  'workbench.activityFeed.notAccepted.told.copyNotifBody':
    'Le serveur n’a pas accepté cet espace de travail, il est donc maintenant votre propre copie.',

  // ── Overview tabs (collection / folder, all three families). The
  // folder-suffix chunks carry their leading '· ' — the JSX supplies
  // only the separating space. ────────────────────────────────────────
  'workbench.overview.stats.rules': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} règle',
      many: '{count} règles',
      other: '{count} règles',
    }),
  'workbench.overview.stats.requests': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} requête',
      many: '{count} requêtes',
      other: '{count} requêtes',
    }),
  'workbench.overview.stats.templates': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} modèle',
      many: '{count} modèles',
      other: '{count} modèles',
    }),
  'workbench.overview.stats.foldersSuffix': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '· {count} dossier',
      many: '· {count} dossiers',
      other: '· {count} dossiers',
    }),
  'workbench.overview.stats.subfoldersSuffix': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '· {count} sous-dossier',
      many: '· {count} sous-dossiers',
      other: '· {count} sous-dossiers',
    }),
  'workbench.overview.action.addRule': 'Ajouter une règle',
  'workbench.overview.action.addRequest': 'Ajouter une requête',
  'workbench.overview.action.pause': 'Suspendre',
  'workbench.overview.action.resume': 'Reprendre',
  'workbench.overview.action.pauseCollectionTooltip': 'Suspendre toutes les règles de cette collection',
  'workbench.overview.action.resumeCollectionTooltip': 'Reprendre toutes les règles de cette collection',
  'workbench.overview.action.pauseFolderTooltip': 'Suspendre toutes les règles de ce dossier',
  'workbench.overview.action.resumeFolderTooltip': 'Reprendre toutes les règles de ce dossier',
  'workbench.overview.action.variables': 'Variables',
  'workbench.overview.caption.contents': 'Contenu',
  'workbench.overview.empty.collectionNotFound': 'Collection introuvable',
  'workbench.overview.empty.folderNotFound': 'Dossier introuvable',
  'workbench.overview.empty.requestCollectionNotFound': 'Collection de requêtes introuvable',
  'workbench.overview.empty.templateCollectionNotFound': 'Collection de modèles introuvable',
  'workbench.overview.start.ruleFolderInCollection': 'Regroupez des règles dans cette collection',
  'workbench.overview.start.ruleFolderInFolder': 'Regroupez des règles dans ce dossier',
  'workbench.overview.start.requestFolderInCollection': 'Regroupez des requêtes dans cette collection',
  'workbench.overview.start.requestFolderInFolder': 'Regroupez des requêtes dans ce dossier',
  'workbench.overview.empty.noRequests': 'Aucune requête pour le moment',
  'workbench.overview.empty.noMatch': 'Aucune correspondance ici',
  'workbench.overview.empty.noMatchHint': 'Effacez la recherche ou le filtre pour tout voir.',
  'workbench.overview.search.placeholder': 'Rechercher des requêtes',
  'workbench.overview.filter.readingSuffix': '· lecture du contenu…',
  'workbench.overview.filter.all': 'Toutes',
  'workbench.overview.filter.kinds': 'Filtrer par type',
  'workbench.overview.filter.clear': 'Effacer',
  'workbench.overview.filter.shownOf': ({ shown, count }, locale) =>
    `${shown} sur ${plural(locale, Number(count), {
      one: '{count} requête',
      many: '{count} requêtes',
      other: '{count} requêtes',
    })}`,
  'workbench.overview.filter.shownOfRules': ({ shown, count }, locale) =>
    `${shown} sur ${plural(locale, Number(count), {
      one: '{count} règle',
      many: '{count} règles',
      other: '{count} règles',
    })}`,
  'workbench.overview.filter.states': 'Filtrer par état',
  'workbench.overview.filter.types': 'Filtrer par type',
  'workbench.overview.search.placeholderRules': 'Rechercher des règles',
  'workbench.overview.filter.shownOfTemplates': ({ shown, count }, locale) =>
    `${shown} sur ${plural(locale, Number(count), {
      one: '{count} modèle',
      many: '{count} modèles',
      other: '{count} modèles',
    })}`,
  'workbench.overview.search.placeholderTemplates': 'Rechercher des modèles',
  'workbench.overview.state.active': 'active',

  // ── Collection picker panel (import flows) ──────────────────────────
  'workbench.collectionPicker.searchPlaceholder': 'Rechercher une collection',
  'workbench.collectionPicker.empty':
    "Aucune collection pour le moment — une collection est créée pour vous à l'import.",
  'workbench.collectionPicker.noMatch': 'Aucune collection correspondante.',
  'workbench.collectionPicker.newCollection': 'Nouvelle collection',
} as const satisfies Catalog;
