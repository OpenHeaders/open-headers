/**
 * Shared component families — French. Mirrors
 * `catalogs/en/shared-components.ts` key for key; see that file for the
 * family rules and the raw-by-design technical plane.
 */

import { formatMessage, plural } from '../../runtime';
import type { Catalog } from '../../types';

export const sharedComponents = {
  // ── TemplateInput field chrome ─────────────────────────────────────
  'shared.templateInput.editValue': 'Modifier la valeur',
  'shared.templateInput.showValue': 'Afficher la valeur',
  'shared.templateInput.hideValue': 'Masquer la valeur',
  'shared.templateInput.clearValue': 'Effacer la valeur',
  'shared.templateInput.unresolvedDot': 'Contient une variable non résolue',

  // ── Suggestion popover ─────────────────────────────────────────────
  'shared.templateInput.createNamed': 'Créer la variable « {name} »',
  'shared.templateInput.createNamedInScope': 'Créer la variable « {name} » dans {scope}',
  'shared.templateInput.noMatches': 'Aucune correspondance',
  'shared.templateInput.footerNavigate': '↑↓ naviguer',
  'shared.templateInput.footerSelect': '↵ sélectionner',
  'shared.templateInput.footerClose': 'esc fermer',

  // ── Suggestion rows (previews + badges) ────────────────────────────
  'shared.templateInput.capturedAtRuntime': "Capturée à l'exécution",
  'shared.templateInput.totpPreview': 'TOTP à {digits} chiffres · {period}s',
  'shared.templateInput.totpPreviewIssuer': 'TOTP à {digits} chiffres · {period}s · {issuer}',
  'shared.templateInput.emptyValue': '(vide)',
  'shared.templateInput.staleBadge': 'périmée',
  'shared.templateInput.needsRerunBadge': 'réexécution requise',
  'shared.templateInput.disabledBadge': 'désactivée',
  'shared.templateInput.scaffold.vault': 'Ajouter un secret',
  'shared.templateInput.scaffold.env': "Ajouter une variable d'environnement",
  'shared.templateInput.scaffold.collection': 'Ajouter une variable de collection',
  'shared.templateInput.scaffold.workspace': "Ajouter une variable d'espace de travail",
  'shared.templateInput.scaffold.dynamic': 'Générateurs intégrés — uuid, timestamp, …',
  'shared.templateInput.scaffold.call': "Valeurs de l'appel — method, path, headers, …",
  'shared.templateInput.reservedFile': 'Références de fichiers bientôt disponibles',

  // ── Variable hover / create popover ────────────────────────────────
  'shared.templateInput.enterValue': 'Saisir une valeur',

  // ── Path parameter hover popover (the URL bar's `:name` token) ───
  'shared.templateInput.pathParam.blank': 'Aucune valeur : le segment est envoyé tel quel',
  'shared.templateInput.pathParam.unresolved': 'Une référence à l’intérieur n’a pas de valeur : envoyé tel quel',
  'shared.templateInput.pathParam.resolved': 'Remplace le segment :name à l’envoi',
  'shared.templateInput.foundIn': 'Trouvée dans :',
  'shared.templateInput.scopeFixedTooltip':
    'La portée est fixée par le préfixe {prefix} — modifiez la référence pour la changer.',
  'shared.templateInput.addToScope': 'Ajouter à : {scope}',
  'shared.templateInput.addToPickScope': 'Ajouter à : choisir la portée',
  'shared.templateInput.resolvedDefault': 'Résolue : par défaut',
  'shared.templateInput.resolvedDefaultNoEnv': 'Résolue : par défaut (aucun env actif)',
  'shared.templateInput.noActiveEnvHint':
    "Aucun environnement sélectionné — choisissez-en un dans le sélecteur d'environnements pour ajouter une " +
    "variable d'environnement.",
  'shared.templateInput.noCollectionHint':
    'Aucune collection active — ouvrez une collection pour ajouter une variable de collection.',

  // Resolved-scope labels (badge line in the hover popover).
  'shared.templateInput.scope.vault': 'Vault',
  'shared.templateInput.scope.vaultTotp': 'Vault · TOTP',
  'shared.templateInput.scope.environmentNamed': 'Environnement · {name}',
  'shared.templateInput.scope.collectionNamed': 'Collection · {name}',
  'shared.templateInput.scope.workspace': 'Espace de travail',
  'shared.templateInput.scope.stepNamed': 'Étape · {capture}',
  'shared.templateInput.scope.fileNamed': 'Fichier · {name}',
  'shared.templateInput.scope.dynamic': 'Dynamique',
  'shared.templateInput.scope.unresolved': 'Non résolue',

  // Create-flow destination scopes ("Add to" picker).
  'shared.templateInput.createScope.environment': 'Environnement',
  'shared.templateInput.createScope.collection': 'Collection',
  'shared.templateInput.createScope.workspace': 'Espace de travail',
  'shared.templateInput.createScope.vault': 'Vault',
  'shared.templateInput.createScope.noActiveEnvHint': 'aucun env actif',

  // Why a reference is unresolved.
  'shared.templateInput.unresolved.emptyReference': 'Référence vide',
  'shared.templateInput.unresolved.unknownNamespace': 'Espace de noms inconnu',
  'shared.templateInput.unresolved.dynamic':
    'Aucun générateur intégré de ce nom. Choisissez-en un dans la liste de suggestions {{dynamic.…}}.',
  'shared.templateInput.unresolved.step': "Ne se résout que lorsqu'une chaîne Live Workflow est en cours d'exécution.",
  'shared.templateInput.unresolved.envNotSet': "Non définie dans l'environnement « {name} ».",
  'shared.templateInput.unresolved.noActiveEnv': "Aucun environnement actif n'est sélectionné.",
  'shared.templateInput.unresolved.notDefined': "N'est définie dans aucune portée.",
  'shared.templateInput.live.filledBy': 'Remplie par :',
  'shared.templateInput.live.step': 'étape {id}',
  'shared.templateInput.live.noVariable': 'Aucun workflow ne la remplit pour le moment.',
  'shared.templateInput.live.notRun': 'Pas encore exécuté.',
  'shared.templateInput.live.notRunInEnvironment': 'Pas encore exécuté dans {name}.',
  'shared.templateInput.live.notRunNoEnvironment': 'Pas encore exécuté sans environnement.',
  'shared.templateInput.live.running': "En cours d'exécution.",
  'shared.templateInput.live.failed': 'La dernière exécution a échoué.',
  'shared.templateInput.live.noValue': "La dernière exécution n'a trouvé aucune valeur pour cette capture.",
  'shared.templateInput.live.variableOff': 'La variable est désactivée.',
  'shared.templateInput.live.workflowOff': 'Le workflow est désactivé.',
  'shared.templateInput.live.workflowUnfinished': 'Le workflow ne peut pas encore être exécuté.',
  'shared.templateInput.live.workflowMissing': "Le workflow qui la remplissait n'existe plus.",
  'shared.templateInput.live.overridden': "Substituée à la main. La valeur du workflow n'est pas utilisée.",
  'shared.templateInput.live.override': 'Substituer…',
  'shared.templateInput.live.clearOverride': 'Retirer la substitution',
  'shared.templateInput.live.runAgain': 'Exécuter à nouveau',
  'shared.templateInput.call.filledByCall': 'Chaque appel auquel le mock répond la renseigne.',
  'shared.templateInput.call.noMember': "Ne nomme aucune valeur de l'appel : elle reste telle quelle.",

  // Save dispatch results (update + create + toast surface).
  'shared.templateInput.save.pickScope': 'Choisissez une portée dans « Ajouter à »',
  'shared.templateInput.save.totpInVaultEditor': "Les secrets TOTP se modifient dans l'éditeur du Vault",
  'shared.templateInput.save.vaultKindChanged': "Le type de l'entrée du Vault a changé entre-temps",
  'shared.templateInput.save.notEditable': 'Non modifiable',
  'shared.templateInput.save.noActiveEnv': 'Aucun environnement actif',
  'shared.templateInput.save.noCollection': 'Aucune collection dans ce contexte',
  'shared.templateInput.save.saved': 'Enregistré',
  'shared.templateInput.save.duplicateName': 'Une variable de ce nom existe déjà dans cette portée.',
  'shared.templateInput.save.notFound': 'Variable introuvable — elle a peut-être été supprimée.',
  'shared.templateInput.save.failed': "Échec de l'enregistrement",

  // ── Set-as-variable popover + selection context menu ───────────────
  'shared.templateInput.setAsVariable': 'Définir comme variable',
  'shared.templateInput.setAsNewVariable': 'Définir comme nouvelle variable',
  'shared.templateInput.variableName': 'Nom de la variable',
  'shared.templateInput.variableValue': 'Valeur de la variable',
  'shared.templateInput.valuePlaceholder': 'Valeur',
  'shared.templateInput.menu.cut': 'Couper',
  'shared.templateInput.menu.paste': 'Coller',

  // ── Value editors: shared chrome ───────────────────────────────────
  'shared.valueEditors.decoded': 'Décodé',
  'shared.valueEditors.encodedPreview': 'Aperçu encodé',
  'shared.valueEditors.cannotEncode': "Encodage impossible — la valeur modifiée n'est pas valide pour ce type",
  'shared.valueEditors.encodedCopied': 'Valeur encodée copiée dans le presse-papiers',
  'shared.valueEditors.copyFailed': 'Échec de la copie dans le presse-papiers',
  'shared.valueEditors.openAsDocument': 'Ouvrir comme document',
  'shared.valueEditors.decode': 'Décoder',
  'shared.valueEditors.decodeChipView': 'Afficher le décodage — {title}',
  'shared.valueEditors.decodeChipEdit': 'Décoder et modifier — {title}',
  'shared.valueEditors.editJwt': 'Modifier le JWT',
  'shared.valueEditors.viewJwt': 'Afficher le JWT',

  // ── Value editors: glance popover ──────────────────────────────────
  'shared.valueEditors.glance.title': 'Valeur décodée',
  'shared.valueEditors.glance.openTab': 'Ouvrir dans un nouvel onglet',
  'shared.valueEditors.glance.openModal': 'Ouvrir en fenêtre modale',
  'shared.valueEditors.glance.moreClaims': '+{count} autres',
  'shared.valueEditors.glance.signatureElided':
    'Signature masquée — ouvrez le document ou la fenêtre modale pour le jeton complet.',

  // ── Value editors: pair grid ───────────────────────────────────────
  'shared.valueEditors.grid.name': 'Nom',
  'shared.valueEditors.grid.key': 'Clé',
  'shared.valueEditors.grid.value': 'Valeur',
  'shared.valueEditors.grid.flag': 'indicateur',
  'shared.valueEditors.grid.ariaNamePairs': 'Paires nom/valeur',
  'shared.valueEditors.grid.ariaKeyPairs': 'Paires clé/valeur',
  'shared.valueEditors.grid.ariaRowName': 'Nom de la ligne {row}',
  'shared.valueEditors.grid.ariaRowKey': 'Clé de la ligne {row}',
  'shared.valueEditors.grid.ariaRowValue': 'Valeur de la ligne {row}',
  'shared.valueEditors.grid.moveRowUp': 'Monter la ligne {row}',
  'shared.valueEditors.grid.moveRowDown': 'Descendre la ligne {row}',
  'shared.valueEditors.grid.deleteRow': 'Supprimer la ligne {row}',
  'shared.valueEditors.grid.addRow': 'Ajouter une ligne',

  // ── Value editors: JWT modal ───────────────────────────────────────
  'shared.valueEditors.jwt.title': 'Éditeur JWT',
  'shared.valueEditors.jwt.titleViewer': 'JWT',
  'shared.valueEditors.jwt.modified': 'Modifié',
  'shared.valueEditors.jwt.decodeErrorTitle': 'Impossible de décoder le jeton',
  'shared.valueEditors.jwt.decoded': 'Décodé',
  'shared.valueEditors.jwt.encoded': 'Encodé',
  'shared.valueEditors.jwt.header': 'Header',
  'shared.valueEditors.jwt.payload': 'Payload',
  'shared.valueEditors.jwt.claims': 'Claims :',
  'shared.valueEditors.jwt.rawToken': 'Jeton brut',
  'shared.valueEditors.jwt.pasteOrEdit': 'Collez ou modifiez le jeton brut',
  'shared.valueEditors.jwt.notDecodable': "Ce n'est pas un JWT décodable",
  'shared.valueEditors.jwt.structure': 'Structure :',
  'shared.valueEditors.jwt.resignWithSecret': 'Re-signer avec un secret',
  'shared.valueEditors.jwt.algFromHeader': '{algorithm} depuis le header',
  'shared.valueEditors.jwt.signingSecret': 'Secret de signature',
  'shared.valueEditors.jwt.secretMemoryNote': "Conservé en mémoire uniquement et effacé à la fermeture de l'éditeur.",
  'shared.valueEditors.jwt.tokenExpired': 'Jeton expiré',
  'shared.valueEditors.jwt.tokenNotExpired': 'Jeton non expiré',
  'shared.valueEditors.jwt.expiredOn': 'Expiré le {date}',
  'shared.valueEditors.jwt.expiresOn': 'Expire le {date}',
  'shared.valueEditors.jwt.resigned': 'Jeton re-signé avec {algorithm}',
  'shared.valueEditors.jwt.resignedDescription':
    "Enregistrer écrit le jeton signé avec votre secret — l'aperçu ci-dessus est exactement ce qui sera enregistré.",
  'shared.valueEditors.jwt.cannotResign': 'Impossible de re-signer cet algorithme',
  'shared.valueEditors.jwt.cannotResignDescription':
    'Seuls les algorithmes HMAC (HS256, HS384, HS512) peuvent être re-signés ici. La signature ' +
    "d'origine est conservée à la place.",
  'shared.valueEditors.jwt.signError': 'Impossible de signer le jeton',
  'shared.valueEditors.jwt.signatureInvalid': "La signature n'est plus valide",
  'shared.valueEditors.jwt.signatureInvalidDescription':
    "La signature d'origine est conservée telle quelle : les serveurs qui la vérifient rejetteront le jeton " +
    'modifié. Saisissez un secret de signature pour le re-signer.',
  'shared.valueEditors.jwt.copied': 'JWT copié dans le presse-papiers',

  // ── Value editors: detected-value titles ───────────────────────────
  'shared.valueEditors.valueTitle.jwt': 'Payload JWT',
  'shared.valueEditors.valueTitle.urlEncoded': 'Valeur encodée en URL',
  'shared.valueEditors.valueTitle.base64': 'Valeur Base64',
  'shared.valueEditors.valueTitle.hex': 'Valeur encodée en hexadécimal',
  'shared.valueEditors.valueTitle.timestamp': 'Horodatage Unix',
  'shared.valueEditors.valueTitle.json': 'Valeur JSON',
  'shared.valueEditors.valueTitle.jsonString': 'Chaîne entre guillemets',
  'shared.valueEditors.valueTitle.dataUri': 'Data URI',
  'shared.valueEditors.valueTitle.cookie': 'Valeur de Cookie',
  'shared.valueEditors.valueTitle.csp': 'Content Security Policy',
  'shared.valueEditors.valueTitle.httpDate': 'Date HTTP',
  'shared.valueEditors.valueTitle.queryString': 'Chaîne de requête',
  'shared.valueEditors.valueTitle.cacheControl': 'Cache-Control',
  'shared.valueEditors.valueTitle.hsts': 'Strict-Transport-Security',
  'shared.valueEditors.valueTitle.contentDisposition': 'Content-Disposition',
  'shared.valueEditors.valueTitle.link': 'En-tête Link',
  'shared.valueEditors.valueTitle.authParams': "Paramètres d'autorisation",
  'shared.valueEditors.valueTitle.acceptList': 'Liste Accept',

  // ── Scope-colors registry (canonical scope labels — badges, rows) ──
  'shared.scopeColors.vault': 'Secret du Vault',
  'shared.scopeColors.environment': "Variable d'environnement",
  'shared.scopeColors.collection': 'Variable de collection',
  'shared.scopeColors.workspace': "Variable d'espace de travail",
  'shared.scopeColors.live': 'Variable Live (adossée à un workflow)',
  'shared.scopeColors.step': "Capture d'étape de workflow",
  'shared.scopeColors.file': 'Référence de fichier',
  'shared.scopeColors.dynamic': 'Générateur dynamique',
  'shared.scopeColors.call': "Valeur de l'appel",

  // ── Value editors: in-field edit tooltips ──────────────────────────
  'shared.valueEditors.editTooltip.jwt': 'Modifier comme JWT',
  'shared.valueEditors.editTooltip.urlEncoded': 'Modifier la valeur encodée en URL',
  'shared.valueEditors.editTooltip.base64': 'Modifier la valeur Base64',
  'shared.valueEditors.editTooltip.hex': 'Modifier la valeur hexadécimale',
  'shared.valueEditors.editTooltip.timestamp': "Modifier l'horodatage",
  'shared.valueEditors.editTooltip.json': 'Modifier comme JSON',
  'shared.valueEditors.editTooltip.jsonString': 'Modifier la chaîne entre guillemets',
  'shared.valueEditors.editTooltip.dataUri': 'Modifier le contenu du Data URI',
  'shared.valueEditors.editTooltip.cookie': 'Modifier les paires du cookie',
  'shared.valueEditors.editTooltip.csp': 'Modifier les directives CSP',
  'shared.valueEditors.editTooltip.httpDate': 'Modifier la date HTTP',
  'shared.valueEditors.editTooltip.queryString': 'Modifier les paires de requête',
  'shared.valueEditors.editTooltip.cacheControl': 'Modifier les directives de cache',
  'shared.valueEditors.editTooltip.hsts': 'Modifier les directives HSTS',
  'shared.valueEditors.editTooltip.contentDisposition': 'Modifier les paramètres de disposition',
  'shared.valueEditors.editTooltip.link': 'Modifier les liens',
  'shared.valueEditors.editTooltip.authParams': "Modifier les paramètres d'authentification",
  'shared.valueEditors.editTooltip.acceptList': 'Modifier la liste Accept',

  // ── Default entity names ───────────────────────────────────────────
  'shared.defaults.newRulesCollection': 'Nouvelle collection de règles',
  'shared.defaults.newRequestsCollection': 'Nouvelle collection de requêtes',
  'shared.defaults.newEnvironment': 'Nouvel environnement',
  'shared.defaults.newSpec': 'Nouvelle spécification',
  'shared.defaults.newMock': 'Nouveau mock',

  // ── Rule-type registry ─────────────────────────────────────────────
  'shared.ruleTypes.header.label': 'Modifier les en-têtes',
  'shared.ruleTypes.header.description': 'Ajouter, remplacer ou supprimer des en-têtes HTTP',
  'shared.ruleTypes.requestBody.label': 'Modifier le corps de requête API',
  'shared.ruleTypes.requestBody.description':
    'Remplacer ou transformer le corps des requêtes API (fetch/XHR uniquement)',
  'shared.ruleTypes.response.label': 'Modifier la réponse API',
  'shared.ruleTypes.response.description':
    'Simuler ou modifier le statut, le corps et les en-têtes des réponses API (fetch/XHR uniquement)',
  'shared.ruleTypes.queryParam.label': 'Modifier les paramètres de requête',
  'shared.ruleTypes.queryParam.description': "Ajouter, remplacer ou supprimer des paramètres d'URL",
  'shared.ruleTypes.inject.label': 'Injecter un script/une feuille de style',
  'shared.ruleTypes.inject.description': 'Injecter du JavaScript ou du CSS dans les pages',
  'shared.ruleTypes.ws.label': 'Modifier les messages WebSocket',
  'shared.ruleTypes.ws.description':
    'Remplacer, injecter ou supprimer des trames WebSocket (sockets de page uniquement)',
  'shared.ruleTypes.sse.label': 'Modifier les Server-Sent Events',
  'shared.ruleTypes.sse.description': 'Remplacer, injecter ou supprimer des événements SSE (flux de page uniquement)',
  'shared.ruleTypes.block.label': 'Bloquer des requêtes',
  'shared.ruleTypes.block.description': "Empêcher les requêtes d'aboutir",
  'shared.ruleTypes.redirect.label': 'Rediriger des requêtes',
  'shared.ruleTypes.redirect.description': 'Rediriger vers une autre URL',
  'shared.ruleTypes.delay.label': 'Retarder des requêtes',
  'shared.ruleTypes.delay.description': 'Ajouter de la latence aux requêtes réseau (fetch/XHR uniquement)',
  'shared.ruleTypes.auth.label': "Répondre à un défi d'authentification",
  'shared.ruleTypes.auth.description':
    "Fournir des identifiants pour un défi d'authentification HTTP/proxy (nécessite le mode débogage)",

  // ── Request-kind registry ──────────────────────────────────────────
  'shared.requestKinds.http.label': 'HTTP',
  'shared.requestKinds.grpc.label': 'gRPC',
  'shared.requestKinds.websocket.label': 'WebSocket',
  'shared.requestKinds.socketio.label': 'Socket.IO',
  'shared.requestKinds.mqtt.label': 'MQTT',
  'shared.requestKinds.graphql.label': 'GraphQL',

  // ── System rule-template registry ──────────────────────────────────
  'shared.ruleTemplates.blankRule': 'Règle vierge',

  'shared.ruleTemplates.folder.authentication': 'Authentification',
  'shared.ruleTemplates.folder.classics': 'Classiques',
  'shared.ruleTemplates.folder.development': 'Développement',
  'shared.ruleTemplates.folder.mocks': 'Réponses inventées',
  'shared.ruleTemplates.folder.errors': 'Erreurs',
  'shared.ruleTemplates.folder.realResponses': 'Réponses réelles',

  'shared.ruleTemplates.liveBearer.name': 'Jeton Bearer tenu à jour par un workflow',
  'shared.ruleTemplates.liveBearer.description':
    'Envoie la variable live accessToken comme jeton bearer — créez-la et laissez un workflow la tenir à jour.',
  'shared.ruleTemplates.apiAuth.name': 'Clé API depuis le vault',
  'shared.ruleTemplates.apiAuth.description':
    'Envoie X-API-Key depuis le vault — créez un secret du vault nommé API_KEY.',
  'shared.ruleTemplates.corsBypass.name': 'Autoriser les appels cross-origin (CORS)',
  'shared.ruleTemplates.corsBypass.description':
    "Ajoute les en-têtes de réponse qui permettent à une page d'une autre origine d'appeler cet hôte.",
  'shared.ruleTemplates.removeCsp.name': 'Supprimer Content-Security-Policy',
  'shared.ruleTemplates.removeCsp.description':
    "Supprime les deux en-têtes de réponse Content-Security-Policy, pour qu'un script injecté puisse s'exécuter.",
  'shared.ruleTemplates.envHeader.name': "Un en-tête qui suit l'environnement",
  'shared.ruleTemplates.envHeader.description':
    "Envoie X-Tenant depuis l'environnement actif — créez une variable d'environnement nommée TENANT.",
  'shared.ruleTemplates.noCache.name': 'Pas de cache pendant le développement',
  'shared.ruleTemplates.noCache.description':
    "Demande une copie fraîche à chaque requête et dit au navigateur de n'en garder aucune.",
  'shared.ruleTemplates.customUa.name': 'User-Agent mobile',
  'shared.ruleTemplates.customUa.description':
    "Envoie le User-Agent d'un navigateur de téléphone, pour que le site serve sa page mobile.",
  'shared.ruleTemplates.restBodyOverride.name': 'Remplacer un corps JSON',
  'shared.ruleTemplates.restBodyOverride.description': 'Remplace le corps de la requête par une note JSON fixe.',
  'shared.ruleTemplates.graphqlOverride.name': "Fixer les variables d'une opération GraphQL",
  'shared.ruleTemplates.graphqlOverride.description':
    "Remplace le corps de l'opération CreateNote ; toutes les autres opérations passent.",
  'shared.ruleTemplates.bodyAddField.name': 'Ajouter un champ à chaque POST',
  'shared.ruleTemplates.bodyAddField.description':
    'Une courte fonction qui ajoute un champ au corps JSON de chaque POST.',
  'shared.ruleTemplates.mock200.name': "Simuler un point de terminaison qui n'existe pas encore",
  'shared.ruleTemplates.mock200.description':
    'Répond à /api/notes avec une liste de notes ; la requête ne quitte jamais le navigateur.',
  'shared.ruleTemplates.mockEmpty.name': 'Liste vide',
  'shared.ruleTemplates.mockEmpty.description': "Répond à /api/notes avec une liste vide, pour voir l'état vide.",
  'shared.ruleTemplates.mockGraphql.name': 'Simuler une opération GraphQL',
  'shared.ruleTemplates.mockGraphql.description':
    "Répond à l'opération ViewerNotes d'ici ; toutes les autres opérations atteignent le serveur.",
  'shared.ruleTemplates.mock401.name': 'Déconnecté (401)',
  'shared.ruleTemplates.mock401.description':
    'Répond à /api/notes avec 401, pour voir ce que fait la page quand la session se termine.',
  'shared.ruleTemplates.mock429.name': 'Limite de débit atteinte (429)',
  'shared.ruleTemplates.mock429.description': 'Répond à /api/notes avec 429 et un en-tête Retry-After de 30 secondes.',
  'shared.ruleTemplates.mock500.name': 'Erreur serveur à la demande',
  'shared.ruleTemplates.mock500.description': "Répond à /api/notes avec 500, pour voir l'écran d'erreur.",
  'shared.ruleTemplates.mockDynamic.name': 'Modifier la vraie réponse',
  'shared.ruleTemplates.mockDynamic.description': 'Une courte fonction qui change un champ de la vraie réponse JSON.',
  'shared.ruleTemplates.mockDynamicGraphql.name': 'Une réponse GraphQL avec un champ en erreur',
  'shared.ruleTemplates.mockDynamicGraphql.description':
    'Une courte fonction qui garde les vraies données et ajoute une entrée à errors.',
  'shared.ruleTemplates.addDebug.name': 'Indicateur de débogage sur les appels API',
  'shared.ruleTemplates.addDebug.description': 'Ajoute debug=true à chaque appel sous /api.',
  'shared.ruleTemplates.featureFlag.name': 'Activer un indicateur de fonctionnalité',
  'shared.ruleTemplates.featureFlag.description': "Ajoute feature=new-editor à l'adresse de chaque page du site.",
  'shared.ruleTemplates.envRibbon.name': "Ruban d'environnement",
  'shared.ruleTemplates.envRibbon.description': 'Dessine une bande colorée portant STAGING en haut de la page.',
  'shared.ruleTemplates.seedFlags.name': "Indicateurs de fonctionnalité avant le démarrage de l'application",
  'shared.ruleTemplates.seedFlags.description':
    'Écrit des indicateurs dans localStorage avant que les scripts de la page ne les lisent.',
  'shared.ruleTemplates.consoleLogger.name': 'Journaliser chaque fetch',
  'shared.ruleTemplates.consoleLogger.description': 'Journalise dans la console chaque appel fetch que fait la page.',
  'shared.ruleTemplates.wsInjectOpen.name': "Un message du serveur à l'ouverture du socket",
  'shared.ruleTemplates.wsInjectOpen.description':
    "Remet un message à la page, comme si le serveur l'avait envoyé, à l'ouverture du socket.",
  'shared.ruleTemplates.wsRewrite.name': 'Réécrire un message correspondant',
  'shared.ruleTemplates.wsRewrite.description': 'Remplace chaque message entrant qui contient "change":"updated".',
  'shared.ruleTemplates.wsDrop.name': 'Supprimer les messages correspondants',
  'shared.ruleTemplates.wsDrop.description': 'Supprime chaque message entrant qui contient heartbeat.',
  'shared.ruleTemplates.sseInjectOpen.name': "Un événement à l'ouverture du flux",
  'shared.ruleTemplates.sseInjectOpen.description': "Remet un événement nommé notification à l'ouverture du flux.",
  'shared.ruleTemplates.sseRewrite.name': "Remplacer les données d'un événement",
  'shared.ruleTemplates.sseRewrite.description': 'Remplace les données de chaque événement nommé update.',
  'shared.ruleTemplates.blockTrackers.name': "Pas d'analytique pendant les tests",
  'shared.ruleTemplates.blockTrackers.description':
    "Bloque les scripts et les appels vers deux hôtes d'analytique, pour que les sessions de test restent hors des chiffres.",
  'shared.ruleTemplates.blockDependency.name': 'Casser une dépendance',
  'shared.ruleTemplates.blockDependency.description':
    "Bloque les scripts d'un hôte, pour voir comment la page s'en sort sans lui.",
  'shared.ruleTemplates.redirectDomain.name': 'Page de production, build local',
  'shared.ruleTemplates.redirectDomain.description':
    'Charge les fichiers /assets du site depuis le serveur sur localhost:5173 — le navigateur demande une fois avant que la page puisse atteindre votre machine.',
  'shared.ruleTemplates.redirectEnv.name': "Appels API vers le serveur de l'environnement",
  'shared.ruleTemplates.redirectEnv.description':
    "Envoie les appels /api au serveur de l'environnement — créez une variable d'environnement nommée API_URL.",
  'shared.ruleTemplates.slowApi.name': 'API lente (2 s)',
  'shared.ruleTemplates.slowApi.description':
    'Ajoute deux secondes à chaque appel sous /api, pour voir les états de chargement.',
  'shared.ruleTemplates.authStaging.name': 'Connexion au staging depuis le vault',
  'shared.ruleTemplates.authStaging.description':
    "Répond à la demande de mot de passe du navigateur sur un onglet en mode débogage — créez STAGING_USER dans l'environnement et STAGING_PW dans le vault.",

  // ── The sample request collection — API Requests' starting content.
  //    Identifiers (baseUrl, accessToken) stay as written in every locale.
  'shared.sampleCollection.name': 'Exemple de notes',
  'shared.sampleCollection.folder.http': 'Notes en HTTP',
  'shared.sampleCollection.folder.graphql': 'Notes en GraphQL',
  'shared.sampleCollection.signIn.name': 'Se connecter',
  'shared.sampleCollection.signIn.description':
    'Échange la clé API du vault contre un jeton. Le workflow « {workflow} » envoie cette requête et remplit la variable live accessToken, que les autres requêtes envoient. Le mock arrivé avec cette collection répond à ses requêtes HTTP et à sa première requête GraphQL une fois démarré. Les autres requêtes ont besoin de votre propre serveur, réglé comme baseUrl dans la collection.',
  'shared.sampleCollection.listNotes.name': 'Lister les notes',
  'shared.sampleCollection.readNote.name': 'Lire une note',
  'shared.sampleCollection.createNote.name': 'Créer une note',
  'shared.sampleCollection.viewerNotes.name': 'L’utilisateur connecté et ses notes',
  'shared.sampleCollection.noteCreated.name': 'Une note est créée',
  'shared.sampleCollection.noteEvents.name': 'Événements de notes',
  'shared.sampleCollection.subscribe.name': 'Suivre une étiquette',
  'shared.sampleCollection.joinRoom.name': 'Rejoindre un salon',
  'shared.sampleCollection.noteTopics.name': 'Événements de notes par sujet',
  'shared.sampleCollection.noteUpdated.name': 'Une note est modifiée',
  'shared.sampleCollection.folder.workflow': 'Notes dans un workflow',
  'shared.sampleCollection.createNoteStep.name': 'Créer une note à relire',
  'shared.sampleCollection.readCreatedNote.name': 'Lire la note créée',
  'shared.sampleCollection.inWorkflow.description':
    'Lit ce que les étapes précédentes ont capturé : elle s’envoie donc comme étape d’un workflow, pas seule.',
  'shared.sampleCollection.example.name': 'Créer une note, puis la relire',
  'shared.sampleCollection.workflow.name': 'Garder le jeton à jour',
  'shared.sampleCollection.mock.answer.token': 'Jeton',
  'shared.sampleCollection.mock.answer.noApiKey': 'Pas de clé API',
  'shared.sampleCollection.mock.answer.viewerNotes': 'L’utilisateur et ses notes',
  'shared.sampleCollection.mock.answer.otherOperation': 'Toute autre opération',
  'shared.sampleCollection.add': 'Ajouter la collection d’exemple',
  'shared.sampleCollection.menu': 'Collection d’exemple',
  'shared.sampleCollection.added':
    '« {name} » ajoutée avec sa spécification Protobuf et son mock — démarrez le mock avant d’envoyer.',
  'shared.sampleCollection.addedWithKey':
    '« {name} » ajoutée avec sa spécification Protobuf, son mock et une API_KEY d’exemple dans le vault — démarrez le mock avant d’envoyer.',
  'shared.sampleCollection.addedWithWorkflow':
    '« {name} » ajoutée avec sa spécification Protobuf, son mock, le workflow « {workflow} » et la variable live accessToken — démarrez le mock avant d’envoyer.',
  'shared.sampleCollection.addedWithWorkflowAndKey':
    '« {name} » ajoutée avec sa spécification Protobuf, son mock, le workflow « {workflow} », la variable live accessToken et une API_KEY d’exemple dans le vault — démarrez le mock avant d’envoyer.',
  'shared.sampleCollection.partial': '« {name} » ajoutée de façon incomplète — {created} créées, {failed} en échec.',
  'shared.sampleCollection.failed': 'Impossible d’ajouter la collection d’exemple.',

  // ── Dock-layout chrome ─────────────────────────────────────────────
  'shared.dock.slot.leftTop': 'Gauche haut',
  'shared.dock.slot.leftBottom': 'Gauche bas',
  'shared.dock.slot.rightTop': 'Droite haut',
  'shared.dock.slot.rightBottom': 'Droite bas',
  'shared.dock.slot.bottomLeft': 'Bas gauche',
  'shared.dock.slot.bottomRight': 'Bas droite',
  'shared.dock.slot.bottomTop': 'Bas supérieur',
  'shared.dock.slot.bottomBottom': 'Bas inférieur',
  'shared.dock.hide': 'Masquer',
  'shared.dock.moveTo': 'Déplacer vers',
  'shared.dock.currentSlot': 'emplacement actuel',
  'shared.dock.showToolWindowNames': "Afficher les noms des fenêtres d'outils",
  'shared.dock.hideThisDock': 'Masquer ce dock',
  'shared.dock.closeDock': 'Fermer le dock',
  'shared.dock.panelOptions': 'Options du panneau',
  'shared.dock.hidePanel': 'Masquer le panneau',

  // ── Docs panel chrome ──────────────────────────────────────────────
  'shared.docs.title': 'Docs',
  'shared.docs.back': 'Retour',
  'shared.docs.searchPlaceholder': 'Rechercher dans Docs',
  'shared.docs.noAnswers': 'Rien ne correspond à « {term} ».',
  'shared.docs.insideAPage': 'Dans une page',
  'shared.docs.partIn': 'dans {page}',
  'shared.docs.pageCount': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} page',
      many: '{count} pages',
      other: '{count} pages',
    }),
  'shared.docs.newArea': 'nouveau',
  'shared.docs.previous': 'Précédent',
  'shared.docs.next': 'Suivant',
  'shared.docs.previousPage': 'Précédent : {title}',
  'shared.docs.nextPage': 'Suivant : {title}',

  // ── Docs section primitives ────────────────────────────────────────
  'shared.docs.callout.note': 'Note',
  'shared.docs.callout.warning': 'Avertissement',
  'shared.docs.callout.tip': 'Astuce',
  'shared.docs.callout.limitation': 'Limitation',
  'shared.docs.example.rule': 'Règle :',
  'shared.docs.example.before': 'Avant :',
  'shared.docs.example.after': 'Après :',
  'shared.docs.example.appliesTo': "S'applique à :",
  'shared.docs.example.wontApply': "Ne s'appliquera pas :",
  'shared.docs.example.suggestion': 'Suggestion :',
  'shared.docs.onThisPage': 'Sur cette page',
  'shared.docs.copyCode': 'Copier le code',
  'shared.docs.surfaces.header': 'Où vous verrez ceci',
  'shared.docs.surfaces.popup': 'Popup',
  'shared.docs.surfaces.sidePanel': 'Panneau latéral',
  'shared.docs.surfaces.workbench': "Éditeur d'espace de travail",
  'shared.docs.surfaces.devtools': 'DevTools',
  'shared.docs.engineScript': 'Par script',

  // ── Split-layout orientation ───────────────────────────────────────
  'shared.splitLayout.horizontal': 'Disposition horizontale — côte à côte',
  'shared.splitLayout.vertical': 'Disposition verticale — empilée',

  // Grouped-timeline row window — the per-group escape hatch when the
  // rows-per-group limit hides a group's older messages (gRPC + WS
  // message timelines share these).
  'shared.timelineGroup.showOlder': 'Afficher les {count} plus anciens',
  'shared.timelineGroup.showNewestOnly': 'Afficher seulement les {count} plus récents',
  // Compose-editor toolbar wrap toggle + the "Editor" dropdown.
  'shared.codeEditor.wrap': 'Retour à la ligne',
  'shared.codeEditor.find': 'Rechercher',
  'shared.codeEditor.replace': 'Remplacer',
  'shared.codeEditor.format': 'Formater',
  'shared.codeEditor.formatUnavailableTitle': 'Aucun formateur pour ce format',
  'shared.codeEditor.formatUnavailableHint': 'Choisissez un format structuré, comme JSON, puis formatez à nouveau.',
  'shared.codeEditor.formatNotDetectedHint':
    'Le message n’est pas du JSON. Choisissez un format structuré, comme JSON, pour le formater.',
  'shared.codeEditor.formatError': 'Formatage impossible — erreur d’analyse',
  'shared.editorMenu.label': 'Éditeur',
  'shared.editorMenu.viewerLabel': 'Visionneuse',
  'shared.editorMenu.tooltip': 'Options d’affichage',
  'shared.editorMenu.settings': 'Paramètres',
  'shared.editorMenu.thisEditor': 'Cet éditeur',
  'shared.editorMenu.thisViewer': 'Cette visionneuse',
  'shared.editorMenu.allEditors': 'Tous les éditeurs',
  'shared.editorMenu.lineNumbers': 'Numéros de ligne',
  'shared.editorMenu.whitespace': 'Espaces',
  'shared.editorMenu.lineEnds': 'Fins de ligne',
  'shared.editorMenu.stickyScroll': 'Défilement collant',
  // Peer-execute refusal notice (the quoted phrases are the settings
  // rows' own labels, verbatim).
  'shared.peerExecute.localDisabled':
    "L'envoi depuis les navigateurs de cet appareil est désactivé dans l'application de bureau. Activez " +
    '« Autoriser les navigateurs de cet appareil à envoyer des requêtes » sous Sauvegarde et synchronisation › Vos appareils.',
  'shared.peerExecute.remoteDisabled':
    "L'envoi depuis d'autres appareils est désactivé sur l'hôte connecté. Activez « Autoriser les autres " +
    'appareils connectés à envoyer des requêtes » dans Sauvegarde et synchronisation › Vos appareils sur cette machine.',
  'shared.peerExecute.enableCta': "Activer dans l'application de bureau",
  'shared.peerExecute.serverDisabled':
    "L'exécution des requêtes des appareils connectés est désactivée sur {place}. Un administrateur peut l'activer dans Administration › Serveur.",
  'shared.peerExecute.openServerAdmin': "Ouvrir l'administration",
  'shared.peerExecute.openPlace': 'Ouvrir {place}',

  // ── Desktop teaser ─────────────────────────────────────────────────
  // ── Execution place (the place button after Save) ───────────────────
  'shared.executionPlace.info': 'Où cette requête s’exécute',
  'shared.executionPlace.tip.localBrowser': 'S’exécute localement : dans cette extension de navigateur',
  'shared.executionPlace.tip.localDesktop': 'S’exécute localement : dans l’application de bureau',
  'shared.executionPlace.tip.remoteServer': 'S’exécute à distance : sur {place}',
  'shared.executionPlace.tip.needsPlace': 'Impossible ici : nécessite l’application de bureau ou un serveur',
  'shared.executionPlace.tip.notForwarded': 'Pas encore disponible sur {place}',
  'shared.executionPlace.tip.unavailable': 'Indisponible ici',
  'shared.executionPlace.tip.cannotRunOn': 'Exécution impossible sur {place} pour le moment',
  'shared.executionPlace.tip.serverOff': 'Pas sur un serveur : désactivé dans les paramètres',
  'shared.executionPlace.role.here': 'cet appareil',
  'shared.executionPlace.role.desktopApp': 'l’application de bureau',
  'shared.executionPlace.role.server': 'le serveur',
  'shared.executionPlace.reason.runsHere': 'S’exécute dans cette application, sur cet ordinateur.',
  'shared.executionPlace.reason.runsHereBrowser': 'S’exécute dans l’extension, sur cet ordinateur.',
  'shared.executionPlace.reason.runsHerePageRealm':
    'S’exécute dans l’extension via le socket du navigateur, sur cet ordinateur.',
  'shared.executionPlace.reason.contextSend':
    'Envoyée par {place}, le back-end connecté, et résolue là-bas. La cible voit l’adresse et la localisation réseau de cette machine.',
  'shared.executionPlace.reason.companionRequired':
    'Connectez l’application de bureau pour invoquer — la composition et l’enregistrement fonctionnent ici.',
  'shared.executionPlace.reason.tcpScheme':
    'mqtt:// et mqtts:// ouvrent un socket TCP brut, ce que le navigateur ne peut pas faire. Ouvrez cette requête dans l’application de bureau, ou passez à ws:// ou wss:// pour vous connecter ici.',
  'shared.executionPlace.reason.sessionNotForwarded': 'Les sessions ne sont pas encore transmises à {place}.',
  'shared.executionPlace.reason.noRuntime':
    'Ce type de requête s’exécute sur l’application de bureau ou sur un serveur.',
  'shared.executionPlace.reason.delegatedDesktopApp':
    'S’exécute dans l’application de bureau. Ce navigateur complète d’abord la requête, puis la transmet à l’application de bureau de cet ordinateur, qui ouvre la connexion.',
  'shared.executionPlace.reason.delegatedServer':
    'S’exécute sur {place}. La requête est d’abord complétée ici, variables et secrets compris, puis envoyée à {place}, qui ouvre la connexion.',
  'shared.executionPlace.reason.delegatedServerSecrets': ({ place, count }, locale) =>
    formatMessage(
      plural(locale, Number(count), {
        one: 'S’exécute sur {place}. La requête est d’abord complétée ici, variables et secrets compris, dont {count} valeur issue d’un gestionnaire de secrets, puis envoyée à {place}, qui ouvre la connexion.',
        other:
          'S’exécute sur {place}. La requête est d’abord complétée ici, variables et secrets compris, dont {count} valeurs issues de gestionnaires de secrets, puis envoyée à {place}, qui ouvre la connexion.',
        many: 'S’exécute sur {place}. La requête est d’abord complétée ici, variables et secrets compris, dont {count} valeurs issues de gestionnaires de secrets, puis envoyée à {place}, qui ouvre la connexion.',
      }),
      { place },
    ),
  'shared.executionPlace.picker.title': 'Exécuter la requête sur',
  'shared.executionPlace.roster.browser': 'Extension de navigateur',
  'shared.executionPlace.roster.desktopApp': 'Application de bureau',
  'shared.executionPlace.roster.server': 'Serveur',
  'shared.executionPlace.roster.reason.kindNotHere': 'Ce type de requête ne peut pas s’exécuter dans le navigateur',
  'shared.executionPlace.roster.reason.desktopNotRunning': 'Non lancée',
  'shared.executionPlace.roster.reason.desktopNotPaired': 'Non appairée',
  'shared.executionPlace.roster.reason.desktopNotInstalled': 'Non installée',
  'shared.executionPlace.roster.reason.desktopConnecting': 'Connexion…',
  'shared.executionPlace.roster.reason.desktopUnavailable': 'Non connectée',
  'shared.executionPlace.roster.reason.desktopNoMocks': 'À mettre à jour pour exécuter des mocks',
  'shared.executionPlace.roster.reason.noServer': 'Disponible dans un espace de travail serveur',
  'shared.executionPlace.roster.reason.serverNotConnected': 'Non connecté',
  'shared.executionPlace.roster.reason.notForwarded': 'Pas encore disponible ici',
  'shared.executionPlace.roster.reason.inExtension': 'Disponible dans l’extension de navigateur',
  'shared.executionPlace.roster.reason.inDesktopApp': 'Disponible dans l’application de bureau',
  'shared.executionPlace.roster.install': 'Installer',
  'shared.executionPlace.roster.openSync': 'Ouvrir Sauvegarde et synchronisation',
  'shared.executionPlace.roster.reset': 'Revenir à Automatique',
  'shared.executionPlace.roster.seeDocs': 'Voir la documentation',
  'shared.executionPlace.roster.reason.serverOff': 'Désactivé dans les paramètres',
  'shared.executionPlace.roster.openSettings': 'Ouvrir les paramètres',
  'shared.executionPlace.hint.cannotRunHere':
    'Cette requête ne peut pas s’exécuter dans le navigateur. Exécutez-la dans l’application de bureau ou sur un serveur.',
  'shared.executionPlace.hint.choose': 'Choisir où elle s’exécute',
  'shared.executionPlace.hint.setTo': 'Cette requête est réglée pour s’exécuter sur {place}.',
  'shared.executionPlace.knob.cookieJar': 'la jarre à cookies',
  'shared.executionPlace.knobsNotApplied': 'Sans effet sur {place} : {knobs}.',
  'shared.executionPlace.reason.serverOff':
    "L'exécution des requêtes sur un serveur est désactivée dans les paramètres de cet appareil.",
  'shared.executionPlace.reason.preferenceUnavailable':
    'Cette requête est configurée pour s’exécuter sur {place}, ce qui n’est pas encore possible d’ici.',
  'shared.executionPlace.mock.picker.title': 'Exécuter le mock sur',
  'shared.executionPlace.mock.tip.needsPlace': 'Impossible ici : nécessite l’application de bureau',
  'shared.executionPlace.mock.reason.companionRequired':
    'Connectez l’application de bureau pour démarrer ce mock — la modification et l’enregistrement fonctionnent ici.',
  'shared.executionPlace.mock.reason.updateRequired':
    'Mettez à jour l’application de bureau pour démarrer ce mock — la modification et l’enregistrement fonctionnent ici.',
  'shared.executionPlace.mock.reason.delegatedDesktopApp':
    'S’exécute dans l’application de bureau. Ce navigateur lui transmet le mock et les valeurs qu’il nomme, et l’application de bureau de cet ordinateur répond aux appels.',
  'shared.executionPlace.mock.roster.reason.serverNoAddress': 'Aucune adresse pour les mocks',
  'shared.executionPlace.mock.reason.delegatedServer':
    'S’exécute sur {place}. Ce navigateur transmet le mock et les valeurs qu’il nomme, secrets compris, et les appels y reçoivent leur réponse.',
  'shared.executionPlace.mock.reason.delegatedServerFromDesktopApp':
    'S’exécute sur {place}. L’application de bureau transmet le mock et les valeurs qu’il nomme, secrets compris, et les appels y reçoivent leur réponse.',
  'shared.executionPlace.mock.hint.setTo': 'Ce mock est réglé pour s’exécuter sur {place}.',
  'shared.executionPlace.mock.reason.preferenceUnavailable':
    'Ce mock est configuré pour s’exécuter sur {place}, ce qui n’est pas encore possible d’ici.',
  'shared.executionPlace.mock.roster.reason.kindNotHere': 'Un mock ne peut pas s’exécuter dans le navigateur',
  'shared.executionPlace.mock.hint.cannotRunHere':
    'Un mock ne peut pas s’exécuter dans le navigateur. Exécutez-le dans l’application de bureau.',
  'shared.executionPlace.workflow.picker.title': 'Exécuter le workflow sur',
  'shared.executionPlace.workflow.roster.reason.kindNotHere':
    'Une étape de ce workflow ne peut pas s’exécuter dans le navigateur',
  'shared.executionPlace.workflow.hint.cannotRunHere':
    'Ce workflow contient une étape qui ne peut pas s’exécuter dans le navigateur. Exécutez-le dans l’application de bureau ou sur un serveur.',
  'shared.executionPlace.workflow.hint.setTo': 'Ce workflow est réglé pour s’exécuter sur {place}.',
  'shared.executionPlace.workflow.reason.preferenceUnavailable':
    'Ce workflow est configuré pour s’exécuter sur {place}, ce qui n’est pas encore possible d’ici.',
  'shared.executionPlace.workflow.reason.delegatedDesktopApp':
    'S’exécute dans l’application de bureau. Ce navigateur complète d’abord chaque étape, puis la transmet à l’application de bureau de cet ordinateur, qui ouvre la connexion.',
  'shared.executionPlace.workflow.reason.delegatedServer':
    'S’exécute sur {place}. Chaque étape est d’abord complétée ici, variables et secrets compris, puis envoyée à {place}, qui ouvre la connexion.',
  'shared.executionPlace.workflow.reason.delegatedServerSecrets': ({ place, count }, locale) =>
    formatMessage(
      plural(locale, Number(count), {
        one: 'S’exécute sur {place}. Chaque étape est d’abord complétée ici, variables et secrets compris, dont {count} valeur issue d’un gestionnaire de secrets, puis envoyée à {place}, qui ouvre la connexion.',
        other:
          'S’exécute sur {place}. Chaque étape est d’abord complétée ici, variables et secrets compris, dont {count} valeurs issues de gestionnaires de secrets, puis envoyée à {place}, qui ouvre la connexion.',
        many: 'S’exécute sur {place}. Chaque étape est d’abord complétée ici, variables et secrets compris, dont {count} valeurs issues de gestionnaires de secrets, puis envoyée à {place}, qui ouvre la connexion.',
      }),
      { place },
    ),
  'shared.executionPlace.workflow.reason.tcpScheme':
    'Une étape Écoute de ce workflow ouvre un socket TCP brut (mqtt:// ou mqtts://), ce que le navigateur ne peut pas faire. Connectez l’application de bureau ou un serveur pour l’exécuter.',
  'shared.desktopTeaser.cta': "Télécharger l'application de bureau",
  'shared.desktopTeaser.openApp': "Ouvrir dans l'application de bureau",
  'shared.desktopTeaser.launchApp': "Ouvrir l'application de bureau",
  'shared.desktopTeaser.otherPlatforms': 'Autres plateformes et canaux',
  'shared.desktopTeaser.badge': 'App de bureau',
  'shared.desktopTeaser.terminal.title': 'Terminal intégré',
  'shared.desktopTeaser.terminal.body':
    'Ouvrez un vrai terminal dans votre espace de travail — votre propre shell, exécuté en local juste à côté de vos règles et de vos requêtes.',
  'shared.desktopTeaser.git.title': 'Historique Git',
  'shared.desktopTeaser.git.body':
    'Parcourez la chronologie des commits de votre espace de travail, avec le détail par commit et les diffs de fichiers.',
  'shared.desktopTeaser.commit.title': 'Commit',
  'shared.desktopTeaser.commit.body':
    'Passez en revue et validez les modifications de votre espace de travail — arborescence de fichiers cochable, ' +
    'diffs par fichier et zone de message de commit.',
  'shared.desktopTeaser.proxy.title': 'Proxy de capture',
  'shared.desktopTeaser.proxy.body':
    'Capturez le trafic HTTP(S) en direct avec le proxy intégré et inspectez chaque requête au moment où elle se produit.',
  'shared.desktopTeaser.mcp.title': 'IA · Serveur MCP',
  'shared.desktopTeaser.mcp.body': 'Connectez des assistants IA à vos espaces de travail via le serveur MCP intégré.',
  'shared.desktopTeaser.liveNetwork.title': 'Réseau en direct',
  'shared.desktopTeaser.liveNetwork.body':
    'Suivez en direct le trafic d’un onglet du navigateur dans l’application de bureau, diffusé par l’extension — ' +
    'sans DevTools.',
  'shared.desktopTeaser.secretManagers.title': 'Gestionnaires de secrets',
  'shared.desktopTeaser.secretManagers.body':
    'Conservez vos identifiants dans votre gestionnaire de secrets et référencez-les depuis le Vault. L’application de bureau détient les connexions et les résout pour ce navigateur sur cet ordinateur.',
  'shared.desktopTeaser.activityMonitor.title': "Moniteur d'activité",
  'shared.desktopTeaser.activityMonitor.body':
    "Voyez ce que l'application de bureau exécute et ce que coûte chaque partie — ses processus avec leur CPU et leur mémoire, en direct.",
  'shared.desktopTeaser.serverAdmin.title': 'Administration',
  'shared.desktopTeaser.serverAdmin.body':
    'Gérez les utilisateurs, les appareils appairés et l’accès aux espaces de travail dans la ' +
    'console d’administration livrée avec l’application de bureau.',
  'shared.desktopTeaser.license.title': 'Licence',
  'shared.desktopTeaser.license.body':
    'Un serveur admet gratuitement ses 6 premières personnes, et une licence ajoute des sièges pour une équipe plus grande. L’application de bureau fait tourner votre propre serveur et gère ses sièges et sa licence.',

  // ── Settings rows ──────────────────────────────────────────────────
  'shared.settingsRows.enabled': 'Activé',
  'shared.settingsRows.disabled': 'Désactivé',
  'shared.settingsRows.reset': 'Rétablir la valeur par défaut de {label}',
} as const satisfies Catalog;
