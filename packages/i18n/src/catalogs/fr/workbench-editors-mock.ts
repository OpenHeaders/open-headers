/**
 * Workbench editors — the mock editor, fr. Wire vocabulary (a
 * method, a path, `{{mock.<key>}}`) rides raw inside keyed values.
 */

import { plural } from '../../runtime';
import type { Catalog } from '../../types';

export const workbenchEditorsMock = {
  'workbench.editors.mock.notFound': 'Mock introuvable.',
  'workbench.editors.mock.key': 'Clé',
  'workbench.editors.mock.port': 'Port',
  'workbench.editors.mock.routes.title': 'Routes',
  'workbench.editors.mock.routes.empty': 'Aucune route pour le moment.',
  'workbench.editors.mock.routes.add': 'Ajouter',
  'workbench.editors.mock.routes.addRoute': 'Ajouter une route',
  'workbench.editors.mock.routes.addList': 'Ajouter une route de liste',
  'workbench.editors.mock.routes.remove': 'Retirer la route',
  'workbench.editors.mock.route.method': 'Méthode',
  'workbench.editors.mock.route.pathUnread': 'Ce chemin ne se lit pas : la route ne répond à aucun appel.',
  'workbench.editors.mock.route.unknown':
    "Une route du type « {kind} » demande une version plus récente de l'app. Elle est conservée telle quelle.",
  'workbench.editors.mock.answers.title': 'Réponses',
  'workbench.editors.mock.answers.hint': 'La première dont le « quand » est vrai est donnée.',
  'workbench.editors.mock.answers.add': 'Ajouter une réponse',
  'workbench.editors.mock.answers.empty': 'Aucune réponse pour le moment : un appel à cette route reçoit un 404.',
  'workbench.editors.mock.answer.remove': 'Retirer la réponse',
  'workbench.editors.mock.answer.unknown': "Une réponse du type « {kind} » — demande une version plus récente de l'app",
  'workbench.editors.mock.answer.unnamed': 'Sans nom',
  'workbench.editors.mock.answer.otherwise': 'Sinon',
  'workbench.editors.mock.answer.whenCount': 'Quand · {count}',
  'workbench.editors.mock.answer.neverGiven': 'jamais donnée — une réponse au-dessus est toujours vraie',
  'workbench.editors.mock.answer.name': 'Nom',
  'workbench.editors.mock.answer.when': 'Quand',
  'workbench.editors.mock.answer.whenHint': 'Chaque ligne doit être vraie. Sans ligne, la réponse est toujours vraie.',
  'workbench.editors.mock.answer.status': 'Statut',
  'workbench.editors.mock.answer.delay': 'Délai',
  'workbench.editors.mock.answer.headers': 'En-têtes',
  'workbench.editors.mock.answer.body': 'Corps',
  'workbench.editors.mock.answer.headerLength': "Laissé de côté : le mock fixe lui-même la longueur d'une réponse.",
  'workbench.editors.mock.answer.headerName': 'Laissé de côté : aucune réponse ne peut porter un en-tête de ce nom.',
  'workbench.editors.mock.when.add': 'Ajouter une ligne',
  'workbench.editors.mock.when.removeAria': 'Retirer la ligne {number}',
  'workbench.editors.mock.when.colValue': "Valeur de l'appel",
  'workbench.editors.mock.when.colName': 'Nom',
  'workbench.editors.mock.when.colComparison': 'Comparaison',
  'workbench.editors.mock.when.unknown': "Une ligne du type « {kind} » — demande une version plus récente de l'app",
  'workbench.editors.mock.when.unread': "Ne nomme aucune valeur de l'appel : la ligne n'est jamais vraie.",
  'workbench.editors.mock.when.badPattern': "Ce motif ne se lit pas : la ligne n'est jamais vraie.",
  'workbench.editors.mock.when.source.method': 'Méthode',
  'workbench.editors.mock.when.source.path': 'Chemin',
  'workbench.editors.mock.when.source.pathValue': 'Valeur du chemin',
  'workbench.editors.mock.when.source.query': 'Requête',
  'workbench.editors.mock.when.source.header': 'En-tête',
  'workbench.editors.mock.when.source.body': 'Corps',
  'workbench.editors.mock.when.source.bodyValue': 'Valeur du corps',
  'workbench.editors.mock.list.hint':
    "Une liste répond à GET et POST à son chemin, et à GET, PUT, PATCH et DELETE à son chemin suivi d'un id.",
  'workbench.editors.mock.list.seedRows': 'Lignes de départ',
  'workbench.editors.mock.list.seedUnread': "Ce n'est pas une liste JSON : la liste commence vide.",
  'workbench.editors.mock.settings.title': 'Paramètres',
  'workbench.editors.mock.settings.keyHint': 'Une requête nomme ce mock {reference}.',
  'workbench.editors.mock.settings.keyInvalid':
    'Lettres, chiffres, tirets et tirets bas, en commençant par une lettre ou un chiffre.',
  'workbench.editors.mock.settings.keyDuplicate': 'Clé en double : {reference} atteint le mock « {name} ».',
  'workbench.editors.mock.settings.keyShared': 'Le mock « {name} » a aussi cette clé ; {reference} atteint celui-ci.',
  'workbench.editors.mock.settings.keyInUse': ({ count, reference }, locale) =>
    `${plural(locale, Number(count), {
      one: '{count} requête nomme',
      many: '{count} requêtes nomment',
      other: '{count} requêtes nomment',
    })} ${reference} et ne suivront pas la nouvelle clé.`,
  'workbench.editors.mock.settings.portHint': "L'application de bureau répond pour ce mock sur ce port.",
  'workbench.editors.mock.deletedElsewhere': 'Ce mock a été supprimé.',
  'workbench.editors.mock.saveFailed': "Le mock n'a pas pu être enregistré.",
} as const satisfies Catalog;
