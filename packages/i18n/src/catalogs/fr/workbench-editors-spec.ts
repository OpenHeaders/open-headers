/**
 * Workbench editors — the API spec editor, French. Outline group
 * labels mirror the document's own keywords (`paths:`, `components:`,
 * `schemas:`, AsyncAPI `channels:`/`operations:`, proto
 * `package`/`import`/`service`/`message`/`enum`) and ride raw; `Files`
 * is app grouping and translates. The AsyncAPI Send/Receive badges
 * mirror the document's `action` enum and stay raw — a different
 * referent from the Send button mint `Envoyer`. Add-item actions and
 * running prose translate (« chemin », « canaux », « schémas »).
 */

import { plural } from '../../runtime';
import type { Catalog } from '../../types';

export const workbenchEditorsSpec = {
  // ── Spec editor (API specification documents) ─────────────────────
  'workbench.editors.spec.notFound': 'Spécification introuvable.',
  'workbench.editors.spec.deletedElsewhere': 'Cette spécification a été supprimée dans une autre session.',
  'workbench.editors.spec.saveFailed': "Impossible d'enregistrer la spécification.",
  'workbench.editors.spec.toolbar.goToSymbol': 'Aller au symbole',
  'workbench.editors.spec.convert.refused': 'Impossible de convertir le texte : {reason}',
  'workbench.editors.spec.convert.confirmTitle': 'Convertir en JSON ?',
  'workbench.editors.spec.convert.confirmBody': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: "Ce YAML contient {count} commentaire. JSON n'accepte pas les commentaires : il ne sera pas conservé. Annuler rétablit le YAML.",
      many: "Ce YAML contient {count} commentaires. JSON n'accepte pas les commentaires : ils ne seront pas conservés. Annuler rétablit le YAML.",
      other:
        "Ce YAML contient {count} commentaires. JSON n'accepte pas les commentaires : ils ne seront pas conservés. Annuler rétablit le YAML.",
    }),
  'workbench.editors.spec.convert.confirmOk': 'Convertir',
  'workbench.editors.spec.upgrade.pick': 'Mettre à niveau vers {format}',
  'workbench.editors.spec.upgrade.refused': 'Impossible de mettre à niveau le texte : {reason}',
  'workbench.editors.spec.upgrade.confirmTitle': 'Mettre à niveau vers {format} ?',
  'workbench.editors.spec.upgrade.confirmLead': 'Tout le texte est réécrit en {format}. Annuler le rétablit.',
  'workbench.editors.spec.upgrade.confirmLeft': "Le nouveau texte n'a pas de place pour :",
  'workbench.editors.spec.upgrade.confirmOk': 'Mettre à niveau',
  'workbench.editors.spec.upgrade.left.socketSchemes': "Schémas sur lesquels aucune requête n'est envoyée : {schemes}",
  'workbench.editors.spec.upgrade.left.listFormat': 'La façon dont une liste est écrite : {format} ({place})',
  'workbench.editors.spec.upgrade.left.emptyValue': 'Une valeur vide autorisée dans un champ de formulaire ({place})',
  'workbench.editors.spec.upgrade.left.bodyName': "Le nom d'un corps : « {name} » ({place})",
  'workbench.editors.spec.upgrade.left.contentTypes':
    'Types de contenu listés sans rien à porter : {keyword} ({place})',
  'workbench.editors.spec.upgrade.left.unusedBody': "Un corps réutilisable qu'aucune opération n'utilise ({place})",
  'workbench.editors.spec.upgrade.left.comments': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} commentaire',
      many: '{count} commentaires',
      other: '{count} commentaires',
    }),
  'workbench.editors.spec.nameKept':
    'Le fichier garde le nom {name} : cette spécification contient déjà un fichier nommé {taken}.',
  'workbench.editors.spec.outline.renameHoldsYaml':
    'Ce fichier contient du YAML : son nom ne peut pas se terminer par .json.',
  'workbench.editors.spec.outline.renameHoldsJson': 'Ce fichier contient du JSON : son nom se termine par .json.',
  'workbench.editors.spec.validation.clean': 'Aucun problème détecté',
  'workbench.editors.spec.validation.errors': ({ count }, locale) =>
    plural(locale, Number(count), { one: '{count} erreur', many: '{count} erreurs', other: '{count} erreurs' }),
  'workbench.editors.spec.validation.warnings': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} avertissement',
      many: '{count} avertissements',
      other: '{count} avertissements',
    }),
  'workbench.editors.spec.validation.hints': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} suggestion',
      many: '{count} suggestions',
      other: '{count} suggestions',
    }),
  'workbench.editors.spec.problems.line': 'Ligne {line}',
  'workbench.editors.spec.rules.builtIn': 'Règles {format}, intégrées',
  'workbench.editors.spec.rules.fromRulesFile': 'Règles {format}, des règles de spécification de cet espace de travail',
  'workbench.editors.spec.rules.rulesFileNotUsed':
    'Règles {format}, intégrées : les règles de spécification de cet espace de travail n’ont pas été utilisées',
  'workbench.editors.spec.rules.leftOut': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} autre constat non listé',
      many: '{count} autres constats non listés',
      other: '{count} autres constats non listés',
    }),
  'workbench.editors.spec.rules.elsewhere': 'Les règles {format} s’exécutent dans Chrome et Edge',
  'workbench.editors.spec.rules.gaveUp': 'Les règles n’ont pas abouti sur ce texte',
  'workbench.editors.spec.rules.failed': 'Les règles n’ont pas pu s’exécuter : {reason}',
  'workbench.editors.spec.rules.checking': 'Vérification des règles…',
  'workbench.editors.spec.rules.again': 'Réessayer',
  'workbench.editors.spec.lint.button': 'Lint',
  'workbench.editors.spec.lint.tab.here': 'Dans cet éditeur',
  'workbench.editors.spec.lint.tab.command': 'Commande',
  'workbench.editors.spec.lint.tab.ci': 'CI',
  'workbench.editors.spec.lint.showCommand': 'Afficher la commande',
  'workbench.editors.spec.lint.ci.provider': 'Fournisseur',
  'workbench.editors.spec.lint.command.run': 'Exécuter dans le terminal',
  'workbench.editors.spec.lint.command.noFolder': "Cet espace de travail n'a pas de dossier sur le disque.",
  'workbench.editors.spec.lint.command.installBody':
    "Cette ligne est exécutée par l'outil en ligne de commande oh, qui n'est pas encore installé sur cette " +
    "machine. Exécutez ceci dans n'importe quel terminal pour l'installer, puis appuyez de nouveau sur " +
    '« Exécuter dans le terminal » :',
  'workbench.editors.spec.lint.notCheckedHere':
    'Les règles {format} n’ont pas vérifié ce texte ici ; la commande {command} le fait.',
  'workbench.editors.spec.lint.formatHasNoRules':
    'Ce format n’a pas de règles : on vérifie seulement que le texte peut être analysé.',
  'workbench.editors.spec.lint.command.how':
    'Exécutez-la depuis la racine du dossier de l’espace de travail pour vérifier le fichier enregistré.',
  'workbench.editors.spec.lint.command.pathHeld':
    'Le chemin de cette spécification contient des caractères qu’un shell lit à sa façon : saisissez-le à la place de {placeholder}.',
  'workbench.editors.spec.rulesFile.empty': 'Cet espace de travail n’a pas de règles de spécification propres.',
  'workbench.editors.spec.rulesFile.none.title': 'Pas encore de règles de spécification',
  'workbench.editors.spec.rulesFile.none.sentence':
    'Les règles selon lesquelles les spécifications OpenAPI et AsyncAPI de cet espace de travail sont vérifiées. Sans règles propres, les règles intégrées s’appliquent.',
  'workbench.editors.spec.rulesFile.start.builtIn.label': 'Partir des règles intégrées',
  'workbench.editors.spec.rulesFile.start.builtIn.description': 'Les deux ensembles intégrés, sans changement',
  'workbench.editors.spec.rulesFile.start.regrade.label': 'Désactiver une règle ou en faire une erreur',
  'workbench.editors.spec.rulesFile.start.regrade.description': 'Avec un exemple de chaque cas activé',
  'workbench.editors.spec.rulesFile.start.ownRule.label': 'Écrire une règle à vous',
  'workbench.editors.spec.rulesFile.start.ownRule.description': 'Avec une règle d’exemple activée',
  'workbench.editors.spec.rulesFile.start.preview': 'Le texte de départ',
  'workbench.editors.spec.rulesFile.says':
    'Chaque spécification OpenAPI et AsyncAPI de cet espace de travail est vérifiée selon ces règles.',
  'workbench.editors.spec.rulesFile.info.title': 'Ce que font les règles de spécification',
  'workbench.editors.spec.rulesFile.info.summary':
    'Lues par la commande {command}, et pendant la saisie dans Chrome et Edge.',
  'workbench.editors.spec.rulesFile.info.examples': 'Exemples',
  'workbench.editors.spec.rulesFile.info.off': 'désactive une règle intégrée',
  'workbench.editors.spec.rulesFile.info.grade': 'en fait une erreur',
  'workbench.editors.spec.rulesFile.info.ownRule': 'ajoute une règle à vous',
  'workbench.editors.spec.rulesFile.reads': 'Les règles de spécification sont valides',
  'workbench.editors.spec.rulesFile.elsewhere': 'Les règles de spécification sont vérifiées dans Chrome et Edge',
  'workbench.editors.spec.rulesFile.tooLong':
    'Les règles de spécification sont trop longues pour être enregistrées : {max} caractères au maximum.',
  'workbench.editors.spec.rulesFile.saveFailed': 'Impossible d’enregistrer les règles de spécification.',
  'workbench.editors.spec.rulesFile.refusal.tooLarge':
    'Le texte dépasse la taille permise pour des règles de spécification',
  'workbench.editors.spec.rulesFile.refusal.unreadable': 'Le texte ne se lit ni comme du YAML ni comme du JSON',
  'workbench.editors.spec.rulesFile.refusal.notARulesFile':
    'Ce ne sont pas des règles de spécification : le texte ne contient ni rules ni extends',
  'workbench.editors.spec.rulesFile.refusal.unknownKey':
    '« {name} » n’est pas une clé permise ici dans des règles de spécification',
  'workbench.editors.spec.rulesFile.refusal.unknownSet': '« {name} » n’est pas un ensemble intégré',
  'workbench.editors.spec.rulesFile.refusal.unknownSetUnnamed': 'Ce n’est pas le nom d’un ensemble intégré',
  'workbench.editors.spec.rulesFile.refusal.ruleName': '« {name} » n’est pas un nom permis pour une règle',
  'workbench.editors.spec.rulesFile.refusal.unknownRule':
    'Aucun ensemble étendu par ce fichier ne contient de règle nommée « {name} »',
  'workbench.editors.spec.rulesFile.refusal.unknownFunction': '« {name} » n’est pas une des fonctions des règles',
  'workbench.editors.spec.rulesFile.refusal.unknownFunctionUnnamed': 'Cette règle ne nomme aucune fonction',
  'workbench.editors.spec.rulesFile.refusal.evaluatedText':
    'Des règles de spécification ne peuvent pas contenir {mark} dans un texte',
  'workbench.editors.spec.rulesFile.refusal.fieldAsPath': 'Ici, field est un nom, pas un chemin commençant par $',
  'workbench.editors.spec.rulesFile.refusal.given.other':
    'Ce given n’est pas de ceux que des règles de spécification peuvent écrire',
  'workbench.editors.spec.rulesFile.refusal.given.noRoot': 'Un given commence à la racine du document, $',
  'workbench.editors.spec.rulesFile.refusal.given.tooLong': 'Ce given dépasse la longueur permise',
  'workbench.editors.spec.rulesFile.refusal.given.unknownStep':
    'Ce given emprunte une étape que des règles de spécification ne peuvent pas écrire',
  'workbench.editors.spec.rulesFile.refusal.given.openName':
    'Un nom entre guillemets de ce given n’est pas fermé, ou contient une barre oblique inverse ou un saut de ligne',
  'workbench.editors.spec.rulesFile.refusal.given.unclosed':
    'Un filtre de ce given n’est pas fermé, ou du texte suit la fin du chemin',
  'workbench.editors.spec.rulesFile.refusal.given.call':
    'Un filtre de ce given appelle quelque chose, ce que des règles de spécification ne peuvent pas faire',
  'workbench.editors.spec.rulesFile.refusal.given.computedMember':
    'Un filtre de ce given atteint un membre autrement que par un nom ou un indice',
  'workbench.editors.spec.rulesFile.refusal.given.refusedName':
    'Ce given emploie un nom que des règles de spécification ne peuvent pas utiliser',
  'workbench.editors.spec.rulesFile.refusal.given.unknownWord':
    'Un filtre de ce given contient un mot ou un signe que des règles de spécification ne connaissent pas',
  'workbench.editors.spec.rulesFile.refusal.given.tooDeep': 'Les filtres de ce given sont imbriqués trop profondément',
  'workbench.editors.spec.rulesFile.refusal.engine': 'Le moteur de règles a refusé ce fichier',
  'workbench.editors.spec.rulesFile.refusal.unnamed': 'Des règles de spécification ne peuvent pas contenir ceci',
  'workbench.editors.spec.outline.rootBadge': 'RACINE',
  'workbench.editors.spec.outline.makeRoot': 'Marquer comme fichier racine',
  'workbench.editors.spec.outline.groups.servers': 'Servers',
  'workbench.editors.spec.outline.groups.tags': 'Tags',
  'workbench.editors.spec.outline.groups.paths': 'Paths / Endpoints',
  'workbench.editors.spec.outline.groups.components': 'Components',
  'workbench.editors.spec.outline.groups.schemas': 'Schemas',
  'workbench.editors.spec.outline.groups.securitySchemes': 'Security Schemes',
  'workbench.editors.spec.outline.groups.security': 'Security',
  'workbench.editors.spec.outline.groups.package': 'Package',
  'workbench.editors.spec.outline.groups.imports': 'Imports',
  'workbench.editors.spec.outline.groups.services': 'Services',
  'workbench.editors.spec.outline.groups.messages': 'Messages',
  'workbench.editors.spec.outline.groups.enums': 'Enums',
  'workbench.editors.spec.outline.groups.channels': 'Channels',
  'workbench.editors.spec.outline.groups.operations': 'Operations',
  'workbench.editors.spec.outline.groups.query': 'Query',
  'workbench.editors.spec.outline.groups.mutation': 'Mutation',
  'workbench.editors.spec.outline.groups.subscription': 'Subscription',
  'workbench.editors.spec.outline.groups.types': 'Types',
  'workbench.editors.spec.outline.groups.interfaces': 'Interfaces',
  'workbench.editors.spec.outline.groups.unions': 'Unions',
  'workbench.editors.spec.outline.groups.inputs': 'Entrées',
  'workbench.editors.spec.outline.groups.scalars': 'Scalaires',
  'workbench.editors.spec.outline.groups.directives': 'Directives',
  'workbench.editors.spec.outline.groups.serverVariables': 'Server Variables',
  'workbench.editors.spec.outline.groups.replies': 'Replies',
  'workbench.editors.spec.outline.groups.replyAddresses': 'Reply Addresses',
  'workbench.editors.spec.outline.groups.parameters': 'Parameters',
  'workbench.editors.spec.outline.groups.correlationIds': 'Correlation IDs',
  'workbench.editors.spec.outline.groups.operationTraits': 'Operation Traits',
  'workbench.editors.spec.outline.groups.messageTraits': 'Message Traits',
  'workbench.editors.spec.outline.groups.externalDocs': 'External Docs',
  'workbench.editors.spec.outline.groups.serverBindings': 'Server Bindings',
  'workbench.editors.spec.outline.groups.channelBindings': 'Channel Bindings',
  'workbench.editors.spec.outline.groups.operationBindings': 'Operation Bindings',
  'workbench.editors.spec.outline.groups.messageBindings': 'Message Bindings',
  'workbench.editors.spec.outline.groups.webhooks': 'Webhooks',
  'workbench.editors.spec.outline.groups.responses': 'Responses',
  'workbench.editors.spec.outline.groups.examples': 'Examples',
  'workbench.editors.spec.outline.groups.requestBodies': 'Request Bodies',
  'workbench.editors.spec.outline.groups.headers': 'Headers',
  'workbench.editors.spec.outline.groups.links': 'Links',
  'workbench.editors.spec.outline.groups.callbacks': 'Callbacks',
  'workbench.editors.spec.outline.groups.pathItems': 'Path Items',
  'workbench.editors.spec.outline.groups.mediaTypes': 'Media Types',
  'workbench.editors.spec.outline.groups.files': 'Fichiers',
  'workbench.editors.spec.outline.streaming.unary': 'Unaire',
  'workbench.editors.spec.outline.streaming.server': 'Streaming serveur',
  'workbench.editors.spec.outline.streaming.client': 'Streaming client',
  'workbench.editors.spec.outline.streaming.bidi': 'Streaming bidirectionnel',
  'workbench.editors.spec.outline.action.send': 'Send',
  'workbench.editors.spec.outline.action.receive': 'Receive',
  'workbench.editors.spec.outline.add.server': 'Ajouter un serveur',
  'workbench.editors.spec.outline.add.tag': 'Ajouter un tag',
  'workbench.editors.spec.outline.add.path': 'Ajouter un chemin',
  'workbench.editors.spec.outline.add.operation': 'Ajouter une opération',
  'workbench.editors.spec.outline.add.schema': 'Ajouter un schéma',
  'workbench.editors.spec.outline.add.securityScheme': 'Ajouter un schéma de sécurité',
  'workbench.editors.spec.outline.add.securityRequirement': 'Ajouter une exigence de sécurité',
  'workbench.editors.spec.outline.add.channel': 'Ajouter un canal',
  'workbench.editors.spec.outline.add.message': 'Ajouter un message',
  'workbench.editors.spec.outline.add.field': 'Ajouter un champ',
  'workbench.editors.spec.outline.add.type': 'Ajouter un type',
  'workbench.editors.spec.outline.add.interface': 'Ajouter une interface',
  'workbench.editors.spec.outline.add.union': 'Ajouter une union',
  'workbench.editors.spec.outline.add.enum': 'Ajouter un enum',
  'workbench.editors.spec.outline.add.input': 'Ajouter un input',
  'workbench.editors.spec.outline.add.scalar': 'Ajouter un scalaire',
  'workbench.editors.spec.outline.add.directive': 'Ajouter une directive',
  'workbench.editors.spec.outline.add.service': 'Ajouter un service',
  'workbench.editors.spec.outline.add.rpc': 'Ajouter un rpc',
  'workbench.editors.spec.outline.add.serverVariable': 'Ajouter une variable de serveur',
  'workbench.editors.spec.outline.add.reply': 'Ajouter une réponse',
  'workbench.editors.spec.outline.add.replyAddress': 'Ajouter une adresse de réponse',
  'workbench.editors.spec.outline.add.parameter': 'Ajouter un paramètre',
  'workbench.editors.spec.outline.add.correlationId': 'Ajouter un ID de corrélation',
  'workbench.editors.spec.outline.add.operationTrait': "Ajouter un trait d'opération",
  'workbench.editors.spec.outline.add.messageTrait': 'Ajouter un trait de message',
  'workbench.editors.spec.outline.add.externalDocs': 'Ajouter une documentation externe',
  'workbench.editors.spec.outline.add.serverBinding': 'Ajouter un binding de serveur',
  'workbench.editors.spec.outline.add.channelBinding': 'Ajouter un binding de canal',
  'workbench.editors.spec.outline.add.operationBinding': "Ajouter un binding d'opération",
  'workbench.editors.spec.outline.add.messageBinding': 'Ajouter un binding de message',
  'workbench.editors.spec.face.code': 'Code',
  'workbench.editors.spec.face.visual': 'Visuel',
  'workbench.editors.spec.visual.unread': 'Visuel ne peut pas lire ce document.',
  'workbench.editors.spec.visual.behind':
    'Ce texte ne peut pas être analysé. La page est celle du dernier texte qui a pu être analysé.',
  'workbench.editors.spec.visual.add': 'Ajouter',
  'workbench.editors.spec.visual.showInCode': 'Afficher dans le code',
  'workbench.editors.spec.visual.rename': 'Renommer',
  'workbench.editors.spec.visual.prompt': ({ fieldInSentence }) => `Ajouter : ${fieldInSentence}`,
  'workbench.editors.spec.visual.delete': 'Supprimer',
  'workbench.editors.spec.visual.deleteTitle': 'Supprimer {name} ?',
  'workbench.editors.spec.visual.deleteUsedBy': 'Les références à cette partie dans {names} restent telles quelles.',
  'workbench.editors.spec.visual.removeMember': 'Retirer {value}',
  'workbench.editors.spec.visual.another.header': 'Ajouter un en-tête',
  'workbench.editors.spec.visual.another.contentType': 'Ajouter un type de contenu',
  'workbench.editors.spec.visual.another.parameter': 'Ajouter un paramètre',
  'workbench.editors.spec.visual.another.field': 'Ajouter un champ',
  'workbench.editors.spec.visual.another.existing': 'Utiliser un existant',
  'workbench.editors.spec.visual.schema.extract': 'Extraire en composant',
  'workbench.editors.spec.visual.ways.document': 'Celle du document',
  'workbench.editors.spec.visual.ways.own': 'La sienne',
  'workbench.editors.spec.visual.ways.none': 'Aucune',
  'workbench.editors.spec.visual.groupBy': 'Grouper par :',
  'workbench.editors.spec.visual.groupBy.paths': 'Paths',
  'workbench.editors.spec.visual.groupBy.tags': 'Tags',
  'workbench.editors.spec.visual.untagged': 'Sans tag',
  'workbench.editors.spec.visual.info': 'Infos',
  'workbench.editors.spec.visual.server': 'Serveur {n}',
  'workbench.editors.spec.visual.reply': 'Requête/Réponse',
  'workbench.editors.spec.visual.more.kinds': 'Autres types',
  'workbench.editors.spec.visual.more.kindsNote': 'absents de ce texte',
  'workbench.editors.spec.visual.more.fields': 'Autres champs',
  'workbench.editors.spec.visual.more.fieldsNote': 'Ce que cette partie peut aussi dire et ne dit pas encore.',
  'workbench.editors.spec.visual.lack.servers': "Où l'application est jointe : un hôte et son protocole.",
  'workbench.editors.spec.visual.lack.tags': 'Un nom qui regroupe des opérations.',
  'workbench.editors.spec.visual.lack.asyncTags': 'Un nom qui regroupe des parties du document.',
  'workbench.editors.spec.visual.uses': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} utilisation',
      many: '{count} utilisations',
      other: '{count} utilisations',
    }),
  'workbench.editors.spec.visual.lack.paths':
    'Une adresse à laquelle vont les appels, avec les opérations qu’elle accepte.',
  'workbench.editors.spec.visual.lack.security': 'Les schémas que chaque appel doit porter.',
  'workbench.editors.spec.visual.lack.channels': 'Une adresse sur laquelle circulent les messages.',
  'workbench.editors.spec.visual.lack.operations': "Ce que l'application envoie ou reçoit sur un canal.",
  'workbench.editors.spec.visual.lack.components.schemas':
    'Une forme de données à laquelle renvoient les payloads et les en-têtes.',
  'workbench.editors.spec.visual.lack.components.messages':
    'Un message écrit une fois, pour les canaux qui le portent.',
  'workbench.editors.spec.visual.lack.components.securitySchemes': 'Comment un client prouve qui il est à un serveur.',
  'workbench.editors.spec.visual.lack.components.servers': 'Un serveur écrit une fois et utilisé par référence.',
  'workbench.editors.spec.visual.lack.components.serverVariables':
    "Une partie d'un hôte qui change, avec ses valeurs permises.",
  'workbench.editors.spec.visual.lack.components.channels': 'Un canal écrit une fois et utilisé par référence.',
  'workbench.editors.spec.visual.lack.components.operations':
    'Une opération écrite une fois et utilisée par référence.',
  'workbench.editors.spec.visual.lack.components.replies': 'Où revient une réponse, et avec quels messages.',
  'workbench.editors.spec.visual.lack.components.replyAddresses':
    "Où, dans un message, se lit l'adresse de sa réponse.",
  'workbench.editors.spec.visual.lack.components.parameters': "Une partie de l'adresse d'un canal qui change.",
  'workbench.editors.spec.visual.lack.components.correlationIds':
    "Où, dans un message, se lit l'ID qui relie une réponse à sa question.",
  'workbench.editors.spec.visual.lack.components.operationTraits': 'Des champs que plusieurs opérations partagent.',
  'workbench.editors.spec.visual.lack.components.messageTraits': 'Des champs que plusieurs messages partagent.',
  'workbench.editors.spec.visual.lack.components.tags': 'Un tag avec sa description, utilisé par son nom.',
  'workbench.editors.spec.visual.lack.components.externalDocs':
    'Un lien vers une documentation tenue hors du document.',
  'workbench.editors.spec.visual.lack.components.serverBindings': "Ce qu'un serveur fixe pour son protocole.",
  'workbench.editors.spec.visual.lack.components.channelBindings': "Ce qu'un canal fixe pour son protocole.",
  'workbench.editors.spec.visual.lack.components.operationBindings': "Ce qu'une opération fixe pour son protocole.",
  'workbench.editors.spec.visual.lack.components.messageBindings': "Ce qu'un message fixe pour son protocole.",
  'workbench.editors.spec.preview.none.title': 'Aucune spécification à prévisualiser',
  'workbench.editors.spec.preview.none.hint':
    'Ouvrez une spécification et placez le curseur dans une partie : elle se lit ici comme une documentation.',
  'workbench.editors.spec.preview.unread.title': 'Ce texte ne peut pas être analysé',
  'workbench.editors.spec.preview.unread.hint': 'Il n’y a aucune partie à lire tant qu’il ne peut pas l’être.',
  'workbench.editors.spec.preview.button': 'Aperçu',
  'workbench.editors.spec.preview.behind':
    'Ce texte ne peut pas être analysé. La fiche est celle du dernier texte qui a pu être analysé.',
  'workbench.editors.spec.preview.external':
    "Une référence à un autre fichier est nommée telle qu'elle est écrite ; elle n'est pas lue.",
  'workbench.editors.spec.preview.required': 'Obligatoire',
  'workbench.editors.spec.preview.deprecated': 'Obsolète',
  'workbench.editors.spec.preview.properties': 'Propriétés',
  'workbench.editors.spec.preview.fact.termsOfService': 'Conditions d’utilisation',
  'workbench.editors.spec.preview.fact.contact': 'Contact',
  'workbench.editors.spec.preview.fact.license': 'Licence',
  'workbench.editors.spec.preview.fact.externalDocs': 'Documentation',
  'workbench.editors.spec.preview.fact.id': 'ID',
  'workbench.editors.spec.preview.fact.operationId': 'ID d’opération',
  'workbench.editors.spec.preview.fact.defaultContentType': 'Type de contenu',
  'workbench.editors.spec.preview.fact.contentType': 'Type de contenu',
  'workbench.editors.spec.preview.fact.tags': 'Tags',
  'workbench.editors.spec.preview.fact.title': 'Titre',
  'workbench.editors.spec.preview.fact.summary': 'Résumé',
  'workbench.editors.spec.preview.fact.host': 'Hôte',
  'workbench.editors.spec.preview.fact.pathname': 'Chemin',
  'workbench.editors.spec.preview.fact.protocol': 'Protocole',
  'workbench.editors.spec.preview.fact.protocolVersion': 'Version du protocole',
  'workbench.editors.spec.preview.fact.address': 'Adresse',
  'workbench.editors.spec.preview.fact.action': 'Action',
  'workbench.editors.spec.preview.fact.direction': 'Direction',
  'workbench.editors.spec.preview.fact.channel': 'Channel',
  'workbench.editors.spec.preview.fact.messages': 'Messages',
  'workbench.editors.spec.preview.fact.name': 'Nom',
  'workbench.editors.spec.preview.fact.description': 'Description',
  'workbench.editors.spec.preview.fact.location': 'Emplacement',
  'workbench.editors.spec.preview.fact.type': 'Type',
  'workbench.editors.spec.preview.fact.scheme': 'Schéma',
  'workbench.editors.spec.preview.fact.bearerFormat': 'Format Bearer',
  'workbench.editors.spec.preview.fact.openIdConnectUrl': 'URL OpenID Connect',
  'workbench.editors.spec.preview.fact.url': 'URL',
  'workbench.editors.spec.preview.fact.correlationId': 'ID de corrélation',
  'workbench.editors.spec.preview.fact.scopes': 'Portées',
  'workbench.editors.spec.preview.fact.format': 'Format',
  'workbench.editors.spec.preview.fact.const': 'Constante',
  'workbench.editors.spec.preview.fact.default': 'Par défaut',
  'workbench.editors.spec.preview.fact.enum': 'Valeurs autorisées',
  'workbench.editors.spec.preview.fact.minimum': 'Minimum',
  'workbench.editors.spec.preview.fact.maximum': 'Maximum',
  'workbench.editors.spec.preview.fact.minLength': 'Longueur min.',
  'workbench.editors.spec.preview.fact.maxLength': 'Longueur max.',
  'workbench.editors.spec.preview.fact.pattern': 'Motif',
  'workbench.editors.spec.preview.fact.examples': 'Exemples',
  'workbench.editors.spec.preview.fact.deprecated': 'Obsolète',
  'workbench.editors.spec.preview.fact.items': 'Éléments',
  'workbench.editors.spec.preview.fact.basePath': 'Chemin de base',
  'workbench.editors.spec.preview.fact.schemes': 'Schémas',
  'workbench.editors.spec.preview.fact.consumes': 'Types de contenu de la requête',
  'workbench.editors.spec.preview.fact.produces': 'Types de contenu de la réponse',
  'workbench.editors.spec.preview.place.path': 'dans le chemin',
  'workbench.editors.spec.preview.place.query': 'dans la requête',
  'workbench.editors.spec.preview.place.cookie': 'dans un Cookie',
  'workbench.editors.spec.preview.place.other': 'dans {place}',
  'workbench.editors.spec.preview.key.statusCode': 'Code d’état',
  'workbench.editors.spec.preview.reading.json': 'JSON',
  'workbench.editors.spec.preview.reading.fields': 'Champs',
  'workbench.editors.spec.preview.heading.parameters': 'Paramètres',
  'workbench.editors.spec.preview.heading.responses': 'Réponses',
  'workbench.editors.spec.preview.heading.schema': 'Schema',
  'workbench.editors.spec.preview.heading.variables': 'Variables',
  'workbench.editors.spec.preview.heading.bindings': 'Bindings',
  'workbench.editors.spec.preview.heading.usedBy': 'Utilisé par',
  'workbench.editors.spec.preview.usedByNone': 'Rien n’y fait référence.',
  'workbench.editors.spec.preview.ways.or': 'ou',
  'workbench.editors.spec.preview.ways.and': 'et',
  'workbench.editors.spec.preview.ways.noSignIn': 'Sans connexion',
  'workbench.editors.spec.preview.ways.none': 'Aucune connexion n’est demandée.',
  'workbench.editors.spec.preview.ways.fromDocument': 'De la section Security du document',
  'workbench.editors.spec.preview.heading.payload': 'Charge utile',
  'workbench.editors.spec.preview.heading.example': 'Exemple',
  'workbench.editors.spec.preview.heading.data': 'Données',
  'workbench.editors.spec.preview.heading.asSent': 'Tel qu’envoyé',
  'workbench.editors.spec.preview.heading.eachItem': 'Chaque élément',
  'workbench.editors.spec.preview.heading.queryString': 'Chaîne de requête',
  'workbench.editors.spec.preview.typedEach': 'chaque {type}',
  'workbench.editors.spec.preview.heading.reply': 'Réponse',
  'workbench.editors.spec.preview.note.everyServer': 'Sur tous les serveurs du document.',
  'workbench.editors.spec.preview.note.everyMessage':
    'Aucun message n’est indiqué : tous les messages du canal s’appliquent.',
  'workbench.editors.spec.preview.note.madeFromSchema': 'Généré à partir du schéma.',
  'workbench.editors.spec.preview.note.sharedParameters':
    'Partagés par toutes les opérations du même chemin ou webhook.',
  'workbench.editors.spec.preview.note.definedByReference':
    'Défini par une référence : modifiez-le sur le composant référencé.',
  'workbench.editors.spec.generate.button': 'Générer la collection',
  'workbench.editors.spec.generate.collectionsButton': 'Collections',
  'workbench.editors.spec.generate.popoverTitle': 'Collections générées',
  'workbench.editors.spec.generate.modalTitle': 'GÉNÉRER LA COLLECTION',
  'workbench.editors.spec.generate.namePlaceholder': 'Nom de la collection',
  'workbench.editors.spec.generate.nameRequired': 'La collection doit avoir un nom',
  'workbench.editors.spec.generate.dirtyHint':
    "Les modifications non enregistrées de l'éditeur ne sont pas incluses — la génération utilise le dernier " +
    'document enregistré.',
  'workbench.editors.spec.generate.parseFailed': "Cette spécification ne s'analyse pas",
  'workbench.editors.spec.generate.requestsCount': ({ count }, locale) =>
    plural(locale, Number(count), { one: '{count} requête', many: '{count} requêtes', other: '{count} requêtes' }),
  'workbench.editors.spec.generate.foldersCount': ({ count }, locale) =>
    plural(locale, Number(count), { one: '{count} dossier', many: '{count} dossiers', other: '{count} dossiers' }),
  'workbench.editors.spec.generate.variablesCount': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} variable de collection',
      many: '{count} variables de collection',
      other: '{count} variables de collection',
    }),
  'workbench.editors.spec.generate.action': 'Générer',
  'workbench.editors.spec.generate.success': '« {name} » générée — {summary}',
  'workbench.editors.spec.generate.failed': 'Impossible de créer la collection.',
  'workbench.editors.spec.generate.linkFailed':
    "La collection a été générée, mais l'enregistrement de son lien vers la spécification a échoué — elle " +
    "n'apparaîtra pas dans cette liste.",
  'workbench.editors.spec.generate.field.name': 'Nom',
  'workbench.editors.spec.generate.field.requestNames': 'Noms des requêtes',
  'workbench.editors.spec.generate.field.requestNamesHelp':
    "Le résumé ; si une opération n'en a pas, son id, puis sa méthode et son chemin.",
  'workbench.editors.spec.generate.field.folders': 'Dossiers',
  'workbench.editors.spec.generate.field.foldersHelp':
    'Un dossier par tag, un dossier pour chaque étape du chemin, ou aucun.',
  'workbench.editors.spec.generate.field.optionalParameters': 'Paramètres facultatifs',
  'workbench.editors.spec.generate.field.optionalParametersHelp': 'Désactivés dans chaque requête, ou activés.',
  'workbench.editors.spec.generate.field.deprecatedOperations': 'Opérations obsolètes',
  'workbench.editors.spec.generate.field.deprecatedOperationsHelp': 'Incluses et marquées, ou laissées de côté.',
  'workbench.editors.spec.generate.field.authorizationHelp':
    'Sur la collection et héritée, ou écrite dans chaque requête.',
  'workbench.editors.spec.generate.option.summary': 'Résumé',
  'workbench.editors.spec.generate.option.path': 'Chemin',
  'workbench.editors.spec.generate.option.paths': 'Paths',
  'workbench.editors.spec.generate.option.none': 'Aucun',
  'workbench.editors.spec.generate.option.off': 'Désactivés',
  'workbench.editors.spec.generate.option.on': 'Activés',
  'workbench.editors.spec.generate.option.included': 'Incluses',
  'workbench.editors.spec.generate.option.leftOut': 'Exclues',
  'workbench.editors.spec.generate.option.inherited': 'Héritée',
  'workbench.editors.spec.generate.option.eachRequest': 'Chaque requête',
  'workbench.editors.spec.generate.more': 'Plus',
  'workbench.editors.spec.generate.treeCaption': 'Ce que vous obtenez',
  'workbench.editors.spec.generateProto.blurb':
    'Générez une collection à partir de cette spécification. Les méthodes de service deviennent des requêtes ' +
    "gRPC avec leurs messages d'exemple pré-remplis, groupées dans un dossier par service. La collection reste " +
    'liée à cette spécification.',
  'workbench.editors.spec.generateProto.requestsCount': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} requête gRPC',
      many: '{count} requêtes gRPC',
      other: '{count} requêtes gRPC',
    }),
  'workbench.editors.spec.generateProto.empty':
    'Le document ne déclare aucune méthode de service à partir de laquelle générer.',
  'workbench.editors.spec.generateProto.partial': 'Génération incomplète — {created} créées, {failed} en échec.',
  'workbench.editors.spec.generateWs.blurb':
    'Générez une collection à partir de cette spécification. Les opérations deviennent des requêtes WebSocket ' +
    'ciblant le serveur ws/wss du document, ou des requêtes MQTT ciblant son serveur mqtt, avec un message ' +
    "d'exemple pré-rempli depuis le schéma du canal. La collection reste liée à cette spécification.",
  'workbench.editors.spec.generateWs.requestsCount': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} requête WebSocket',
      many: '{count} requêtes WebSocket',
      other: '{count} requêtes WebSocket',
    }),
  'workbench.editors.spec.generateWs.mqttRequestsCount': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} requête MQTT',
      many: '{count} requêtes MQTT',
      other: '{count} requêtes MQTT',
    }),
  'workbench.editors.spec.generateWs.empty': 'Le document ne déclare aucune opération à partir de laquelle générer.',
  'workbench.editors.spec.generateWs.noServer':
    'Le document ne déclare aucun serveur ws, wss ou mqtt auquel se connecter.',
  'workbench.editors.spec.generateWs.partial': 'Génération incomplète — {created} créées, {failed} en échec.',
  'workbench.editors.spec.generateWs.skippedUnknownChannel': ({ count, operations }, locale) =>
    `${plural(locale, Number(count), {
      one: '{count} opération laissée de côté',
      many: '{count} opérations laissées de côté',
      other: '{count} opérations laissées de côté',
    })} (${operations}) — le document ne contient pas ce canal.`,
  'workbench.editors.spec.generateGraphql.blurb':
    'Générez une collection à partir de ce schéma. Les champs racine Query et Mutation deviennent des requêtes GraphQL ' +
    'avec leur document et des variables d’exemple pré-remplis, regroupées dans un dossier par type racine lorsque les ' +
    'deux existent ; les champs de subscription sont laissés de côté. La collection reste liée à cette spécification.',
  'workbench.editors.spec.generateGraphql.requestsCount': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} requête GraphQL',
      many: '{count} requêtes GraphQL',
      other: '{count} requêtes GraphQL',
    }),
  'workbench.editors.spec.generateGraphql.empty':
    'Le schéma ne déclare aucun champ Query ou Mutation à partir duquel générer.',
  'workbench.editors.spec.generateGraphql.partial': 'Génération incomplète — {created} créées, {failed} en échec.',
  'workbench.editors.spec.generateGraphql.urlPlaceholder': 'https://api.openheaders.com/graphql',
  'workbench.editors.spec.generateGraphql.urlHint':
    'Chaque requête générée cible ce point de terminaison ; laissez vide pour renseigner l’URL plus tard.',
  'workbench.editors.spec.generateGraphql.subscriptionsSkipped': ({ count, fields }, locale) =>
    `${plural(locale, Number(count), {
      one: '{count} champ de subscription laissé de côté',
      many: '{count} champs de subscription laissés de côté',
      other: '{count} champs de subscription laissés de côté',
    })} (${fields}) — les subscriptions ne sont pas prises en charge.`,
  'workbench.editors.spec.generateGraphql.problem': 'Problème de schéma : {message}',
  'workbench.editors.spec.update.button': 'Mettre à jour',
  'workbench.editors.spec.update.protoUnavailable':
    "La mise à jour depuis une spécification Protobuf n'est pas encore disponible — générez une nouvelle " +
    'collection pour récupérer les changements.',
  'workbench.editors.spec.update.graphqlUnavailable':
    "La mise à jour depuis un schéma GraphQL n'est pas encore disponible — générez une nouvelle collection pour " +
    'récupérer les changements.',
  'workbench.editors.spec.update.inSyncBadge': 'Synchronisée avec le document enregistré',
  'workbench.editors.spec.update.driftedBadge': 'La spécification a changé depuis la dernière mise à jour',
  'workbench.editors.spec.update.modalTitle': 'METTRE À JOUR LA COLLECTION',
  'workbench.editors.spec.update.blurb':
    'Passez en revue les différences entre le document enregistré et « {name} », puis appliquez les mises à ' +
    'jour sélectionnées. Les lignes non cochées restent inchangées.',
  'workbench.editors.spec.update.dirtyHint':
    "Les modifications non enregistrées de l'éditeur ne sont pas incluses — la mise à jour utilise le dernier " +
    'document enregistré.',
  'workbench.editors.spec.update.parseFailed': "Cette spécification ne s'analyse pas",
  'workbench.editors.spec.update.inSync':
    'Aucune différence au niveau des requêtes — appliquer marque la collection comme synchronisée avec le ' +
    'document enregistré.',
  'workbench.editors.spec.update.groupAdded': 'Ajoutées ({count})',
  'workbench.editors.spec.update.groupChanged': 'Modifiées ({count})',
  'workbench.editors.spec.update.groupRemoved': 'Retirées de la spécification ({count})',
  'workbench.editors.spec.update.removeHint': 'Les requêtes non cochées restent dans la collection.',
  'workbench.editors.spec.update.groupCollection': 'Collection',
  'workbench.editors.spec.update.variablesRow': 'Variables de collection',
  'workbench.editors.spec.update.authRow': 'Authentification de la collection',
  'workbench.editors.spec.update.field.name': 'nom',
  'workbench.editors.spec.update.field.description': 'description',
  'workbench.editors.spec.update.field.url': 'URL',
  'workbench.editors.spec.update.field.headers': 'en-têtes',
  'workbench.editors.spec.update.field.params': 'paramètres',
  'workbench.editors.spec.update.field.pathParams': 'paramètres de chemin',
  'workbench.editors.spec.update.field.auth': 'auth',
  'workbench.editors.spec.update.field.body': 'corps',
  'workbench.editors.spec.update.action': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: 'Appliquer {count} mise à jour',
      many: 'Appliquer {count} mises à jour',
      other: 'Appliquer {count} mises à jour',
    }),
  'workbench.editors.spec.update.markInSync': 'Marquer comme synchronisée',
  'workbench.editors.spec.update.hashNote':
    'Appliquer enregistre cette version du document sur le lien de la collection ; le lien se lit donc comme ' +
    'synchronisé même si des lignes sont restées non cochées.',
  'workbench.editors.spec.update.success': '« {name} » mise à jour — {count} appliquées',
  'workbench.editors.spec.update.partial':
    "{applied} appliquées, {failed} en échec — la collection peut n'être que partiellement mise à jour.",
  'workbench.editors.spec.update.failed': 'Impossible de mettre à jour la collection.',
} as const satisfies Catalog;
