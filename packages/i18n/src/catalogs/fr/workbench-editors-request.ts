/**
 * Workbench editors — the API request editor — French. Mirrors
 * `catalogs/en/workbench-editors-request.ts` key for key. Raw by
 * design: HTTP methods, header names, MIME types, auth scheme names
 * (Basic Auth / Bearer Token / API Key / OAuth 2.0 / AWS Signature
 * v4 / Digest Auth / OAuth 1.0), OAuth/PKCE spec params (client_id,
 * Code Verifier, State, refresh_token, oauth_*), body-mode enums,
 * `Docs` / `Params` tab names (`Paramètres` = Settings, gRPC/WebSocket
 * precedent), wire tokens (Timing-Allow-Origin, resource-timing,
 * Referer, Host, User-Agent, SSE `ID`/`Retry` fields) and the phase
 * ladder's DNS/TCP/TLS/TTFB tokens. Reuses the fr mints: `Envoyer`,
 * `Arrêter`, `Sans limite`, `Chronologie`-family timeline vocabulary,
 * `Plus récents en premier`, `Enregistrer la réponse` +
 * `Exemple « {name} » enregistré` (gRPC), `Nom d'utilisateur` /
 * `Mot de passe` (editors-rule), `préréglage`, `pastille`,
 * `back-end` (m.) / `workflow` / `handshake` (m.) / `runtime` loans.
 * MINTS: cookie jar = « jarre à cookies » (f., bare "jar" =
 * « la jarre ») in prose; where en capitalizes `Cookie jar` the raw
 * phrase rides verbatim (m.) so the Cookie token stays. Script modes =
 * `Mode sûr` / `Mode développeur`. Browser cert-interstitial paths
 * quote the browsers' own fr UI (both localize fr): Chrome
 * `Paramètres avancés → Continuer (dangereux)`, Firefox
 * `Avancé… → Accepter le risque et poursuivre`.
 */

import { plural } from '../../runtime';
import type { Catalog } from '../../types';

