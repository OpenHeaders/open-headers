/**
 * Workbench settings — custom pane components — French. Mirrors
 * `catalogs/en/workbench-settings-panes.ts` key for key. Raw by
 * design: `back-end` / `daemon` / `vault` / `workflow` / `seed` /
 * `Org` (f.) as dev loanwords, networking vocabulary (loopback, LAN,
 * WAN, RFC1918, mDNS, CGNAT, ULA, APIPA, TLS, `ws://` / `wss://`),
 * IANA port constants (1024 / 49152 / 65535), IP literals and range
 * notes' technical tokens (fd00::/8, 100.64/10, Docker, Tailscale,
 * Bonjour / Avahi), `MCP` / `SSO` / `RBAC` / `CLI` / `oh` /
 * `streamable HTTP`, snippet filenames (claude_desktop_config.json),
 * the `oh-license.…` key prefix (web.ts precedent) and the {chord} /
 * {token} / {url} holes. Settings paths quote the fr shell mints
 * (`Sauvegarde et synchronisation › Synchronisation`); `Administration du daemon` copies the
 * fr/workbench-server-admin title; `palier` / `siège` / `annuaire`
 * reuse the daemon-admin + settings-defs register; `Préréglage de
 * raccourcis` and `Capturer` reuse fr/workbench-settings-defs-keyboard
 * + fr/workbench-settings mints. Token rotation rides the
 * `renouveler` / `renouvellement` family.
 */

import { formatMessage, plural } from '../../runtime';
import type { Catalog } from '../../types';

