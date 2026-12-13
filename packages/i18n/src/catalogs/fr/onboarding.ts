/**
 * Onboarding namespace — French. Mirrors `catalogs/en/onboarding.ts` key for
 * key; see that file for the namespace rules and what stays literal.
 * Addresses the reader as the fr catalog does (vous); tool names, Send,
 * Enabled and the workflow's verbs are quoted from their own namespaces.
 */

import type { Catalog } from '../../types';

export const onboarding = {
  // ── Page ───────────────────────────────────────────────────────────
  'onboarding.title': 'Premiers pas avec Open Headers',
  'onboarding.next': 'Suivant',
  'onboarding.stepCount': 'Étape {current} sur {total}',

  // ── Rail ───────────────────────────────────────────────────────────
  'onboarding.rail.heading': 'Premiers pas',
  'onboarding.rail.lead': 'Quatre étapes courtes. Vous pouvez arrêter à chacune.',
  'onboarding.rail.pin': "Épinglez-le à la barre d'outils",
  'onboarding.rail.allow': 'Autorisez-le sur les sites web',
  'onboarding.rail.workspace': "L'espace de travail",
  'onboarding.rail.skip': "Aller directement à l'espace de travail",
  'onboarding.rail.migrateAsk': 'Vous venez de Postman, Insomnia ou Bruno ?',

  // ── Step 1: pin ────────────────────────────────────────────────────
  'onboarding.pin.title': 'Gardez Open Headers à un clic',
  'onboarding.pin.text':
    "Le bouton de la barre d'outils ouvre l'espace de travail et montre ce qui s'exécute sur la page où vous êtes.",
  'onboarding.pin.step1': "Ouvrez le menu Extensions, la pièce de puzzle à côté de la barre d'adresse.",
  'onboarding.pin.step2': "Cliquez sur l'épingle à côté d'Open Headers.",
  'onboarding.pin.pinned': "Épinglé à la barre d'outils",
  'onboarding.pin.notPinned': 'Pas encore épinglé',
  'onboarding.pin.menuTitle': 'Extensions',
  'onboarding.pin.menuManage': 'Gérer les extensions',
  'onboarding.pin.edge.menuManage': 'Gérer les extensions',
  'onboarding.pin.firefox.step2': "Cliquez sur les trois points à côté d'Open Headers.",
  'onboarding.pin.firefox.step3': "Choisissez « Épingler à la barre d'outils ».",
  'onboarding.pin.firefox.menuPin': "Épingler à la barre d'outils",
  'onboarding.pin.firefox.menuManageOne': "Gérer l'extension",

  // ── Step 1 in Safari: allow it on websites ─────────────────────────
  'onboarding.allow.title': 'Laissez Open Headers agir sur vos sites',
  'onboarding.allow.text':
    "Safari demande avant qu'une extension puisse lire ou modifier un site. Tant que vous ne l'autorisez pas, aucune règle ne s'y applique.",
  'onboarding.allow.step1':
    'Dans la barre des menus, choisissez Safari, puis Réglages, puis Extensions, et sélectionnez Open Headers.',
  'onboarding.allow.step2': 'Cliquez sur « Toujours autoriser sur chaque site web », puis confirmez.',
  'onboarding.allow.allowed': 'Autorisé sur chaque site web',
  'onboarding.allow.notAllowed': 'Pas encore autorisé',
  'onboarding.allow.windowTitle': 'Extensions',
  'onboarding.allow.editWebsites': 'Modifier les sites web…',
  'onboarding.allow.alwaysAllow': 'Toujours autoriser sur chaque site web…',

  // ── Step 2: Browser Interceptor ────────────────────────────────────
  'onboarding.rules.title': "Les règles modifient ce qu'une page envoie et reçoit",
  'onboarding.rules.text':
    "Le panneau DevTools liste chaque requête de l'onglet et marque celles qu'une règle a modifiées.",
  'onboarding.rules.before': 'Avant',
  'onboarding.rules.turnOn': 'Activez la règle',
  'onboarding.rules.turnOnFact': 'Chaque requête envoyée par cette page le porte désormais',
  'onboarding.rules.after': 'Après',
  'onboarding.rules.afterFact': 'Désormais accessible',
  'onboarding.rules.ruleName': "Authorization pour l'API",
  'onboarding.rules.addReplace': 'Ajouter / Remplacer',
  'onboarding.rules.urlPattern': "Motif d'URL",
  'onboarding.rules.create': 'Créer ma première règle',

  // ── Step 2, follow-up: Inspect this tab ────────────────────────────
  'onboarding.inspect.title': "Voyez chaque requête de l'onglet, en direct",
  'onboarding.inspect.text':
    "« Inspecter cet onglet » ouvre le panneau DevTools d'Open Headers dans sa propre fenêtre. Le même panneau est un onglet dans les DevTools du navigateur.",
  'onboarding.inspect.textInBrowser':
    "Le panneau DevTools d'Open Headers est un onglet dans les outils de développement du navigateur. « Inspecter cet onglet » montre comment l'ouvrir.",
  'onboarding.inspect.where': 'Dans le popup, sur la page que vous voulez regarder',
  'onboarding.inspect.footprint': '1 règle | 1 en-tête modifié',

  // ── Step 3: API Requests ───────────────────────────────────────────
  'onboarding.requests.title': 'Créez et envoyez vos propres requêtes',
  'onboarding.requests.text':
    'Requêtes HTTP, SSE, GraphQL, gRPC, WebSocket, Socket.IO et MQTT, enregistrées dans des collections.',
  'onboarding.requests.httpLabel': 'Une requête HTTP, envoyée',
  'onboarding.requests.mqttLabel': 'Une session MQTT, en direct',
  'onboarding.requests.create': 'Créer ma première requête',

  // ── Step 3, follow-up: Workflows ───────────────────────────────────
  'onboarding.workflows.title': 'Enchaînez des requêtes dans un workflow',
  'onboarding.workflows.text':
    "Un workflow exécute des requêtes enregistrées comme ses étapes, HTTP et MQTT ensemble, à la main ou selon une planification. Ce qu'il capture, une règle peut l'envoyer.",
  'onboarding.workflows.name': 'Garder le jeton à jour',
  'onboarding.workflows.authorize': 'Autoriser',
  'onboarding.workflows.exchangeCode': 'Échanger le code',
  'onboarding.workflows.signInEvents': 'Événements de connexion',
  'onboarding.workflows.captures': 'capture',

  // ── Step 4: the workspace ──────────────────────────────────────────
  'onboarding.workspace.title': "Tout se trouve dans l'espace de travail",
  'onboarding.workspace.text':
    "Un onglet à part, avec tout dedans. Le bouton de la barre d'outils l'ouvre, ou bascule vers lui s'il est déjà ouvert.",

  // ── The sample the sketches draw ───────────────────────────────────
  'onboarding.sample.collection': 'Orders API',
  'onboarding.sample.login': 'Connexion',
  'onboarding.sample.profile': 'Lire le profil',
  'onboarding.sample.orders': 'Lister les commandes',
} as const satisfies Catalog;