export const workbenchEditorsRequest = {
  // ── Request editor shell ───────────────────────────────────────────
  'workbench.editors.request.notFound': 'Requête introuvable.',
  'workbench.editors.request.loading': 'Chargement de la requête…',
  'workbench.editors.request.toast.deletedOtherTab': 'La requête a été supprimée depuis un autre onglet',
  'workbench.editors.request.toast.updateFailed': 'Échec de la mise à jour de la requête',
  'workbench.editors.request.toast.updateFailedDetail': 'Échec de la mise à jour de la requête : {message}',
  'workbench.editors.request.toast.invalidSetting':
    "{label} est invalide — corrigez-le dans « Paramètres » avant d'enregistrer.",
  'workbench.editors.request.toast.savedExample': 'Exemple « {name} » enregistré',
  'workbench.editors.request.toast.saveExampleFailed': "Échec de l'enregistrement de l'exemple",
  'workbench.editors.request.toast.saveExampleFailedDetail': "Échec de l'enregistrement de l'exemple : {message}",
  'workbench.editors.request.send.label': 'Envoyer',
  'workbench.editors.request.send.sending': 'Envoi…',
  'workbench.editors.request.send.stop': 'Arrêter',
  'workbench.editors.request.send.stopTooltip': 'Arrêter la requête et conserver ce qui est arrivé',
  'workbench.editors.request.menu.copyAsCurl': 'Copier en cURL',
  'workbench.editors.request.menu.copyAsFetch': 'Copier en fetch',
  'workbench.editors.request.convert.menu': 'Convertir en requête GraphQL',
  'workbench.editors.request.convert.title': 'CONVERTIR EN REQUÊTE GRAPHQL',
  'workbench.editors.request.convert.body':
    '« {name} » devient une requête GraphQL au même endroit — en-têtes, authentification, scripts, paramètres et docs sont conservés, et la requête HTTP est supprimée.',
  'workbench.editors.request.convert.noteParamsFolded': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} paramètre de requête est replié dans l’URL.',
      many: '{count} paramètres de requête sont repliés dans l’URL.',
      other: '{count} paramètres de requête sont repliés dans l’URL.',
    }),
  'workbench.editors.request.convert.noteDisabledParamsDropped': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} paramètre de requête désactivé est abandonné — une requête GraphQL n’en conserve aucun.',
      many: '{count} paramètres de requête désactivés sont abandonnés — une requête GraphQL n’en conserve aucun.',
      other: '{count} paramètres de requête désactivés sont abandonnés — une requête GraphQL n’en conserve aucun.',
    }),
  'workbench.editors.request.convert.noteMethodChanged':
    'La méthode {method} devient POST — chaque opération GraphQL est un POST.',
  'workbench.editors.request.convert.notePathParamsInlined': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} paramètre de chemin est écrit dans l’URL tel que sa valeur se lit.',
      many: '{count} paramètres de chemin sont écrits dans l’URL tels que leurs valeurs se lisent.',
      other: '{count} paramètres de chemin sont écrits dans l’URL tels que leurs valeurs se lisent.',
    }),
  'workbench.editors.request.convert.refusedPathParams':
    'Définissez d’abord une valeur pour {keys} — une requête GraphQL n’a pas de paramètres de chemin.',
  'workbench.editors.request.convert.noteExamples': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} réponse enregistrée passe sous la nouvelle requête.',
      many: '{count} réponses enregistrées passent sous la nouvelle requête.',
      other: '{count} réponses enregistrées passent sous la nouvelle requête.',
    }),
  'workbench.editors.request.convert.ok': 'Convertir',
  'workbench.editors.request.convert.notConvertible':
    'Seule une requête dont le corps est GraphQL peut être convertie.',
  'workbench.editors.request.convert.saveFirst': 'Enregistrez la requête avant de la convertir.',
  'workbench.editors.request.convert.failed': 'Impossible de convertir la requête.',
  'workbench.editors.request.convert.failedDetail': 'Impossible de convertir la requête : {message}',
  'workbench.editors.request.convert.done': '« {name} » convertie en requête GraphQL.',
  'workbench.editors.request.schemeHint':
    "Votre URL n'a pas de schéma. Elle sera envoyée en https:// — cliquez sur la barre d'URL et appuyez sur " +
    'Tab ou Entrée pour la fixer.',

  // ── Request editor tab registry ────────────────────────────────────
  'workbench.editors.request.tab.docs': 'Docs',
  'workbench.editors.request.tab.params': 'Params',
  'workbench.editors.request.tab.authorization': 'Autorisation',
  'workbench.editors.request.tab.headers': 'En-têtes',
  'workbench.editors.request.tab.body': 'Corps',
  'workbench.editors.request.tab.scripts': 'Scripts',
  'workbench.editors.request.tab.settings': 'Paramètres',
  'workbench.editors.request.spec.selectPlaceholder': 'Lier une spec OpenAPI…',
  'workbench.editors.request.spec.inheritedPlaceholder': 'Héritée de la collection : {name}',
  'workbench.editors.request.spec.fromCollection': 'Depuis la collection {name}',
  'workbench.editors.request.spec.drifted': 'La spec a changé après la génération de cette collection.',
  'workbench.editors.request.spec.operation': 'Opération',
  'workbench.editors.request.spec.noOperation': 'Aucune opération de la spec ne correspond à {method} {url}.',
  'workbench.editors.request.spec.inSync': 'Synchronisé avec la spec.',
  'workbench.editors.request.spec.fieldDiffers.name': 'Le nom diffère de la spec.',
  'workbench.editors.request.spec.fieldDiffers.description': 'La description diffère de la spec.',
  'workbench.editors.request.spec.fieldDiffers.url': "L'URL diffère de la spec.",
  'workbench.editors.request.spec.fieldDiffers.headers': 'Les en-têtes diffèrent de la spec.',
  'workbench.editors.request.spec.fieldDiffers.params': 'Les paramètres diffèrent de la spec.',
  'workbench.editors.request.spec.fieldDiffers.pathParams': 'Les paramètres de chemin diffèrent de la spec.',
  'workbench.editors.request.spec.fieldDiffers.auth': "L'autorisation diffère de la spec.",
  'workbench.editors.request.spec.fieldDiffers.body': 'Le corps diffère de la spec.',
  'workbench.editors.request.spec.apply': 'Appliquer',
  'workbench.editors.request.spec.applyAll': 'Tout appliquer',

  // ── Where a request’s definition comes from — the gRPC Service definition and GraphQL Schema tabs ──
  'workbench.editors.request.definition.or': 'ou',
  'workbench.editors.request.definition.refresh': 'Actualiser',
  'workbench.editors.request.definition.specMissing': 'La spec liée n’existe plus dans cet espace de travail.',
  'workbench.editors.request.definition.unreadable': 'Le texte de la spec ne se lit pas.',
  'workbench.editors.request.definition.noAnswer': 'L’hôte n’a pas répondu.',

  'workbench.editors.request.definition.openSpec': 'Ouvrir la spec',
  'workbench.editors.request.definition.noSpecsFound': 'Aucune spec trouvée',
  'workbench.editors.request.definition.faultDetails': 'Détails :',
  'workbench.editors.request.definition.retry': 'Réessayer',
  'workbench.editors.request.definition.tried': 'Nouvel essai à {time}',
  'workbench.editors.request.definition.triedNoChange': 'Nouvel essai à {time} · aucun changement',
  'workbench.editors.request.definition.readAt': 'Lue à {time}',
  'workbench.editors.request.definition.fromSpec': 'DEPUIS LA SPEC',
  'workbench.editors.request.definition.importFile': 'Importer un fichier {format}…',
  'workbench.editors.request.definition.createSpec': 'Créer une spec {format}',
  'workbench.editors.request.definition.importReadFailed': 'Échec de la lecture du fichier : {message}',
  'workbench.editors.request.definition.importFailed': 'Échec de l’import du fichier comme spec',
  'workbench.editors.request.definition.importNotFormat': 'Ce fichier n’est pas un document {format}.',
  // ── URL bar + method picker (method names stay raw parity vocab) ───
  'workbench.editors.request.url.placeholder': 'Saisissez une URL ou collez du texte',
  'workbench.editors.request.url.socketCta':
    'URL de type socket — les envois se connectent à {path} via le réglage Socket Unix.',
  'workbench.editors.request.url.socketCtaApply': 'Appliquer',
  'workbench.editors.request.method.customGroup': 'Personnalisées',
  'workbench.editors.request.method.usePrefix': 'Utiliser',
  'workbench.editors.request.method.forbiddenSuffix': 'ne peut pas être envoyée depuis un navigateur.',
  'workbench.editors.request.method.invalidHint':
    "Les méthodes utilisent lettres, chiffres et traits d'union (32 max).",
  'workbench.editors.request.method.removeCustomAria': 'Retirer la méthode personnalisée {method}',

  // ── Params / Headers tabs ──────────────────────────────────────────
  'workbench.editors.request.params.queryHeading': 'Paramètres de requête',
  'workbench.editors.request.params.pathHeading': 'Paramètres de chemin',
  'workbench.editors.request.params.pathEmpty':
    'Ajoutez un segment /:name au chemin de l’URL, avant toute ?query, pour créer un paramètre de chemin.',
  'workbench.editors.request.params.pathMissing': 'Aucune valeur pour {keys} : envoyé tel quel.',
  'workbench.editors.request.params.pathNameHeader': 'Nom',
  'workbench.editors.request.params.queryInfoSummary':
    'Paires clé=valeur après le ? : ?page=2. Chaque ligne activée est ajoutée à l’URL à l’envoi ; la barre d’URL et ce tableau modifient la même liste.',
  'workbench.editors.request.params.queryInfoDescription':
    'Saisissez ?key=value dans la barre d’URL et la ligne apparaît ici ; videz une ligne et la paire quitte l’URL. Les valeurs sont des champs de modèle : une {{reference}} est résolue avant l’envoi.',
  'workbench.editors.request.params.pathInfoSummary':
    'Un segment :name du chemin est un espace réservé : /users/:id. À l’envoi, la valeur de la ligne remplace tout le segment, encodé en un seul segment.',
  'workbench.editors.request.params.pathInfoDescription':
    'L’URL détient les noms : saisissez :name pour ajouter une ligne, supprimez le segment pour la retirer. Les valeurs sont des champs de modèle. Une ligne sans valeur part telle quelle et est nommée sous « Envoyé tel quel ».',
  'workbench.editors.request.goToAuthorization': "Aller à l'autorisation",
  'workbench.editors.request.goToBody': 'Aller au corps',
  'workbench.editors.request.headers.keyPlaceholder': 'En-tête',
  'workbench.editors.request.headers.hideAuto': 'Masquer les en-têtes générés automatiquement',
  'workbench.editors.request.headers.hiddenCount': '{count} masqués',
  'workbench.editors.request.headers.autoInfo':
    "Ces en-têtes seront ajoutés et envoyés automatiquement avec la requête. Cliquez sur l'icône info d'une " +
    'ligne pour le détail par en-tête.',
  'workbench.editors.request.headers.duplicateAuthOverride':
    "Cet en-tête est un doublon et sera remplacé par l'en-tête {header} généré par les paramètres d'autorisation.",
  'workbench.editors.request.headers.calculated': "<calculé à l'envoi de la requête>",
  'workbench.editors.request.headers.browserUserAgent': '<user agent du navigateur>',
  'workbench.editors.request.headers.hint.cacheControl':
    '« Cache-Control: no-cache » part avec chaque envoi depuis un hôte navigateur, pour que le serveur ne réponde jamais depuis un cache périmé quand vous répétez une requête. Ajoutez votre propre ligne Cache-Control pour envoyer une autre valeur.',
  'workbench.editors.request.headers.hint.contentType':
    "Le runtime calcule le Content-Type à partir de l'encodage du corps (form-data → multipart/form-data avec " +
    'un boundary ; x-www-form-urlencoded → application/x-www-form-urlencoded ; JSON brut → application/json ; ' +
    'etc.). Définissez votre propre en-tête pour le remplacer.',
  'workbench.editors.request.headers.hint.contentLength':
    "Content-Length est calculé à partir de la taille en octets du corps sérialisé avant l'envoi de la " +
    "requête. Le navigateur refuse d'honorer un Content-Length défini par l'utilisateur qui ne correspond pas " +
    'à la longueur réelle du corps.',
  'workbench.editors.request.headers.hint.host':
    "Le navigateur dérive Host de l'URL cible et refuse de laisser le code utilisateur le remplacer.",
  'workbench.editors.request.headers.hint.userAgent':
    'Le User-Agent identifie le client. Les requêtes partent avec le User-Agent propre du navigateur ; ' +
    'ajoutez votre propre ligne User-Agent ci-dessous pour le remplacer.',
  'workbench.editors.request.headers.hint.accept':
    'Accept indique au serveur les types de média que le client sait analyser. `*/*` laisse le serveur ' +
    'choisir ; remplacez par un ensemble plus étroit (p. ex. `application/json`) pour contraindre les réponses.',
  'workbench.editors.request.headers.hint.acceptEncoding':
    'Les algorithmes de compression pris en charge par le navigateur. Défini par le navigateur et négocié ' +
    'par connexion ; non remplaçable depuis le code utilisateur.',
  'workbench.editors.request.headers.hint.connection':
    'Réutilisation de connexion HTTP/1.1. Le navigateur gère le pool de connexions et ne laisse pas le code ' +
    'utilisateur remplacer cet en-tête.',
  'workbench.editors.request.headers.hint.node.host':
    'Dérivé de l’URL cible à l’envoi. Une ligne Host à vous le remplace sur le fil.',
  'workbench.editors.request.headers.hint.node.connection':
    'Le runtime node garde les connexions ouvertes et les met en pool par origine. Une ligne Connection à vous le remplace.',
  'workbench.editors.request.headers.hint.node.acceptLanguage':
    'Le client fetch du runtime node envoie un joker. Une ligne à vous le remplace.',
  'workbench.editors.request.headers.hint.node.secFetchMode':
    'Apposé par le client fetch du runtime node à chaque envoi. Une ligne à vous le remplace.',
  'workbench.editors.request.headers.hint.node.userAgent':
    'Le runtime node identifie cette application à chaque envoi. Ajoutez votre propre ligne User-Agent pour en envoyer un autre.',
  'workbench.editors.request.headers.hint.node.acceptEncoding':
    'Compression que le runtime node accepte et décode pour vous. Une ligne à vous le remplace — le corps de la réponse arrive alors tel qu’envoyé.',

  // ── Auth preview rows (Headers/Params generated rows) ──────────────
  'workbench.editors.request.authPreview.basicValue': 'Basic <identifiants>',
  'workbench.editors.request.authPreview.bearerValue': 'Bearer <jeton>',
  'workbench.editors.request.authPreview.apiKeyValue': '<valeur>',
  'workbench.editors.request.authPreview.accessTokenValue': "<jeton d'accès>",
  'workbench.editors.request.authPreview.bearerAccessTokenValue': "Bearer <jeton d'accès>",
  'workbench.editors.request.authPreview.basicHint':
    "Généré depuis l'onglet Autorisation (Basic Auth). Le nom d'utilisateur et le mot de passe sont encodés " +
    "en base64 dans cet en-tête à l'envoi de la requête.",
  'workbench.editors.request.authPreview.bearerHint':
    "Généré depuis l'onglet Autorisation (Bearer Token). Le jeton est ajouté à cet en-tête à l'envoi de la requête.",
  'workbench.editors.request.authPreview.apiKeyHeaderHint':
    "Généré depuis l'onglet Autorisation (API Key). La valeur est ajoutée à cet en-tête à l'envoi de la requête.",
  'workbench.editors.request.authPreview.apiKeyQueryHint':
    "Généré depuis l'onglet Autorisation (API Key). La valeur est ajoutée à ce paramètre de requête à l'envoi " +
    'de la requête.',
  'workbench.editors.request.authPreview.oauth2HeaderHint':
    "Généré depuis l'onglet Autorisation (OAuth 2.0). Le jeton d'accès est ajouté à cet en-tête à l'envoi de " +
    'la requête.',
  'workbench.editors.request.authPreview.oauth2QueryHint':
    "Généré depuis l'onglet Autorisation (OAuth 2.0). Le jeton d'accès est ajouté à l'URL de la requête à " +
    "l'envoi de la requête.",
  'workbench.editors.request.authPreview.awsSigV4Value': 'AWS4-HMAC-SHA256 <signature>',
  'workbench.editors.request.authPreview.awsSigV4DateValue': '<horodatage de la requête>',
  'workbench.editors.request.authPreview.awsSigV4Hint':
    "Généré depuis l'onglet Autorisation (AWS Signature v4). La requête est signée avec vos identifiants au " +
    "moment de l'envoi.",
  'workbench.editors.request.authPreview.awsSigV4DateHint':
    "Généré depuis l'onglet Autorisation (AWS Signature v4). L'horodatage de signature est ajouté à cet " +
    "en-tête à l'envoi de la requête.",
  'workbench.editors.request.authPreview.awsSigV4QueryValue': '<paramètres signés>',
  'workbench.editors.request.authPreview.awsSigV4QueryHint':
    'Généré depuis l\u2019onglet Autorisation (AWS Signature v4). Les paramètres X-Amz-* sont ajoutés à la requête de l\u2019URL lors de l\u2019envoi.',
  'workbench.editors.request.authPreview.edgeGridValue': 'EG1-HMAC-SHA256 <paramètres signés>',
  'workbench.editors.request.authPreview.edgeGridHint':
    'Généré depuis l\u2019onglet Autorisation (Akamai EdgeGrid). La requête est signée avec vos identifiants lors de l\u2019envoi.',
  'workbench.editors.request.authPreview.asapValue': 'Bearer <JWT signé>',
  'workbench.editors.request.authPreview.asapHint':
    'Généré depuis l\u2019onglet Autorisation (ASAP). Un jeton frais est signé avec votre clé privée et ajouté à cet en-tête lors de l\u2019envoi.',
  'workbench.editors.request.authPreview.httpSignatureInputValue': 'sig1=(<composants couverts>);created=…',
  'workbench.editors.request.authPreview.httpSignatureValue': 'sig1=:<signature>:',
  'workbench.editors.request.authPreview.httpSignatureHint':
    'Généré depuis l’onglet Autorisation (Signature de message HTTP). La requête est signée avec votre clé à l’envoi.',
  'workbench.editors.request.authPreview.httpSignatureDigestValue': 'sha-256=:<empreinte du corps>:',
  'workbench.editors.request.authPreview.httpSignatureDigestHint':
    'Généré depuis l’onglet Autorisation (Signature de message HTTP). L’empreinte du corps est calculée à l’envoi.',
  'workbench.editors.request.authPreview.digestValue': 'Digest <réponse au défi>',
  'workbench.editors.request.authPreview.digestHint':
    "Généré depuis l'onglet Autorisation (Digest Auth). La valeur est calculée à partir du défi du serveur à " +
    "l'envoi de la requête, puis la requête est renvoyée avec elle.",
  'workbench.editors.request.authPreview.oauth1Value': 'OAuth <paramètres signés>',
  'workbench.editors.request.authPreview.oauth1Hint':
    "Généré depuis l'onglet Autorisation (OAuth 1.0). La requête est signée avec vos identifiants au moment " +
    "de l'envoi.",
  'workbench.editors.request.authPreview.oauth1QueryValue': '<paramètres signés>',
  'workbench.editors.request.authPreview.oauth1QueryHint':
    "Généré depuis l'onglet Autorisation (OAuth 1.0). Les paramètres oauth_* sont ajoutés à la chaîne de " +
    "requête de l'URL à l'envoi de la requête.",
  'workbench.editors.request.authPreview.hawkValue': 'Hawk <paramètres signés>',
  'workbench.editors.request.authPreview.hawkHint':
    "Généré depuis l'onglet Autorisation (Hawk Authentication). La requête est signée avec vos identifiants " +
    "au moment de l'envoi.",
  'workbench.editors.request.authPreview.jwtValue': '<JWT signé>',
  'workbench.editors.request.authPreview.jwtHint':
    "Généré depuis l'onglet Autorisation (JWT Bearer). Le jeton est signé et ajouté à cet en-tête à l'envoi " +
    'de la requête.',
  'workbench.editors.request.authPreview.jwtQueryHint':
    "Généré depuis l'onglet Autorisation (JWT Bearer). Le jeton est signé et ajouté à ce paramètre de " +
    "requête à l'envoi.",
  'workbench.editors.request.authPreview.inheritedFrom': 'Hérité de {source} — modifiez-le dans le parent.',

  // ── Authorization tab ──────────────────────────────────────────────
  'workbench.editors.request.auth.typeLabel': "Type d'auth",
  'workbench.editors.request.auth.group.credentials': 'Identifiants',
  'workbench.editors.request.auth.group.token': 'Jeton',
  'workbench.editors.request.auth.group.signing': 'Signature',
  'workbench.editors.request.auth.group.consumer': 'Consommateur',
  'workbench.editors.request.auth.group.attributes': 'Attributs',
  'workbench.editors.request.auth.group.delivery': 'Acheminement',
  'workbench.editors.request.auth.group.challenge': 'Défi',
  'workbench.editors.request.auth.group.grant': 'Octroi',
  'workbench.editors.request.auth.group.advanced': 'Avancé',
  'workbench.editors.request.auth.group.coverage': 'Couverture',
  'workbench.editors.request.auth.group.parameters': 'Paramètres',
  'workbench.editors.request.auth.typeInfo.none':
    'Rien n\u2019est ajouté \u2014 la requête part exactement comme le montrent ses onglets Headers et Params.',
  'workbench.editors.request.auth.typeInfo.basic':
    'Le nom d\u2019utilisateur et le mot de passe sont joints par deux-points, encodés en base64 et envoyés dans un en-tête Authorization: Basic à chaque envoi \u2014 encodés, pas chiffrés, donc uniquement en HTTPS.',
  'workbench.editors.request.auth.typeInfo.bearer':
    'Le jeton est envoyé tel quel après le schéma Bearer dans l\u2019en-tête Authorization à chaque envoi.',
  'workbench.editors.request.auth.typeInfo.apiKey':
    'La clé nomme un en-tête ou un paramètre de requête et la valeur y voyage \u2014 le schéma d\u2019identifiant simple qu\u2019utilisent la plupart des API publiques.',
  'workbench.editors.request.auth.typeInfo.digest':
    'Le premier envoi provoque le défi 401 du serveur (realm, nonce, qop) ; les identifiants sont hachés avec lui dans response= et la requête est renvoyée \u2014 le mot de passe lui-même ne voyage jamais.',
  'workbench.editors.request.auth.typeInfo.oauth1':
    'Les identifiants du consommateur et du jeton signent une chaîne de base composée de la méthode, de l\u2019URL et des paramètres ; les paramètres oauth_* signés voyagent dans l\u2019en-tête Authorization ou l\u2019URL, le nonce, l\u2019horodatage et la version étant générés à chaque envoi.',
  'workbench.editors.request.auth.typeInfo.hawk':
    'Un MAC sur la méthode, l\u2019URL, l\u2019horodatage, le nonce et les attributs optionnels voyage dans un en-tête Authorization: Hawk ; l\u2019horodatage et le nonce sont générés à chaque envoi.',
  'workbench.editors.request.auth.typeInfo.jwt':
    'Un JWT neuf est créé et signé à chaque envoi à partir du matériel de clé ici \u2014 l\u2019en-tête, la charge utile et la signature ci-dessous \u2014 puis livré comme jeton bearer ou paramètre de requête.',
  'workbench.editors.request.auth.groupInfo.basic.credentials':
    'La paire qui devient l\u2019identifiant base64 \u2014 les deux sont envoyés, encodés mais pas chiffrés.',
  'workbench.editors.request.auth.groupInfo.bearer.token':
    'Le jeton tel que le serveur l\u2019a émis ; le schéma Bearer est ajouté devant sur le réseau.',
  'workbench.editors.request.auth.groupInfo.apiKey.credentials':
    'Le nom et le secret \u2014 le nom est l\u2019en-tête ou le paramètre, la valeur est ce qui y voyage.',
  'workbench.editors.request.auth.groupInfo.apiKey.delivery':
    'Où la clé atterrit : un en-tête de requête, ou un paramètre ajouté à l\u2019URL.',
  'workbench.editors.request.auth.groupInfo.digest.credentials':
    'La paire à partir de laquelle la réponse au défi est calculée \u2014 le nom d\u2019utilisateur voyage, le mot de passe seulement dans le hachage de la réponse.',
  'workbench.editors.request.auth.groupInfo.digest.challenge':
    'Comment l\u2019étape 401 est gérée sur les envois desktop et CLI \u2014 répondue et renvoyée automatiquement sauf si désactivé.',
  'workbench.editors.request.auth.groupInfo.oauth1.signing':
    'La méthode qui signe la chaîne de base \u2014 HMAC avec les secrets, RSA avec la clé privée, ou PLAINTEXT \u2014 et si le corps y est haché.',
  'workbench.editors.request.auth.groupInfo.oauth1.consumer':
    'Les identifiants de l\u2019application \u2014 la clé voyage comme oauth_consumer_key, le secret (ou la clé privée) seulement à travers oauth_signature.',
  'workbench.editors.request.auth.groupInfo.oauth1.token':
    'La paire de jeton d\u2019accès de l\u2019utilisateur issue du flux à trois pattes \u2014 laissez les deux vides pour les appels à une patte.',
  'workbench.editors.request.auth.groupInfo.oauth1.delivery':
    'Où atterrissent les paramètres oauth_* \u2014 l\u2019en-tête Authorization (avec un realm optionnel) ou la chaîne de requête de l\u2019URL.',
  'workbench.editors.request.auth.groupInfo.hawk.credentials':
    'L\u2019id voyage dans l\u2019en-tête ; la clé seulement à travers le MAC qu\u2019elle calcule.',
  'workbench.editors.request.auth.groupInfo.hawk.signing':
    'Le condensé du MAC, et si le corps de la requête y est haché comme hash=.',
  'workbench.editors.request.auth.groupInfo.hawk.attributes':
    'Les attributs optionnels du schéma \u2014 données applicatives (ext), l\u2019id d\u2019application (app) et celui qui délègue (dlg) \u2014 signés quand présents.',
  'workbench.editors.request.auth.groupInfo.jwt.signing':
    'L\u2019algorithme nommé dans l\u2019en-tête JWT et le matériel de clé qui le signe \u2014 un secret partagé pour HS, une clé privée pour RS / PS / ES.',
  'workbench.editors.request.auth.groupInfo.jwt.token':
    'Ce que le JWT transporte \u2014 les claims de la charge utile, des en-têtes protégés supplémentaires et la durée de vie optionnelle estampillée en iat / exp.',
  'workbench.editors.request.auth.groupInfo.jwt.delivery':
    'Où atterrit le JWT signé \u2014 l\u2019en-tête Authorization derrière son préfixe, ou un paramètre de requête token.',
  'workbench.editors.request.auth.rowInfo.basicUsername':
    'Voyage avant les deux-points dans l\u2019identifiant base64.',
  'workbench.editors.request.auth.rowInfo.basicPassword':
    'Voyage après les deux-points \u2014 encodé, jamais chiffré, donc uniquement en HTTPS.',
  'workbench.editors.request.auth.rowInfo.bearerToken':
    'Envoyé tel quel après Bearer ; un « Bearer \u2026 » collé perd son préfixe ici.',
  'workbench.editors.request.auth.rowInfo.apiKeyKey':
    'Le nom de l\u2019en-tête ou du paramètre de requête dans lequel la valeur voyage.',
  'workbench.editors.request.auth.rowInfo.apiKeyValue':
    'Le secret envoyé comme valeur de l\u2019en-tête ou du paramètre.',
  'workbench.editors.request.auth.rowInfo.apiKeyAddTo':
    'Header place la clé sur la requête ; Query Params l\u2019ajoute à l\u2019URL, où elle finit dans les journaux.',
  'workbench.editors.request.auth.rowInfo.digestUsername': 'Voyage comme username= dans la réponse au défi.',
  'workbench.editors.request.auth.rowInfo.digestPassword':
    'Ne voyage jamais \u2014 il est haché avec le realm, le nonce et la méthode dans response=.',
  'workbench.editors.request.auth.rowInfo.digestDisableRetry':
    'Arrête la seconde étape automatique : le 401 est renvoyé comme réponse au lieu d\u2019être répondu.',
  'workbench.editors.request.auth.rowInfo.oauth1SignatureMethod':
    'Nomme l\u2019algorithme de signature dans oauth_signature_method et choisit le jeu d\u2019identifiants ci-dessous.',
  'workbench.editors.request.auth.rowInfo.oauth1BodyHash':
    'Condense un corps non-formulaire avec le hachage de la méthode dans oauth_body_hash, signé avec le reste.',
  'workbench.editors.request.auth.rowInfo.oauth1ConsumerKey':
    'Identifie l\u2019application \u2014 voyage comme oauth_consumer_key.',
  'workbench.editors.request.auth.rowInfo.oauth1ConsumerSecret':
    'Signe la requête avec le secret du jeton ; il ne voyage jamais, seul oauth_signature le fait.',
  'workbench.editors.request.auth.rowInfo.oauth1PrivateKey':
    'La clé PEM qui signe la chaîne de base pour les méthodes RSA \u2014 seule la signature voyage.',
  'workbench.editors.request.auth.rowInfo.oauth1Token':
    'Le jeton d\u2019accès de l\u2019utilisateur, envoyé comme oauth_token ; vide pour les appels à une patte.',
  'workbench.editors.request.auth.rowInfo.oauth1TokenSecret':
    'La seconde moitié de la clé de signature ; il ne voyage jamais, seul oauth_signature le fait.',
  'workbench.editors.request.auth.rowInfo.oauth1AddTo':
    'Header transporte les paramètres oauth_* dans l\u2019en-tête Authorization ; Query Params les ajoute à l\u2019URL.',
  'workbench.editors.request.auth.rowInfo.oauth1Realm':
    'Répété comme realm= au début de l\u2019en-tête, nommant l\u2019espace de protection.',
  'workbench.editors.request.auth.rowInfo.hawkAuthId':
    'Identifie l\u2019identifiant \u2014 voyage comme id= dans l\u2019en-tête.',
  'workbench.editors.request.auth.rowInfo.hawkAuthKey': 'Le secret partagé qui calcule mac= ; il ne voyage jamais.',
  'workbench.editors.request.auth.rowInfo.hawkAlgorithm':
    'Le condensé HMAC qu\u2019utilisent le MAC et le hachage de charge utile.',
  'workbench.editors.request.auth.rowInfo.hawkPayloadHash':
    'Hache le corps et son type de contenu dans hash=, liant la charge utile à la signature.',
  'workbench.editors.request.auth.rowInfo.hawkExt':
    'Données propres à l\u2019application \u2014 voyagent comme ext= et sont signées.',
  'workbench.editors.request.auth.rowInfo.hawkApp':
    'L\u2019id d\u2019application \u2014 voyage comme app= et est signé.',
  'workbench.editors.request.auth.rowInfo.hawkDlg':
    'L\u2019id de l\u2019application qui délègue \u2014 voyage comme dlg= après app= et est signé.',
  'workbench.editors.request.auth.rowInfo.jwtAlgorithm':
    'Écrit comme alg dans l\u2019en-tête protégé et choisit le champ de clé ci-dessous.',
  'workbench.editors.request.auth.rowInfo.jwtSecret':
    'Le secret HMAC partagé qui produit la signature ; il ne voyage jamais.',
  'workbench.editors.request.auth.rowInfo.jwtSecretBase64':
    'Décode le secret depuis base64 avant de signer, pour les secrets émis sous cette forme.',
  'workbench.editors.request.auth.rowInfo.jwtPrivateKey':
    'La clé privée PEM qui produit la signature pour RS / PS / ES ; seule la signature voyage.',
  'workbench.editors.request.auth.rowInfo.jwtPayload':
    'Les claims en JSON \u2014 les modèles sont résolus à chaque envoi ; un iat ou exp défini ici l\u2019emporte sur la durée de vie.',
  'workbench.editors.request.auth.rowInfo.jwtHeaders':
    'En-têtes protégés supplémentaires en JSON (kid est l\u2019habituel) ; alg et typ sont ajoutés automatiquement.',
  'workbench.editors.request.auth.rowInfo.jwtExpiresIn':
    'Estampille iat et exp dans la charge utile à la signature pour que chaque envoi porte une durée de vie fraîche.',
  'workbench.editors.request.auth.rowInfo.jwtAddTo':
    'Header envoie le JWT dans l\u2019en-tête Authorization ; Query Params l\u2019ajoute comme token= sur l\u2019URL.',
  'workbench.editors.request.auth.rowInfo.jwtHeaderPrefix':
    'Le schéma devant le JWT dans l\u2019en-tête Authorization \u2014 Bearer par défaut ; vide envoie le jeton nu.',
  'workbench.editors.request.auth.typeInfo.awsSigV4':
    'La clé secrète signe la méthode, le chemin, la requête, les en-têtes et le hachage de la charge utile ; la signature voyage dans un en-tête Authorization: AWS4-HMAC-SHA256 avec X-Amz-Date, ou comme paramètres de requête X-Amz-* \u2014 rien de secret ne voyage.',
  'workbench.editors.request.auth.groupInfo.awsSigV4.credentials':
    'La clé d\u2019accès voyage dans Credential=, la clé secrète uniquement via la signature qu\u2019elle calcule ; le jeton de session voyage comme X-Amz-Security-Token pour les identifiants temporaires.',
  'workbench.editors.request.auth.groupInfo.awsSigV4.signing':
    'La portée d\u2019identifiant par laquelle la clé de signature est dérivée \u2014 service et région ; laissez l\u2019un vide et il est déduit d\u2019un nom d\u2019hôte AWS (la région retombe sur us-east-1).',
  'workbench.editors.request.auth.groupInfo.awsSigV4.delivery':
    'Où la signature atterrit \u2014 l\u2019en-tête Authorization avec X-Amz-Date, ou des paramètres de requête X-Amz-* pour les points de terminaison qui n\u2019acceptent pas d\u2019en-tête.',
  'workbench.editors.request.auth.rowInfo.awsAccessKey':
    'Identifie la paire de clés \u2014 voyage dans Credential= avant la portée.',
  'workbench.editors.request.auth.rowInfo.awsSecretKey':
    'Le matériel de clé dont la clé de signature est dérivée ; il ne voyage jamais.',
  'workbench.editors.request.auth.rowInfo.awsSessionToken':
    'Le jeton de session STS \u2014 voyage comme X-Amz-Security-Token, signé, pour les identifiants temporaires uniquement.',
  'workbench.editors.request.auth.rowInfo.awsService':
    'Le service de la portée d\u2019identifiant (s3, execute-api, \u2026) ; vide, il est déduit d\u2019un nom d\u2019hôte AWS. s3 signe en plus le hachage de la charge utile comme en-tête.',
  'workbench.editors.request.auth.rowInfo.awsRegion':
    'La région de la portée d\u2019identifiant ; vide, elle est déduite d\u2019un nom d\u2019hôte AWS, sinon us-east-1.',
  'workbench.editors.request.auth.rowInfo.awsAddTo':
    'Un en-tête (par défaut), ou la requête de l\u2019URL \u2014 la forme présignée pour les points de terminaison qui n\u2019acceptent pas d\u2019en-tête.',
  'workbench.editors.request.auth.typeInfo.edgeGrid':
    'Le secret client signe la méthode, le schéma, l\u2019hôte, le chemin, les en-têtes listés et un hachage du corps POST ; les jetons, un horodatage et un nonce par envoi, et la signature voyagent dans un en-tête Authorization: EG1-HMAC-SHA256 \u2014 le secret ne voyage jamais.',
  'workbench.editors.request.auth.groupInfo.edgeGrid.credentials':
    'Les deux jetons voyagent dans l\u2019en-tête comme client_token= et access_token= ; le secret client uniquement via la signature qu\u2019il calcule.',
  'workbench.editors.request.auth.groupInfo.edgeGrid.signing':
    'Ce que la signature couvre au-delà de la ligne de requête \u2014 les en-têtes qu\u2019une API nomme, dans cet ordre, et le hachage du corps POST borné par la fenêtre d\u2019octets (128 Kio du schéma sauf indication de l\u2019API).',
  'workbench.editors.request.auth.rowInfo.edgeGridClientToken':
    'Identifie le client d\u2019API \u2014 voyage comme client_token=.',
  'workbench.editors.request.auth.rowInfo.edgeGridAccessToken':
    'Identifie l\u2019identifiant \u2014 voyage comme access_token=.',
  'workbench.editors.request.auth.rowInfo.edgeGridClientSecret':
    'Le matériel de clé dont la clé de signature par envoi est dérivée ; il ne voyage jamais.',
  'workbench.editors.request.auth.rowInfo.edgeGridHeadersToSign':
    'Noms d\u2019en-têtes repliés dans la signature, séparés par des virgules, dans l\u2019ordre de signature ; un en-tête listé absent de la requête est ignoré et les en-têtes non listés ne sont jamais signés.',
  'workbench.editors.request.auth.rowInfo.edgeGridMaxBodySize':
    'La fenêtre d\u2019octets d\u2019un corps POST couverte par le hachage ; vide = les 131072 du schéma.',
  'workbench.editors.request.auth.typeInfo.asap':
    'Un JWT frais est émis à chaque envoi \u2014 émetteur, audience et sujet comme revendications, iat / exp depuis l\u2019horloge, un nonce jti unique \u2014 signé avec la clé privée sous l\u2019en-tête kid et livré comme jeton bearer ; la clé ne voyage jamais.',
  'workbench.editors.request.auth.groupInfo.asap.signing':
    'La famille asymétrique nommée dans l\u2019en-tête JWT, l\u2019identifiant de clé par lequel le récepteur retrouve la clé publique, et la clé privée qui signe.',
  'workbench.editors.request.auth.groupInfo.asap.token':
    'Ce que le jeton revendique \u2014 qui l\u2019a émis, pour qui, au nom de qui, les revendications supplémentaires et sa durée de vie (le plafond d\u2019une heure du schéma par défaut).',
  'workbench.editors.request.auth.rowInfo.asapAlgorithm':
    'Nomme la famille de signature dans l\u2019en-tête ; HS n\u2019est pas autorisé par le schéma.',
  'workbench.editors.request.auth.rowInfo.asapKeyId':
    'Voyage comme kid \u2014 émetteur/nom-de-clé selon la disposition du schéma ; le récepteur récupère la clé publique par lui.',
  'workbench.editors.request.auth.rowInfo.asapPrivateKey':
    'Le PEM (ou la forme data:application/pkcs8 d\u2019Atlassian) qui signe ; il ne voyage jamais.',
  'workbench.editors.request.auth.rowInfo.asapIssuer':
    'L\u2019identifiant de service enregistré \u2014 voyage comme iss.',
  'workbench.editors.request.auth.rowInfo.asapAudience':
    'À qui le jeton est destiné \u2014 voyage comme aud ; un tableau via les revendications supplémentaires.',
  'workbench.editors.request.auth.rowInfo.asapSubject':
    'Au nom de qui \u2014 voyage comme sub ; vide envoie l\u2019émetteur.',
  'workbench.editors.request.auth.rowInfo.asapClaims':
    'Revendications supplémentaires fusionnées en dernier \u2014 elles priment sur toute revendication composée, jti / iat / exp compris.',
  'workbench.editors.request.auth.rowInfo.asapExpiresIn':
    'La durée de vie estampillée comme exp \u2212 iat ; vide = 3600, le plafond du schéma.',
  'workbench.editors.request.auth.typeInfo.httpSignature':
    'La requête est signée à l’envoi (RFC 9421) : une base de signature est construite à partir des composants couverts — la méthode, la cible, les en-têtes nommés, un Content-Digest du corps — plus les paramètres de signature, signée avec la clé et transmise dans Signature-Input et Signature ; la clé ne voyage jamais.',
  'workbench.editors.request.auth.groupInfo.httpSignature.signing':
    'L’algorithme enregistré, l’ID de clé par lequel le vérificateur retrouve la clé, et la clé qui signe — une clé privée PEM, ou le secret partagé sous hmac-sha256.',
  'workbench.editors.request.auth.groupInfo.httpSignature.coverage':
    'Ce que la signature couvre : les composants dans l’ordre de signature — les dérivés comme @method et @target-uri, les en-têtes par nom — et si un Content-Digest du corps est produit pour être couvert.',
  'workbench.editors.request.auth.groupInfo.httpSignature.parameters':
    'Les métadonnées @signature-params : le libellé porté par les deux en-têtes, les instants created / expires, un nonce par envoi, le paramètre alg, un tag applicatif.',
  'workbench.editors.request.auth.rowInfo.httpSigAlgorithm':
    'L’un des six algorithmes enregistrés ; le vérificateur doit détenir la clé correspondante. rsa-pss-sha512 ouvre les exemples de la RFC.',
  'workbench.editors.request.auth.rowInfo.httpSigKeyId':
    'Voyage en keyid — le vérificateur récupère la clé publique (ou le secret) par lui. Vide omet le paramètre.',
  'workbench.editors.request.auth.rowInfo.httpSigPrivateKey':
    'Le PEM qui signe — PKCS#8, PKCS#1 ou SEC1 ; il ne voyage jamais.',
  'workbench.editors.request.auth.rowInfo.httpSigSecret':
    'Le secret partagé avec le vérificateur — il clé le HMAC ; il ne voyage jamais.',
  'workbench.editors.request.auth.rowInfo.httpSigSecretBase64':
    'Le secret est du texte base64 — décodé en octets bruts avant la signature.',
  'workbench.editors.request.auth.rowInfo.httpSigComponents':
    'Séparés par des espaces, dans l’ordre de signature : @method, @target-uri, @authority, @scheme, @request-target, @path, @query, et des noms d’en-têtes. Un en-tête couvert absent de la requête fait échouer l’envoi.',
  'workbench.editors.request.auth.rowInfo.httpSigContentDigest':
    'Produit Content-Digest sur les octets du corps (RFC 9530) pour que content-digest puisse être couvert ; un envoi sans corps hache le contenu vide. Les corps multipart ne peuvent pas être hachés.',
  'workbench.editors.request.auth.rowInfo.httpSigLabel':
    'La clé de dictionnaire sous laquelle Signature-Input et Signature portent cette signature ; vide = sig1.',
  'workbench.editors.request.auth.rowInfo.httpSigCreated':
    'Écrit created = l’instant de signature ; les vérificateurs rejettent les signatures périmées grâce à lui. Désactivé omet le paramètre (et expires avec).',
  'workbench.editors.request.auth.rowInfo.httpSigExpiresIn':
    'Écrit expires = created + ce nombre de secondes ; vide n’écrit aucune expiration.',
  'workbench.editors.request.auth.rowInfo.httpSigNonce':
    'Écrit un nonce aléatoire par envoi — la protection anti-rejeu des vérificateurs qui les suivent.',
  'workbench.editors.request.auth.rowInfo.httpSigIncludeAlg':
    'Écrit alg nommant l’algorithme ; désactivé le laisse à la clé que le vérificateur résout (le défaut de la RFC).',
  'workbench.editors.request.auth.rowInfo.httpSigTag':
    'Un paramètre tag propre à l’application pour distinguer les signatures ; vide l’omet.',
  'workbench.editors.request.auth.typeInfo.oauth2':
    'Le client obtient un jeton d\u2019accès auprès du fournisseur \u2014 une autorisation dans le navigateur puis un échange de jeton, ou un échange direct pour les octrois machine et mot de passe \u2014 et chaque envoi le porte comme jeton bearer, rafraîchi à expiration si un jeton de rafraîchissement a été émis.',
  'workbench.editors.request.auth.groupInfo.oauth2.token':
    'Le jeton que cette configuration détient actuellement \u2014 ce que l\u2019envoi porte après Bearer, et s\u2019il se rafraîchit seul.',
  'workbench.editors.request.auth.groupInfo.oauth2.grant':
    'Comment un nouveau jeton est obtenu \u2014 l\u2019octroi, les points de terminaison du fournisseur, l\u2019identité du client et ce qui est demandé.',
  'workbench.editors.request.auth.groupInfo.oauth2.advanced':
    'L\u2019étape de rafraîchissement et les paramètres supplémentaires de chacune des trois requêtes au fournisseur.',
  'workbench.editors.request.auth.groupInfo.oauth2.signing':
    'Le JWT que cette configuration émet — comme assertion client sur chaque requête de jeton, ou comme octroi JWT bearer lui-même.',
  'workbench.editors.request.auth.rowInfo.oauth2Token':
    'Le jeton d\u2019accès stocké par le dernier flux \u2014 envoyé après Bearer à chaque envoi ; vide tant qu\u2019aucun flux n\u2019a été exécuté.',
  'workbench.editors.request.auth.rowInfo.oauth2TokenBinding':
    "DPoP (RFC 9449) lie le jeton à une paire de clés générée lors de l'échange : chaque requête de jeton et chaque envoi porte une preuve signée pour la méthode et l'URL de cette requête, le fournisseur émet le jeton en DPoP et il est envoyé sous ce schéma — le préfixe d'en-tête et le mode URL s'effacent. La clé reste à côté du jeton stocké, jamais dans la configuration.",
  'workbench.editors.request.auth.rowInfo.oauth2DpopAlgorithm':
    'La famille de signature de la preuve — la paire de clés est générée en conséquence. ES256 est ce que tout déploiement DPoP accepte.',
  'workbench.editors.request.auth.rowInfo.oauth2HeaderPrefix':
    'Le schéma placé avant le jeton dans l’en-tête Authorization — vide, le token_type émis par le fournisseur est envoyé (Bearer par défaut) ; défini, il l’emporte sur le fil.',
  'workbench.editors.request.auth.rowInfo.oauth2AutoRefresh':
    "Un jeton d'accès expiré est renouvelé avant l'envoi — avec le jeton de rafraîchissement si le fournisseur en a émis un, ou en rejouant un octroi sans navigateur.",
  'workbench.editors.request.auth.rowInfo.oauth2Status':
    'Durée de validité restante du jeton stocké ; Rafraîchir l\u2019échange maintenant, Déconnecter l\u2019oublie.',
  'workbench.editors.request.auth.rowInfo.oauth2TokenName':
    'Un libellé pour ce jeton dans l\u2019application \u2014 rien sur le réseau.',
  'workbench.editors.request.auth.rowInfo.oauth2GrantType':
    "Le grant_type de l'échange de jeton et les étapes qui le précèdent — une autorisation navigateur pour les octrois par code, aucune pour client, mot de passe ou JWT bearer.",
  'workbench.editors.request.auth.rowInfo.oauth2CallbackUrl':
    'Le redirect_uri vers lequel le fournisseur renvoie le navigateur avec le code \u2014 à enregistrer chez le fournisseur.',
  'workbench.editors.request.auth.rowInfo.oauth2AuthUrl':
    'Le point de terminaison d\u2019autorisation du fournisseur vers lequel le navigateur est d\u2019abord envoyé.',
  'workbench.editors.request.auth.rowInfo.oauth2DeviceAuthUrl':
    'Le point de terminaison d’autorisation d’appareil du fournisseur (RFC 8628) — renvoie le code utilisateur et l’URL de vérification que vous approuvez sur n’importe quel appareil pendant que cet hôte interroge le point de terminaison de jeton.',
  'workbench.editors.request.auth.rowInfo.oauth2Issuer':
    'L’identifiant de l’émetteur du fournisseur, ou son URL de métadonnées /.well-known/. Découvrir lit le document de métadonnées (RFC 8414 / OpenID Connect Discovery), remplit les lignes de points de terminaison ci-dessous et liste ce que le document dit de vos choix — rien d’autre ne change, et les lignes restent les vôtres ensuite.',
  'workbench.editors.request.auth.rowInfo.oauth2AccessTokenUrl':
    'Le point de terminaison de jeton du fournisseur où le code (ou les identifiants) est échangé.',
  'workbench.editors.request.auth.rowInfo.oauth2Username':
    'Le nom d\u2019utilisateur du propriétaire de la ressource, envoyé dans le corps de la requête de jeton \u2014 octroi par mot de passe uniquement.',
  'workbench.editors.request.auth.rowInfo.oauth2Password':
    'Le mot de passe du propriétaire de la ressource, envoyé dans le corps de la requête de jeton \u2014 octroi par mot de passe uniquement.',
  'workbench.editors.request.auth.rowInfo.oauth2ClientId':
    'Identifie l\u2019application \u2014 sur l\u2019URL d\u2019autorisation et dans la requête de jeton.',
  'workbench.editors.request.auth.rowInfo.oauth2ClientSecret':
    'Authentifie l\u2019application au point de terminaison de jeton \u2014 dans le corps, ou en en-tête Basic selon Authentification client.',
  'workbench.editors.request.auth.rowInfo.oauth2CodeChallengeMethod':
    'PKCE : le code_challenge sur l\u2019URL d\u2019autorisation est le condensé S256 d\u2019un vérificateur généré à chaque flux.',
  'workbench.editors.request.auth.rowInfo.oauth2CodeVerifier':
    'Généré à chaque flux et envoyé comme code_verifier dans l\u2019échange de jeton pour prouver que le même client l\u2019a démarré.',
  'workbench.editors.request.auth.rowInfo.oauth2Scope':
    'Les scopes demandés \u2014 envoyés séparés par des espaces comme scope sur l\u2019URL d\u2019autorisation ou dans la requête de jeton.',
  'workbench.editors.request.auth.rowInfo.oauth2State':
    'Généré à chaque flux et renvoyé par le fournisseur pour rattacher le rappel à cette autorisation.',
  'workbench.editors.request.auth.rowInfo.oauth2ClientAuthentication':
    'Comment le client se prouve dans la requête de jeton — les identifiants dans le corps du formulaire ou un en-tête Authorization: Basic, ou un client_assertion signé à la place du secret.',
  'workbench.editors.request.auth.rowInfo.oauth2AssertionIssuer':
    "La revendication iss de l'assertion d'octroi — le compte de service ou la clé consommateur enregistrés chez le fournisseur.",
  'workbench.editors.request.auth.rowInfo.oauth2AssertionSubject':
    "La revendication sub facultative — l'utilisateur au nom duquel le jeton agit (délégation, impersonation) ; vide n'en envoie aucune.",
  'workbench.editors.request.auth.rowInfo.oauth2AssertionClaims':
    "Revendications supplémentaires fusionnées dans l'assertion d'octroi, prioritaires sur celles composées — revendications fournisseur ou un scope à vous.",
  'workbench.editors.request.auth.rowInfo.oauth2AssertionAlgorithm':
    "La famille JWS qui signe l'assertion — asymétrique pour la clé privée, HS256/384/512 pour le secret client.",
  'workbench.editors.request.auth.rowInfo.oauth2AssertionKeyId':
    "L'en-tête kid nommant la clé enregistrée, pour que le fournisseur choisisse la bonne moitié publique.",
  'workbench.editors.request.auth.rowInfo.oauth2AssertionPrivateKey':
    'La clé de signature — PEM, DER brut ou la forme data:application/pkcs8 ; jamais exportée.',
  'workbench.editors.request.auth.rowInfo.oauth2AssertionAudience':
    "La revendication aud — vide envoie l'URL du jeton d'accès ; FAPI et Keycloak attendent l'identifiant d'émetteur.",
  'workbench.editors.request.auth.rowInfo.oauth2AssertionLifetime':
    'exp moins iat, estampillé à la signature — 300 secondes par défaut ; le fournisseur peut plafonner (Google : une heure).',
  'workbench.editors.request.auth.rowInfo.oauth2AssertionHeaders':
    "JSON d'en-têtes protégés supplémentaires fusionné dans l'assertion — l'empreinte de certificat x5t#S256 d'Azure.",
  'workbench.editors.request.auth.rowInfo.oauth2RefreshTokenUrl':
    'Le point de terminaison vers lequel l\u2019échange de rafraîchissement poste \u2014 vide signifie l\u2019URL du jeton d\u2019accès.',
  'workbench.editors.request.auth.rowInfo.oauth2AuthRequest':
    'Paramètres supplémentaires ajoutés à l\u2019URL d\u2019autorisation (audience, prompt, \u2026).',
  'workbench.editors.request.auth.rowInfo.oauth2TokenRequest':
    'Paramètres supplémentaires de la requête de jeton \u2014 chacun voyage dans le corps, un en-tête ou l\u2019URL selon son Envoyer dans.',
  'workbench.editors.request.auth.rowInfo.oauth2RefreshRequest':
    'Paramètres supplémentaires de la requête de rafraîchissement \u2014 chacun voyage dans le corps, un en-tête ou l\u2019URL selon son Envoyer dans.',
  'workbench.editors.request.auth.rowInfo.oauth2SendAs':
    'En-têtes de requête envoie le jeton après Bearer dans l\u2019en-tête Authorization ; URL de requête l\u2019ajoute comme access_token \u2014 déconseillé, pour les fournisseurs anciens uniquement.',
  'workbench.editors.request.auth.type.inherit': "Hériter l'auth du parent",
  'workbench.editors.request.auth.type.none': 'Aucune auth',
  'workbench.editors.request.auth.type.basic': 'Basic Auth',
  'workbench.editors.request.auth.type.bearer': 'Bearer Token',
  'workbench.editors.request.auth.type.apiKey': 'API Key',
  'workbench.editors.request.auth.type.oauth2': 'OAuth 2.0',
  'workbench.editors.request.auth.type.awsSigV4': 'AWS Signature v4',
  'workbench.editors.request.auth.type.edgeGrid': 'Akamai EdgeGrid',
  'workbench.editors.request.auth.type.asap': 'ASAP (Atlassian)',
  'workbench.editors.request.auth.type.digest': 'Digest Auth',
  'workbench.editors.request.auth.type.oauth1': 'OAuth 1.0',
  'workbench.editors.request.auth.type.hawk': 'Hawk Authentication',
  'workbench.editors.request.auth.type.jwtBearer': 'JWT Bearer',
  'workbench.editors.request.auth.type.httpSignature': 'Signature de message HTTP',
  'workbench.editors.request.auth.oauth1ConsumerKey': 'Clé consommateur',
  'workbench.editors.request.auth.oauth1ConsumerKeyPlaceholder': 'clé consommateur',
  'workbench.editors.request.auth.oauth1ConsumerSecret': 'Secret consommateur',
  'workbench.editors.request.auth.oauth1ConsumerSecretPlaceholder': 'secret consommateur',
  'workbench.editors.request.auth.oauth1Token': "Jeton d'accès",
  'workbench.editors.request.auth.oauth1TokenPlaceholder': 'facultatif — vide pour les appels one-legged',
  'workbench.editors.request.auth.oauth1TokenSecret': 'Secret du jeton',
  'workbench.editors.request.auth.oauth1TokenSecretPlaceholder': 'facultatif — vide pour les appels one-legged',
  'workbench.editors.request.auth.oauth1SignatureMethod': 'Méthode de signature',
  'workbench.editors.request.auth.oauth1PrivateKey': 'Clé privée',
  'workbench.editors.request.auth.oauth1PrivateKeyPlaceholder': '{{vault.private_key}} ou PEM',
  'workbench.editors.request.auth.oauth1IncludeBodyHash': 'Inclure le hachage du corps',
  'workbench.editors.request.auth.oauth1Realm': 'Realm',
  'workbench.editors.request.auth.oauth1RealmPlaceholder': 'facultatif',
  'workbench.editors.request.auth.hawkAuthId': 'Hawk Auth ID',
  'workbench.editors.request.auth.hawkAuthIdPlaceholder': 'hawk auth id',
  'workbench.editors.request.auth.hawkAuthKey': 'Hawk Auth Key',
  'workbench.editors.request.auth.hawkAuthKeyPlaceholder': 'hawk auth key',
  'workbench.editors.request.auth.hawkAlgorithm': 'Algorithme',
  'workbench.editors.request.auth.hawkExt': 'ext',
  'workbench.editors.request.auth.hawkExtPlaceholder': "facultatif — données propres à l'application",
  'workbench.editors.request.auth.hawkApp': 'app',
  'workbench.editors.request.auth.hawkAppPlaceholder': "facultatif — ID de l'application",
  'workbench.editors.request.auth.hawkDlg': 'dlg',
  'workbench.editors.request.auth.hawkDlgPlaceholder': "facultatif — ID de l'application délégante",
  'workbench.editors.request.auth.hawkIncludePayloadHash': 'Inclure le hachage du payload',
  'workbench.editors.request.auth.jwtAddTo': 'Ajouter le jeton JWT à',
  'workbench.editors.request.auth.jwtAlgorithm': 'Algorithme',
  'workbench.editors.request.auth.jwtSecret': 'Secret',
  'workbench.editors.request.auth.jwtSecretPlaceholder': 'secret',
  'workbench.editors.request.auth.jwtSecretBase64': 'Secret encodé en Base64',
  'workbench.editors.request.auth.jwtPrivateKey': 'Clé privée',
  'workbench.editors.request.auth.jwtPrivateKeyPlaceholder': '{{vault.private_key}} ou PEM',
  'workbench.editors.request.auth.jwtPayload': 'Payload',
  'workbench.editors.request.auth.jwtPayloadPlaceholder': '{}',
  'workbench.editors.request.auth.jwtHeaders': 'En-têtes JWT',
  'workbench.editors.request.auth.jwtHeadersPlaceholder': '{}',
  'workbench.editors.request.auth.jwtHeadersNote': "Les en-têtes propres à l'algorithme sont ajoutés automatiquement.",
  'workbench.editors.request.auth.jwtHeaderPrefix': "Préfixe de l'en-tête",
  'workbench.editors.request.auth.jwtExpiresIn': 'Expire dans (secondes)',
  'workbench.editors.request.auth.jwtExpiresInPlaceholder': 'facultatif',
  'workbench.editors.request.auth.jwtExpiresInNote':
    "Si défini, iat et exp sont estampillés dans le payload à l'envoi. Les claims définis dans le payload " +
    "l'emportent.",
  'workbench.editors.request.auth.digestBrowserNote':
    "Digest Auth répond au défi du serveur par une seconde requête, qui s'exécute sur l'application de bureau " +
    'et la CLI. Les envois depuis cette surface partent sans elle — le serveur répond 401.',
  'workbench.editors.request.auth.digestRetryNote':
    'Par défaut, le défi 401 reçoit une réponse et la requête est automatiquement renvoyée. Voulez-vous désactiver ce comportement ?',
  'workbench.editors.request.auth.digestDisableRetry': 'Oui, désactiver le renvoi de la requête',
  'workbench.editors.request.auth.authAutoGeneratedNote':
    "L'en-tête d'autorisation sera généré automatiquement à l'envoi de la requête.",
  'workbench.editors.request.auth.inheritNote':
    "L'en-tête d'autorisation sera généré automatiquement à l'envoi de la requête.",
  'workbench.editors.request.auth.noneNote': "Cette requête n'utilise aucune autorisation.",
  'workbench.editors.request.auth.inheritDetail':
    "Cette requête utilise l'assistant d'autorisation de sa collection parente. Modifiez l'onglet " +
    'Autorisation de la collection pour le changer.',
  'workbench.editors.request.auth.inheritedNone':
    "Aucune autorisation — rien n'est défini dans le dossier ni dans la collection.",
  'workbench.editors.request.auth.sourceCollection': 'Collection « {name} »',
  'workbench.editors.request.auth.sourceFolder': 'Dossier « {name} »',
  'workbench.editors.request.auth.groupInherited': 'Hérité',
  'workbench.editors.request.auth.refusalQualifier.inQuery': 'en requête',
  'workbench.editors.request.auth.refusalQualifier.inHeader': 'en en-tête',
  'workbench.editors.request.auth.refusalQualifier.dpopBound': 'lié à une clé DPoP',
  'workbench.editors.request.auth.groupOwn': 'Cette requête',
  'workbench.editors.request.auth.groupOwnFolder': 'Ce dossier',
  'workbench.editors.request.auth.optionMissingEntry': 'Entrée manquante',
  'workbench.editors.request.auth.danglingPick':
    "L'entrée choisie par cette requête n'existe plus — le défaut le plus proche s'applique à la place.",
  'workbench.editors.request.auth.editInParent': 'Modifier dans le parent',
  'workbench.editors.request.settings.inheritedFrom': 'Hérité de {source}',
  'workbench.editors.request.settings.overridesSource': 'Remplace {source} ({value})',
  'workbench.editors.request.settings.settingChainTitle': 'Où ce réglage est défini',
  'workbench.editors.request.settings.settingChainSummary':
    'Chaque niveau qui définit ce réglage, du plus externe au plus interne — la valeur la plus interne est celle en vigueur.',
  'workbench.editors.request.settings.settingChainHeading': 'Niveaux',
  'workbench.editors.request.settings.thisRequest': 'Cette requête',
  'workbench.editors.request.settings.thisFolder': 'Ce dossier',
  'workbench.editors.request.auth.resetToInheritedAuth': "Rétablir l'autorisation héritée",
  'workbench.editors.request.auth.resizeRailAria': "Redimensionner le rail des types d'auth",
  'workbench.editors.request.auth.username': "Nom d'utilisateur",
  'workbench.editors.request.auth.password': 'Mot de passe',
  'workbench.editors.request.auth.token': 'Jeton',
  'workbench.editors.request.auth.key': 'Clé',
  'workbench.editors.request.auth.keyPlaceholder': 'p. ex. X-API-Key',
  'workbench.editors.request.auth.value': 'Valeur',
  'workbench.editors.request.auth.addTo': 'Ajouter à',
  'workbench.editors.request.auth.addToHeader': 'En-tête',
  'workbench.editors.request.auth.addToQuery': 'Paramètres de requête',
  'workbench.editors.request.auth.usernamePlaceholder': "nom d'utilisateur",
  'workbench.editors.request.auth.passwordPlaceholder': 'mot de passe',
  'workbench.editors.request.auth.tokenPlaceholder': 'jeton bearer',
  'workbench.editors.request.auth.valuePlaceholder': 'valeur de la clé API',
  'workbench.editors.request.auth.awsAccessKey': "Clé d'accès",
  'workbench.editors.request.auth.awsSecretKey': 'Clé secrète',
  'workbench.editors.request.auth.awsSessionToken': 'Jeton de session',
  'workbench.editors.request.auth.awsService': 'Nom du service',
  'workbench.editors.request.auth.awsRegion': 'Région',
  'workbench.editors.request.auth.awsAccessKeyPlaceholder': 'p. ex. AKIAIOSFODNN7EXAMPLE',
  'workbench.editors.request.auth.awsSecretKeyPlaceholder': "clé d'accès secrète",
  'workbench.editors.request.auth.awsSessionTokenPlaceholder': 'facultatif — identifiants temporaires (STS) uniquement',
  'workbench.editors.request.auth.awsServicePlaceholder': 'auto depuis un hôte AWS \u2014 p. ex. s3, execute-api',
  'workbench.editors.request.auth.awsRegionPlaceholder': 'auto depuis un hôte AWS, sinon us-east-1',
  'workbench.editors.request.auth.edgeGridClientToken': 'Jeton client',
  'workbench.editors.request.auth.edgeGridAccessToken': 'Jeton d\u2019accès',
  'workbench.editors.request.auth.edgeGridClientSecret': 'Secret client',
  'workbench.editors.request.auth.edgeGridHeadersToSign': 'En-têtes à signer',
  'workbench.editors.request.auth.edgeGridMaxBodySize': 'Taille max. du corps',
  'workbench.editors.request.auth.edgeGridClientTokenPlaceholder': 'p. ex. akab-client-token-xxx',
  'workbench.editors.request.auth.edgeGridAccessTokenPlaceholder': 'p. ex. akab-access-token-xxx',
  'workbench.editors.request.auth.edgeGridClientSecretPlaceholder': 'secret client',
  'workbench.editors.request.auth.edgeGridHeadersToSignPlaceholder':
    'facultatif \u2014 séparés par des virgules, p. ex. X-Test1, X-Test2',
  'workbench.editors.request.auth.edgeGridMaxBodySizePlaceholder': '131072',
  'workbench.editors.request.auth.asapAlgorithm': 'Algorithme',
  'workbench.editors.request.auth.asapKeyId': 'ID de clé',
  'workbench.editors.request.auth.asapPrivateKey': 'Clé privée',
  'workbench.editors.request.auth.asapIssuer': 'Émetteur',
  'workbench.editors.request.auth.asapAudience': 'Audience',
  'workbench.editors.request.auth.asapSubject': 'Sujet',
  'workbench.editors.request.auth.asapClaims': 'Revendications supplémentaires',
  'workbench.editors.request.auth.asapExpiresIn': 'Expiration (secondes)',
  'workbench.editors.request.auth.asapKeyIdPlaceholder': 'p. ex. my-service/key-1',
  'workbench.editors.request.auth.asapPrivateKeyPlaceholder':
    '-----BEGIN PRIVATE KEY----- \u2026 ou la forme data:application/pkcs8',
  'workbench.editors.request.auth.asapIssuerPlaceholder': 'p. ex. my-service',
  'workbench.editors.request.auth.asapAudiencePlaceholder': 'p. ex. api.openheaders.com',
  'workbench.editors.request.auth.asapSubjectPlaceholder': 'facultatif \u2014 vide envoie l\u2019émetteur',
  'workbench.editors.request.auth.asapClaimsPlaceholder': 'facultatif \u2014 JSON, p. ex. {"scope":"read"}',
  'workbench.editors.request.auth.asapExpiresInPlaceholder': '3600',
  'workbench.editors.request.auth.httpSigAlgorithm': 'Algorithme',
  'workbench.editors.request.auth.httpSigKeyId': 'ID de clé',
  'workbench.editors.request.auth.httpSigPrivateKey': 'Clé privée',
  'workbench.editors.request.auth.httpSigSecret': 'Secret partagé',
  'workbench.editors.request.auth.httpSigSecretBase64': 'Le secret est encodé en base64',
  'workbench.editors.request.auth.httpSigComponents': 'Composants couverts',
  'workbench.editors.request.auth.httpSigContentDigest': 'Content Digest',
  'workbench.editors.request.auth.httpSigDigestNone': 'Aucun',
  'workbench.editors.request.auth.httpSigLabel': 'Libellé',
  'workbench.editors.request.auth.httpSigCreated': 'Horodatage created',
  'workbench.editors.request.auth.httpSigExpiresIn': 'Expire après (secondes)',
  'workbench.editors.request.auth.httpSigNonce': 'Nonce',
  'workbench.editors.request.auth.httpSigIncludeAlg': 'Paramètre d’algorithme (alg)',
  'workbench.editors.request.auth.httpSigTag': 'Tag',
  'workbench.editors.request.auth.httpSigKeyIdPlaceholder': 'ex. my-service-key-1',
  'workbench.editors.request.auth.httpSigPrivateKeyPlaceholder': '-----BEGIN PRIVATE KEY----- (PEM)',
  'workbench.editors.request.auth.httpSigSecretPlaceholder': 'le secret partagé avec le vérificateur',
  'workbench.editors.request.auth.httpSigLabelPlaceholder': 'sig1',
  'workbench.editors.request.auth.httpSigExpiresInPlaceholder': 'facultatif — ex. 300',
  'workbench.editors.request.auth.httpSigTagPlaceholder': 'facultatif — un tag applicatif',
  'workbench.editors.request.auth.sendAsLabel': "Ajouter les données d'autorisation à",
  'workbench.editors.request.auth.sendAsHeaders': 'En-têtes de requête',
  'workbench.editors.request.auth.sendAsUrl': 'URL de la requête',
  'workbench.editors.request.auth.presetLabel': 'Préréglage de fournisseur',
  'workbench.editors.request.auth.presetInfo':
    "Choisir un fournisseur pré-remplit ses points d'accès d'autorisation/de jeton, ses portées par défaut et " +
    'son flux recommandé. Choisissez Personnalisé pour tout configurer manuellement.',
  'workbench.editors.request.auth.presetCustom': 'Personnalisé (aucun préréglage)',

  // ── OAuth 2.0 editor (grant-type names stay raw spec vocabulary) ───
  'workbench.editors.request.oauth.queryWarningTitle': "L'envoi du jeton d'accès dans l'URL est déprécié",
  'workbench.editors.request.oauth.queryWarningBefore':
    "RFC 6750 §2.3 laisse la méthode du paramètre de requête d'URI disponible mais la déconseille : les " +
    "jetons fuient dans les journaux des serveurs, les en-têtes HTTP `Referer`, l'historique du navigateur et " +
    "les caches intermédiaires. Préférez la valeur par défaut — l'en-tête",
  'workbench.editors.request.oauth.queryWarningAfter':
    '— sauf si le fournisseur exige la forme en paramètre de requête.',
  'workbench.editors.request.oauth.tokenLabel': 'Jeton',
  'workbench.editors.request.oauth.noTokenPlaceholder':
    "Aucun jeton pour l'instant — utilisez Obtenir un nouveau jeton d'accès ci-dessous",
  'workbench.editors.request.oauth.headerPrefix': "Préfixe d'en-tête",
  'workbench.editors.request.oauth.tokenBinding': 'Liaison du jeton',
  'workbench.editors.request.oauth.tokenBindingNone': 'Aucune (bearer)',
  'workbench.editors.request.oauth.tokenBindingDpop': 'DPoP',
  'workbench.editors.request.oauth.dpopAlgorithm': 'Algorithme de la preuve',
  'workbench.editors.request.oauth.autoRefresh': 'Rafraîchissement auto du jeton',
  'workbench.editors.request.oauth.autoRefreshDesc':
    "Votre jeton expiré sera rafraîchi automatiquement avant l'envoi d'une requête.",
  'workbench.editors.request.oauth.status': 'Statut',
  'workbench.editors.request.oauth.statusExpired':
    'Expiré — le prochain envoi rafraîchira automatiquement quand un refresh_token est stocké.',
  'workbench.editors.request.oauth.statusValid': 'Valide · {duration}',
  'workbench.editors.request.oauth.refreshNow': 'Rafraîchir maintenant',
  'workbench.editors.request.oauth.disconnect': 'Déconnecter',
  'workbench.editors.request.oauth.tokenName': 'Nom du jeton',
  'workbench.editors.request.oauth.tokenNameDesc':
    'Libellé libre, affiché dans la liste des identifiants quand un espace de travail détient plusieurs ' +
    'jetons auprès du même fournisseur.',
  'workbench.editors.request.oauth.tokenNamePlaceholder': 'Saisissez un nom de jeton…',
  'workbench.editors.request.oauth.grantType': "Type d'octroi",
  'workbench.editors.request.oauth.callbackUrl': 'URL de rappel',
  'workbench.editors.request.oauth.detecting': 'Détection…',
  'workbench.editors.request.oauth.callbackTipBeforeExtUrl':
    "Enregistrez cette URL auprès de votre fournisseur OAuth. Elle ne ressemble pas à l'URL",
  'workbench.editors.request.oauth.callbackTipBeforeHost':
    "de votre barre d'adresse : pour ces URL, Chrome expose un hôte de redirection dédié",
  'workbench.editors.request.oauth.callbackTipBeforeApi': 'destiné à',
  'workbench.editors.request.oauth.callbackTipAfterApi':
    ". L'ID de l'extension est le même ; seuls l'hôte et le schéma diffèrent.",
  'workbench.editors.request.oauth.authorizeUsingBrowser': 'Autoriser via le navigateur',
  'workbench.editors.request.oauth.noTokenNote':
    'Pas encore de jeton — lancez un flux ci-dessous pour en obtenir un. Pour un jeton fourni hors flux, utilisez plutôt l’authentification Bearer Token.',
  'workbench.editors.request.oauth.authorizeBrowserInfoSummary':
    'La connexion s’ouvre dans votre navigateur par défaut — il détient votre session chez le fournisseur, votre gestionnaire de mots de passe et vos passkeys, et les fournisseurs d’identité bloquent les connexions intégrées aux applications (RFC 8252).',
  'workbench.editors.request.oauth.authorizeBrowserInfoDetail':
    'Le fournisseur renvoie le navigateur vers l’URL de rappel sur le port backend de l’application — changer le port dans les Réglages change l’URL à enregistrer.',
  'workbench.editors.request.oauth.authUrl': "URL d'autorisation",
  'workbench.editors.request.oauth.accessTokenUrl': "URL du jeton d'accès",
  'workbench.editors.request.oauth.clientId': 'ID client',
  'workbench.editors.request.oauth.clientSecret': 'Secret client',
  'workbench.editors.request.oauth.codeChallengeMethod': 'Méthode du Code Challenge',
  'workbench.editors.request.oauth.codeVerifier': 'Code Verifier',
  'workbench.editors.request.oauth.codeVerifierPlaceholder': 'Généré automatiquement si laissé vide',
  'workbench.editors.request.oauth.scope': 'Portée',
  'workbench.editors.request.oauth.scopePlaceholder': 'p. ex. read:org',
  'workbench.editors.request.oauth.state': 'State',
  'workbench.editors.request.oauth.stateAuto': "Généré automatiquement à chaque requête d'autorisation",
  'workbench.editors.request.oauth.clientAuthentication': 'Authentification du client',
  'workbench.editors.request.oauth.clientAuthenticationDesc':
    'Comment le client se prouve sur les POST de jeton — id et secret dans le corps ou en en-tête Basic, ou un JWT signé avec une clé privée (private_key_jwt) ou le secret (client_secret_jwt).',
  'workbench.editors.request.oauth.clientAuthBody': 'Envoyer les identifiants client dans le corps',
  'workbench.editors.request.oauth.clientAuthBasicHeader': 'Envoyer comme en-tête Basic Auth',
  'workbench.editors.request.oauth.clientAuthPrivateKeyJwt': 'Envoyer un JWT signé (private_key_jwt)',
  'workbench.editors.request.oauth.clientAuthClientSecretJwt': 'Envoyer un JWT HMAC (client_secret_jwt)',
  'workbench.editors.request.oauth.assertionIssuer': 'Émetteur',
  'workbench.editors.request.oauth.assertionIssuerPlaceholder': 'ex. service-account@openheaders.com',
  'workbench.editors.request.oauth.assertionSubject': 'Sujet',
  'workbench.editors.request.oauth.assertionSubjectPlaceholder':
    "facultatif — l'utilisateur au nom duquel le jeton agit",
  'workbench.editors.request.oauth.assertionClaims': 'Revendications supplémentaires',
  'workbench.editors.request.oauth.assertionClaimsPlaceholder': 'facultatif — JSON, ex. {"box_sub_type":"enterprise"}',
  'workbench.editors.request.oauth.assertionAlgorithm': 'Algorithme',
  'workbench.editors.request.oauth.assertionKeyId': 'ID de clé',
  'workbench.editors.request.oauth.assertionKeyIdPlaceholder': "facultatif — l'en-tête kid, ex. key-1",
  'workbench.editors.request.oauth.assertionPrivateKey': 'Clé privée',
  'workbench.editors.request.oauth.assertionPrivateKeyPlaceholder':
    '-----BEGIN PRIVATE KEY----- … (PEM, ou la forme data:application/pkcs8)',
  'workbench.editors.request.oauth.assertionAudience': 'Audience',
  'workbench.editors.request.oauth.assertionAudiencePlaceholder': "vide = l'URL du jeton d'accès",
  'workbench.editors.request.oauth.assertionLifetime': 'Durée de vie (secondes)',
  'workbench.editors.request.oauth.assertionHeaders': 'En-têtes supplémentaires',
  'workbench.editors.request.oauth.assertionHeadersPlaceholder': 'facultatif — JSON, ex. {"x5t#S256":"…"}',
  'workbench.editors.request.oauth.advancedIntro':
    'Vous pouvez ajouter ici des personnalisations plus spécifiques à vos requêtes OAuth2.',
  'workbench.editors.request.oauth.advancedLearnMore': 'En savoir plus sur la configuration',
  'workbench.editors.request.oauth.refreshTokenUrl': 'URL du jeton de rafraîchissement',
  'workbench.editors.request.oauth.refreshTokenUrlDesc':
    "La plupart des fournisseurs réutilisent l'URL du jeton d'accès pour le rafraîchissement ; ne fournissez " +
    'une valeur que si le fournisseur expose un chemin distinct.',
  'workbench.editors.request.oauth.sendInColumn': 'Envoyer dans',
  'workbench.editors.request.oauth.sendInBody': 'Corps',
  'workbench.editors.request.oauth.sendInHeader': 'En-tête',
  'workbench.editors.request.oauth.sendInUrl': 'URL',
  'workbench.editors.request.oauth.authRequest': "Requête d'autorisation",
  'workbench.editors.request.oauth.tokenRequest': 'Requête de jeton',
  'workbench.editors.request.oauth.refreshRequest': 'Requête de rafraîchissement',
  'workbench.editors.request.oauth.getNewToken': "Obtenir un nouveau jeton d'accès",
  'workbench.editors.request.oauth.clearCookies': 'Effacer les cookies',
  'workbench.editors.request.oauth.storedFootnoteBefore': 'Les jetons sont stockés par espace de travail sous',
  'workbench.editors.request.oauth.storedFootnoteAfter': ". Supprimez l'espace de travail pour les purger.",
  'workbench.editors.request.oauth.toast.tokenReceived': 'OAuth : jeton reçu',
  'workbench.editors.request.oauth.toast.authorizationComplete': 'OAuth : autorisation terminée',
  'workbench.editors.request.oauth.toast.failed': 'Échec OAuth : {error}',
  'workbench.editors.request.oauth.toast.refreshed': "OAuth : jeton d'accès rafraîchi",
  'workbench.editors.request.oauth.toast.refreshFailed': 'Échec du rafraîchissement : {error}',
  'workbench.editors.request.oauth.toast.disconnected': 'OAuth : déconnecté',
  'workbench.editors.request.oauth.toast.callbackCopied': 'URL de rappel copiée',
  'workbench.editors.request.oauth.toast.copyUnsupported':
    "Copie non prise en charge — sélectionnez l'URL manuellement",
  'workbench.editors.request.oauth.deviceAuthUrl': 'URL d’autorisation d’appareil',
  'workbench.editors.request.oauth.deviceWaitingTitle': 'En attente de votre approbation sur {host}',
  'workbench.editors.request.oauth.deviceWaitingDesc':
    'Ouvrez le lien sur n’importe quel appareil, saisissez le code et approuvez. Cette page se met à jour toute seule.',
  'workbench.editors.request.oauth.deviceCode': 'Code',
  'workbench.editors.request.oauth.deviceOpen': 'Ouvrir',
  'workbench.editors.request.oauth.deviceCancel': 'Annuler',
  'workbench.editors.request.oauth.deviceExpiresIn': 'Expire dans {duration}',
  'workbench.editors.request.oauth.deviceCheckEvery': 'Vérification toutes les {seconds} s',
  'workbench.editors.request.oauth.toast.deviceStarted': 'OAuth : approuvez sur {host} avec le code {code}',
  'workbench.editors.request.oauth.toast.deviceGranted': 'OAuth : autorisation d’appareil approuvée',
  'workbench.editors.request.oauth.toast.deviceDenied': 'OAuth : l’autorisation a été refusée — {error}',
  'workbench.editors.request.oauth.toast.deviceExpired': 'OAuth : le code d’appareil a expiré — {error}',
  'workbench.editors.request.oauth.toast.deviceFailed': 'Échec de l’autorisation d’appareil OAuth : {error}',
  'workbench.editors.request.oauth.toast.deviceCancelled': 'OAuth : autorisation d’appareil annulée',
  'workbench.editors.request.oauth.toast.codeCopied': 'Code copié',
  'workbench.editors.request.oauth.issuerUrl': 'URL de l’émetteur',
  'workbench.editors.request.oauth.issuerUrlPlaceholder':
    'https://accounts.example.com — ou l’URL de métadonnées /.well-known/…',
  'workbench.editors.request.oauth.discover': 'Découvrir',
  'workbench.editors.request.oauth.toast.discovered': 'OAuth : points de terminaison découverts',
  'workbench.editors.request.oauth.toast.discoveryFailed': 'Échec de la découverte : {error}',
  'workbench.editors.request.oauth.discoveryTitle': 'Découvert depuis {url}',
  'workbench.editors.request.oauth.discoveryFilled': 'Rempli : {rows}',
  'workbench.editors.request.oauth.discoveryFilledNone':
    'Le document ne nomme aucun point de terminaison — rien n’a été rempli',
  'workbench.editors.request.oauth.discoveryListed': '{pick} figure dans la liste du fournisseur',
  'workbench.editors.request.oauth.discoveryUnlisted':
    '{pick} ne figure pas dans la liste — le fournisseur annonce {supported}',
  'workbench.editors.request.oauth.discoveryPickClientAuth': 'L’authentification client {value}',
  'workbench.editors.request.oauth.discoveryPickGrant': 'Le grant {value}',
  'workbench.editors.request.oauth.discoveryPickPkce': 'PKCE {value}',
  'workbench.editors.request.oauth.discoveryPickDpop': 'L’algorithme DPoP {value}',
  'workbench.editors.request.oauth.discoveryPickAssertionAlg': 'L’algorithme d’assertion {value}',
  'workbench.editors.request.oauth.discoveryAudience':
    'L’identifiant de l’émetteur est {issuer} — certains fournisseurs l’attendent comme Audience de l’assertion à la place de l’URL du jeton d’accès',
  'workbench.editors.request.oauth.discoveryScopes': 'Scopes proposés : {supported} — suggérés dans la ligne Scope',

  // ── Body tab (encoding radios + format labels stay raw) ────────────
  'workbench.editors.request.body.noBody': "Cette requête n'a pas de corps",
  'workbench.editors.request.body.modeNoneInfo':
    "La requête est envoyée sans charge utile — pas d'octets de corps ni d'en-tête Content-Type.",
  'workbench.editors.request.body.modeFormDataInfo':
    'Envoie les parties comme une seule charge utile multipart/form-data — chaque ligne est un champ texte ' +
    'ou un fichier.',
  'workbench.editors.request.body.modeFormDataDescription':
    "Le Content-Type avec délimiteur est généré au moment de l'envoi ; un Content-Type multipart défini à " +
    'la main est remplacé pour que le délimiteur corresponde toujours à la charge utile.',
  'workbench.editors.request.body.modeFormUrlencodedInfo':
    'Envoie les champs comme des paires clé=valeur encodées en pourcent avec un Content-Type ' +
    "application/x-www-form-urlencoded. Les lignes désactivées restent dans l'éditeur mais n'atteignent " +
    'jamais le réseau.',
  'workbench.editors.request.body.modeRawInfo':
    "Envoie le contenu de l'éditeur tel quel — les octets sur le réseau sont exactement ce que vous avez " + 'saisi.',
  'workbench.editors.request.body.modeRawDescription':
    'Le sélecteur de format pilote la coloration syntaxique et le Content-Type par défaut ' +
    '(application/json, application/xml, text/plain, text/javascript, text/html) ; un Content-Type défini ' +
    "dans l'onglet Headers l'emporte.",
  'workbench.editors.request.body.modeGraphqlInfo':
    'Envoie la requête et les variables comme une seule charge utile application/json — ' +
    '{ query, variables } — selon le transport HTTP GraphQL.',
  'workbench.editors.request.body.modeGraphqlDescription':
    'Les variables doivent être du JSON valide ; un panneau de variables non analysable est omis du corps ' +
    'envoyé et la requête part seule.',
  'workbench.editors.request.body.format': 'Formater',
  'workbench.editors.request.body.formatAria': 'Formater le corps',
  'workbench.editors.request.body.queryTitle': 'Requête',
  'workbench.editors.request.body.queryInfoTitle': 'Requête GraphQL',
  'workbench.editors.request.body.queryInfoSummary':
    "Envoyée comme un simple POST avec un corps JSON de la forme { query, variables }. L'introspection de " +
    "schéma et l'autocomplétion de requête ne sont pas encore disponibles.",
  'workbench.editors.request.body.variablesTitle': 'Variables GraphQL',
  'workbench.editors.request.body.variablesInfoTitle': 'Variables GraphQL',
  'workbench.editors.request.body.variablesInfoSummary':
    'Définissez des variables au format JSON à référencer depuis la requête (p. ex. $id).',
  'workbench.editors.request.body.kindText': 'Texte',
  'workbench.editors.request.body.kindFile': 'Fichier',
  'workbench.editors.request.body.newFile': 'Nouveau fichier depuis la machine locale',
  'workbench.editors.request.body.uploadedFiles': 'Fichiers téléversés',
  'workbench.editors.request.body.allAttached': 'Tous les fichiers téléversés sont déjà joints',
  'workbench.editors.request.body.selectFiles': 'Sélectionnez des fichiers',
  'workbench.editors.request.body.loadingFiles': 'Chargement des fichiers…',
  'workbench.editors.request.body.addFile': '+ Ajouter un fichier',
  'workbench.editors.request.body.uploadRequired': 'Téléversement requis',
  'workbench.editors.request.body.deleteFileAria': "Supprimer {filename} de l'espace de travail",

  // ── Docs tab ───────────────────────────────────────────────────────
  'workbench.editors.request.docs.write': 'Rédiger',
  'workbench.editors.request.docs.preview': 'Aperçu',
  'workbench.editors.request.docs.infoTitle': 'Docs',
  'workbench.editors.request.docs.infoSummary':
    "Documentez cette requête — pourquoi elle existe, quand l'exécuter, la portée d'auth attendue. Markdown " +
    'pris en charge : titres, listes, tableaux, blocs de code, liens. Les références {{variable}} ' +
    "s'affichent comme des pastilles dans l'aperçu.",
  'workbench.editors.request.docs.placeholder':
    "Que fait cette requête ?\nPourquoi elle existe, quand l'exécuter, la portée d'auth attendue.",
  'workbench.editors.request.docs.empty': "Rien de documenté pour l'instant — passez à Rédiger pour ajouter des notes.",

  // ── Scripts tab (oh.* API labels + Monaco menu plane stay raw) ─────
  'workbench.editors.request.scripts.preRequest': 'Avant la requête',
  'workbench.editors.request.scripts.postResponse': 'Après la réponse',
  'workbench.editors.request.scripts.preInfoTitle': 'Script avant la requête',
  'workbench.editors.request.scripts.preInfoSummary':
    'S’exécute une fois avant le départ de la requête. Réécrivez l’URL, les en-têtes, les paramètres et ' +
    'le corps avec l’API oh.',
  'workbench.editors.request.scripts.postInfoTitle': 'Script après la réponse',
  'workbench.editors.request.scripts.postInfoSummary':
    'S’exécute une fois après l’arrivée de la réponse. Lisez le statut, les en-têtes et le corps ; les ' +
    'résultats d’assertion atterrissent dans le panneau Réponse.',
  'workbench.editors.request.scripts.apiHeading': 'API',
  'workbench.editors.request.scripts.apiSetHeader': 'ajouter ou remplacer un en-tête',
  'workbench.editors.request.scripts.apiSetQueryParam': 'ajouter ou remplacer un paramètre de requête',
  'workbench.editors.request.scripts.apiSetUrl': "réécrire l'URL cible",
  'workbench.editors.request.scripts.apiSetBody': 'remplacer le corps de la requête',
  'workbench.editors.request.scripts.apiRequire': 'charger un package de script depuis la bibliothèque de packages',
  'workbench.editors.request.scripts.apiTest': 'déclarer une assertion',
  'workbench.editors.request.scripts.runsAfter': 'Exécuté après {count} scripts :',
  'workbench.editors.request.scripts.runsAfterOne': 'Exécuté après 1 script :',
  'workbench.editors.request.scripts.prePlaceholderContainer':
    'Écrivez des scripts à exécuter avant l’envoi de chaque requête HTTP.',
  'workbench.editors.request.scripts.postPlaceholderContainer':
    'Écrivez des scripts à exécuter à la fin de chaque réponse HTTP.',
  'workbench.editors.request.scripts.prePlaceholder':
    'Utilisez JavaScript pour modifier cette requête avant son envoi.',
  'workbench.editors.request.scripts.postPlaceholder':
    'Utilisez JavaScript pour tester et lire cette réponse après son arrivée.',
  // ── Session script slots (gRPC · WebSocket · MQTT) ─────────────────
  'workbench.editors.request.scripts.grpcBeforeInvoke': 'Avant l’appel',
  'workbench.editors.request.scripts.grpcOnMessage': 'À chaque message',
  'workbench.editors.request.scripts.grpcAfterResponse': 'Après la réponse',
  'workbench.editors.request.scripts.wsBeforeConnect': 'Avant la connexion',
  'workbench.editors.request.scripts.wsBeforeSend': 'Avant l’envoi',
  'workbench.editors.request.scripts.wsOnMessage': 'À chaque message',
  'workbench.editors.request.scripts.wsAfterClose': 'Après la fermeture',
  'workbench.editors.request.scripts.mqttBeforeConnect': 'Avant la connexion',
  'workbench.editors.request.scripts.mqttBeforePublish': 'Avant la publication',
  'workbench.editors.request.scripts.mqttOnMessage': 'À chaque message',
  'workbench.editors.request.scripts.mqttAfterClose': 'Après la fermeture',
  'workbench.editors.request.scripts.grpcBeforeInvokePlaceholder':
    'Utilisez JavaScript pour modifier les métadonnées et le message avant l’appel.',
  'workbench.editors.request.scripts.grpcOnMessagePlaceholder':
    'Utilisez JavaScript pour lire chaque trame de message à son arrivée.',
  'workbench.editors.request.scripts.grpcAfterResponsePlaceholder':
    'Utilisez JavaScript pour tester et lire la réponse une fois l’appel terminé.',
  'workbench.editors.request.scripts.wsBeforeConnectPlaceholder':
    'Utilisez JavaScript pour modifier la poignée de main avant la connexion de cette session.',
  'workbench.editors.request.scripts.wsBeforeSendPlaceholder':
    'Utilisez JavaScript pour modifier ou abandonner chaque message avant son envoi.',
  'workbench.editors.request.scripts.wsOnMessagePlaceholder':
    'Utilisez JavaScript pour réagir à chaque message à son arrivée.',
  'workbench.editors.request.scripts.wsAfterClosePlaceholder':
    'Utilisez JavaScript pour tester et lire cette session après sa fermeture.',
  'workbench.editors.request.scripts.mqttBeforeConnectPlaceholder':
    'Utilisez JavaScript pour modifier le CONNECT avant la connexion de cette session.',
  'workbench.editors.request.scripts.mqttBeforePublishPlaceholder':
    'Utilisez JavaScript pour modifier ou abandonner chaque message avant sa publication.',
  'workbench.editors.request.scripts.mqttOnMessagePlaceholder':
    'Utilisez JavaScript pour réagir à chaque message à son arrivée.',
  'workbench.editors.request.scripts.mqttAfterClosePlaceholder':
    'Utilisez JavaScript pour tester et lire cette session après sa déconnexion.',
  'workbench.editors.request.scripts.grpcBeforeInvokePlaceholderContainer':
    'Écrivez des scripts à exécuter avant chaque appel gRPC.',
  'workbench.editors.request.scripts.grpcOnMessagePlaceholderContainer':
    'Écrivez des scripts à exécuter à chaque trame de message gRPC.',
  'workbench.editors.request.scripts.grpcAfterResponsePlaceholderContainer':
    'Écrivez des scripts à exécuter à la fin de chaque appel gRPC.',
  'workbench.editors.request.scripts.wsBeforeConnectPlaceholderContainer':
    'Écrivez des scripts à exécuter avant la connexion de chaque session WebSocket.',
  'workbench.editors.request.scripts.wsBeforeSendPlaceholderContainer':
    'Écrivez des scripts à exécuter avant l’envoi de chaque message WebSocket.',
  'workbench.editors.request.scripts.wsOnMessagePlaceholderContainer':
    'Écrivez des scripts à exécuter à chaque message WebSocket reçu.',
  'workbench.editors.request.scripts.wsAfterClosePlaceholderContainer':
    'Écrivez des scripts à exécuter après la fermeture de chaque session WebSocket.',
  'workbench.editors.request.scripts.mqttBeforeConnectPlaceholderContainer':
    'Écrivez des scripts à exécuter avant la connexion de chaque session MQTT.',
  'workbench.editors.request.scripts.mqttBeforePublishPlaceholderContainer':
    'Écrivez des scripts à exécuter avant la publication de chaque message MQTT.',
  'workbench.editors.request.scripts.mqttOnMessagePlaceholderContainer':
    'Écrivez des scripts à exécuter à chaque message MQTT reçu.',
  'workbench.editors.request.scripts.mqttAfterClosePlaceholderContainer':
    'Écrivez des scripts à exécuter après la déconnexion de chaque session MQTT.',
  'workbench.editors.request.scripts.grpcBeforeInvokeInfoTitle': 'Script avant l’appel',
  'workbench.editors.request.scripts.grpcBeforeInvokeInfoSummary':
    'S’exécute une fois avant l’appel. Réécrivez les métadonnées et le message de requête avec l’API oh ; oh.session porte l’état vers les hooks suivants de l’appel.',
  'workbench.editors.request.scripts.grpcOnMessageInfoTitle': 'Script à chaque message',
  'workbench.editors.request.scripts.grpcOnMessageInfoSummary':
    'S’exécute à chaque trame de message capturée par l’appel, dans les deux sens, après la capture. Lisez le message décodé ; la capture n’est jamais retardée.',
  'workbench.editors.request.scripts.grpcAfterResponseInfoTitle': 'Script après la réponse',
  'workbench.editors.request.scripts.grpcAfterResponseInfoSummary':
    'S’exécute une fois l’appel terminé. Lisez le statut, les en-têtes, les trailers et les messages ; les résultats d’assertion atterrissent dans le panneau de réponse.',
  'workbench.editors.request.scripts.wsBeforeConnectInfoTitle': 'Script avant la connexion',
  'workbench.editors.request.scripts.wsBeforeConnectInfoSummary':
    'S’exécute à chaque tentative de connexion, reconnexions comprises. Réécrivez l’URL, les en-têtes, les paramètres et les sous-protocoles avec l’API oh ; un échec est consigné et la connexion se poursuit sans changement.',
  'workbench.editors.request.scripts.wsBeforeSendInfoTitle': 'Script avant l’envoi',
  'workbench.editors.request.scripts.wsBeforeSendInfoSummary':
    'S’exécute avant chaque message que vous envoyez. Réécrivez ou abandonnez le message sortant ; les trames de heartbeat et de protocole ne passent jamais par ici.',
  'workbench.editors.request.scripts.wsOnMessageInfoTitle': 'Script à chaque message',
  'workbench.editors.request.scripts.wsOnMessageInfoSummary':
    'S’exécute à chaque message reçu, après la capture. Réagissez : répondez avec oh.send, gardez un état dans oh.session, déclarez des assertions.',
  'workbench.editors.request.scripts.wsAfterCloseInfoTitle': 'Script après la fermeture',
  'workbench.editors.request.scripts.wsAfterCloseInfoSummary':
    'S’exécute une fois la session terminée, si elle s’est ouverte. Lisez l’enregistrement de fermeture et les compteurs de la session ; les résultats d’assertion atterrissent dans le panneau de session.',
  'workbench.editors.request.scripts.mqttBeforeConnectInfoTitle': 'Script avant la connexion',
  'workbench.editors.request.scripts.mqttBeforeConnectInfoSummary':
    'S’exécute à chaque tentative de connexion, reconnexions comprises. Réécrivez l’identifiant client, les identifiants, le testament et les abonnements avec l’API oh ; un échec est consigné et la connexion se poursuit sans changement.',
  'workbench.editors.request.scripts.mqttBeforePublishInfoTitle': 'Script avant la publication',
  'workbench.editors.request.scripts.mqttBeforePublishInfoSummary':
    'S’exécute avant chaque message que vous publiez. Réécrivez le sujet, la charge utile, la QoS, le drapeau retain et les propriétés, ou abandonnez la publication.',
  'workbench.editors.request.scripts.mqttOnMessageInfoTitle': 'Script à chaque message',
  'workbench.editors.request.scripts.mqttOnMessageInfoSummary':
    'S’exécute à chaque message reçu, après la capture. Réagissez : répondez avec oh.publish, gardez un état dans oh.session, déclarez des assertions.',
  'workbench.editors.request.scripts.mqttAfterCloseInfoTitle': 'Script après la fermeture',
  'workbench.editors.request.scripts.mqttAfterCloseInfoSummary':
    'S’exécute une fois la session terminée, si elle s’est ouverte. Lisez l’enregistrement de fin, le CONNACK et les compteurs de la session ; les résultats d’assertion atterrissent dans le panneau de session.',

  // ── Settings tab — wired knobs ─────────────────────────────────────
  'workbench.editors.request.settings.followRedirects': 'Suivre automatiquement les redirections',
  'workbench.editors.request.settings.followRedirectsInfo':
    'Suivre les réponses HTTP 3xx vers leur cible. Désactivez pour vous arrêter à la redirection elle-même — ' +
    'la réponse apparaît comme une redirection opaque sans en-têtes ni corps, utile pour confirmer ' +
    "qu'une redirection a bien lieu.",
  'workbench.editors.request.settings.maxRedirects': 'Redirections maximum',
  'workbench.editors.request.settings.maxRedirectsInfo':
    "Le nombre de redirections qu'un envoi peut suivre avant d'échouer avec une erreur nommant la limite. " +
    'Laissez vide pour le défaut de 20. Mettez 0 pour échouer à la moindre redirection.',
  'workbench.editors.request.settings.followOriginalMethod': "Suivre la méthode HTTP d'origine",
  'workbench.editors.request.settings.followOriginalMethodInfo':
    "Conserver la méthode et le corps d'origine quand une redirection 301, 302 ou 303 ferait normalement " +
    'basculer la requête en GET. Les redirections 307 et 308 conservent toujours la méthode, quoi ' +
    "qu'il arrive.",
  'workbench.editors.request.settings.followAuthHeader': "Suivre l'en-tête Authorization",
  'workbench.editors.request.settings.followAuthHeaderInfo':
    "Conserver l'en-tête Authorization quand une redirection passe à une autre origine. Normalement il est " +
    "abandonné lors d'un saut inter-origines pour que les identifiants ne voyagent jamais vers un hôte que " +
    'la requête ne visait pas.',
  'workbench.editors.request.settings.followAuthHeaderWarning':
    "Les identifiants voyagent vers l'hôte, quel qu'il soit, où atterrit la chaîne de redirections. Une " +
    'réponse dont la chaîne a réellement traversé les origines est marquée.',
  'workbench.editors.request.settings.sendBrowserCookies': 'Envoyer les cookies du navigateur',
  'workbench.editors.request.settings.sendBrowserCookiesInfo':
    'Joindre à cette requête les cookies existants du navigateur pour le site cible. Désactivé est le défaut ' +
    'sûr : la requête est envoyée sans cookies, les résultats ne dépendent donc pas de votre état de ' +
    'connexion dans le navigateur.',
  'workbench.editors.request.settings.sslVerification': 'Vérification du certificat SSL',
  'workbench.editors.request.settings.sslVerificationSummary':
    "Vérifier le certificat TLS du serveur contre le magasin d'AC de confiance du runtime — activé par défaut.",
  'workbench.editors.request.settings.sslVerificationDescription':
    'Un hôte au certificat auto-signé, expiré ou autrement non fiable échoue avec une erreur de certificat ' +
    "TLS — désactivez la vérification pour l'atteindre quand même, p. ex. un serveur de développement au " +
    'certificat auto-signé.',
  'workbench.editors.request.settings.sslVerificationWarning':
    "Les envois sautent la vérification d'identité du serveur — tout certificat est accepté, y compris " +
    'auto-signés et expirés.',
  'workbench.editors.request.settings.tlsMin': 'Version TLS minimum',
  'workbench.editors.request.settings.tlsMinSummary':
    "La version de protocole TLS la plus basse qu'un envoi peut négocier — vide garde le défaut du runtime, " +
    'TLS 1.2.',
  'workbench.editors.request.settings.tlsMinDescription':
    'Choisir 1.0 ou 1.1 abaisse le plancher sous le défaut pour atteindre des serveurs anciens — une réponse ' +
    'envoyée avec un plancher abaissé est marquée.',
  'workbench.editors.request.settings.tlsMinPlaceholder': '1.2 (défaut)',
  'workbench.editors.request.settings.tlsMinWarning':
    'Les envois peuvent négocier TLS sous 1.2 — des versions de protocole aux faiblesses connues. La réponse ' +
    'est marquée.',
  'workbench.editors.request.settings.tlsMax': 'Version TLS maximum',
  'workbench.editors.request.settings.tlsMaxSummary':
    "La version de protocole TLS la plus haute qu'un envoi peut négocier — vide garde le défaut du runtime, " +
    'TLS 1.3.',
  'workbench.editors.request.settings.tlsMaxDescription':
    'Abaissez-la pour vérifier comment un serveur se comporte sur un protocole plus ancien — le minimum peut ' +
    'devoir être abaissé aussi, sinon les deux ne se chevaucheront pas.',
  'workbench.editors.request.settings.tlsVersionsHeading': 'Versions',
  'workbench.editors.request.settings.tlsVersionLegacyDesc':
    'Anciennes, aux faiblesses connues — les envois sont marqués.',
  'workbench.editors.request.settings.tlsVersion12Desc': 'Le plancher par défaut.',
  'workbench.editors.request.settings.tlsVersion13Desc': 'Le plafond par défaut — la bonne pratique actuelle.',
  'workbench.editors.request.settings.tlsMaxPlaceholder': '1.3 (défaut)',
  'workbench.editors.request.settings.tlsCipherSuites': 'Suites de chiffrement TLS',
  'workbench.editors.request.settings.tlsCipherSuitesSummary':
    'Les suites de chiffrement offertes pendant le handshake TLS, en une liste séparée par des deux-points — ' +
    'vide offre les suites par défaut du runtime.',
  'workbench.editors.request.settings.tlsCipherSuitesDescription':
    'Le serveur choisit la suite parmi ce qui est offert, dans son propre ordre de préférence.',
  'workbench.editors.request.settings.tlsCipherSuitesFormatHeading': 'Format',
  'workbench.editors.request.settings.tlsCipherSuitesIanaDesc': 'Une suite TLS 1.3 par son nom IANA.',
  'workbench.editors.request.settings.tlsCipherSuitesOpensslDesc':
    'Une suite plus ancienne par son nom OpenSSL — les deux genres vont dans la même liste.',
  'workbench.editors.request.settings.tlsCipherSuitesJoinDesc': "Relie les entrées — pas d'espaces.",
  'workbench.editors.request.settings.tlsCipherSuitesPlaceholder': 'Suites par défaut du runtime',
  'workbench.editors.request.settings.tlsCipherSuitesError':
    "Noms de suites OpenSSL séparés par des deux-points uniquement — pas d'espaces.",
  'workbench.editors.request.settings.tlsCipherSuitesExample':
    'p. ex. TLS_AES_256_GCM_SHA384:ECDHE-RSA-AES128-GCM-SHA256',
  'workbench.editors.request.settings.maxRedirectsPlaceholder': '20 sauts (défaut)',
  'workbench.editors.request.settings.maxRedirectsHops': ({ count }, locale) =>
    plural(locale, Number(count), { one: '{count} saut', many: '{count} sauts', other: '{count} sauts' }),
  'workbench.editors.request.settings.responseSizeLimitPlaceholder': '2 MB (défaut)',
  'workbench.editors.request.settings.resetToDefault': 'Rétablir les valeurs par défaut',
  'workbench.editors.request.settings.group.redirects': 'Redirections',
  'workbench.editors.request.settings.group.tls': 'TLS et confiance',
  'workbench.editors.request.settings.group.connection': 'Connexion',
  'workbench.editors.request.settings.group.cookies': 'Cookies',
  'workbench.editors.request.settings.group.execution': 'Exécution et limites',
  'workbench.editors.request.settings.groupInfo.connection':
    "Comment l'envoi atteint le serveur — le protocole HTTP qu'il parle et la voie qu'il emprunte : " +
    'directe, via un proxy, vers une adresse figée ou dans un socket local.',
  'workbench.editors.request.settings.groupInfo.tls':
    "Ce que l'envoi vérifie et offre pendant le handshake TLS — la vérification du certificat, la fenêtre " +
    'de protocole, les suites de chiffrement et un certificat client.',
  'workbench.editors.request.settings.groupInfo.redirects':
    "Ce qui se passe quand le serveur répond par une redirection — si la chaîne est suivie, jusqu'où, et " +
    'ce que portent les requêtes suivantes.',
  'workbench.editors.request.settings.groupInfo.cookies':
    "Si des cookies accompagnent l'envoi — désactivé par défaut, pour que les résultats ne dépendent " +
    "jamais de l'état de connexion ambiant.",
  'workbench.editors.request.settings.groupInfo.execution':
    "Comment l'exécution elle-même est bornée — le mode des scripts, le budget de temps et le plafond de " +
    'taille de réponse.',
  'workbench.editors.request.settings.httpVersion': 'Version HTTP',
  'workbench.editors.request.settings.httpVersionSummary':
    "Comment l'envoi parle HTTP — Auto (par défaut) propose HTTP/2 aux côtés de HTTP/1.1 et le serveur choisit.",
  'workbench.editors.request.settings.httpVersionDescription':
    'Une version figée que le serveur ne parle pas échoue avec une erreur claire, jamais par un repli ' +
    'silencieux. Le popover « Réseau » de la réponse affiche toujours le protocole réellement négocié sur ' +
    'le fil.',
  'workbench.editors.request.settings.httpVersionValuesHeading': 'Valeurs',
  'workbench.editors.request.settings.httpVersionAutoDesc':
    'Propose HTTP/2 + HTTP/1.1 pendant la négociation TLS et le serveur choisit — le http:// simple reste ' +
    'en HTTP/1.1.',
  'workbench.editors.request.settings.httpVersion11Desc': 'Fige la sémantique classique HTTP/1.1.',
  'workbench.editors.request.settings.httpVersion2Desc': "Fige HTTP/2 via l'offre de la négociation.",
  'workbench.editors.request.settings.httpVersionPkDesc':
    'Parle HTTP/2 immédiatement sans négocier — la voie pour les serveurs HTTP/2 en clair.',
  'workbench.editors.request.settings.httpVersion3Desc':
    'Contacte le serveur directement en QUIC, sans repli vers TCP.',
  'workbench.editors.request.settings.exampleCaption': "Exemple d'envoi",
  'workbench.editors.request.settings.httpVersionPlaceholder': 'Auto — le serveur choisit',
  'workbench.editors.request.settings.httpVersionPriorKnowledge': 'HTTP/2 (prior knowledge)',
  'workbench.editors.request.settings.resolveToAddress': "Résoudre vers l'adresse",
  'workbench.editors.request.settings.resolveToAddressInfo':
    'Envoyer cette requête à une adresse de serveur précise au lieu de ce que répond le DNS — le nom ' +
    "d'hôte de l'URL sert toujours pour TLS et l'en-tête Host, donc avec la vérification activée le " +
    'certificat doit toujours lui correspondre. Utile pour tester un backend précis derrière un répartiteur ' +
    "de charge. L'URL garde son propre port, et une redirection vers un autre hôte atterrit aussi sur cette " +
    "adresse. Laissez vide pour résoudre via le DNS comme d'habitude.",
  'workbench.editors.request.settings.resolveToAddressPlaceholder': 'DNS du système',
  'workbench.editors.request.settings.resolveToAddressError':
    "Adresse IPv4 ou IPv6 uniquement — pas de nom d'hôte, pas de port.",
  'workbench.editors.request.settings.resolveToAddressExample': 'p. ex. 10.0.0.12 ou 2001:db8::1',
  'workbench.editors.request.settings.sni': 'Nom de serveur SNI',
  'workbench.editors.request.settings.sniInfo':
    'Nom de serveur présenté dans la négociation TLS à la place de l’hôte de l’URL — une passerelle qui sert plusieurs noms d’hôte sur une seule adresse, ou un certificat émis pour un nom que le DNS ne résout pas. Vide envoie l’hôte de l’URL.',
  'workbench.editors.request.settings.sniPlaceholder': 'Auto — l’hôte de l’URL',
  'workbench.editors.request.settings.sniExample': 'p. ex. api.openheaders.com',
  'workbench.editors.request.settings.clientCertificate': 'Certificat client (mTLS)',
  'workbench.editors.request.settings.clientCertificateInfo':
    'Présenter un certificat client pendant le handshake TLS — TLS mutuel (mTLS) — pour les API derrière des passerelles TLS ' +
    "mutuel qui authentifient l'appelant par certificat. Choisissez une entrée de certificat du vault — la " +
    "requête n'enregistre que le nom de l'entrée, et chaque appareil présente sa propre entrée de vault de " +
    'ce nom ; le certificat et la clé ne quittent jamais le vault. Laissez vide pour vous connecter sans ' +
    'certificat client.',
  'workbench.editors.request.settings.clientCertificatePlaceholder': 'Aucun certificat client',
  'workbench.editors.request.settings.clientCertificateEmpty':
    'Aucune entrée de certificat client dans le vault de cet appareil pour l’instant.',
  'workbench.editors.request.settings.vaultManageCertificates': 'Gérer les certificats dans le vault',
  'workbench.editors.request.settings.clientCertificateDangling':
    'Aucune entrée de certificat du vault nommée « {name} » sur cet appareil — les envois échoueront ' +
    "jusqu'à ce que l'entrée existe ou que ce réglage soit effacé.",
  'workbench.editors.request.settings.proxy': 'Proxy',
  'workbench.editors.request.settings.proxySummary':
    "Comment cet envoi atteint le réseau. Par défaut il hérite de l'environnement de l'appareil exécutant " +
    "— réglages de proxy système, PAC ou variables d'environnement de proxy — ainsi le proxy poussé d'une " +
    "machine d'entreprise fonctionne sans rien faire ; Direct exclut cette seule requête de tout proxy " +
    'ambiant, et URL personnalisée la fait passer par un proxy qui lui est propre.',
  'workbench.editors.request.settings.proxyDescription':
    "Les métadonnées de réponse enregistrent toujours la route réellement prise par l'envoi — quel proxy, " +
    "et si c'est la requête ou l'environnement qui a décidé. Les proxys HTTP(S) et SOCKS5 sont pris en " +
    "charge — une URL socks5:// fonctionne comme proxy personnalisé et comme réponse d'environnement ; " +
    'seule la famille SOCKS4 reçoit une erreur claire qui la nomme.',
  'workbench.editors.request.settings.proxyModesHeading': 'Modes',
  'workbench.editors.request.settings.proxyModePlaceholder': "Hériter — l'environnement décide",
  'workbench.editors.request.settings.proxyModeDirect': 'Direct — pas de proxy',
  'workbench.editors.request.settings.proxyModeCustom': 'URL personnalisée',
  'workbench.editors.request.settings.proxyModeInheritDesc':
    "L'environnement de l'appareil exécutant décide par URL — un proxy là où la machine en a un de " +
    "configuré, direct sinon. Un proxy hérité s'efface pour les envois qui épinglent HTTP/3, se connectent " +
    'à une socket locale ou résolvent vers une adresse fixe.',
  'workbench.editors.request.settings.proxyModeDirectDesc':
    "Jamais de proxy pour cette requête, quoi qu'en dise l'environnement de la machine.",
  'workbench.editors.request.settings.proxyModeCustomDesc':
    "Passe par le tunnel de l'URL de proxy propre à cette requête — synchronisée avec la requête, la même " +
    'route sur chaque appareil.',
  'workbench.editors.request.settings.proxyUrl': 'URL du proxy',
  'workbench.editors.request.settings.proxyUrlInfo':
    'Fait passer cette requête par ce proxy HTTP(S). La connexion vers la cible traverse le proxy en ' +
    'tunnel, donc un échange https reste chiffré de bout en bout et la vérification du certificat ' +
    "s'exécute toujours contre la cible. Les identifiants vont dans le réglage « Identifiants du proxy » " +
    'ci-dessous, jamais dans cette URL.',
  'workbench.editors.request.settings.proxyUrlPlaceholder': 'http://proxy.example:8080',
  'workbench.editors.request.settings.proxyUrlMissing':
    "Le mode URL personnalisée a besoin d'une URL de proxy — saisissez-en une, ou revenez à l'autre mode.",
  'workbench.editors.request.settings.proxyError':
    "URL en http://, https:// ou socks5:// avec hôte et port uniquement — pas d'identifiants dans l'URL.",
  'workbench.editors.request.settings.proxyUrlExample': 'p. ex. http://127.0.0.1:8080 ou socks5://127.0.0.1:1080',
  'workbench.editors.request.settings.proxyResolveConflict':
    "Définit aussi la résolution vers une adresse, mais un proxy résout lui-même le nom d'hôte — les envois " +
    "échoueront jusqu'à ce que l'un des deux soit effacé.",
  'workbench.editors.request.settings.proxyCredentials': 'Identifiants du proxy',
  'workbench.editors.request.settings.proxyCredentialsInfo':
    "S'authentifier auprès du proxy avec des identifiants du vault, sous la forme user:password dans une " +
    "entrée de type chaîne. La requête n'enregistre que le nom de l'entrée, et chaque appareil le résout " +
    'contre son propre vault local — les identifiants ne quittent jamais le vault et ne sont envoyés ' +
    "qu'au proxy, jamais à la cible. Laissez vide pour un proxy sans authentification.",
  'workbench.editors.request.settings.proxyCredentialsPlaceholder': 'Aucune authentification',
  'workbench.editors.request.settings.proxyCredentialsEmpty':
    'Aucune entrée de type chaîne dans le vault de cet appareil pour l’instant.',
  'workbench.editors.request.settings.vaultManageCredentials': 'Gérer les identifiants dans le vault',
  'workbench.editors.request.settings.proxyCredentialsDangling':
    'Aucune entrée de type chaîne du vault nommée « {name} » sur cet appareil — les envois échoueront ' +
    "jusqu'à ce que l'entrée existe ou que ce réglage soit effacé.",
  // ── Bloc résilience de session (WebSocket / Socket.IO / MQTT) ───────
  'workbench.editors.request.settings.autoReconnect': 'Reconnexion automatique',
  'workbench.editors.request.settings.autoReconnectInfo':
    'Rouvre la session quand une connexion ouverte tombe — socket coupé, fermeture par le serveur, délai d’inactivité écoulé — en recomposant à la période de reconnexion jusqu’à réouverture ou déconnexion manuelle. Une première connexion qui échoue ne réessaie jamais. Désactivé par défaut.',
  'workbench.editors.request.settings.reconnectPeriod': 'Période de reconnexion',
  'workbench.editors.request.settings.reconnectPeriodInfo':
    'Attente entre deux tentatives de reconnexion. Vide utilise les 5 s par défaut.',
  'workbench.editors.request.settings.reconnectPeriodPlaceholder': '5 s (défaut)',
  'workbench.editors.request.settings.reconnectMaxAttempts': 'Tentatives de reconnexion',
  'workbench.editors.request.settings.reconnectMaxAttemptsInfo':
    'Plafond de tentatives de reconnexion consécutives après une coupure — une reconnexion qui aboutit remet le compte à zéro ; un plafond épuisé termine la session en Reconnexion abandonnée. Vide réessaie jusqu’au retour du serveur ou à votre déconnexion.',
  'workbench.editors.request.settings.reconnectMaxAttemptsPlaceholder': 'Illimité (défaut)',
  'workbench.editors.request.settings.reconnectBackoff': 'Attente exponentielle',
  'workbench.editors.request.settings.reconnectBackoffInfo':
    'Double l’attente après chaque tentative échouée — la période, puis 2×, 4× … jusqu’à 60 s — avec une légère variation aléatoire pour que les clients ne se reconnectent jamais tous en même temps. Activé par défaut ; désactivé, chaque tentative attend exactement la période.',
  'workbench.editors.request.settings.idleTimeout': 'Délai d’inactivité',
  'workbench.editors.request.settings.idleTimeoutInfo':
    'Ferme la connexion comme perdue quand rien n’arrive pendant ce délai — le contrôle de vie qu’un client ne peut pas faire avec une trame ping. Avec la reconnexion automatique activée, la session recompose. Vide ne fixe aucun délai d’inactivité.',
  'workbench.editors.request.settings.idleTimeoutSocketioInfo':
    'Ferme la connexion comme perdue quand rien n’arrive pendant ce délai. Avec la reconnexion automatique activée, la session recompose. Vide suit le handshake du serveur — un ping est attendu chaque pingInterval et peut avoir pingTimeout de retard, la règle du client officiel.',
  'workbench.editors.request.settings.idleTimeoutPlaceholder': 'Désactivé (défaut)',
  'workbench.editors.request.settings.idleTimeoutSocketioPlaceholder': 'Cadence de ping du serveur (défaut)',
  'workbench.editors.request.settings.heartbeatMessage': 'Message de battement',
  'workbench.editors.request.settings.heartbeatMessageInfo':
    'Une trame texte envoyée à chaque intervalle de battement pour garder une session inactive en vie à travers répartiteurs de charge et proxys — ce que votre serveur attend. Aucun client WebSocket ne peut envoyer une trame ping de protocole, le keepalive est donc un message applicatif ; il est capturé comme toute trame envoyée. Modèles acceptés. Vide n’envoie aucun battement.',
  'workbench.editors.request.settings.heartbeatMessagePlaceholder': 'Aucun battement',
  'workbench.editors.request.settings.heartbeatMessageExample': 'p. ex. ping ou {"type":"ping"}',
  'workbench.editors.request.settings.heartbeatInterval': 'Intervalle de battement',
  'workbench.editors.request.settings.heartbeatIntervalInfo':
    'Attente entre deux messages de battement. Vide utilise les 30 s par défaut — sous la coupure d’inactivité de 60 s qu’appliquent la plupart des répartiteurs.',
  'workbench.editors.request.settings.heartbeatIntervalPlaceholder': '30 s (défaut)',
  'workbench.editors.request.settings.unixSocket': 'Socket Unix',
  'workbench.editors.request.settings.unixSocketInfo':
    'Composer ce socket local — un chemin de socket Unix absolu, ou un tube nommé Windows comme ' +
    "\\\\.\\pipe\\name — au lieu d'ouvrir une connexion TCP, p. ex. un daemon Docker ou un service de " +
    "développement local à l'écoute sur un socket. L'hôte de l'URL ne décide plus où va la connexion, mais " +
    "l'en-tête Host, le nom de serveur TLS et la vérification du certificat l'utilisent toujours, et une " +
    'redirection vers un autre hôte compose aussi ce même socket. Laissez vide pour une connexion ' +
    'TCP normale.',
  'workbench.editors.request.settings.unixSocketPlaceholder': 'Aucun socket — connexion TCP',
  'workbench.editors.request.settings.unixSocketError':
    'Chemin de socket Unix absolu (/…) ou tube nommé Windows (\\\\.\\pipe\\…) uniquement.',
  'workbench.editors.request.settings.unixSocketProxyConflict':
    'Définit aussi un proxy, mais un tunnel proxy ne peut pas composer un socket local — les envois ' +
    "échoueront jusqu'à ce que l'un des deux soit effacé.",
  'workbench.editors.request.settings.unixSocketResolveConflict':
    'Définit aussi la résolution vers une adresse, mais une composition de socket ne résout aucun nom ' +
    "d'hôte — les envois échoueront jusqu'à ce que l'un des deux soit effacé.",
  'workbench.editors.request.settings.unixSocketExample': 'p. ex. /var/run/docker.sock',
  'workbench.editors.request.settings.cookieJar': 'Utiliser la jarre à cookies',
  'workbench.editors.request.settings.cookieJarInfo':
    "Stocker les réponses Set-Cookie de cette requête dans la jarre à cookies propre à l'application et " +
    "joindre automatiquement les cookies correspondants — ainsi une requête de connexion suivie d'un appel " +
    'authentifié fonctionne sans copier les valeurs de cookies à la main. La jarre vit en mémoire par ' +
    "espace de travail, n'est utilisée que par les requêtes avec ce réglage activé, ne se synchronise " +
    "jamais et est vidée à la fermeture de l'application. Un en-tête Cookie que vous définissez vous-même " +
    "gagne toujours. Désactivé est le défaut : aucun cookie n'est joint et les réponses Set-Cookie sont " +
    'ignorées.',
  'workbench.editors.request.settings.timeout': 'Délai de la requête',
  'workbench.editors.request.settings.timeoutInfo':
    'Le temps maximum que la requête entière peut prendre — connexion, attente de la réponse et lecture du ' +
    "corps. Quand la limite expire, l'envoi est interrompu et échoue avec une erreur de délai qui la nomme. " +
    'Laissez vide pour aucune limite par requête ; seuls les délais propres à la pile réseau ' +
    "s'appliquent.",
  'workbench.editors.request.settings.timeoutPlaceholder': 'Sans limite',
  'workbench.editors.request.settings.responseSizeLimit': 'Limite de taille de réponse',
  'workbench.editors.request.settings.responseSizeLimitInfo':
    'La taille maximale de corps de réponse lue sur le réseau ; tout ce qui dépasse est coupé et la réponse ' +
    'est marquée comme tronquée. Laissez vide pour la limite par défaut de 2 048 KB (2 MB). Montez ' +
    "jusqu'à 10 240 KB (10 MB) pour des charges utiles plus grandes, ou abaissez-la pour tester l'apparence " +
    "d'une réponse tronquée.",
  'workbench.editors.request.settings.executionPlace': 'S’exécute sur',
  'workbench.editors.request.settings.executionPlaceInfo':
    'Où s’ouvre la connexion de cette requête : Automatique, ou l’un des emplacements que cet appareil connaît, tels que la liste les nomme. Conservé sur cet appareil uniquement — jamais synchronisé avec d’autres. Automatique l’exécute ici quand cet appareil le peut, sinon au seul endroit qui le peut. Le bouton d’emplacement après Enregistrer modifie le même choix.',
  'workbench.editors.request.settings.executionPlacePlaceholder': 'Automatique',

  // ── Settings tab — runtime-managed fact sheets ─────────────────────
  'workbench.editors.request.settings.maxMessageSize': 'Taille max. des messages',
  'workbench.editors.request.settings.maxMessageSizeInfo':
    'Plus grand message entrant accepté par la session. Un message dépassant la limite n’est jamais capturé : la session se ferme avec le code 1009 (Message Too Big) en nommant les deux tailles, et la reconnexion automatique ne la rouvre pas — c’est le client qui l’a demandé. Laissez vide pour aucune limite par requête ; le runtime du bureau assemble les messages jusqu’à 128 Mo, le navigateur n’impose aucune limite.',
  'workbench.editors.request.settings.maxMessageSizePlaceholder': 'Sans limite (par défaut)',
  'workbench.editors.request.settings.followRedirectsWsInfo':
    'Suit une réponse 3xx à la poignée de main et compose sa Location — la forme sous laquelle une passerelle d’authentification renvoie les upgrades. Désactivé par défaut, la règle du standard WebSocket lui-même : une poignée de main redirigée échoue en nommant la redirection. S’applique quand la session s’exécute sur l’application de bureau ou le serveur ; les navigateurs ne suivent jamais.',
  'workbench.editors.request.settings.maxRedirectsWsInfo':
    'Nombre de redirections de poignée de main qu’une connexion peut suivre avant d’échouer avec une erreur nommant la limite. Laissez vide pour la valeur par défaut de 20.',
  'workbench.editors.request.settings.managed.browserKicker': 'Géré par le navigateur',
  'workbench.editors.request.settings.managed.nodeKicker': 'Géré par le runtime',
  'workbench.editors.request.settings.managed.browserIntro':
    'Fixé par le navigateur pour chaque requête envoyée depuis une extension — affiché pour que vous ' +
    "sachiez ce qui n'est pas négociable.",
  'workbench.editors.request.settings.managed.nodeIntro':
    "Fixé par le runtime réseau de l'application pour chaque requête — affiché pour que vous sachiez ce qui " +
    "n'est pas négociable.",
  'workbench.editors.request.settings.managed.hideBrowser': 'Masquer les réglages gérés par le navigateur',
  'workbench.editors.request.settings.managed.hideNode': 'Masquer les réglages gérés par le runtime',
  'workbench.editors.request.settings.managed.countBrowser': '{count} gérés par le navigateur',
  'workbench.editors.request.settings.managed.countNode': '{count} gérés par le runtime',
  'workbench.editors.request.settings.managed.on': 'Activé',
  'workbench.editors.request.settings.managed.off': 'Désactivé',
  'workbench.editors.request.settings.managed.auto': 'Auto',
  'workbench.editors.request.settings.managed.policy': 'Politique',
  'workbench.editors.request.settings.managed.browser': 'Navigateur',
  'workbench.editors.request.settings.managed.browserStore': 'Magasin du navigateur',
  'workbench.editors.request.settings.managed.about20': '~20',
  'workbench.editors.request.settings.managed.notSent': 'Non envoyé',
  'workbench.editors.request.settings.managed.offered': 'Proposée',
  'workbench.editors.request.settings.managed.none': 'Aucune',
  'workbench.editors.request.settings.managed.never': 'Jamais',
  'workbench.editors.request.settings.managed.websocketOnly': 'WebSocket uniquement',
  'workbench.editors.request.settings.managed.http2': 'HTTP/2',
  'workbench.editors.request.settings.managed.compression': 'Compression',
  'workbench.editors.request.settings.managed.compressionWsDesc':
    'permessage-deflate est proposé à chaque poignée de main et le serveur décide si les trames sont compressées ; la ligne Connecté montre ce qui a été négocié. La proposition ne peut pas être retenue par requête.',
  'workbench.editors.request.settings.managed.compressionGrpcDesc':
    'Les messages partent non compressés et aucun grpc-encoding n’est négocié ; une trame compressée venant du serveur est affichée comme compressée, non décodée.',
  'workbench.editors.request.settings.managed.transport': 'Transport',
  'workbench.editors.request.settings.managed.transportSocketioDesc':
    'La session compose directement le transport WebSocket, sans la poignée de main HTTP long-polling par laquelle le client officiel commence avant de passer à l’upgrade.',
  'workbench.editors.request.settings.managed.httpVersionGrpcDesc':
    'gRPC circule uniquement sur HTTP/2 : les canaux TLS négocient h2 via ALPN, les canaux en clair parlent h2 avec connaissance préalable.',
  'workbench.editors.request.settings.managed.connectionReuse': 'Réutilisation de connexion',
  'workbench.editors.request.settings.managed.onePerCall': 'Une par appel',
  'workbench.editors.request.settings.managed.connectionReuseGrpcDesc':
    'Chaque appel ouvre sa propre connexion HTTP/2 et la ferme à la fin de l’appel ; rien n’est mis en pool ni maintenu entre les appels, un keepalive ne tourne donc que pendant un appel.',
  'workbench.editors.request.settings.managed.followRedirectsBrowserDesc':
    'Le navigateur ne suit jamais une poignée de main redirigée ; une réponse 3xx fait échouer la connexion. Exécutez la session sur l’application de bureau ou le serveur pour suivre les redirections.',
  'workbench.editors.request.settings.managed.httpVersion': 'Version HTTP',
  'workbench.editors.request.settings.managed.httpVersionDesc':
    "Le navigateur négocie HTTP/1.1, HTTP/2 ou HTTP/3 par connexion ; l'API fetch n'expose pas de sélecteur " +
    'de version.',
  'workbench.editors.request.settings.managed.sslVerificationDesc':
    'Les certificats sont vérifiés selon la politique du navigateur. Une requête vers un hôte au certificat ' +
    'invalide échoue ; la vérification ne peut pas être désactivée par requête.',
  'workbench.editors.request.settings.managed.followOriginalMethodDesc':
    'Sur une redirection 301/302/303, le navigateur bascule les méthodes non-GET en GET selon la spec ' +
    'fetch. 307/308 préservent toujours la méthode.',
  'workbench.editors.request.settings.managed.followAuthHeaderDesc':
    "Le navigateur retire l'en-tête Authorization quand une redirection passe à une autre origine ; ce " +
    "comportement de sécurité n'est pas contournable.",
  'workbench.editors.request.settings.managed.refererRedirect': "Retirer l'en-tête Referer à la redirection",
  'workbench.editors.request.settings.managed.refererRedirectDesc':
    'La gestion du Referer à travers les redirections suit la politique de référent du navigateur pour le ' +
    "contexte d'extension.",
  'workbench.editors.request.settings.managed.strictParser': 'Analyseur HTTP strict',
  'workbench.editors.request.settings.managed.strictParserBrowserDesc':
    "La pile réseau du navigateur rejette toujours les en-têtes de réponse malformés ; il n'existe pas de " +
    'mode tolérant.',
  'workbench.editors.request.settings.managed.strictParserNodeDesc':
    "L'analyseur HTTP du runtime rejette les en-têtes de réponse malformés ; il n'existe pas de mode tolérant.",
  'workbench.editors.request.settings.managed.encodeUrl': "Encoder l'URL automatiquement",
  'workbench.editors.request.settings.managed.encodeUrlDesc':
    "Le chemin et la chaîne de requête de l'URL sont encodés en pourcent par l'analyseur d'URL avant que la " +
    'requête parte sur le réseau. Saisissez des séquences déjà encodées pour les garder telles quelles.',
  'workbench.editors.request.settings.managed.cipherOrder': 'Ordre des suites de chiffrement du serveur',
  'workbench.editors.request.settings.managed.cipherOrderDesc':
    'La négociation de chiffrement TLS appartient au navigateur ; ni la liste des suites ni ' +
    "l'ordre ne sont configurables.",
  'workbench.editors.request.settings.managed.maxRedirectsDesc':
    "L'API fetch plafonne la chaîne de redirections à environ 20 sauts. Un plafond par requête n'est pas " +
    'implémentable : le mode de redirection manuel renvoie une réponse opaque sans en-têtes à suivre.',
  'workbench.editors.request.settings.managed.tlsVersions': 'Versions de protocole TLS/SSL',
  'workbench.editors.request.settings.managed.tlsVersionsDesc':
    'Les versions de protocole TLS activées sont fixées par le navigateur ; la sélection par requête ' +
    "n'est pas exposée.",
  'workbench.editors.request.settings.managed.referer': 'En-tête Referer',
  'workbench.editors.request.settings.managed.refererDesc':
    "Le runtime n'a pas de contexte de page, aucun Referer ne part donc sur le réseau sauf si vous en " +
    'ajoutez un vous-même comme en-tête.',
  'workbench.editors.request.settings.managed.scripts': 'Scripts pré-requête / post-réponse',
  'workbench.editors.request.settings.managed.scriptsNotRun': "Ne s'exécutent pas ici",
  'workbench.editors.request.settings.managed.scriptsNotRunDesc':
    "L'hôte qui répond aux envois de cette surface n'a pas de runtime de script, les scripts pré-requête et " +
    'post-réponse sont donc sautés et la réponse ne porte aucun résultat de script.',
  'workbench.editors.request.settings.managed.scriptsSafeHereDesc':
    "Les scripts pré-requête et post-réponse s'exécutent ici, dans le runtime sûr sandboxé de cet onglet : l'API de script oh.* uniquement — pas de système de fichiers, pas d'accès aux processus, pas de chargeur de modules. Un onglet de navigateur n'a pas de Mode développeur, et chaque exécution enregistre sur la réponse le mode sous lequel elle s'est exécutée.",
  'workbench.editors.request.settings.managed.scriptsSafeForwarded': 'Mode sûr',
  'workbench.editors.request.settings.managed.scriptsSafeForwardedDesc':
    "Les envois de cette surface s'exécutent sur le back-end connecté, qui exécute les scripts pré-requête " +
    "et post-réponse dans son runtime sûr sandboxé : l'API de script oh.* uniquement — pas de système de " +
    "fichiers, pas d'accès aux processus, pas de chargeur de modules. Les envois transférés ne " +
    "s'exécutent jamais en Mode développeur, et chaque exécution enregistre sur la réponse le mode sous " +
    "lequel elle s'est exécutée.",

  // ── Settings tab — script execution chooser (per-workspace,
  //    host-local — never syncs) ───────────────────────────────────────
  'workbench.editors.request.settings.scriptMode': 'Exécution des scripts',
  'workbench.editors.request.settings.scriptModeSummary':
    "Comment les scripts pré-requête et post-réponse de cet espace de travail s'exécutent sur cet appareil.",
  'workbench.editors.request.settings.scriptModeDescription':
    "Le choix s'applique à chaque requête de l'espace de travail, reste sur cet appareil et ne se " +
    "synchronise jamais — chaque exécution enregistre sur la réponse le mode sous lequel elle s'est exécutée.",
  'workbench.editors.request.settings.scriptModeModesHeading': 'Modes',
  'workbench.editors.request.settings.scriptModeSafe': 'Mode sûr',
  'workbench.editors.request.settings.scriptModeDeveloper': 'Mode développeur',
  'workbench.editors.request.settings.scriptModeWarning':
    'Le Mode développeur exécute les scripts de cet espace de travail avec un accès complet au système — ' +
    'système de fichiers, processus et réseau. Activez-le seulement si vous faites confiance à tous ceux ' +
    'qui peuvent modifier les scripts de cet espace de travail. Les étapes de workflow et les requêtes ' +
    "transférées par d'autres appareils continuent de s'exécuter en Mode sûr.",

  // ── Request editor — script-mode tag (tab-bar chip + chooser popover;
  //    same per-workspace host-local slot as the Settings row) ─────────
  'workbench.editors.request.settings.scriptModeTagAria': 'Exécution des scripts : {mode}',
  'workbench.editors.request.settings.scriptModeRecommended': 'Recommandé',
  'workbench.editors.request.settings.scriptModeSafeCard':
    "Les scripts s'exécutent dans le runtime de script sandboxé de l'application — l'API de script oh.* " +
    'uniquement, sans système de fichiers, sans accès aux processus et sans chargeur de modules.',
  'workbench.editors.request.settings.scriptModeDeveloperCard':
    "Les scripts s'exécutent dans un runtime Node.js complet — require, système de fichiers, processus et " +
    'accès réseau.',
  'workbench.editors.request.settings.scriptModeDeveloperTrust':
    "À n'utiliser que si vous faites confiance à tous ceux qui peuvent modifier les scripts de cet espace " +
    'de travail',
  'workbench.editors.request.settings.scriptModeScopeNote':
    "S'applique à chaque requête de cet espace de travail, sur cet appareil uniquement — le choix ne se " +
    'synchronise jamais.',

  // ── Scripts tab — trust at arrival ─────────────────────────────────
  'workbench.editors.request.arrivalTrust.title': 'Non approuvé sur cet appareil',
  'workbench.editors.request.arrivalTrust.collectionSentence':
    "Les scripts de cette collection ne s'exécutent pas et ses requêtes ne lisent aucun secret conservé sur cet appareil tant que vous ne lui faites pas confiance.",
  'workbench.editors.request.arrivalTrust.workspaceSentence':
    "Les scripts de cet espace de travail ne s'exécutent pas et ses requêtes ne lisent aucun secret conservé sur cet appareil tant que vous ne lui faites pas confiance ; ce que ses éditeurs modifient ensuite est approuvé avec lui.",
  'workbench.editors.request.arrivalTrust.developerLine':
    'Cet espace de travail exécute les scripts en Mode développeur : une fois approuvés, ils obtiennent un accès complet au système.',
  'workbench.editors.request.arrivalTrust.scriptsLabel': 'Scripts',
  'workbench.editors.request.arrivalTrust.scriptCountCollection': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} script dans cette collection, ses dossiers et ses requêtes',
      many: '{count} scripts dans cette collection, ses dossiers et ses requêtes',
      other: '{count} scripts dans cette collection, ses dossiers et ses requêtes',
    }),
  'workbench.editors.request.arrivalTrust.scriptCountWorkspace': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} script dans les collections, dossiers et requêtes de cet espace de travail',
      many: '{count} scripts dans les collections, dossiers et requêtes de cet espace de travail',
      other: '{count} scripts dans les collections, dossiers et requêtes de cet espace de travail',
    }),
  'workbench.editors.request.arrivalTrust.scriptsNone': 'Aucun',
  'workbench.editors.request.arrivalTrust.note': 'Sur cet appareil uniquement — le choix ne se synchronise jamais.',
  'workbench.editors.request.arrivalTrust.trustCollection': 'Faire confiance à cette collection',
  'workbench.editors.request.arrivalTrust.trustWorkspace': 'Faire confiance à cet espace de travail',
  'workbench.editors.request.arrivalTrust.failed': "Le choix n'a pas pu être enregistré. Réessayez.",

  // ── Response strip — what a held send went without ─────────────────
  'workbench.editors.request.arrivalTrust.leftOutTag': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: 'Non approuvé · {count} script non exécuté',
      many: 'Non approuvé · {count} scripts non exécutés',
      other: 'Non approuvé · {count} scripts non exécutés',
    }),
  'workbench.editors.request.arrivalTrust.leftOutTagBare': 'Non approuvé',
  'workbench.editors.request.arrivalTrust.titleSentBefore': 'Envoyée avant son approbation',
  'workbench.editors.request.arrivalTrust.leftOutTagSentBefore': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: 'Envoyée avant approbation · {count} script non exécuté',
      many: 'Envoyée avant approbation · {count} scripts non exécutés',
      other: 'Envoyée avant approbation · {count} scripts non exécutés',
    }),
  'workbench.editors.request.arrivalTrust.leftOutTagSentBeforeBare': 'Envoyée avant approbation',
  'workbench.editors.request.arrivalTrust.leftOutSentence':
    "Cette requête s'est exécutée sans ses scripts et sans les secrets de cet appareil : elle n'était pas approuvée sur cet appareil.",
  'workbench.editors.request.arrivalTrust.notRun': 'Non exécuté',
  'workbench.editors.request.arrivalTrust.notRead': 'Non lu',
  'workbench.editors.request.arrivalTrust.oauthToken': 'Jeton OAuth 2.0',
  'workbench.editors.request.arrivalTrust.clientCertificate': 'Certificat client',
  'workbench.editors.request.arrivalTrust.proxyCredentials': 'Identifiants du proxy',
  'workbench.editors.request.arrivalTrust.trustThenTry': 'Faites-lui confiance, puis réessayez.',
  'workbench.editors.request.arrivalTrust.trustedNow': 'Approuvé maintenant : réessayez.',
  'workbench.editors.request.arrivalTrust.sendAgain': 'Renvoyer',
  'workbench.editors.request.arrivalTrust.leftOutSentenceOpen':
    "Cette requête s'exécute sans ses scripts et sans les secrets de cet appareil : elle n'était pas approuvée sur cet appareil à son démarrage.",
  'workbench.editors.request.arrivalTrust.trustThenStart': 'Faites-lui confiance, puis relancez-la.',
  'workbench.editors.request.arrivalTrust.trustedNowStart': 'Approuvé maintenant : relancez-la.',
  'workbench.editors.request.arrivalTrust.titleStartedBefore': 'Démarrée avant son approbation',
  'workbench.editors.request.arrivalTrust.leftOutTagStartedBefore': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: 'Démarrée avant approbation · {count} script non exécuté',
      many: 'Démarrée avant approbation · {count} scripts non exécutés',
      other: 'Démarrée avant approbation · {count} scripts non exécutés',
    }),
  'workbench.editors.request.arrivalTrust.leftOutTagStartedBeforeBare': 'Démarrée avant approbation',

  // ── Settings tab — cookie jar row ──────────────────────────────────
  'workbench.editors.request.settings.jar.count': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} cookie dans la jarre de cet espace de travail',
      many: '{count} cookies dans la jarre de cet espace de travail',
      other: '{count} cookies dans la jarre de cet espace de travail',
    }),
  'workbench.editors.request.settings.jar.infoTitle': 'Contenu du Cookie jar',
  'workbench.editors.request.settings.jar.infoSummary':
    'Les cookies actuellement détenus par la jarre en mémoire de cet espace de travail — stockés par les ' +
    'envois avec jarre activée, joints aux envois avec jarre activée qui correspondent, et disparus à la ' +
    "fermeture de l'application. Les valeurs sont des identifiants de session et restent dans le runtime " +
    "réseau de l'application ; seuls le nom, la portée et l'expiration sont affichés.",
  'workbench.editors.request.settings.jar.storedHeading': 'Cookies stockés',
  'workbench.editors.request.settings.jar.clear': 'Vider',
  'workbench.editors.request.settings.jar.delete': 'Supprimer {name}',
  'workbench.editors.request.settings.jar.expires': 'expire {date}',
  'workbench.editors.request.settings.jar.session': 'session',
  'workbench.editors.request.settings.jar.httpsOnly': 'https uniquement',

  // ── Response panel shell (status/duration/size VALUES stay raw —
  //    parity vocabulary and diagnostic measurement, plan §3) ─────────
  'workbench.editors.request.response.title': 'Réponse',
  'workbench.editors.request.response.clear': 'Effacer',
  'workbench.editors.request.response.saveResponse': 'Enregistrer la réponse',
  'workbench.editors.request.response.createWorkflow': 'Créer un workflow',
  'workbench.editors.request.response.createWorkflowNew': 'Créer un nouveau workflow',
  'workbench.editors.request.response.createWorkflowAttach': 'Attacher à un workflow existant',
  'workbench.editors.request.response.createWorkflowNeedsSave':
    'Enregistrez la requête et utilisez-la dans un workflow',
  'workbench.editors.request.response.copyBody': 'Copier le corps',
  'workbench.editors.request.response.saveBodyToFile': 'Enregistrer le corps dans un fichier',
  'workbench.editors.request.response.saveBodyToFileTruncated':
    'Enregistrer le corps dans un fichier (tronqué — enregistre ce qui a été conservé)',
  'workbench.editors.request.response.clearResponse': 'Effacer la réponse',
  'workbench.editors.request.response.moreActionsAria': "Plus d'actions de réponse",
  'workbench.editors.request.response.copied': 'Copié',
  // View-tab nouns are DevTools parity vocabulary — keyed for uniform
  // lookup, glossary-protected on translator handoff (S4 precedent).
  'workbench.editors.request.response.tab.body': 'Corps',
  'workbench.editors.request.response.tab.headers': 'En-têtes ({count})',
  'workbench.editors.request.response.tab.cookies': 'Cookies ({count})',
  'workbench.editors.request.response.tab.assertions': 'Assertions',
  'workbench.editors.request.response.tab.assertionsFailed': 'Assertions ({count} en échec)',
  'workbench.editors.request.response.tab.assertionsPassed': 'Assertions ({count} réussies)',
  'workbench.editors.request.response.tab.console': 'Console ({count})',

  // ── Response meta strip (values raw; chip labels + popovers keyed) ──
  'workbench.editors.request.response.meta.kicker': 'Méta de la réponse',
  'workbench.editors.request.response.meta.timingTitle': 'Timing',
  'workbench.editors.request.response.meta.timingSummary': "Mesuré autour de l'appel fetch : {duration}.",
  'workbench.editors.request.response.meta.timingNoEntry':
    "La plateforme n'a enregistré aucune entrée resource-timing pour cette requête, aucune décomposition " +
    "par phase n'est donc disponible.",
  'workbench.editors.request.response.meta.timingTotalOnly':
    "Total réseau {duration}. Le serveur n'a pas exposé le détail des temps à cette requête inter-origines " +
    "(pas d'en-tête Timing-Allow-Origin), les phases DNS / connexion / TTFB / téléchargement sont " +
    'donc masquées.',
  // Phase-ladder labels — devtools waterfall parity vocabulary,
  // glossary-protected on translator handoff.
  'workbench.editors.request.response.meta.phase.redirect': 'Redirections',
  'workbench.editors.request.response.meta.phase.stalled': 'Blocage',
  'workbench.editors.request.response.meta.phase.dns': 'Résolution DNS',
  'workbench.editors.request.response.meta.phase.connect': 'Connexion TCP',
  'workbench.editors.request.response.meta.phase.tls': 'Handshake TLS',
  'workbench.editors.request.response.meta.phase.waiting': 'Attente (TTFB)',
  'workbench.editors.request.response.meta.phase.download': 'Téléchargement du contenu',
  'workbench.editors.request.response.meta.totalNetwork': 'Total (réseau)',
  'workbench.editors.request.response.meta.noteNodePhaseLegs':
    "DNS, connexion et TLS ne sont pas observables par envoi depuis le runtime réseau de l'application — " +
    'ils sont inclus dans Attente.',
  'workbench.editors.request.response.meta.sizeTitle': 'Taille',
  'workbench.editors.request.response.meta.sizeSummary': 'Les octets dans chaque direction de cet échange.',
  'workbench.editors.request.response.meta.responseSize': 'Taille de la réponse',
  'workbench.editors.request.response.meta.requestSize': 'Taille de la requête',
  'workbench.editors.request.response.meta.rowHeaders': 'En-têtes',
  'workbench.editors.request.response.meta.rowBody': 'Corps',
  'workbench.editors.request.response.meta.rowCompressed': 'Compressé',
  'workbench.editors.request.response.meta.rowTransferred': 'Transféré',
  'workbench.editors.request.response.meta.noteHeaderBytes':
    "Octets d'en-têtes tels que visibles — HTTP/2+ les compresse sur le réseau.",
  'workbench.editors.request.response.meta.noteRequestHeaders':
    'Les en-têtes de requête ne comptent que ce que cet envoi a défini ; le navigateur ajoute les siens ' +
    '(Host, User-Agent, …).',
  'workbench.editors.request.response.meta.noteRequestHeadersNode':
    "Les en-têtes de requête ne comptent que ce que cet envoi a défini ; l'environnement d'exécution " +
    'ajoute les siens (Host, Accept-Encoding, …).',
  'workbench.editors.request.response.meta.noteTruncatedAtCap':
    'Corps tronqué à la limite de taille de réponse de {cap} ; la taille complète est comptée.',
  'workbench.editors.request.response.meta.noteTruncated': 'Vue du corps tronquée ; la taille complète est comptée.',
  'workbench.editors.request.response.meta.noteBodyApproximate':
    'La taille du corps de requête est approximative — le boundary multipart est généré par le navigateur.',
  'workbench.editors.request.response.meta.noteWireHidden':
    "Tailles sur le réseau (compressé, transféré) masquées : le serveur n'a envoyé aucun Timing-Allow-Origin.",
  'workbench.editors.request.response.meta.networkTitle': 'Réseau',
  'workbench.editors.request.response.meta.networkSummary': 'Les faits au niveau connexion pour cet échange.',
  'workbench.editors.request.response.meta.httpVersion': 'Version HTTP',
  'workbench.editors.request.response.meta.localAddress': 'Adresse locale',
  'workbench.editors.request.response.meta.remoteAddress': 'Adresse distante',
  'workbench.editors.request.response.meta.noteVersionHiddenNode':
    "Version HTTP masquée : le protocole négocié n'était pas observable pour cet envoi (les envois via " +
    'proxy négocient dans le tunnel).',
  'workbench.editors.request.response.meta.noteVersionHiddenBrowser':
    "Version HTTP masquée : la plateforme n'a enregistré aucune entrée de temps pour cette requête.",
  'workbench.editors.request.response.meta.noteNoIp':
    "Adresse distante indisponible : la capture réseau n'a rien vu pour ce fetch.",
  'workbench.editors.request.response.meta.tlsProtocol': 'Protocole TLS',
  'workbench.editors.request.response.meta.tlsCipher': 'Nom du chiffrement',
  'workbench.editors.request.response.meta.tlsCertificate': 'CN du certificat',
  'workbench.editors.request.response.meta.tlsIssuer': 'CN de l’émetteur',
  'workbench.editors.request.response.meta.tlsValidUntil': 'Valide jusqu’au',
  'workbench.editors.request.response.meta.tlsUnverifiedVerdict': 'Certificat non vérifié ({code})',
  'workbench.editors.request.response.meta.trustPinned':
    'Certificat épinglé sur cet appareil — renvoyez pour vérifier.',
  'workbench.editors.request.response.meta.noteNoTls':
    "L'adresse locale, les détails TLS et de certificat ne sont pas exposés au code d'extension " + 'sur Chromium.',
  'workbench.editors.request.response.meta.tlsSelfSigned': 'Certificat auto-signé',
  'workbench.editors.request.response.meta.tlsUnverified': 'Certificat non vérifié',
  'workbench.editors.request.response.meta.tlsFloorLowered': 'Plancher TLS abaissé',
  'workbench.editors.request.response.meta.tlsFloorLoweredSummary':
    'Cette requête a été envoyée avec sa version TLS minimum réglée sous 1.2 dans ses Paramètres, la ' +
    'connexion était donc autorisée à négocier TLS 1.0 ou 1.1 — des versions de protocole aux faiblesses ' +
    'connues que les runtimes désactivent par défaut.',
  'workbench.editors.request.response.meta.authForwarded': 'Authorization transféré',
  'workbench.editors.request.response.meta.authForwardedSummary':
    "Une redirection a mené cette requête vers une autre origine, et ses Paramètres conservent l'en-tête " +
    'Authorization à travers les origines — les identifiants ont donc été renvoyés au nouvel hôte. ' +
    "Normalement l'en-tête est abandonné quand une redirection quitte l'origine de départ.",
  'workbench.editors.request.response.meta.authTitle': 'Autorisation',
  'workbench.editors.request.response.meta.authSummaryRequest':
    'Envoyé avec la configuration {type} propre à la requête.',
  'workbench.editors.request.response.meta.authSummaryInherited': '{type} — hérité de {source}.',
  'workbench.editors.request.response.meta.authSummaryNone':
    "Envoyé sans autorisation — rien n'est défini au-dessus de la requête.",
  'workbench.editors.request.response.meta.authDangling':
    "L'entrée choisie par la requête n'existe plus — le défaut a été appliqué à la place.",
  'workbench.editors.request.response.meta.inheritedSettingsTag': 'Paramètres hérités · {count}',
  'workbench.editors.request.response.meta.inheritedSettingsTitle': 'Paramètres hérités',
  'workbench.editors.request.response.meta.inheritedSettingsSummary':
    "Paramètres que l'exécution a pris de la collection ou du dossier au-dessus de la requête — résolus comme l'onglet Paramètres les affiche, les valeurs propres à la requête l'emportant sur la chaîne.",
  'workbench.editors.request.response.meta.inheritedSettingsHeading': 'Paramètre · source',
  'workbench.editors.request.response.meta.sentAsWrittenTag': 'Envoyé tel quel · {count}',
  'workbench.editors.request.response.meta.sentAsWrittenTitle': 'Envoyé tel quel',
  'workbench.editors.request.response.meta.sentAsWrittenSummary':
    'Rien ne les a résolus : ils sont partis exactement comme saisis, une référence sans portée ou un paramètre de chemin sans valeur. Définissez chacun là où l’indication le dit, puis renvoyez.',
  'workbench.editors.request.response.meta.sentAsWrittenHeading': 'Référence · comment la résoudre',
  'workbench.editors.request.response.meta.scriptsTag': 'Scripts · {count}',
  'workbench.editors.request.response.meta.scriptsTitle': 'Chaîne de scripts',
  'workbench.editors.request.response.meta.scriptsSummary':
    'Chaque niveau de la chaîne a été exécuté avec succès — les scripts de la collection et du dossier avant ceux de la requête elle-même, en pré-requête comme en post-réponse. Enregistré d’après ce que l’exécution a réellement fait.',
  'workbench.editors.request.response.meta.scriptsSummaryFailed':
    'Un niveau de la chaîne a échoué — les lignes ci-dessous indiquent lequel et pourquoi.',
  'workbench.editors.request.response.meta.scriptsLevelRequest': 'Requête',
  'workbench.editors.request.response.meta.scriptsDuration': '{ms} ms',
  'workbench.editors.request.response.meta.executedOnTag': 'Envoyé depuis {name}',
  'workbench.editors.request.response.meta.executedOnTitle': 'Exécuté sur le back-end connecté',
  'workbench.editors.request.response.meta.executedOnSummary':
    'Cette requête a été envoyée par « {name} » — le back-end auquel cette surface est connectée — pas ' +
    "depuis cet appareil. Le serveur cible a vu l'adresse IP et l'emplacement réseau de cette machine, les " +
    "comportements géo-dépendants ou fondés sur l'IP reflètent donc l'endroit où s'exécute le back-end. " +
    "Enregistré sur cette exécution par l'hôte qui l'a exécutée.",
  'workbench.editors.request.response.meta.cookieJar': 'Cookie jar',
  'workbench.editors.request.response.meta.cookieJarSummary':
    "Cette requête a utilisé la jarre à cookies en mémoire de l'espace de travail : les cookies stockés " +
    'correspondants ont été joints automatiquement, et les réponses Set-Cookie ont été conservées pour de ' +
    'futurs envois avec jarre activée.',
  'workbench.editors.request.response.meta.jarAttachedLabel': 'Joint à la première requête',
  'workbench.editors.request.response.meta.jarAttachedNone':
    'Rien — aucun cookie stocké ne correspondait, ou un en-tête Cookie défini sur la requête a gagné.',
  'workbench.editors.request.response.meta.jarStoredLabel': 'Stockés depuis les réponses Set-Cookie',
  'workbench.editors.request.response.meta.jarStoredNone': "Rien — aucune réponse n'a défini de cookie.",
  'workbench.editors.request.response.meta.proxyTag': 'Via proxy',
  'workbench.editors.request.response.meta.proxyTitle': 'Route du proxy',
  'workbench.editors.request.response.meta.proxySummaryRequest':
    'Cette exécution est passée par le tunnel du proxy défini dans les paramètres de la requête elle-même ' +
    "— enregistré d'après ce que l'envoi a réellement fait.",
  'workbench.editors.request.response.meta.proxySummarySystem':
    "Cette exécution est passée par le tunnel du proxy que désigne le système de l'appareil exécutant — " +
    "enregistré d'après ce que l'exécution a réellement fait, jamais une lecture en direct des réglages.",
  'workbench.editors.request.response.meta.proxyRowUrl': 'Proxy',
  'workbench.editors.request.response.meta.proxyRowSource': 'Décidé par',
  'workbench.editors.request.response.meta.proxySourceRequest': 'Paramètres de la requête',
  'workbench.editors.request.response.meta.proxySourceDevice': "Réglages de proxy de l'appareil",
  'workbench.editors.request.response.meta.proxySourceEnv': "Variables d'environnement",
  'workbench.editors.request.response.meta.proxySourceSystem': 'Réglages de proxy du système',
  'workbench.editors.request.response.meta.proxySourceManual': 'Configuration manuelle du proxy',
  'workbench.editors.request.response.meta.proxySourcePac': 'Script PAC',
  'workbench.editors.request.response.meta.proxyStandDownTag': 'Proxy contourné',
  'workbench.editors.request.response.meta.proxyStandDownTitle': "Le proxy système s'est effacé",
  'workbench.editors.request.response.meta.proxyStandDownUnixSocket':
    "Le système désigne un proxy, mais cette exécution vise un socket local qu'un tunnel proxy ne peut pas " +
    'composer — elle a continué en direct.',
  'workbench.editors.request.response.meta.proxyStandDownResolveToAddress':
    "Le système désigne un proxy, mais cette exécution fige sa propre résolution d'adresse, qu'un proxy " +
    'écraserait — elle a continué en direct.',
  'workbench.editors.request.response.meta.proxyStandDownHttpVersion3':
    'Le système désigne un proxy, mais cette exécution est figée en HTTP/3, qui compose sa propre voie ' +
    'QUIC — elle a continué en direct.',
  'workbench.editors.request.response.meta.redirects': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} redirection',
      many: '{count} redirections',
      other: '{count} redirections',
    }),
  'workbench.editors.request.response.meta.redirectsTitle': 'Chaîne de redirections',
  'workbench.editors.request.response.meta.redirectsSummary':
    'Les sauts que cette requête a suivis avant la réponse finale — chacun montre la requête envoyée et la ' +
    "redirection reçue en réponse, enregistrés au moment de l'envoi.",
  'workbench.editors.request.response.meta.redirectMethodChanged':
    'Méthode changée en {method} pour la requête suivante',
  'workbench.editors.request.response.meta.redirectAuthStripped':
    'En-tête Authorization abandonné — la requête suivante est passée à une autre origine',
  'workbench.editors.request.response.meta.redirectAuthForwarded':
    'En-tête Authorization renvoyé à travers les origines — conservé par les Paramètres de cette requête',
  'workbench.editors.request.response.meta.redirectFinal': 'Réponse finale',
  'workbench.editors.request.response.meta.streamedEnd': 'Flux terminé',
  'workbench.editors.request.response.meta.streamedStop': 'Arrêté',
  'workbench.editors.request.response.meta.streamedCap': 'Flux plafonné',
  'workbench.editors.request.response.meta.streamedTimeout': 'Délai dépassé en plein flux',
  'workbench.editors.request.response.meta.streamedError': 'Échec du flux',
  'workbench.editors.request.response.meta.streamedEndSummary':
    "Cette réponse est arrivée en flux continu jusqu'à ce que le serveur ferme le flux. Le corps ci-dessous " +
    'est la capture complète.',
  'workbench.editors.request.response.meta.streamedPartialSummary':
    "La réponse était encore en cours de diffusion quand l'échange s'est terminé, le corps ci-dessous est " +
    "donc la capture partielle jusqu'à ce point — tout ce qui est arrivé a été conservé.",
  'workbench.editors.request.response.streamReceiving': 'Réception du flux — {size}',

  // ── SSE event list (event names like `message`/`comment` are wire
  //    grammar terms and stay untranslated) ────────────────────────────
  'workbench.editors.request.response.sse.connected': 'Connecté à {url}',
  'workbench.editors.request.response.sse.closed': 'Connexion fermée',
  'workbench.editors.request.response.sse.stopped': 'Connexion arrêtée',
  'workbench.editors.request.response.sse.capped': 'Capture plafonnée — la limite de corps a été atteinte',
  'workbench.editors.request.response.sse.timedOut': 'Délai de connexion dépassé',
  'workbench.editors.request.response.sse.failed': 'Échec de la connexion',
  'workbench.editors.request.response.sse.searchEvents': 'Rechercher dans les événements',
  'workbench.editors.request.response.sse.noMatches': 'Aucun événement ne correspond.',
  'workbench.editors.request.response.sse.waiting': "En attente d'événements…",
  'workbench.editors.request.response.sse.eventCount': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} événement',
      many: '{count} événements',
      other: '{count} événements',
    }),
  'workbench.editors.request.response.sse.clearEvents': 'Effacer les événements (affichage uniquement)',
  'workbench.editors.request.response.sse.newEvents': 'Nouveaux événements',
  'workbench.editors.request.response.sse.sortOrder': 'Ordre de tri',
  'workbench.editors.request.response.sse.newestFirst': 'Plus récents en premier',
  'workbench.editors.request.response.sse.oldestFirst': 'Plus anciens en premier',
  'workbench.editors.request.response.sse.groupByName': "Grouper par nom d'événement",
  'workbench.editors.request.response.sse.rowsPerGroup': 'Lignes par groupe',
  'workbench.editors.request.response.sse.noLimit': 'Sans limite',
  'workbench.editors.request.response.sse.infoId': 'ID',
  'workbench.editors.request.response.sse.infoSize': 'Taille',
  'workbench.editors.request.response.sse.infoRetry': 'Retry',
  'workbench.editors.request.response.sse.eventInfoAria': "Détails de l'événement",
  'workbench.editors.request.response.sse.copyEvent': 'Copier l’événement',
  'workbench.editors.request.response.sse.filterAllEvents': 'Tous les événements',
  'workbench.editors.request.response.sse.filterLifecycle': 'Cycle de vie uniquement',
  'workbench.editors.request.response.sse.eventFilter': 'Filtre des événements',
  'workbench.editors.request.response.sse.eventCountFiltered': '{shown} sur {total} événements',
  'workbench.editors.request.response.sse.nameFilterAll': 'Tous les noms d’événement',
  'workbench.editors.request.response.sse.sortBy': 'Trier par',
  'workbench.editors.request.response.sse.view': 'Affichage',
  'workbench.editors.request.response.sse.viewTooltip': 'Options d’affichage',
  'workbench.editors.request.response.sse.viewGroup': 'Grouper',
  'workbench.editors.request.response.sse.clear': 'Effacer',

  // ── Response body view (filter syntax + format examples stay raw) ──
  'workbench.editors.request.response.body.truncatedNotice': "Réponse tronquée à {cap} ({size} à l'origine).",
  'workbench.editors.request.response.body.increaseLimit': 'Augmenter la limite',
  'workbench.editors.request.response.body.limitHint': 'La limite est réglable dans les paramètres Requêtes API.',
  'workbench.editors.request.response.body.viewPickerAria': 'Vue du corps',
  'workbench.editors.request.response.body.preview': 'Aperçu',
  'workbench.editors.request.response.body.wrapLines': 'Activer le retour à la ligne',
  'workbench.editors.request.response.body.unwrapLines': 'Désactiver le retour à la ligne',
  'workbench.editors.request.response.body.renderAnsi': 'Afficher les couleurs ANSI',
  'workbench.editors.request.response.body.plainAnsi': 'Afficher le texte brut',
  'workbench.editors.request.response.body.filterJsonPathTooltip': 'Filtrer le corps (JSONPath)',
  'workbench.editors.request.response.body.filterXPathTooltip': 'Filtrer le corps (XPath)',
  'workbench.editors.request.response.body.filterMetricsTooltip': 'Filtrer le corps (familles de métriques)',
  'workbench.editors.request.response.body.filterAria': 'Filtrer le corps',
  'workbench.editors.request.response.body.filterLabel': 'Filtrer',
  'workbench.editors.request.response.body.ansiLabel': 'ANSI',
  'workbench.editors.request.response.body.invalidJsonPath': 'Expression JSONPath invalide.',
  'workbench.editors.request.response.body.invalidXPath': "Expression XPath invalide, ou le document ne s'analyse pas.",
  'workbench.editors.request.response.body.invalidMetricsFilter': 'Sélecteur de métrique invalide.',
  'workbench.editors.request.response.body.noMatches': 'Aucune correspondance pour ce chemin.',
  'workbench.editors.request.response.body.showingLastMatch': 'Affichage de la dernière correspondance.',
  'workbench.editors.request.response.body.hexCapNotice': 'La vue Hex montre les premiers {shown} sur {total}.',
  'workbench.editors.spec.tab': 'Spec',
  'workbench.editors.spec.noSpecs': 'Aucune spécification {format} dans cet espace de travail pour l’instant.',
  'workbench.editors.spec.goToSpecs': 'Aller aux spécifications',
  'workbench.editors.timelineViewer.format': 'Vue du message',
  'workbench.editors.request.response.body.previewIframeTitle': 'Aperçu de la réponse',
  'workbench.editors.request.response.body.pdfPreviewIframeTitle': 'Aperçu PDF',
  'workbench.editors.request.response.body.imagePreviewAlt': 'Image de la réponse',
  'workbench.editors.request.response.body.imagePreviewFailed':
    "Les données de l'image ne se décodent pas — voir la vue Hex pour les octets bruts.",
  'workbench.editors.request.response.body.mediaPreviewAria': 'Aperçu du média',
  'workbench.editors.request.response.body.mediaPreviewFailed':
    'Les données du média ne se décodent pas — voir la vue Hex pour les octets bruts.',
  'workbench.editors.request.response.body.requestBodyOmittedNotice':
    'Corps de requête non envoyé — le navigateur ne peut pas joindre de corps aux requêtes GET ou HEAD.',
  'workbench.editors.request.response.body.duplicateJsonKeysNotice':
    'Clés JSON en double — la dernière valeur est affichée : {keys}',
  'workbench.editors.request.response.body.partialJsonNotice':
    'Corps tronqué — la vue Aperçu et le filtre ne montrent que les valeurs capturées entièrement.',
  'workbench.editors.request.response.body.schemalessDecodeNotice':
    "Décodage sans schéma (au mieux) — numéros de champs affichés ; l'imbrication et le texte sont déduits " +
    'des octets du réseau.',

  // ── Response headers view ──────────────────────────────────────────
  'workbench.editors.request.response.headers.name': 'Nom',
  'workbench.editors.request.response.headers.value': 'Valeur',
  'workbench.editors.request.response.headers.filterPlaceholder': 'Filtrer les en-têtes',
  'workbench.editors.request.response.headers.copyAll': 'Copier tous les en-têtes',
  'workbench.editors.request.response.headers.copyAria': 'Copier {name}',
  'workbench.editors.request.response.headers.copyTitle': "Copier l'en-tête",
  'workbench.editors.request.response.headers.empty': 'Aucun en-tête',
  'workbench.editors.request.response.headers.noMatch': 'Aucun en-tête ne correspond à « {query} »',
  'workbench.editors.request.response.headers.trailers': 'Trailers',

  // ── Response cookies view (Set-Cookie attribute column names stay
  //    raw wire vocabulary: Domain / Path / Expires / HttpOnly /
  //    Secure / SameSite) ─────────────────────────────────────────────
  'workbench.editors.request.response.cookies.name': 'Nom',
  'workbench.editors.request.response.cookies.value': 'Valeur',
  'workbench.editors.request.response.cookies.copyAria': 'Copier le Set-Cookie de {name}',
  'workbench.editors.request.response.cookies.copyTitle': 'Copier la ligne Set-Cookie',
  'workbench.editors.request.response.cookies.noteCredentialsInclude':
    "Cette requête s'est exécutée avec les identifiants inclus, le navigateur a donc pu stocker ces cookies " +
    '(selon les attributs propres à chaque cookie) et les enverra sur les futures requêtes avec identifiants.',
  'workbench.editors.request.response.cookies.noteCredentialsOmit':
    "Le serveur a envoyé ces cookies, mais cette requête s'est exécutée avec les identifiants omis (le " +
    "défaut), le navigateur les a donc rejetés — rien n'a été stocké.",
  'workbench.editors.request.response.cookies.noteJarOff':
    "Ces cookies n'ont pas été stockés — cette requête s'est exécutée sans la jarre à cookies (le défaut), " +
    "ou la jarre n'en a accepté aucun.",
  'workbench.editors.request.response.cookies.noteJarStored':
    "Cette requête s'est exécutée avec la jarre à cookies activée, qui a stocké {names} dans la jarre en " +
    "mémoire de l'espace de travail pour les futures requêtes avec jarre activée.",
  'workbench.editors.request.response.cookies.noteJarStoredMidChain':
    "Cette requête s'est exécutée avec la jarre à cookies activée, qui a stocké {names} dans la jarre en " +
    "mémoire de l'espace de travail pour les futures requêtes avec jarre activée. Certains ont été définis " +
    'sur des sauts de redirection intermédiaires, leurs lignes Set-Cookie ne sont donc pas listées ici — ' +
    'seuls les en-têtes de la réponse finale le sont.',

  // ── Response assertions / console views (log levels + script output
  //    stay raw; assertion durations are diagnostic timing — exempt) ──
  'workbench.editors.request.response.assertions.pass': 'RÉUSSI',
  'workbench.editors.request.response.assertions.fail': 'ÉCHEC',
  'workbench.editors.request.response.console.preRequest': 'Avant la requête',
  'workbench.editors.request.response.console.postResponse': 'Après la réponse',

  // ── Response empty / error states (executor error text stays raw) ──
  'workbench.editors.request.response.empty.sending': 'Envoi de la requête…',
  'workbench.editors.request.response.empty.prompt': 'Envoyez la requête pour voir la réponse ici.',
  'workbench.editors.request.response.error.title': "Impossible d'envoyer la requête",
  'workbench.editors.request.response.error.openInTab': 'Ouvrir dans un nouvel onglet',
  'workbench.editors.request.response.error.trust.title': 'Faire confiance au certificat présenté par {origin}',
  'workbench.editors.request.response.error.trust.probing': 'Lecture du certificat présenté par le serveur…',
  'workbench.editors.request.response.error.trust.probeFailed':
    'Impossible de lire le certificat du serveur : {message}',
  'workbench.editors.request.response.error.trust.retryProbe': 'Réessayer',
  'workbench.editors.request.response.error.trust.failure': 'Échec',
  'workbench.editors.request.response.error.trust.noAnchor':
    'Le serveur ne présente pas son certificat racine : rien ici ne peut être épinglé. Ajoutez la CA émettrice dans Réglages › Requêtes API › TLS.',
  'workbench.editors.request.response.error.trust.trustOnDevice': 'Faire confiance sur cet appareil',
  'workbench.editors.request.response.error.trust.addToWorkspace': 'Ajouter à l’espace de travail',
  'workbench.editors.request.response.error.certSteps.summary':
    'Les serveurs de développement locaux tournent généralement avec un certificat auto-signé, que vous ' +
    'devez accepter.',
  'workbench.editors.request.response.error.certSteps.step1': "Ouvrir l'URL dans un nouvel onglet",
  'workbench.editors.request.response.error.certSteps.step2': "Accepter l'avertissement de certificat",
  'workbench.editors.request.response.error.certSteps.step2DetailChromium':
    'Paramètres avancés → Continuer (dangereux)',
  'workbench.editors.request.response.error.certSteps.step2DetailFirefox': 'Avancé… → Accepter le risque et poursuivre',
  'workbench.editors.request.response.error.certSteps.step3': 'Envoyer à nouveau la requête',
  'workbench.editors.request.response.error.certSteps.glyphNewTab': 'nouvel onglet',
  'workbench.editors.request.response.error.certSteps.glyphAdvanced': 'Avancé',
  'workbench.editors.request.response.error.certSteps.glyphSend': '▶ Envoyer',
  'workbench.editors.request.response.error.certSteps.glyphProceedChromium': 'Continuer (dangereux)',
  'workbench.editors.request.response.error.certSteps.glyphProceedFirefox': 'Accepter le risque et poursuivre',
  'workbench.editors.request.scripts.apiConnect':
    'la connexion telle que composée — URL, en-têtes, paramètres, sous-protocoles, tentative',
  'workbench.editors.request.scripts.apiSetSubprotocols': 'remplacer l’offre de sous-protocoles',
  'workbench.editors.request.scripts.apiMessage': 'le message — texte, type de trame, index de capture',
  'workbench.editors.request.scripts.apiSetMessage': 'remplacer le texte sortant',
  'workbench.editors.request.scripts.apiSetEvent': 'renommer l’événement Socket.IO',
  'workbench.editors.request.scripts.apiDrop': 'abandonner le message — rien n’atteint le réseau',
  'workbench.editors.request.scripts.apiSend': 'envoyer une trame texte dans la session',
  'workbench.editors.request.scripts.apiSendBinary': 'envoyer une trame binaire (base64)',
  'workbench.editors.request.scripts.apiEmit': 'émettre un événement Socket.IO',
  'workbench.editors.request.scripts.apiClose': 'l’enregistrement de fin — code de fermeture, raison, compteurs, durée',
  'workbench.editors.request.scripts.apiSession': 'état partagé par chaque hook de cette session',
  'workbench.editors.request.scripts.apiMqttConnect':
    'le CONNECT tel que composé — client id, identifiants, testament, abonnements, propriétés utilisateur, tentative',
  'workbench.editors.request.scripts.apiSetClientId': 'remplacer le client id',
  'workbench.editors.request.scripts.apiSetUsername': "remplacer le nom d'utilisateur",
  'workbench.editors.request.scripts.apiSetPassword': 'remplacer le mot de passe',
  'workbench.editors.request.scripts.apiSetWill': "remplacer le testament (null n'en enregistre aucun)",
  'workbench.editors.request.scripts.apiAddSubscription': "abonner un filtre de sujet à l'ouverture",
  'workbench.editors.request.scripts.apiSetUserProperty': 'définir une propriété utilisateur 5.0',
  'workbench.editors.request.scripts.apiMqttMessage': 'le message — sujet, charge utile, QoS, retain, index de capture',
  'workbench.editors.request.scripts.apiSetTopic': 'recibler la publication',
  'workbench.editors.request.scripts.apiSetPayload': 'remplacer la charge utile (texte, ou octets base64)',
  'workbench.editors.request.scripts.apiSetQos': 'définir la QoS',
  'workbench.editors.request.scripts.apiSetRetain': 'définir le drapeau RETAIN',
  'workbench.editors.request.scripts.apiPublish': 'publier un message dans la session',
  'workbench.editors.request.scripts.apiMqttClose':
    'le compte rendu de fin — la fin, le CONNACK, les comptes, la durée',
  'workbench.editors.request.scripts.apiInvoke':
    'l’appel tel que composé — cible, méthode, forme d’appel, métadonnées, texte du message',
  'workbench.editors.request.scripts.apiSetMetadata': 'définir une paire de métadonnées',
  'workbench.editors.request.scripts.apiRemoveMetadata': 'retirer une paire de métadonnées',
  'workbench.editors.request.scripts.apiGrpcSetMessage': 'remplacer le texte du message (JSON)',
  'workbench.editors.request.scripts.apiGrpcMessage':
    'la trame capturée — direction, type, le message décodé, index de capture',
  'workbench.editors.request.scripts.apiGrpcResponse':
    'le compte rendu de fin — statut, métadonnées, trailers, comptes dans les deux sens, durée',
} as const satisfies Catalog;