export const workbenchSettingsPanes = {
  // ── Backend pane body ──────────────────────────────────────────────
  'workbench.settings.backendPane.learnMore': 'En savoir plus',
  'workbench.settings.backendPane.rowMenuAria': 'Actions pour {label}',
  'workbench.settings.backendPane.tierZero.title.extension': 'Ce navigateur',
  'workbench.settings.backendPane.tierZero.title.desktop': 'Cet ordinateur',
  'workbench.settings.backendPane.tierZero.title.web': 'Ce serveur',
  'workbench.settings.backendPane.tierZero.copy.extension':
    'Vos espaces de travail vivent ici. Ils ne sont sauvegardés et synchronisés que par les lieux ci-dessous.',
  'workbench.settings.backendPane.tierZero.copy.desktop':
    "Vos espaces de travail vivent dans l'application de bureau sur cet ordinateur. Ils ne sont sauvegardés et " +
    'synchronisés que par les lieux ci-dessous.',
  'workbench.settings.backendPane.tierZero.copy.web':
    "Vos espaces de travail vivent sur ce serveur. Chaque navigateur et appareil qui s'y connecte travaille sur " +
    'les mêmes copies.',
  'workbench.settings.backendPane.tierZero.alwaysOn': 'Toujours actif',
  'workbench.settings.backendPane.tierZero.administer': 'Administrer…',

  // ── Backend pane: connections list ─────────────────────────────────
  'workbench.settings.backendPane.connections.title': 'Synchronisé avec',
  'workbench.settings.backendPane.connections.connectDesktop': "Connecter l'application de bureau",
  'workbench.settings.backendPane.connections.signInServer': 'Se connecter à un serveur…',
  'workbench.settings.backendPane.connections.emptyDesktopLine':
    "Synchroniser entre les navigateurs de cet ordinateur : connectez l'application de bureau.",
  'workbench.settings.backendPane.connections.emptyServerLine':
    'Synchroniser entre vos appareils ou avec une équipe : connectez-vous à un OpenHeaders Server.',
  'workbench.settings.backendPane.connections.menu.connect': 'Connecter',
  'workbench.settings.backendPane.connections.menu.disconnect': 'Déconnecter',
  'workbench.settings.backendPane.connections.menu.rename': 'Renommer',
  'workbench.settings.backendPane.connections.menu.changeAddress': "Changer d'adresse…",
  'workbench.settings.backendPane.connections.menu.remove': 'Supprimer…',
  'workbench.settings.backendPane.connections.rename.label': 'Nom de la connexion',
  'workbench.settings.backendPane.connections.place.desktopApp': 'Application de bureau sur cet ordinateur',
  'workbench.settings.backendPane.placement.section': 'Nouveaux espaces de travail',
  'workbench.settings.backendPane.placement.label': 'Où ils vont',
  'workbench.settings.backendPane.placement.description':
    'Changez-le à tout moment. Les espaces de travail existants restent où ils sont.',
  'workbench.settings.backendPane.connections.writeFailed': 'Impossible d’enregistrer la connexion',
  'workbench.settings.backendPane.connections.status.connected': 'Connecté',
  'workbench.settings.backendPane.connections.status.connecting': 'Connexion…',
  'workbench.settings.backendPane.connections.status.authRequired': 'Réappairage requis',
  'workbench.settings.backendPane.connections.status.error': 'Connexion coupée',
  'workbench.settings.backendPane.connections.status.off': 'Désactivé',
  'workbench.settings.backendPane.connections.autoConnect': 'Connexion automatique',
  'workbench.settings.backendPane.connections.orgConflict':
    "L'Org « {org} » est déjà fournie par {provider} — non jointe",
  'workbench.settings.backendPane.connections.removedBackend': 'une connexion supprimée',
  'workbench.settings.backendPane.connections.identityChanged.pending':
    "Un autre serveur répond à cette adresse — « {next} » maintenant, « {previous} » avant. Non joint tant que vous ne l'acceptez pas.",
  'workbench.settings.backendPane.connections.identityChanged.accept': 'Accepter la nouvelle identité',
  'workbench.settings.backendPane.connections.identityChanged.replaced':
    "{place} est une installation différente de la précédente — ses espaces de travail d'avant sont conservés en copies locales.",
  'workbench.settings.backendPane.connections.identityChanged.dismiss': 'Ignorer',

  // ── Backend pane: the row in progress ──────────────────────────────
  'workbench.settings.backendPane.signInRow.address.label': 'Adresse du serveur',
  'workbench.settings.backendPane.signInRow.address.placeholder': 'Adresse du serveur — oh.example.com',
  'workbench.settings.backendPane.signInRow.signIn': 'Se connecter',
  'workbench.settings.backendPane.signInRow.tryAgain': 'Réessayer',
  'workbench.settings.backendPane.signInRow.connectAgain': 'Reconnecter',
  'workbench.settings.backendPane.signInRow.pair': 'Appairer',
  'workbench.settings.backendPane.signInRow.openPlace': 'Ouvrir {place}',
  'workbench.settings.backendPane.signInRow.check.hint':
    "L'adresse que votre administrateur vous a donnée : un nom, nom:port ou le lien vers la page du serveur.",
  'workbench.settings.backendPane.signInRow.check.invalid.title': 'Cela ne se lit pas comme une adresse.',
  'workbench.settings.backendPane.signInRow.check.invalid.detail':
    'Un nom, nom:port ou le lien vers la page du serveur.',
  'workbench.settings.backendPane.signInRow.check.looking': "Recherche d'un serveur sur {host}…",
  'workbench.settings.backendPane.signInRow.check.lookingQueued': "La connexion s'ouvre dès qu'il répond.",
  'workbench.settings.backendPane.signInRow.check.server': 'OpenHeaders Server',
  'workbench.settings.backendPane.signInRow.check.method.password':
    'Vous vous connectez sur sa page, avec votre propre compte.',
  'workbench.settings.backendPane.signInRow.check.method.sso': 'Vous vous connectez sur sa page, avec {provider}.',
  'workbench.settings.backendPane.signInRow.check.method.code':
    "Il accepte un code d'appairage ou un jeton de son administrateur.",
  'workbench.settings.backendPane.signInRow.check.insecure':
    'Non chiffré. La connexion et vos données traversent le réseau en clair.',
  'workbench.settings.backendPane.signInRow.check.connected.title': 'Déjà connecté — {place}.',
  'workbench.settings.backendPane.signInRow.check.connected.detail.extension':
    'Ce navigateur se synchronise déjà avec ce serveur.',
  'workbench.settings.backendPane.signInRow.check.connected.detail.desktop':
    'Cet ordinateur se synchronise déjà avec ce serveur.',
  'workbench.settings.backendPane.signInRow.check.showInList': "L'afficher dans la liste",
  'workbench.settings.backendPane.signInRow.check.desktopApp.title':
    "C'est l'application de bureau sur cet ordinateur.",
  'workbench.settings.backendPane.signInRow.check.desktopApp.listed': 'Elle est déjà dans la liste.',
  'workbench.settings.backendPane.signInRow.check.desktopApp.offer':
    'Elle se connecte en un clic, sans connexion à un compte.',
  'workbench.settings.backendPane.signInRow.check.other.title':
    "{host} répond, mais ce n'est pas un OpenHeaders Server.",
  'workbench.settings.backendPane.signInRow.check.other.detail': "Utilisez l'adresse de la page du serveur.",
  'workbench.settings.backendPane.signInRow.check.unclaimed.title': "Ce serveur n'a pas encore d'administrateur.",
  'workbench.settings.backendPane.signInRow.check.unclaimed.detail':
    'Créez-en un sur sa page. La vérification reprend à votre retour.',
  'workbench.settings.backendPane.signInRow.check.refused.title': "{host} répond, mais n'accepte pas ce nom.",
  'workbench.settings.backendPane.signInRow.check.refused.detail':
    'Son administrateur ajoute le nom aux hôtes autorisés du serveur. Son adresse IP fonctionne sans cela.',
  'workbench.settings.backendPane.signInRow.waiting.window': 'En attente de vous dans le navigateur…',
  'workbench.settings.backendPane.signInRow.waiting.code': 'Approuvez le code dans le navigateur…',
  'workbench.settings.backendPane.signInRow.waiting.openAgain': 'Rouvrir la page',
  'workbench.settings.backendPane.signInRow.waiting.codeLabel': 'Code de connexion',
  'workbench.settings.backendPane.signInRow.waiting.linkHint': "Le navigateur ne s'est pas ouvert ?",
  'workbench.settings.backendPane.signInRow.syncing': 'Synchronisation des espaces de travail…',
  'workbench.settings.backendPane.signInRow.syncingAs':
    'Connecté en tant que {person}. Synchronisation des espaces de travail…',
  'workbench.settings.backendPane.signInRow.credential.offer': "Vous avez un code d'appairage ou un jeton ?",
  'workbench.settings.backendPane.signInRow.credential.codeLabel': "Code d'appairage",
  'workbench.settings.backendPane.signInRow.credential.tokenLabel': 'Jeton',
  'workbench.settings.backendPane.signInRow.credential.tokenPlaceholder': 'Collez un jeton',
  'workbench.settings.backendPane.signInRow.credential.useToken': 'Utiliser plutôt un jeton',
  'workbench.settings.backendPane.signInRow.credential.useCode': "Utiliser plutôt un code d'appairage",
  'workbench.settings.backendPane.signInRow.credential.usePage': 'Se connecter plutôt sur la page du serveur',
  'workbench.settings.backendPane.signInRow.credential.codeRefused': "Ce code n'a pas été accepté.",
  'workbench.settings.backendPane.signInRow.credential.tokenRefused': "Ce jeton n'a pas été accepté.",
  'workbench.settings.backendPane.signInRow.credential.refusedDetail': 'Demandez-en un nouveau et réessayez.',
  'workbench.settings.backendPane.signInRow.landed.synced': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} espace de travail synchronisé.',
      many: '{count} espaces de travail synchronisés.',
      other: '{count} espaces de travail synchronisés.',
    }),
  'workbench.settings.backendPane.signInRow.landed.open': '{name} est ouvert.',
  'workbench.settings.backendPane.signInRow.landed.none.title':
    "Aucun espace de travail n'est encore partagé avec vous.",
  'workbench.settings.backendPane.signInRow.landed.none.detail': 'Un administrateur les accorde.',
  'workbench.settings.backendPane.signInRow.landed.signedInAs': 'Connecté en tant que {person}.',
  'workbench.settings.backendPane.signInRow.landed.signedInAgainAs': 'De nouveau connecté en tant que {person}.',
  'workbench.settings.backendPane.signInRow.landed.notYou': "Ce n'est pas vous ?",
  'workbench.settings.backendPane.signInRow.landed.dismiss': 'Ignorer',
  'workbench.settings.backendPane.signInRow.check.silent.title': "Rien n'a répondu sur {host}.",
  'workbench.settings.backendPane.signInRow.check.silent.detail':
    "Vérifiez l'adresse, et que cet appareil est sur le réseau ou le VPN du serveur.",
  'workbench.settings.backendPane.signInRow.check.throttled.title':
    '{host} refuse pour le moment les demandes de cet appareil.',
  'workbench.settings.backendPane.signInRow.check.throttled.detail': 'Réessayez plus tard.',
  'workbench.settings.backendPane.signInRow.ending.declined': 'La connexion a été refusée sur la page du serveur.',
  'workbench.settings.backendPane.signInRow.ending.closed': "La connexion ne s'est pas terminée dans le navigateur.",
  'workbench.settings.backendPane.signInRow.ending.expired': "La demande de connexion a expiré avant d'être approuvée.",
  'workbench.settings.backendPane.signInRow.ending.lost': 'Le serveur ne détient plus cette demande de connexion.',
  'workbench.settings.backendPane.signInRow.ending.tooManyPending.title': '{host} a trop de connexions en attente.',
  'workbench.settings.backendPane.signInRow.ending.tooManyPending.detail': 'Réessayez dans quelques minutes.',
  'workbench.settings.backendPane.signInRow.ending.forbidden':
    '{host} a refusé la demande de connexion de cet appareil.',
  'workbench.settings.backendPane.signInRow.ending.error': "La connexion n'a pas pu démarrer.",
  'workbench.settings.backendPane.signInRow.ending.blocked.title': 'Connecté, mais la connexion en direct est bloquée.',
  'workbench.settings.backendPane.signInRow.ending.blocked.detail':
    'Un proxy placé devant le serveur doit laisser passer les connexions WebSocket.',
  'workbench.settings.backendPane.signInRow.ending.credentialRefused': "Le serveur n'a pas accepté cette connexion.",
  'workbench.settings.backendPane.signInRow.ending.serverNewer.title.extension':
    'Ce serveur est plus récent que cette extension.',
  'workbench.settings.backendPane.signInRow.ending.serverNewer.title.desktop':
    'Ce serveur est plus récent que cette application.',
  'workbench.settings.backendPane.signInRow.ending.serverNewer.detail.extension':
    "Mettez à jour l'extension, puis connectez-vous.",
  'workbench.settings.backendPane.signInRow.ending.serverNewer.detail.desktop':
    "Mettez à jour l'application, puis connectez-vous.",
  'workbench.settings.backendPane.signInRow.ending.serverOlder.title.extension':
    'Ce serveur est plus ancien que cette extension.',
  'workbench.settings.backendPane.signInRow.ending.serverOlder.title.desktop':
    'Ce serveur est plus ancien que cette application.',
  'workbench.settings.backendPane.signInRow.ending.serverOlder.detail':
    'Son administrateur le met à jour, puis vous vous connectez.',
  'workbench.settings.backendPane.signInRow.desktop.pairing': 'Appairage…',
  'workbench.settings.backendPane.signInRow.desktop.notPaired': 'Non appairée',
  'workbench.settings.backendPane.signInRow.desktop.unanswered.title':
    "L'application de bureau n'a pas répondu, ou n'a pas pu vérifier ce navigateur.",
  'workbench.settings.backendPane.signInRow.desktop.unanswered.detail': 'Ouvrez-la sur cet ordinateur, puis réessayez.',
  'workbench.settings.backendPane.signInRow.desktop.verifiedOnly':
    "Un code d'appairage n'est pas possible ici : « Exiger un appairage vérifié » est activé.",
  'workbench.settings.backendPane.signInRow.desktop.useCode': 'Appairer plutôt avec un code',
  'workbench.settings.backendPane.signInRow.desktop.useHandOff': "Essayer plutôt l'appairage automatique",
  'workbench.settings.backendPane.signInRow.desktop.codeLabel':
    "Code d'appairage — depuis l'application de bureau : Sauvegarde et synchronisation › Vos appareils › Appairer un appareil",
  'workbench.settings.backendPane.signInRow.desktop.toast.connected': "Connecté à l'application de bureau.",
  'workbench.settings.backendPane.signInRow.repair.signInNeeded': 'Connexion requise',
  'workbench.settings.backendPane.signInRow.repair.pairingNeeded': 'Appairage requis',
  'workbench.settings.backendPane.signInRow.repair.signInAgain': 'Se reconnecter',
  'workbench.settings.backendPane.signInRow.repair.pairAgain': 'Réappairer',
  'workbench.settings.backendPane.signInRow.repair.checking': 'Vérification…',
  'workbench.settings.backendPane.signInRow.change.placeholder': 'Nouvelle adresse',
  'workbench.settings.backendPane.signInRow.change.staysConnected':
    "{place} reste connecté à son adresse actuelle jusqu'à l'enregistrement.",
  'workbench.settings.backendPane.signInRow.change.answers': '{place} répond à cette adresse.',
  'workbench.settings.backendPane.signInRow.change.current': "C'est son adresse actuelle.",
  'workbench.settings.backendPane.signInRow.change.different.title': 'Un autre serveur répond à cette adresse.',
  'workbench.settings.backendPane.signInRow.change.different.detail':
    'Connectez-vous à ce serveur en tant que connexion distincte.',
  'workbench.settings.backendPane.signInRow.change.blocked': 'La connexion en direct est bloquée à cette adresse.',
  'workbench.settings.backendPane.signInRow.change.saved': 'Connecté à la nouvelle adresse.',
  'workbench.settings.backendPane.signInRow.toast.connected': ({ place, count }, locale) =>
    plural(locale, Number(count), {
      one: `Connecté à ${String(place)}. {count} espace de travail synchronisé.`,
      many: `Connecté à ${String(place)}. {count} espaces de travail synchronisés.`,
      other: `Connecté à ${String(place)}. {count} espaces de travail synchronisés.`,
    }),
  'workbench.settings.backendPane.signInRow.toast.connectedNone':
    "Connecté à {place}. Aucun espace de travail n'est encore partagé avec vous.",
  'workbench.settings.backendPane.signInRow.toast.signedInAgain': 'De nouveau connecté à {place}.',

  // ── Backend pane: probe-gated enable ───────────────────────────────
  'workbench.settings.backendPane.enable.orgNotJoined':
    "{label} est connecté, mais son Org n'a pas été jointe — voir la ligne de connexion.",

  // ── Backend pane: remove flow ──────────────────────────────────────
  'workbench.settings.backendPane.remove.confirmTitle': 'Supprimer {label} ?',
  'workbench.settings.backendPane.remove.confirmBody':
    "Son adresse et son appairage sont oubliés. Rien n'en a encore été synchronisé.",
  'workbench.settings.backendPane.remove.aria': 'Supprimer {label}',
  'workbench.settings.backendPane.remove.removed': '{label} supprimé.',
  'workbench.settings.backendPane.remove.workspaceCount': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} espace de travail',
      many: '{count} espaces de travail',
      other: '{count} espaces de travail',
    }),
  'workbench.settings.backendPane.remove.body.prefix': 'Cette connexion fournit',
  'workbench.settings.backendPane.remove.body.suffix':
    'avec {workspaces} synchronisés sur cet appareil. Ses propres données ne sont jamais touchées — choisissez ' +
    'le sort des copies locales.',
  'workbench.settings.backendPane.remove.outcomeAria': 'Résultat de la suppression',
  'workbench.settings.backendPane.remove.recommendedBadge': 'Recommandé',
  'workbench.settings.backendPane.remove.keep.title': 'Garder les copies locales',
  'workbench.settings.backendPane.remove.keep.description':
    '{orgs} cessent de se synchroniser. Les {workspaces} restent sur cet appareil comme données locales hors ' +
    'ligne.',
  'workbench.settings.backendPane.remove.discard.title': 'Abandonner les copies locales',
  'workbench.settings.backendPane.remove.discard.description':
    "Chaque espace de travail est d'abord sauvegardé dans un fichier téléchargé, puis supprimé de cet appareil. Se " +
    'reconnecter plus tard les synchronise à nouveau.',
  'workbench.settings.backendPane.remove.discard.includeSecrets':
    'Inclure les secrets du vault dans les fichiers de sauvegarde (en clair — gardez les fichiers en sécurité)',
  'workbench.settings.backendPane.remove.removeBackend': 'Supprimer la connexion',
  'workbench.settings.backendPane.remove.backupThenRemove': 'Sauvegarder, puis supprimer',
  'workbench.settings.backendPane.remove.progress.removing': 'Suppression de la connexion…',
  'workbench.settings.backendPane.remove.progress.preparing': 'Préparation des sauvegardes…',
  'workbench.settings.backendPane.remove.progress.backingUp': 'Sauvegarde de « {name} »…',
  'workbench.settings.backendPane.remove.progress.deleting': 'Suppression de « {name} »…',
  'workbench.settings.backendPane.remove.keepDone':
    '{label} supprimé. {orgs} ont cessé de se synchroniser ; {workspaces} restent sur cet appareil.',
  'workbench.settings.backendPane.remove.discardDone':
    '{label} supprimé. {workspaces} sauvegardés et supprimés ; {orgs} déliées.',
  'workbench.settings.backendPane.remove.discardStayedTitle': ({ label, count }, locale) =>
    plural(locale, Number(count), {
      one: `${String(label)} supprimé, mais {count} espace de travail est resté`,
      many: `${String(label)} supprimé, mais {count} espaces de travail sont restés`,
      other: `${String(label)} supprimé, mais {count} espaces de travail sont restés`,
    }),
  'workbench.settings.backendPane.remove.discardStayedBody':
    'Suppression impossible : {names}. Ils restent comme données locales.',
  'workbench.settings.backendPane.remove.backupFailedTitle': 'Échec de la sauvegarde de « {name} »',
  'workbench.settings.backendPane.remove.backupFailedBody': "L'export ne s'est pas terminé. Rien n'a été supprimé.",

  // ── Backend pane: pair with a code ─────────────────────────────────
  'workbench.settings.backendPane.pair.pairWithCode': 'Appairer avec un code',
  'workbench.settings.backendPane.pair.fail.generic': "Échec de l'appairage. Réessayez.",

  // ── Backend pane: port validation hints ────────────────────────────
  // The IANA boundary numbers (1024 / 49152 / 65535) are protocol
  // constants, embedded literally rather than interpolated.
  'workbench.settings.backendPane.port.missing': 'Saisissez un port.',
  'workbench.settings.backendPane.port.notInteger': 'Le port doit être un nombre entier.',
  'workbench.settings.backendPane.port.privileged':
    'Les ports sous 1024 sont privilégiés et nécessitent des permissions élevées — choisissez 1024 ou plus.',
  'workbench.settings.backendPane.port.aboveMax': 'Le port doit être 65535 ou moins.',
  'workbench.settings.backendPane.port.ephemeral':
    "Les ports 49152–65535 sont la plage que l'OS distribue pour les connexions sortantes ; un écouteur ici " +
    'peut échouer à se lier par intermittence. Un port de 1024–49151 est plus fiable.',

  // ── Backend pane: LAN-peers confirm ────────────────────────────────
  'workbench.settings.backendPane.lan.confirmTitle': 'Autoriser les pairs LAN ?',
  'workbench.settings.backendPane.lan.confirmOk': 'Autoriser les pairs LAN',
  'workbench.settings.backendPane.lan.confirmCancel': 'Garder le loopback uniquement',
  'workbench.settings.backendPane.lan.confirmBody':
    "L'application de bureau écoutera sur chaque interface réseau locale pour que les autres appareils de votre " +
    'réseau puissent se connecter. Chaque connexion, depuis votre réseau ou depuis cet ordinateur, doit présenter ' +
    "un jeton appairé ; il n'existe aucun chemin sans jeton. Les appareils s'appairent avec le code que " +
    "l'application affiche (ou collez un jeton dans Sauvegarde et synchronisation › Synchronisation).",

  // ── Backend pane: offline fallback order ───────────────────────────
  'workbench.settings.backendPane.fallback.empty':
    "Aucun hôte ne s'est encore enrôlé. Un navigateur rejoint cette liste dès qu'il détient le seed d'un Live " +
    'Workflow exclusif dans cet espace de travail.',
  'workbench.settings.backendPane.fallback.saveFailed': "Échec de l'enregistrement du nouvel ordre",
  'workbench.settings.backendPane.fallback.removeFailed': "Échec de la suppression de l'hôte",
  'workbench.settings.backendPane.fallback.dragAria': 'Glisser pour réordonner',
  'workbench.settings.backendPane.fallback.selfTag': 'Ce navigateur',
  'workbench.settings.backendPane.fallback.pruneTitle': 'Supprimer cet hôte ?',
  'workbench.settings.backendPane.fallback.pruneBody':
    "Il se réenrôle automatiquement s'il détient encore le seed d'un workflow exclusif.",

  // ── Keymap pane body ───────────────────────────────────────────────
  'workbench.settings.keymapPane.searchPlaceholder': 'Rechercher des raccourcis',
  'workbench.settings.keymapPane.noMatches': 'Aucun raccourci ne correspond à votre recherche.',
  'workbench.settings.keymapPane.recording': 'Appuyez sur les touches…',
  'workbench.settings.keymapPane.unbound': 'Non assigné',
  'workbench.settings.keymapPane.recordTip': 'Cliquez pour capturer un nouveau raccourci',
  'workbench.settings.keymapPane.recordAria': 'Changer le raccourci de {label}',
  'workbench.settings.keymapPane.unbind': 'Retirer le raccourci',
  'workbench.settings.keymapPane.unbindAria': 'Retirer le raccourci de {label}',
  'workbench.settings.keymapPane.resetAria': 'Réinitialiser le raccourci de {label}',
  'workbench.settings.keymapPane.conflictSummary': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} raccourci a une assignation en conflit',
      many: '{count} raccourcis ont des assignations en conflit',
      other: '{count} raccourcis ont des assignations en conflit',
    }),
  'workbench.settings.keymapPane.conflictShowOnly': 'Afficher les conflits',
  'workbench.settings.keymapPane.conflictShowAll': 'Afficher tous les raccourcis',
  'workbench.settings.keymapPane.conflictBadgeAria': 'Conflit de raccourci',
  'workbench.settings.keymapPane.conflictTooltip': 'Aussi assigné à : {labels}',
  'workbench.settings.keymapPane.reservedBadgeAria': 'Raccourci réservé',
  'workbench.settings.keymapPane.reservedBrowser':
    "Le navigateur réserve ce raccourci — il peut agir dessus avant qu'il n'atteigne l'application.",
  'workbench.settings.keymapPane.reservedSystem':
    "Le système d'exploitation réserve ce raccourci — il peut agir dessus avant qu'il n'atteigne l'application.",
  'workbench.settings.keymapPane.editorKeyBadgeAria': "Touche de l'éditeur de code",
  'workbench.settings.keymapPane.editorKeyTaken':
    "Dans un éditeur de code, ce raccourci s'exécute à la place de la touche propre à l'éditeur : {action}.",
  'workbench.settings.keymapPane.editorKeyOwn':
    "Dans un éditeur de code, ce raccourci est la touche propre à l'éditeur : {action}.",
  'workbench.settings.keymapPane.editorAction.twoKeyShortcuts': 'Raccourcis à deux touches',
  'workbench.settings.keymapPane.editorAction.outdentLine': 'Désindenter la ligne',
  'workbench.settings.keymapPane.editorAction.indentLine': 'Indenter la ligne',
  'workbench.settings.keymapPane.editorAction.blockComment': 'Basculer le commentaire de bloc',
  'workbench.settings.keymapPane.menuKeyBadgeAria': 'Touche du menu',
  'workbench.settings.keymapPane.menuKeyTaken':
    "Ce raccourci s'exécute à la place de la touche propre au menu de l'application : {item}.",
  'workbench.settings.keymapPane.menuKeyOwn': "Ce raccourci est la touche propre au menu de l'application : {item}.",
  'workbench.settings.keymapPane.menuItem.closeWindow': 'Fermer la fenêtre',
  'workbench.settings.keymapPane.textViewKeyBadgeAria': "Touche de texte ou d'affichage",
  'workbench.settings.keymapPane.textViewKeyTaken': "Ce raccourci s'exécute à la place de : {item}.",
  'workbench.settings.keymapPane.textViewKeyOwn': 'Ce raccourci est la touche de : {item}.',
  'workbench.settings.keymapPane.textViewKey.cut': 'Couper',
  'workbench.settings.keymapPane.textViewKey.paste': 'Coller',
  'workbench.settings.keymapPane.textViewKey.selectAll': 'Tout sélectionner',
  'workbench.settings.keymapPane.textViewKey.undo': 'Annuler',
  'workbench.settings.keymapPane.textViewKey.redo': 'Rétablir',
  'workbench.settings.keymapPane.textViewKey.zoomIn': 'Zoom avant',
  'workbench.settings.keymapPane.textViewKey.zoomOut': 'Zoom arrière',
  'workbench.settings.keymapPane.alwaysAnswers':
    "Répond aussi dans le terminal et dans le champ de recherche d'un éditeur de code.",
  'workbench.settings.keymapPane.alwaysAnswersFindBox': "Répond aussi dans le champ de recherche d'un éditeur de code.",
  'workbench.settings.keymapPane.lookupTip': 'Trouvez les actions en appuyant sur leur raccourci',
  'workbench.settings.keymapPane.lookupAria': 'Trouver une action par raccourci',
  'workbench.settings.keymapPane.lookupEmpty': "Aucune action n'est assignée à {chord}.",
  'workbench.settings.keymapPane.conflictPrompt': '{chord} est déjà assigné à : {labels}',
  'workbench.settings.keymapPane.conflictReassign': 'Réassigner',
  'workbench.settings.keymapPane.conflictKeepBoth': 'Garder les deux',
  'workbench.settings.keymapPane.presetAria': 'Préréglage de raccourcis',
  'workbench.settings.keymapPane.presetSection': 'Raccourcis',
  'workbench.settings.keymapPane.presetRestore': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: 'Restaurer le préréglage ({count} personnalisation)',
      many: 'Restaurer le préréglage ({count} personnalisations)',
      other: 'Restaurer le préréglage ({count} personnalisations)',
    }),
  'workbench.settings.keymapPane.presetRestoreTip': 'Réinitialiser chaque raccourci personnalisé au préréglage actif.',

  // ── Daemon token ledger (shared by Backend + MCP panes) ────────────
  'workbench.settings.backendTokens.sectionTitle': 'Appareils appairés',
  'workbench.settings.backendTokens.sectionBlurb':
    "Chaque appareil qui se connecte à ce back-end s'authentifie avec un jeton d'accès. Les appareils connectés " +
    "sont mis en évidence ; renouvelez un jeton pour émettre un secret neuf et retirer l'ancien.",
  'workbench.settings.backendTokens.labelPlaceholder': "Libellé (facultatif) — p. ex. « téléphone d'alice »",
  'workbench.settings.backendTokens.bindUserPlaceholder': 'Lier à un utilisateur (facultatif)',
  'workbench.settings.backendTokens.generate': 'Générer un jeton',
  'workbench.settings.backendTokens.pairDevice': 'Appairer un appareil',
  'workbench.settings.backendTokens.explainer.intro': 'Les deux ajoutent un jeton ci-dessous.',
  'workbench.settings.backendTokens.explainer.generateText':
    "vous montre le secret à copier et coller vous-même dans l'appareil.",
  'workbench.settings.backendTokens.explainer.pairText':
    "affiche un code court que l'appareil saisit sous Sauvegarde et synchronisation › Synchronisation › Appairer avec un " +
    "code (ou ouvre un lien, en repli) — utilisez-le quand quelqu'un d'autre configure l'appareil.",
  'workbench.settings.backendTokens.empty':
    'Aucun appareil pour le moment. Générez un jeton et collez-le dans Sauvegarde et synchronisation › Synchronisation de ' +
    "l'appareil, ou appairez un appareil et faites-lui saisir le code là-bas.",
  'workbench.settings.backendTokens.mintFailed': 'Échec de la création du jeton : {message}',
  'workbench.settings.backendTokens.rotateFailed': 'Échec du renouvellement : {message}',
  'workbench.settings.backendTokens.revokeFailed': 'Échec de la révocation : {message}',
  'workbench.settings.backendTokens.revokedDevice': "Jeton révoqué. Tout appareil qui l'utilisait a été déconnecté.",
  'workbench.settings.backendTokens.revokedSession': "Session révoquée. L'utilisateur a été déconnecté.",
  'workbench.settings.backendTokens.rotate': 'Renouveler',
  'workbench.settings.backendTokens.revoke': 'Révoquer',
  'workbench.settings.backendTokens.rotateConfirmTitle': 'Renouveler ce jeton ?',
  'workbench.settings.backendTokens.rotateConfirmBody':
    "Un secret neuf est créé et l'actuel est révoqué. L'appareil doit recevoir le nouveau jeton avant de " +
    'pouvoir se reconnecter.',
  'workbench.settings.backendTokens.revokeConfirmTitle': 'Révoquer ce jeton ?',
  'workbench.settings.backendTokens.revokeConfirmBody':
    "Tout appareil qui l'utilise actuellement est déconnecté immédiatement et ne peut plus se reconnecter.",
  'workbench.settings.backendTokens.revokeSessionConfirmTitle': 'Révoquer cette session ?',
  'workbench.settings.backendTokens.revokeSessionConfirmBody':
    "L'utilisateur est déconnecté immédiatement. Il devra se reconnecter via le fournisseur d'identité.",
  'workbench.settings.backendTokens.revokedTag': 'Révoqué {when}',
  'workbench.settings.backendTokens.connectedTag': 'Connecté',
  'workbench.settings.backendTokens.expiredTag': 'Expiré',
  'workbench.settings.backendTokens.unlabeled': '(sans libellé)',
  'workbench.settings.backendTokens.unbound': '(non lié)',
  'workbench.settings.backendTokens.meta.device': 'id {id} · créé {created} · dernière utilisation {lastUsed}',
  'workbench.settings.backendTokens.meta.boundUser': 'utilisateur {user}',
  'workbench.settings.backendTokens.meta.session':
    'connecté {signedIn} · expire {expires} · vu pour la dernière fois {lastSeen} · id {id}',
  'workbench.settings.backendTokens.ssoTitle': 'Sessions SSO',
  'workbench.settings.backendTokens.ssoBlurb':
    "Chaque connexion SSO crée une session qui expire d'elle-même. Révoquez-en une pour déconnecter " +
    "l'utilisateur immédiatement — il devra se reconnecter via le fournisseur d'identité.",
  'workbench.settings.backendTokens.secretTitle': 'Copiez ce jeton maintenant',
  'workbench.settings.backendTokens.secretTitleRotated': 'Copiez le jeton renouvelé maintenant',
  'workbench.settings.backendTokens.secretBody':
    "Le back-end ne stocke qu'un hachage de cette valeur. Une fois cette boîte de dialogue fermée, le secret ne " +
    'peut pas être récupéré — si vous le perdez, révoquez le jeton et créez-en un nouveau.',
  'workbench.settings.backendTokens.secretBodyRotated':
    "Le jeton précédent est maintenant révoqué — donnez ce nouveau secret à l'appareil pour qu'il puisse se " +
    "reconnecter. Le back-end ne stocke qu'un hachage de cette valeur. Une fois cette boîte de dialogue fermée, " +
    'le secret ne peut pas être récupéré — si vous le perdez, révoquez le jeton et créez-en un nouveau.',
  'workbench.settings.backendTokens.secretSaved': "Je l'ai enregistré",

  // ── Daemon pairing modal ────────────────────────────────────────────
  'workbench.settings.backendTokens.pairModal.done': 'Terminé',
  'workbench.settings.backendTokens.pairModal.allocating': 'Allocation du code…',
  'workbench.settings.backendTokens.pairModal.startFailed': "Impossible de démarrer l'appairage",
  'workbench.settings.backendTokens.pairModal.expiredTitle': 'Appairage expiré',
  'workbench.settings.backendTokens.pairModal.expiredBody':
    "La fenêtre de 5 minutes s'est écoulée sans confirmation. Fermez cette boîte de dialogue et cliquez à " +
    'nouveau sur Appairer un appareil pour recommencer.',
  'workbench.settings.backendTokens.pairModal.pairedTitle': 'Appairé',
  'workbench.settings.backendTokens.pairModal.pairedBody':
    "L'appareil a confirmé le code. Un jeton d'accès neuf a été émis et enregistré sur cet appareil ; il " +
    "apparaît dans la liste ci-dessous. Si l'appareil ne parvient pas à se connecter, révoquez l'entrée et " +
    'appairez à nouveau.',
  'workbench.settings.backendTokens.pairModal.intro.part1': "Sur l'autre appareil, ouvrez",
  'workbench.settings.backendTokens.pairModal.intro.settingsPath': 'Sauvegarde et synchronisation › Synchronisation',
  'workbench.settings.backendTokens.pairModal.intro.part2': ', pointez son',
  'workbench.settings.backendTokens.pairModal.intro.address': 'Adresse du back-end',
  'workbench.settings.backendTokens.pairModal.intro.part3': 'vers cette application, puis cliquez sur',
  'workbench.settings.backendTokens.pairModal.intro.part4': 'et saisissez :',
  'workbench.settings.backendTokens.pairModal.codeLabel': "Code d'appairage",
  'workbench.settings.backendTokens.pairModal.expiresIn': 'expire dans {remaining}',
  'workbench.settings.backendTokens.pairModal.addressListLabel': 'Adresse du back-end pour cette application',
  'workbench.settings.backendTokens.pairModal.fallback.prefix': 'Aucune option',
  'workbench.settings.backendTokens.pairModal.fallback.suffix':
    "sur cet appareil ? Ouvrez plutôt l'un de ces liens là-bas — il sert une page qui remet un jeton à coller " +
    'à la main.',

  // ── Command-line access card (MCP pane) ────────────────────────────
  'workbench.settings.cliAccess.sectionTitle': 'Accès CLI',
  'workbench.settings.cliAccess.sectionBlurb':
    "Un clic connecte l'outil en ligne de commande oh de cette machine à l'application — un jeton d'accès " +
    'est créé et enregistré pour lui, sans copie.',
  'workbench.settings.cliAccess.statusUnconfigured': "La CLI de cette machine n'est pas encore connectée.",
  'workbench.settings.cliAccess.statusConfigured': 'CLI connectée en tant que {label}.',
  'workbench.settings.cliAccess.statusStale':
    "Le jeton CLI enregistré n'est plus valide — configurez de nouveau l'accès pour reconnecter.",
  'workbench.settings.cliAccess.statusExternal':
    "La CLI est actuellement connectée à un autre back-end ({url}). Configurer l'accès ici la pointe vers " +
    'cette application à la place.',
  'workbench.settings.cliAccess.statusMalformed': 'Le fichier de configuration de la CLI est illisible : {message}',
  'workbench.settings.cliAccess.pathNote': 'Enregistré dans {path}',
  'workbench.settings.cliAccess.setUp': "Configurer l'accès CLI",
  'workbench.settings.cliAccess.rotate': "Renouveler l'accès CLI",
  'workbench.settings.cliAccess.connectHere': 'Connecter à cette application',
  'workbench.settings.cliAccess.provisioned':
    "Accès CLI configuré — oh fonctionne désormais dans n'importe quel terminal de cette machine.",
  'workbench.settings.cliAccess.rotated': "Jeton CLI renouvelé — l'ancien jeton est révoqué.",
  'workbench.settings.cliAccess.provisionFailed': 'Échec de la configuration CLI : {message}',

  // ── MCP pane body ──────────────────────────────────────────────────
  'workbench.settings.mcpPane.connect.title': 'Connecter un client',
  'workbench.settings.mcpPane.connect.blurb':
    "Choisissez votre client, remplacez l'espace réservé du jeton par un jeton d'accès, et ajustez le chemin " +
    "de l'application si vous l'avez installée ailleurs. L'application doit être en cours d'exécution pour que " +
    'les clients se connectent.',
  'workbench.settings.mcpPane.tokensHome': "Les jetons d'accès se génèrent et se révoquent sous",
  'workbench.settings.mcpPane.aliasOff': "Cette commande a besoin de l'alias « {name} » activé dans Windows.",
  'workbench.settings.mcpPane.snippet.claudeDesktopTitle':
    'claude_desktop_config.json — à fusionner dans le fichier existant',
  'workbench.settings.mcpPane.snippet.runOnceTitle': 'À exécuter une fois dans un terminal',
  'workbench.settings.mcpPane.snippet.cliTitle':
    'À exécuter une fois dans un terminal — les lancements suivants de oh ne nécessitent aucune option',
  'workbench.settings.mcpPane.snippet.httpTitle': 'Pour les clients qui parlent directement streamable HTTP',

  // ── MCP consent (Add-ons popover dialog + TUI-gate checkbox info) ──
  'workbench.settings.mcpConsent.title': 'Activer le serveur MCP',
  'workbench.settings.mcpConsent.body':
    'Les clients agents et la TUI oh communiquent avec cette application via le serveur MCP, actuellement désactivé.',
  'workbench.settings.mcpConsent.info.title': 'Serveur MCP',
  'workbench.settings.mcpConsent.info.summary':
    'Les clients MCP joignent cette application via le point de terminaison /mcp du back-end (Model Context ' +
    "Protocol sur HTTP en flux). Le réglage mcp.enabled contrôle ce point de terminaison — tant qu'il est " +
    "désactivé, il renvoie 404. Les clients s'authentifient avec les mêmes jetons d'accès que toute autre " +
    'connexion.',
  'workbench.settings.mcpConsent.ok': 'Activer',

  // ── License pane body ──────────────────────────────────────────────
  'workbench.settings.licensePane.invalid.malformed': "Le fichier installé n'est pas une clé de licence.",
  'workbench.settings.licensePane.invalid.schema-mismatch':
    'La licence installée ne correspond à aucun schéma pris en charge par cette version.',
  'workbench.settings.licensePane.invalid.unknown-kid':
    'La licence installée est signée avec une clé à laquelle ce build ne fait pas confiance.',
  'workbench.settings.licensePane.invalid.bad-signature':
    'La licence installée a échoué à la vérification de signature — le texte a été modifié après la signature.',
  'workbench.settings.licensePane.installed': 'Licence installée',
  'workbench.settings.licensePane.removed': 'Licence supprimée — retour au palier gratuit',
  'workbench.settings.licensePane.removeFailed': 'Échec de la suppression de la licence : {message}',
  'workbench.settings.licensePane.freeTier.title': 'Palier gratuit',
  'workbench.settings.licensePane.freeTier.body':
    "Tout ce qu'Open Headers propose aujourd'hui est inclus — les {limit} premiers sièges d'un serveur " +
    'sont gratuits. Installez une clé de licence pour relever la limite de sièges.',
  'workbench.settings.licensePane.invalidAlert.title': 'La licence installée est inutilisable',
  'workbench.settings.licensePane.invalidAlert.body':
    "L'application continue sur le palier gratuit (les {limit} premiers sièges). Collez une clé " +
    'neuve ci-dessous ou contactez le support.',
  'workbench.settings.licensePane.grace.title': 'Licence expirée — période de grâce active',
  'workbench.settings.licensePane.grace.body':
    'Cette licence a expiré le {expiredOn}. Renouvelez avant le {graceEndsOn} — au-delà, la création ou la ' +
    "réactivation d'utilisateurs retombe à la limite gratuite de {limit}. Les utilisateurs existants " +
    "continuent de se connecter et aucune donnée n'est jamais affectée.",
  'workbench.settings.licensePane.expired.title': 'Licence et période de grâce terminées',
  'workbench.settings.licensePane.expired.body':
    "La création et la réactivation d'utilisateurs suivent désormais la limite gratuite de {limit} " +
    'sièges. Les utilisateurs existants continuent de se connecter, les espaces de travail ' +
    "existants continuent de fonctionner, et aucune donnée n'est jamais affectée. Installez une clé " +
    'renouvelée pour restaurer le nombre de sièges sous licence.',
  'workbench.settings.licensePane.getLicenseCta': 'Obtenir une licence',
  'workbench.settings.licensePane.renewLicenseCta': 'Renouveler la licence',
  'workbench.settings.licensePane.detailsSection': 'Licence',
  'workbench.settings.licensePane.detail.licensedTo': 'Titulaire',
  'workbench.settings.licensePane.detail.contact': 'Contact',
  'workbench.settings.licensePane.detail.paidSeats': 'Sièges payants',
  'workbench.settings.licensePane.paidSeats.ended': '{seats}, terminés avec la licence',
  'workbench.settings.licensePane.seatsSection': 'Sièges',
  'workbench.settings.licensePane.detail.admits': 'Admet',
  'workbench.settings.licensePane.detail.inUse': 'Utilisés',
  'workbench.settings.licensePane.detail.paidSeatsNeeded': 'Sièges payants nécessaires',
  'workbench.settings.licensePane.admits.withPaid': ({ count, free }, locale) =>
    plural(locale, Number(count), {
      one: `{count} siège (les ${String(free)} premiers sont gratuits)`,
      many: `{count} sièges (les ${String(free)} premiers sont gratuits)`,
      other: `{count} sièges (les ${String(free)} premiers sont gratuits)`,
    }),
  'workbench.settings.licensePane.admits.freeOnly': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} siège, gratuit',
      many: '{count} sièges, tous gratuits',
      other: '{count} sièges, tous gratuits',
    }),
  'workbench.settings.licensePane.inUse.count': '{used} sur {limit}',
  'workbench.settings.licensePane.needed.cover': ({ count, needed }, locale) =>
    plural(locale, Number(count), {
      one: `${String(needed)}, pour couvrir le {count} siège occupé`,
      many: `${String(needed)}, pour couvrir les {count} sièges occupés`,
      other: `${String(needed)}, pour couvrir les {count} sièges occupés`,
    }),
  'workbench.settings.licensePane.needed.eachMore': '1 de plus pour chaque personne ajoutée',
  'workbench.settings.licensePane.needed.each': '1 pour chaque personne ajoutée',
  'workbench.settings.licensePane.needed.none': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: 'Aucun : {count} siège est libre',
      many: 'Aucun : {count} sièges sont libres',
      other: 'Aucun : {count} sièges sont libres',
    }),
  'workbench.settings.licensePane.detail.validUntil': "Valide jusqu'au",
  'workbench.settings.licensePane.detail.licenseId': 'Id de licence',
  'workbench.settings.licensePane.tag.active': 'Active',
  'workbench.settings.licensePane.tag.offline': 'Licence hors ligne',
  'workbench.settings.licensePane.removeConfirm.title': 'Supprimer cette licence ?',
  'workbench.settings.licensePane.removeConfirm.body':
    "L'application revient au palier gratuit (les {limit} premiers sièges). Aucune donnée n'est affectée.",
  'workbench.settings.licensePane.removeConfirm.ok': 'Supprimer',
  'workbench.settings.licensePane.removeButton': 'Supprimer la licence',
  'workbench.settings.licensePane.replaceTitle': 'Remplacer la licence',
  'workbench.settings.licensePane.installTitle': 'Installer une licence',
  'workbench.settings.licensePane.pastePlaceholder': 'Collez votre clé de licence (oh-license.…)',
  'workbench.settings.licensePane.installButton': 'Installer',
  'workbench.settings.licensePane.loadFromFile': 'Charger depuis un fichier…',

  // ── System-plane proxy section (the request-engine proxy design P3) ─
  'workbench.settings.systemProxy.section': 'Proxy',
  'workbench.settings.systemProxy.previewSection': 'Aperçu de la route',
  'workbench.settings.systemProxy.introNote':
    "Local à l'appareil, jamais synchronisé — tout le suit, sauf si une requête définit son propre mode de proxy.",
  'workbench.settings.systemProxy.mode.label': 'Mode',
  'workbench.settings.systemProxy.mode.infoTitle': 'Modes de proxy',
  'workbench.settings.systemProxy.mode.infoSummary':
    'Comment cet appareil décide de la route que prend chaque requête, session WebSocket et appel gRPC.',
  'workbench.settings.systemProxy.mode.infoHeading': 'Modes',
  'workbench.settings.systemProxy.mode.system': 'Système',
  'workbench.settings.systemProxy.mode.systemDesc':
    'Suit la configuration de proxy de cette machine — réglages système, fichiers PAC et découverte ' +
    'automatique — exactement comme le navigateur. Le mode par défaut ; une machine non administrée se ' +
    'connecte simplement en direct.',
  'workbench.settings.systemProxy.system.valuesLabel': 'Valeurs système',
  'workbench.settings.systemProxy.system.sourcedNote':
    'Lues depuis cette machine ({source}) — la résolution répond toujours par URL.',
  'workbench.settings.systemProxy.system.unavailable': "La configuration système n'a pas pu être lue : {message}",
  'workbench.settings.systemProxy.mode.manual': 'Manuel',
  'workbench.settings.systemProxy.mode.manualDesc':
    "Un proxy pour tout — HTTP, HTTPS ou SOCKS5 selon le schéma de l'URL — avec identifiants du vault et liste de contournement.",
  'workbench.settings.systemProxy.mode.pac': 'PAC',
  'workbench.settings.systemProxy.mode.pacDesc':
    "Un fichier PAC par URL ou chemin local décide par URL. Le script ne s'exécute que dans la pile réseau " +
    "du navigateur, en bac à sable, jamais dans l'application.",
  'workbench.settings.systemProxy.mode.off': 'Désactivé',
  'workbench.settings.systemProxy.mode.offDesc': 'Toujours se connecter en direct, quoi que dise la machine.',
  'workbench.settings.systemProxy.manual.url': 'Proxy',
  'workbench.settings.systemProxy.manual.urlPlaceholder': 'Aucun proxy — connexion directe',
  'workbench.settings.systemProxy.manual.urlExample': 'ex. http://proxy.example:8080 ou socks5://proxy.example:1080',
  'workbench.settings.systemProxy.manual.urlError':
    'Saisissez hôte:port ou une URL de proxy http://, https:// ou socks5:// — SOCKS4 n’est pas pris en charge.',
  'workbench.settings.systemProxy.manual.credentials': 'Identifiants',
  'workbench.settings.systemProxy.manual.credentialsPlaceholder': "Pas d'authentification",
  'workbench.settings.systemProxy.manual.credentialsEmpty':
    'Aucune entrée de type chaîne dans le vault de cet appareil pour l’instant.',
  'workbench.settings.systemProxy.manual.credentialsManage': 'Gérer les identifiants dans le vault',
  'workbench.settings.systemProxy.manual.bypass': 'Liste de contournement',
  'workbench.settings.systemProxy.manual.bypassPlaceholder': 'Aucun contournement — chaque hôte passe par le proxy',
  'workbench.settings.systemProxy.manual.bypassExample': 'ex. localhost, .internal.example, 10.0.0.0/8',
  'workbench.settings.systemProxy.manual.bypassError':
    "Entrées séparées par des virgules — pas d'espaces dans une entrée, pas de schéma.",
  'workbench.settings.systemProxy.manual.supported': 'Pris en charge',
  'workbench.settings.systemProxy.pac.source': 'PAC',
  'workbench.settings.systemProxy.pac.sourcePlaceholder': 'Aucune URL PAC — connexion directe',
  'workbench.settings.systemProxy.pac.sourceExample': 'ex. https://proxy.example/proxy.pac',
  'workbench.settings.systemProxy.pac.sourceError': 'Doit être une URL PAC http:// ou https://.',
  'workbench.settings.systemProxy.pac.kindUrl': 'URL',
  'workbench.settings.systemProxy.pac.kindFile': 'Fichier',
  'workbench.settings.systemProxy.pac.filePlaceholder': 'Aucun fichier PAC — connexion directe',
  'workbench.settings.systemProxy.pac.fileExample': 'ex. /chemin/vers/proxy.pac',
  'workbench.settings.systemProxy.pac.fileError': 'Doit être un chemin de fichier absolu.',
  'workbench.settings.systemProxy.pac.browse': 'Parcourir…',
  'workbench.settings.systemProxy.saveFailed': "Le réglage n'a pas pu être enregistré : {message}",
  'workbench.settings.systemProxy.previewPlaceholder': 'Prévisualiser une URL — quelle route prendrait-elle ?',
  'workbench.settings.systemProxy.previewButton': 'Résoudre',

  // ── Proxy trust pane body (the proxy-security design §2.3 consent posture) ─
  'workbench.settings.proxyTrustPane.intro':
    "Déchiffrer le trafic HTTPS demande une autorité de certification créée sur cette machine. Rien n'est " +
    'installé tant que vous ne mettez pas en place la confiance ici, et tout ce qui est installé ici peut ' +
    'être retiré ici.',
  'workbench.settings.proxyTrustPane.refresh': 'Revérifier',
  'workbench.settings.proxyTrustPane.loadFailed': "L'état de confiance n'a pas pu être lu : {message}",
  'workbench.settings.proxyTrustPane.ca.title': 'Autorité de certification',
  'workbench.settings.proxyTrustPane.ca.none':
    "Aucune autorité de certification n'existe encore. Elle est créée sur cette machine la première fois " +
    "que vous mettez en place la confiance — elle n'est jamais livrée avec l'application et sa clé privée " +
    'ne quitte jamais cet ordinateur.',
  'workbench.settings.proxyTrustPane.ca.subject': 'Subject',
  'workbench.settings.proxyTrustPane.ca.fingerprint': 'Empreinte SHA-256',
  'workbench.settings.proxyTrustPane.ca.validity': 'Valide',
  'workbench.settings.proxyTrustPane.ca.validityRange': "De {from} jusqu'à {until}",
  'workbench.settings.proxyTrustPane.ca.deleteButton': "Supprimer l'autorité de certification",
  'workbench.settings.proxyTrustPane.ca.deleteConfirm.title': "Supprimer l'autorité de certification ?",
  'workbench.settings.proxyTrustPane.ca.deleteConfirm.body':
    'La paire de clés est supprimée de cette machine. Remettre en place la confiance crée une autorité ' + 'neuve.',
  'workbench.settings.proxyTrustPane.ca.deleteConfirm.ok': 'Supprimer',
  'workbench.settings.proxyTrustPane.ca.deleted': 'Autorité de certification supprimée',
  'workbench.settings.proxyTrustPane.ca.deleteFailed':
    "L'autorité de certification n'a pas pu être supprimée : {message}",
  'workbench.settings.proxyTrustPane.stores.title': 'Magasins de confiance',
  'workbench.settings.proxyTrustPane.stores.loginKeychain': 'Trousseau de session',
  'workbench.settings.proxyTrustPane.stores.systemKeychain': 'Trousseau système',
  'workbench.settings.proxyTrustPane.stores.firefoxProfile': 'Profil Firefox',
  'workbench.settings.proxyTrustPane.stores.firefox': 'Firefox',
  'workbench.settings.proxyTrustPane.stores.state.trusted': 'De confiance',
  'workbench.settings.proxyTrustPane.stores.state.absent': 'Non installé',
  'workbench.settings.proxyTrustPane.stores.state.untrusted': 'Présent, pas de confiance',
  'workbench.settings.proxyTrustPane.stores.state.mismatch': 'Certificat différent',
  'workbench.settings.proxyTrustPane.stores.state.unavailable': 'Illisible',
  'workbench.settings.proxyTrustPane.stores.state.covered': 'Couvert via le magasin du système',
  'workbench.settings.proxyTrustPane.stores.empty': "Aucun magasin de confiance n'est visible sur cette machine.",
  'workbench.settings.proxyTrustPane.mismatchAlert.title': 'Un magasin de confiance contient un certificat différent',
  'workbench.settings.proxyTrustPane.mismatchAlert.body':
    "Un certificat portant le nom de notre autorité est installé, mais son empreinte n'est pas l'autorité " +
    "de cette machine. Cette application ne l'a pas installé et ne l'utilise jamais — examinez le magasin " +
    'où il se trouve.',
  'workbench.settings.proxyTrustPane.recordedCount': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} installation enregistrée',
      many: '{count} installations enregistrées',
      other: '{count} installations enregistrées',
    }),
  'workbench.settings.proxyTrustPane.installButton': 'Mettre en place la confiance…',
  'workbench.settings.proxyTrustPane.wizard.title': "Installer l'autorité de certification du proxy",
  'workbench.settings.proxyTrustPane.wizard.explain.whatTitle': 'Ce qui est installé',
  'workbench.settings.proxyTrustPane.wizard.explain.whatBody':
    'Un certificat racine créé sur cette machine, unique à cette installation. Sa clé privée est chiffrée ' +
    "au repos et n'est jamais envoyée nulle part.",
  'workbench.settings.proxyTrustPane.wizard.explain.enablesTitle': 'Ce que cela permet',
  'workbench.settings.proxyTrustPane.wizard.explain.enablesBody':
    'Les magasins de confiance qui le contiennent acceptent les certificats du proxy de capture, qui peut ' +
    'donc déchiffrer HTTPS — uniquement pour les hôtes que vous délimitez explicitement. Tout le reste ' +
    'passe intact.',
  'workbench.settings.proxyTrustPane.wizard.explain.removeTitle': 'Comment cela se retire',
  'workbench.settings.proxyTrustPane.wizard.explain.removeBody':
    'Chaque changement est enregistré, et un clic sur cette page défait exactement ces changements. ' +
    "Désinstaller l'application fait de même.",
  'workbench.settings.proxyTrustPane.wizard.explain.next': 'Choisir les magasins de confiance',
  'workbench.settings.proxyTrustPane.wizard.choose.blurb':
    'Choisissez où installer. Rien ne change tant que vous ne confirmez pas.',
  'workbench.settings.proxyTrustPane.wizard.choose.loginNote':
    "Les applications qui s'exécutent en votre nom — aucune approbation administrateur requise.",
  'workbench.settings.proxyTrustPane.wizard.choose.systemNote':
    'Tous les utilisateurs de cette machine — demande une approbation administrateur.',
  'workbench.settings.proxyTrustPane.wizard.choose.systemUnavailable':
    "La confiance à l'échelle du système n'est pas encore disponible dans cette version — elle nécessite " +
    "l'assistant OpenHeaders. Utilisez le trousseau de session pour l'instant.",
  'workbench.settings.proxyTrustPane.wizard.choose.firefoxNote':
    'Firefox garde son propre magasin de confiance — installation dans chaque profil trouvé.',
  'workbench.settings.proxyTrustPane.wizard.choose.firefoxNone':
    "Aucun profil Firefox n'a été trouvé sur cette machine.",
  'workbench.settings.proxyTrustPane.wizard.choose.firefoxUnavailable':
    "Des profils Firefox ont été trouvés, mais certutil (outils NSS) n'est pas installé — leurs magasins de confiance ne peuvent pas être gérés depuis cette machine.",
  'workbench.settings.proxyTrustPane.wizard.choose.firefoxOsNote':
    'Firefox fait automatiquement confiance au magasin du système (Firefox 120+) — les trousseaux ci-dessus le couvrent.',
  'workbench.settings.proxyTrustPane.wizard.choose.confirm': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: 'Installer dans {count} magasin',
      many: 'Installer dans {count} magasins',
      other: 'Installer dans {count} magasins',
    }),
  'workbench.settings.proxyTrustPane.wizard.results.allOk': 'La confiance est installée dans chaque magasin choisi.',
  'workbench.settings.proxyTrustPane.wizard.results.partial':
    'Certains magasins sont restés inchangés. Rien ne réessaie tout seul — corrigez la cause et remettez ' +
    'en place la confiance, ou retirez la confiance pour revenir en arrière.',
  'workbench.settings.proxyTrustPane.wizard.results.ok': 'Installé et de confiance',
  'workbench.settings.proxyTrustPane.wizard.results.elevation':
    "L'approbation administrateur a été refusée — le magasin est resté inchangé.",
  'workbench.settings.proxyTrustPane.wizard.results.residue':
    'Le certificat a été ajouté mais n’a pas pu être approuvé. Utilisez « Retirer la confiance » pour nettoyer.',
  'workbench.settings.proxyTrustPane.wizard.results.failed': 'Échec : {message}',
  'workbench.settings.proxyTrustPane.wizard.installFailed': 'La mise en place de la confiance a échoué : {message}',
  'workbench.settings.proxyTrustPane.wizard.done': 'Terminé',
  'workbench.settings.proxyTrustPane.removeButton': 'Retirer la confiance',
  'workbench.settings.proxyTrustPane.removeConfirm.title': 'Retirer le certificat de chaque magasin enregistré ?',
  'workbench.settings.proxyTrustPane.removeConfirm.body':
    'Chaque installation enregistrée est défaite et vérifiée propre avant que son enregistrement ne soit ' +
    "abandonné. L'autorité de certification elle-même est conservée pour une réinstallation ultérieure.",
  'workbench.settings.proxyTrustPane.removeConfirm.ok': 'Retirer',
  'workbench.settings.proxyTrustPane.removed': 'Confiance retirée — chaque magasin enregistré est vérifié propre.',
  'workbench.settings.proxyTrustPane.removePartial':
    "Certains magasins n'ont pas pu être vérifiés propres. Leurs enregistrements sont conservés — relancez " +
    'le retrait une fois la cause corrigée.',
  'workbench.settings.proxyTrustPane.removeFailed': 'Le retrait a échoué : {message}',
  'workbench.settings.proxyTrustPane.helper.title': 'Assistant privilégié',
  'workbench.settings.proxyTrustPane.helper.blurb':
    'La confiance du trousseau Système passe par un assistant signé, enregistré auprès de macOS comme élément d’arrière-plan. Il ne déplace que les octets du certificat — chaque décision de confiance passe toujours par la boîte de dialogue d’administration macOS.',
  'workbench.settings.proxyTrustPane.helper.notPresent':
    'Absent de cette version — uniquement dans les versions macOS empaquetées.',
  'workbench.settings.proxyTrustPane.helper.registrationLabel': 'Enregistrement',
  'workbench.settings.proxyTrustPane.helper.serverLabel': 'Serveur',
  'workbench.settings.proxyTrustPane.helper.state.enabled': 'Enregistré',
  'workbench.settings.proxyTrustPane.helper.state.requiresApproval': 'En attente d’approbation',
  'workbench.settings.proxyTrustPane.helper.state.notRegistered': 'Non enregistré',
  'workbench.settings.proxyTrustPane.helper.state.notFound':
    'Introuvable — macOS n’en a aucune trace ; enregistrez-le à nouveau',
  'workbench.settings.proxyTrustPane.helper.state.unknown': 'Inconnu',
  'workbench.settings.proxyTrustPane.helper.probe.ok': 'Répond',
  'workbench.settings.proxyTrustPane.helper.probe.down': 'Ne répond pas',
  'workbench.settings.proxyTrustPane.helper.approvalHint':
    'macOS attend une approbation : activez OpenHeaders dans Éléments ouverts à la connexion › « Autoriser en arrière-plan », puis vérifiez à nouveau.',
  'workbench.settings.proxyTrustPane.helper.registerButton': 'Enregistrer',
  'workbench.settings.proxyTrustPane.helper.unregisterButton': 'Désenregistrer',
  'workbench.settings.proxyTrustPane.helper.loginItemsButton': 'Ouvrir les éléments de connexion',
  'workbench.settings.proxyTrustPane.helper.actionFailed': 'L’action de l’assistant a échoué : {message}',

  // ── Panneau Git (carte de liaison workspace-arborescence) ──────────
  'workbench.settings.gitPane.notBound.title': 'Aucun dossier lié',
  'workbench.settings.gitPane.notBound.body':
    'Liez cet espace de travail à un dossier pour maintenir une arborescence YAML vivante de chaque règle, requête et environnement — prête pour les sauvegardes, les diffs, les éditions manuelles et (bientôt) git.',
  'workbench.settings.gitPane.pathPlaceholder': 'Chemin absolu du dossier',
  'workbench.settings.gitPane.chooseFolder': 'Choisir un dossier…',
  'workbench.settings.gitPane.bindButton': 'Lier le dossier',
  'workbench.settings.gitPane.willCreateFolder': 'Le dossier sera créé : {path}',
  'workbench.settings.gitPane.bound': 'Dossier lié.',
  'workbench.settings.gitPane.boundInitialized': 'Dossier initialisé comme nouvelle arborescence d’espace de travail.',
  'workbench.settings.gitPane.boundBody':
    'Les modifications se matérialisent en continu dans ce dossier ; les changements apportés aux fichiers reviennent dans l’application.',
  'workbench.settings.gitPane.unbindButton': 'Délier',
  'workbench.settings.gitPane.unbindConfirm.title': 'Délier ce dossier ?',
  'workbench.settings.gitPane.unbindConfirm.body':
    'Le dossier reste une arborescence d’espace de travail valide sur disque ; l’application cesse simplement de le lire et d’y écrire.',
  'workbench.settings.gitPane.unbindConfirm.ok': 'Délier',
  'workbench.settings.gitPane.unbound': 'Dossier délié.',
  'workbench.settings.gitPane.issuesTitle': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} fichier n’a pas été pris en compte et est laissé intact',
      many: '{count} fichiers n’ont pas été pris en compte et sont laissés intacts',
      other: '{count} fichiers n’ont pas été pris en compte et sont laissés intacts',
    }),
  'workbench.settings.gitPane.issuesInside': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: 'et {count} fichier à l’intérieur',
      many: 'et {count} fichiers à l’intérieur',
      other: 'et {count} fichiers à l’intérieur',
    }),
  'workbench.settings.gitPane.issuesUncontained': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} fichier hors de toute collection et de tout dossier',
      many: '{count} fichiers hors de toute collection et de tout dossier',
      other: '{count} fichiers hors de toute collection et de tout dossier',
    }),
  'workbench.settings.gitPane.refusal.locked':
    'Ce dossier est déjà lié à un autre moteur en cours d’exécution (processus {pid}).',
  'workbench.settings.gitPane.refusal.uuidCollision':
    'Ce dossier contient un espace de travail déjà présent sur cet hôte via une autre source.',
  'workbench.settings.gitPane.refusal.identityMismatch': 'Ce dossier appartient à un autre espace de travail ({uid}).',
  'workbench.settings.gitPane.refusal.invalidManifest': 'Le workspace.yaml du dossier n’a pas pu être lu : {message}',
  'workbench.settings.gitPane.refusal.alreadyBound': 'Cet espace de travail est déjà lié à un dossier.',
  'workbench.settings.gitPane.refusal.unknownWorkspace': 'Aucun espace de travail à lier.',
  'workbench.settings.gitPane.refusal.folderOutsideRoot':
    'Sur ce serveur, les dossiers des espaces de travail se trouvent sous {root}.',
  'workbench.settings.gitPane.refusal.folderNoRoot':
    'Le dossier se lie dans l’application, sur l’ordinateur où il se trouve.',
  'workbench.settings.gitPane.refusal.folderOverlapsBinding':
    'Ce dossier se trouve dans celui d’un autre espace de travail, ou en contient un.',
  'workbench.settings.gitPane.refusal.folderReservedName':
    'Le dossier d’un espace de travail ne peut pas se trouver dans .git ou .oh.',
  'workbench.settings.gitPane.adoptHint':
    'Ouvrez-le ici comme espace de travail à part entière : le dossier conserve son identité et reste l’espace de travail vers lequel votre équipe pousse. Pour une copie privée d’un espace de travail que vous utilisez déjà depuis un serveur, dupliquez plutôt cet espace de travail.',
  'workbench.settings.gitPane.adoptButton': 'Ouvrir comme espace de travail « {name} »',
  'workbench.settings.gitPane.adopted': '« {name} » a été ouvert depuis son dossier comme nouvel espace de travail.',
  'workbench.settings.gitPane.refusal.notAWorkspace': 'Ce dossier ne contient aucun workspace.yaml.',
  'workbench.settings.gitPane.refusal.adoptFailed':
    'Le dossier n’a pas pu être ouvert comme espace de travail : {detail}',
  'workbench.settings.gitPane.git.available': 'Git {version} détecté',
  'workbench.settings.gitPane.needsRepo': 'Cette page nécessite un dossier lié avec un dépôt — liez-en un sous',
  'workbench.settings.gitPane.section.workingTree': 'Arbre de travail',
  'workbench.settings.gitPane.section.branches': 'Branches',
  'workbench.settings.gitPane.section.commit': 'Commit',
  'workbench.settings.gitPane.section.history': 'Historique',
  'workbench.settings.gitPane.git.missing.title': 'Git n’est pas installé',
  'workbench.settings.gitPane.git.missing.body':
    'Installez git pour valider l’historique de ce dossier. Tout le reste continue de fonctionner sans lui.',
  'workbench.settings.gitPane.git.belowFloor.body':
    'La version de git installée ({version}) est trop ancienne pour cette fonctionnalité. Mettez git à jour pour activer les commits.',
  'workbench.settings.gitPane.git.dirtyCount': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} modification non commitée',
      many: '{count} modifications non commitées',
      other: '{count} modifications non commitées',
    }),
  'workbench.settings.gitPane.git.clean': 'Arbre de travail propre',
  'workbench.settings.gitPane.git.indexBusy':
    'L’auto-commit est en pause tant que votre propre index git contient des changements indexés.',
  'workbench.settings.gitPane.git.messagePlaceholder': 'Message de commit',
  'workbench.settings.gitPane.git.commitButton': 'Commit',
  'workbench.settings.gitPane.git.committed': 'Commit {sha} créé.',
  'workbench.settings.gitPane.git.nothingToCommit': 'Rien à commiter — l’arbre correspond au dernier commit.',
  'workbench.settings.gitPane.git.commitFailed': 'Échec du commit : {detail}',
  'workbench.settings.gitPane.git.cadenceLabel': 'Auto-commit',
  'workbench.settings.gitPane.git.cadenceDescription':
    'Quand le moteur enregistre vos modifications en commits de lui-même. Désactivé garde chaque commit comme un geste explicite.',
  'workbench.settings.gitPane.git.cadenceOff': 'Désactivé — commit manuel',
  'workbench.settings.gitPane.git.cadenceAuto': 'Après une pause d’édition',
  'workbench.settings.gitPane.git.cadenceOnBlur': 'Quand le focus quitte l’application',
  'workbench.settings.gitPane.git.cadenceEvery': 'Toutes les {minutes} minutes',
  'workbench.settings.gitPane.git.bypassHooksLabel': 'Ignorer les hooks git',
  'workbench.settings.gitPane.git.bypassHooksDescription':
    'Exécuter les commits du moteur avec --no-verify, en sautant vos hooks pre-commit et commit-msg.',
  'workbench.settings.gitPane.git.bypassHooksWarning':
    'Tant que cette option est active, les commits du moteur ignorent vos hooks pre-commit et commit-msg.',
  'workbench.settings.gitPane.git.remoteInSync': '{upstream} : synchronisé',
  'workbench.settings.gitPane.git.remoteStatus': '{upstream} : {ahead} en avance, {behind} en retard',
  'workbench.settings.gitPane.git.noUpstream':
    'Aucun dépôt distant configuré — ajoutez-en un avec git remote add puis git push -u pour activer Pull.',
  'workbench.settings.gitPane.git.pullButton': 'Pull',
  'workbench.settings.gitPane.git.pulled': 'Fusion {sha} effectuée.',
  'workbench.settings.gitPane.git.upToDate': 'Déjà à jour.',
  'workbench.settings.gitPane.git.pullFailed': 'Échec du pull : {detail}',
  'workbench.settings.gitPane.git.pushButton': 'Push',
  'workbench.settings.gitPane.git.pushed': 'Push de {sha} effectué.',
  'workbench.settings.gitPane.git.nothingToPush': 'Rien à pousser — déjà synchronisé.',
  'workbench.settings.gitPane.git.pushFailed': 'Échec du push : {detail}',
  'workbench.settings.gitPane.git.pushRejected':
    'Le dépôt distant a de nouveaux commits — faites un pull d’abord, puis poussez à nouveau.',
  'workbench.settings.gitPane.git.pushNoPermission.title': 'Pas d’accès en écriture',
  'workbench.settings.gitPane.git.pushNoPermission.body':
    'Ce dépôt distant est en lecture seule pour vous. Vos commits restent locaux ; vous pouvez les publier sur une nouvelle branche et ouvrir une merge request depuis votre hébergeur git.',
  'workbench.settings.gitPane.git.exportBranchPlaceholder': 'nom-de-branche',
  'workbench.settings.gitPane.git.exportBranchButton': 'Pousser comme nouvelle branche',
  'workbench.settings.gitPane.git.exportedBranch': 'Branche {branch} poussée.',
  'workbench.settings.gitPane.git.autoPushLabel': 'Pousser après chaque commit',
  'workbench.settings.gitPane.git.autoPushDescription':
    'Pousser la branche courante vers son upstream juste après chaque commit enregistré par le moteur.',
  'workbench.settings.gitPane.log.compactReferencesLabel': 'Références compactes',
  'workbench.settings.gitPane.log.compactReferencesDescription':
    'Une étiquette par ligne avec la liste complète au survol ; désactivé, chaque branche et tag s’affiche en ligne.',
  'workbench.settings.gitPane.log.referencesOnLeftLabel': 'Références à gauche',
  'workbench.settings.gitPane.log.referencesOnLeftDescription':
    'Placer les étiquettes de branche et de tag avant le sujet plutôt qu’après.',
  'workbench.settings.gitPane.log.tagNamesLabel': 'Noms des tags',
  'workbench.settings.gitPane.log.tagNamesDescription':
    "Nommer les tags sur les lignes de commit ; désactivé, un tag n'apparaît que par son icône.",
  'workbench.settings.gitPane.log.commitTimestampLabel': 'Horodatage du commit',
  'workbench.settings.gitPane.log.commitTimestampDescription': "Afficher l'heure à côté des dates antérieures à hier.",
  'workbench.settings.gitPane.log.mergeCommitsLabel': 'Mettre en évidence les commits de fusion',
  'workbench.settings.gitPane.log.mergeCommitsDescription':
    "Atténuer le sujet des commits de fusion pour faire ressortir l'historique linéaire.",
  'workbench.settings.gitPane.log.currentBranchLabel': 'Mettre en évidence la branche courante',
  'workbench.settings.gitPane.log.currentBranchDescription':
    'Teinter les lignes des commits présents sur la branche extraite.',
  'workbench.settings.gitPane.log.authorColumnLabel': 'Colonne Auteur',
  'workbench.settings.gitPane.log.authorColumnDescription': 'Afficher le nom de l’auteur sur les lignes de commits.',
  'workbench.settings.gitPane.log.hashColumnLabel': 'Colonne Hash',
  'workbench.settings.gitPane.log.hashColumnDescription': 'Afficher le hash court du commit sur les lignes de commits.',
  'workbench.settings.gitPane.log.dateColumnLabel': 'Colonne Date',
  'workbench.settings.gitPane.log.dateColumnDescription': 'Afficher la date du commit sur les lignes de commits.',
  'workbench.settings.gitPane.log.signatureColumnLabel': 'Colonne Signature',
  'workbench.settings.gitPane.log.signatureColumnDescription':
    'Marquer les commits signés sur les lignes de commits et indiquer si Git a pu vérifier chaque signature.',
  'workbench.settings.gitPane.log.viewModeLabel': "Mode d'affichage",
  'workbench.settings.gitPane.log.viewModeDescription':
    "Comment se présente chaque liste de fichiers modifiés : Espace de travail — ce à quoi les fichiers appartiennent dans l'espace de travail, par nom — ou Fichiers, par chemin.",
  'workbench.settings.gitPane.log.groupByDirectoryLabel': 'Grouper par répertoire',
  'workbench.settings.gitPane.log.groupByDirectoryDescription':
    "Imbriquer les fichiers modifiés d'un commit sous leurs répertoires ; désactivé, ils sont listés à plat.",
  'workbench.settings.gitPane.log.showDetailsLabel': 'Afficher les détails',
  'workbench.settings.gitPane.log.showDetailsDescription': 'Garder les détails du commit sous les fichiers modifiés.',
  'workbench.settings.gitPane.log.doubleClickLabel': 'Le double-clic ouvre',
  'workbench.settings.gitPane.log.doubleClickDescription':
    "Ce qu'un double-clic sur un fichier modifié ouvre : son diff, ou l'entité à laquelle il appartient dans son éditeur.",
  'workbench.settings.gitPane.log.softWrapLabel': 'Retour à la ligne',
  'workbench.settings.gitPane.log.softWrapDescription':
    'Replier les longues lignes de commande et la sortie au bord du volet.',
  'workbench.settings.gitPane.log.foldOptionsLabel': 'Replier les options',
  'workbench.settings.gitPane.log.foldOptionsDescription':
    'Réduire les options globales épinglées de chaque commande en une puce ; le survol les lit, le clic les déploie.',
  'workbench.settings.gitPane.log.shortenPathsLabel': 'Raccourcir les chemins',
  'workbench.settings.gitPane.log.shortenPathsDescription':
    'Élider le milieu des chemins absolus ; le survol montre le chemin entier.',
  'workbench.settings.gitPane.git.branch.current': 'Sur la branche {branch}',
  'workbench.settings.gitPane.git.branch.detached': 'HEAD détaché — créez une branche pour conserver cet historique.',
  'workbench.settings.gitPane.git.branch.switchLabel': 'Basculer vers',
  'workbench.settings.gitPane.git.branch.switched': 'Basculé vers {branch}.',
  'workbench.settings.gitPane.git.branch.switchFailed': 'Échec du basculement : {detail}',
  'workbench.settings.gitPane.git.branch.dirtyTitle': 'Vous avez des modifications non commitées',
  'workbench.settings.gitPane.git.branch.dirtyBody': ({ count, branch }, locale) =>
    formatMessage(
      plural(locale, Number(count), {
        one: 'Commitez, remisez ou abandonnez {count} modification non commitée avant de basculer vers {branch}.',
        many: 'Commitez, remisez ou abandonnez {count} modifications non commitées avant de basculer vers {branch}.',
        other: 'Commitez, remisez ou abandonnez {count} modifications non commitées avant de basculer vers {branch}.',
      }),
      { branch: String(branch) },
    ),
  'workbench.settings.gitPane.git.branch.dirtyCommit': 'Commiter puis basculer',
  'workbench.settings.gitPane.git.branch.dirtyStash': 'Remiser puis basculer',
  'workbench.settings.gitPane.git.branch.dirtyDiscard': 'Abandonner les modifications',
  'workbench.settings.gitPane.git.branch.dirtyDiscardConfirm.title': 'Abandonner les modifications non commitées ?',
  'workbench.settings.gitPane.git.branch.dirtyDiscardConfirm.body':
    'Toutes les modifications non commitées sont supprimées, y compris les nouveaux fichiers. Cette action est irréversible.',
  'workbench.settings.gitPane.git.branch.dirtyDiscardConfirm.ok': 'Abandonner',
  'workbench.settings.gitPane.git.branch.createPlaceholder': 'nom-de-branche',
  'workbench.settings.gitPane.git.branch.createButton': 'Créer et basculer',
  'workbench.settings.gitPane.git.branch.created': 'Branche {branch} créée.',
  'workbench.settings.gitPane.git.branch.createFailed': 'Impossible de créer la branche : {detail}',
  'workbench.settings.gitPane.git.branch.mergeLabel': 'Fusionner dans la branche courante',
  'workbench.settings.gitPane.git.branch.mergeButton': 'Fusionner',
  'workbench.settings.gitPane.git.branch.merged': 'Fusion {sha} effectuée.',
  'workbench.settings.gitPane.git.branch.mergeUpToDate': 'Déjà à jour.',
  'workbench.settings.gitPane.git.branch.mergeFailed': 'Échec de la fusion : {detail}',
  'workbench.settings.gitPane.git.forcePush.title': 'L’historique distant a été réécrit',
  'workbench.settings.gitPane.git.forcePush.body':
    'La branche distante ne contient plus l’historique synchronisé la dernière fois ({sha}). Choisissez comment procéder — rien ne change tant que vous n’avez pas décidé.',
  'workbench.settings.gitPane.git.forcePush.abandon': 'Abandonner les changements locaux',
  'workbench.settings.gitPane.git.forcePush.abandonConfirm.title': 'Abandonner les changements locaux ?',
  'workbench.settings.gitPane.git.forcePush.abandonConfirm.body':
    'Les commits locaux depuis la dernière synchronisation sont abandonnés et l’historique distant réécrit devient l’état du workspace.',
  'workbench.settings.gitPane.git.forcePush.abandonConfirm.ok': 'Abandonner',
  'workbench.settings.gitPane.git.forcePush.rescue': 'Préserver sur une branche de secours',
  'workbench.settings.gitPane.git.forcePush.reapply': 'Réappliquer par-dessus',
  'workbench.settings.gitPane.git.forcePush.resolved': 'Historique réécrit accepté ({sha}).',
  'workbench.settings.gitPane.git.forcePush.rescued': 'Historique local préservé sur {branch}.',
  'workbench.settings.gitPane.git.forcePush.failed': 'Résolution impossible : {detail}',
  'workbench.settings.gitPane.git.history.show': 'Afficher l’historique',
  'workbench.settings.gitPane.git.history.hide': 'Masquer',
  'workbench.settings.gitPane.git.history.empty': 'Aucun commit pour l’instant.',
  'workbench.settings.gitPane.git.history.loadFailed': 'Impossible de lire l’historique : {detail}',
  'workbench.settings.gitPane.git.history.authorLine': '{author} · {date}',
  'workbench.settings.gitPane.git.history.coAuthors': 'Co-écrit par {authors}',
  'workbench.settings.gitPane.git.history.fileTitle': 'Historique — {path}',
  'workbench.settings.gitPane.git.history.fileEmpty': 'Aucun commit ne touche ce fichier pour l’instant.',

  // ── Roles and permissions pane (the Permissions plan, slice 11) ───────────
  'workbench.settings.rolesPane.workspaceThing.workspace': 'Espace de travail',
  'workbench.settings.rolesPane.workspaceThing.rule': 'Règles',
  'workbench.settings.rolesPane.workspaceThing.request': 'Requêtes',
  'workbench.settings.rolesPane.workspaceThing.template': 'Modèles',
  'workbench.settings.rolesPane.workspaceThing.environment': 'Environnements',
  'workbench.settings.rolesPane.workspaceThing.workflow': 'Workflows',
  'workbench.settings.rolesPane.workspaceThing.mock': 'Mocks',
  'workbench.settings.rolesPane.workspaceThing.spec': 'Spécifications',
  'workbench.settings.rolesPane.workspaceThing.file': 'Fichiers',
  'workbench.settings.rolesPane.workspaceThing.script': 'Scripts',
  'workbench.settings.rolesPane.workspaceThing.certificate': 'Certificats',
  'workbench.settings.rolesPane.workspaceThing.activity': 'Activité',
  'workbench.settings.rolesPane.workspaceThing.cookie': 'Cookies',
  'workbench.settings.rolesPane.workspaceThing.member': 'Membres',
  'workbench.settings.rolesPane.workspaceThing.git': 'Git',
  'workbench.settings.rolesPane.serverThing.user': 'Personnes',
  'workbench.settings.rolesPane.serverThing.token': 'Jetons',
  'workbench.settings.rolesPane.serverThing.audit': 'Rapports',
  'workbench.settings.rolesPane.serverThing.license': 'Licence',
  'workbench.settings.rolesPane.serverThing.cli': 'Ligne de commande',
  'workbench.settings.rolesPane.serverThing.server': 'Serveur',
  'workbench.settings.rolesPane.serverThing.workspace': 'Espaces de travail',
  'workbench.settings.rolesPane.verb.seeEverything': 'voir tout son contenu',
  'workbench.settings.rolesPane.verb.rename': 'renommer, recolorer, déplacer',
  'workbench.settings.rolesPane.verb.delete': 'supprimer',
  'workbench.settings.rolesPane.verb.changeVisibility': 'changer qui le voit',
  'workbench.settings.rolesPane.verb.publishLink': 'publier un lien',
  'workbench.settings.rolesPane.verb.create': 'créer',
  'workbench.settings.rolesPane.verb.edit': 'modifier',
  'workbench.settings.rolesPane.verb.pause': 'suspendre',
  'workbench.settings.rolesPane.verb.send': 'envoyer',
  'workbench.settings.rolesPane.verb.run': 'exécuter',
  'workbench.settings.rolesPane.verb.stop': 'arrêter',
  'workbench.settings.rolesPane.verb.openCalls': 'ouvrir les appels',
  'workbench.settings.rolesPane.verb.change': 'modifier',
  'workbench.settings.rolesPane.verb.see': 'voir',
  'workbench.settings.rolesPane.verb.markRead': 'marquer comme lu',
  'workbench.settings.rolesPane.verb.revert': 'annuler',
  'workbench.settings.rolesPane.verb.clear': 'effacer',
  'workbench.settings.rolesPane.verb.manageMembers': 'ajouter, modifier, retirer',
  'workbench.settings.rolesPane.verb.seeHistory': "voir l'historique",
  'workbench.settings.rolesPane.verb.commit': 'faire un commit',
  'workbench.settings.rolesPane.verb.sync': 'pull, push, branches',
  'workbench.settings.rolesPane.verb.setUp': 'configurer',
  'workbench.settings.rolesPane.verb.add': 'ajouter',
  'workbench.settings.rolesPane.verb.deactivate': 'désactiver',
  'workbench.settings.rolesPane.verb.revoke': 'révoquer',
  'workbench.settings.rolesPane.verb.setUpAccess': "configurer l'accès",
  'workbench.settings.rolesPane.verb.seeSettings': 'voir les paramètres',
  'workbench.settings.rolesPane.verb.changeSettings': 'modifier les paramètres',
  'workbench.settings.rolesPane.verb.administer': 'administrer',
  'workbench.settings.rolesPane.yourRole': 'Votre rôle dans « {name} » :',
  'workbench.settings.rolesPane.you': 'Vous',
  'workbench.settings.rolesPane.inWorkspace': 'Dans cet espace de travail',
  'workbench.settings.rolesPane.onServer': 'Sur ce serveur',
  'workbench.settings.rolesPane.anyoneWithLink': 'Toute personne disposant du lien',
  'workbench.settings.rolesPane.readsPublishedCopy': 'Lit la copie publiée',
  'workbench.settings.rolesPane.publicLinksOff': 'Les liens publics sont désactivés sur ce serveur',
  'workbench.settings.rolesPane.permission.seeWorkspace': "Voir l'espace de travail et tout son contenu",
  'workbench.settings.rolesPane.permission.changeWorkspace':
    'Modifier son nom, sa couleur, son icône et sa place dans la liste',
  'workbench.settings.rolesPane.permission.deleteIt': 'Le supprimer',
  'workbench.settings.rolesPane.permission.changeWhoSees': 'Changer qui peut le voir',
  'workbench.settings.rolesPane.permission.publishLink': 'Publier un lien vers une copie',
  'workbench.settings.rolesPane.permission.pauseAndResume': 'Suspendre et reprendre',
  'workbench.settings.rolesPane.permission.openCall': 'Ouvrir un appel reçu',
  'workbench.settings.rolesPane.permission.changeCertificates': 'Modifier les certificats de confiance',
  'workbench.settings.rolesPane.permission.markActivity': 'Marquer comme lu, mettre en sourdine',
  'workbench.settings.rolesPane.permission.revertChange': 'Annuler une modification',
  'workbench.settings.rolesPane.permission.seeMembers': 'Voir qui en fait partie',
  'workbench.settings.rolesPane.permission.manageMembers': 'Ajouter, modifier et retirer',
  'workbench.settings.rolesPane.permission.seeHistory': "Voir l'historique",
  'workbench.settings.rolesPane.permission.syncBranches': 'Pull, push et changer de branche',
  'workbench.settings.rolesPane.permission.setUpRepository': 'Configurer le dépôt',
  'workbench.settings.rolesPane.permission.seeSettings': 'Voir ses paramètres',
  'workbench.settings.rolesPane.permission.changeSettings': 'Modifier ses paramètres',
  'workbench.settings.rolesPane.buildsOn.viewer': 'Tout ce que peut un Lecteur, et :',
  'workbench.settings.rolesPane.buildsOn.editor': 'Tout ce que peut un Éditeur, et :',
  'workbench.settings.rolesPane.yourRoleTag': 'Votre rôle',
  'workbench.settings.rolesPane.holds': 'Oui',
} as const satisfies Catalog;
