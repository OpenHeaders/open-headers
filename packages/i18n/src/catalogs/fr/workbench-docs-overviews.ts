/**
 * Workbench Docs panel — the Overview pages of API Requests and of
 * Workflows — French. Mirrors
 * `catalogs/en/workbench-docs-overviews.ts` key for key. The names a
 * sentence quotes ({view}, {section}, {send} …) are handed in from the
 * keys the app itself draws them with; the other words are this
 * catalog's own (collection, step, capture, run, schedule).
 */

import type { Catalog } from '../../types';

export const workbenchDocsOverviews = {
  // ── Both Overview pages ─────────────────────────────────────────────
  'workbench.docs.body.overview.more': "D'autres pages de cette partie arrivent bientôt.",

  // ── API Requests: Overview ──────────────────────────────────────────
  'workbench.docs.body.apiRequests.intro':
    "{view} est l'endroit où vous composez vous-même une requête et l'envoyez. Les requêtes sont enregistrées dans " +
    "l'espace de travail, dans des collections et des dossiers. Une requête est de l'un de ces types :",
  'workbench.docs.body.apiRequests.sidebarTitle': 'Les requêtes dans la barre latérale',
  'workbench.docs.body.apiRequests.sidebar1':
    'La vue {view} liste vos collections sous {section}. Une collection contient des dossiers et des requêtes, et ' +
    "chaque requête s'ouvre dans son propre onglet.",
  'workbench.docs.body.apiRequests.sidebar2':
    'Le + de la section propose « {newCollection} », « {newRequest} » et « {importDoor} ».',
  'workbench.docs.body.apiRequests.sidebar3': 'La même vue contient aussi {specs}, {mocks} et {packages}.',
  'workbench.docs.body.apiRequests.editor1':
    "Une requête HTTP se configure dans les onglets de son éditeur. {send} l'envoie, et la réponse s'affiche dans le " +
    'même onglet.',
  'workbench.docs.body.apiRequests.canTitle': 'Ce que peut faire une requête',
  'workbench.docs.body.apiRequests.canVariables':
    "— les références dans l'URL, les paramètres, les en-têtes, les champs d'authentification et le corps sont " +
    "résolues à l'envoi de la requête.",
  'workbench.docs.body.apiRequests.canScripts':
    "— un script s'exécute avant l'envoi de la requête, un autre après sa réponse.",
  'workbench.docs.body.apiRequests.canWorkflow': "— une requête HTTP ou GraphQL peut être une étape d'un workflow.",

  // ── Workflows: Overview ─────────────────────────────────────────────
  'workbench.docs.body.workflows.intro':
    'Un workflow enchaîne des requêtes enregistrées en étapes. Une étape peut capturer une valeur dans la réponse ' +
    "qu'elle reçoit ; une étape suivante peut lire cette valeur, et une capture exposée comme variable Live " +
    "s'utilise partout où une variable est acceptée.",
  'workbench.docs.body.workflows.sidebarTitle': 'Les workflows dans la barre latérale',
  'workbench.docs.body.workflows.sidebar1':
    'La vue {view} liste vos workflows, et son + en commence un nouveau. Dans {requests}, « {createWorkflow} » sur ' +
    'une collection ou un dossier crée un workflow à partir des requêtes que vous choisissez, une étape pour chacune.',
  'workbench.docs.body.workflows.sidebar2':
    "Un workflow s'ouvre dans un onglet : ses étapes dessinées en graphe, et un panneau qui affiche l'étape " +
    "sélectionnée, ou le workflow entier tant qu'aucune ne l'est.",
  'workbench.docs.body.workflows.steps1':
    'Une étape envoie une requête enregistrée, HTTP ou GraphQL. Chaque étape a ses propres réglages :',
  'workbench.docs.body.workflows.stepsSession':
    "Une étape peut aussi travailler sur une connexion MQTT : une étape « {listen} » l'ouvre et la garde ouverte " +
    "jusqu'à la fin de l'exécution, une étape « {send} » publie un message enregistré, et une étape « {wait} » " +
    'attend un message.',
  'workbench.docs.body.workflows.stepsReads':
    '— comment une étape suivante lit une capture, et comment une capture devient une variable Live.',
  'workbench.docs.body.workflows.runs1':
    "{run}, en haut de l'onglet du workflow, exécute le workflow enregistré dans l'environnement actif. La " +
    "planification à côté le relance sans vous : « {interval} », ou avant une expiration qu'une étape a capturée. « " +
    '{manual} » vous laisse chaque exécution.',
  'workbench.docs.body.workflows.runs2':
    "Quand une exécution échoue, rien n'est publié, et les dernières valeurs valides sont conservées.",
  'workbench.docs.body.workflows.runs3':
    "Le panneau du workflow et la fenêtre {status} disent comment une exécution s'est passée :",
} as const satisfies Catalog;
