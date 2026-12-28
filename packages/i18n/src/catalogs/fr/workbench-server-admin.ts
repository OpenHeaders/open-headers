/**
 * Daemon-admin family — French. Mirrors
 * `catalogs/en/workbench-server-admin.ts` key for key. Raw by design
 * inside keyed sentences: capability ids (`daemon.admin`),
 * admission-status enum values and audit `reason` strings ({status} /
 * {reason} holes carry server data), license ids ({id}), the
 * `oh-license.` key prefix and `openheaders.com/pricing` URL, `IdP` /
 * `SSO` / `JSONL` vocabulary, and `daemon` as the product loanword
 * (m., web.ts precedent). Seat vocabulary (`siège individuel`, the
 * `oh-license.…` placeholder) reuses `web.ts` verbatim.
 */

import type { Catalog } from '../../types';

export const workbenchServerAdmin = {
  // ── Console shell ──────────────────────────────────────────────────
  'workbench.serverAdmin.title': 'Administration du serveur',
  'workbench.serverAdmin.intro':
    "Les utilisateurs de l'annuaire se connectent avec un jeton lié ou via SSO et voient exactement les espaces " +
    "de travail accordés ici. La désactivation révoque les jetons de l'utilisateur et le déconnecte immédiatement.",
  'workbench.serverAdmin.deniedDescription': 'Administrer ce serveur requiert la capacité daemon.admin.',
  'workbench.serverAdmin.cancel': 'Annuler',

  // ── Server admin panel (the administration nav — one row per
  //    domain, each opening its own slim tab) ─────────────────────────
  'workbench.serverAdmin.panel.members': 'Membres',
  'workbench.serverAdmin.panel.access': 'Accès',
  'workbench.serverAdmin.panel.roles': 'Rôles et autorisations',
  'workbench.serverAdmin.panel.users': 'Utilisateurs',
  'workbench.serverAdmin.panel.usersHint': 'Annuaire, rôles et accès aux espaces de travail',
  'workbench.serverAdmin.panel.devices': 'Appareils appairés',
  'workbench.serverAdmin.panel.devicesHint': 'Jetons, appairage et sessions connectées',
  'workbench.serverAdmin.panel.git': 'Git',
  'workbench.serverAdmin.panel.gitHint': 'Lier les espaces de travail à des dépôts',
  'workbench.serverAdmin.panel.mocks': 'Mocks',
  'workbench.serverAdmin.panel.mocksHint': "Voir et arrêter les mocks qui s'exécutent sur ce serveur",
  'workbench.serverAdmin.panel.audit': 'Audit',
  'workbench.serverAdmin.panel.auditHint': "Interroger le journal d'audit",
  'workbench.serverAdmin.panel.server': 'Serveur',
  'workbench.serverAdmin.panel.serverHint': 'Requêtes et mocks des appareils, build, version et notes de version',
  'workbench.serverAdmin.nav.workspaceGroup': 'Espace de travail',
  'workbench.serverAdmin.nav.organizationGroup': 'Organisation',
  'workbench.serverAdmin.members.description': 'Qui fait partie de cet espace de travail, et le rôle de chacun.',
  'workbench.serverAdmin.members.searchPlaceholder': 'Rechercher des membres',
  'workbench.serverAdmin.members.addMember': 'Ajouter un membre',
  'workbench.serverAdmin.members.columnMember': 'Membre',
  'workbench.serverAdmin.members.columnRole': 'Rôle',
  'workbench.serverAdmin.members.noMatch': 'Aucun membre ne correspond.',
  'workbench.serverAdmin.members.personLabel': 'Personne ou compte de service',
  'workbench.serverAdmin.members.personPlaceholder': 'Rechercher parmi les personnes de ce serveur…',
  'workbench.serverAdmin.members.editorSays':
    "Voit et modifie ce que contient l'espace de travail ; ne peut modifier ni ses membres ni qui le voit.",
  'workbench.serverAdmin.members.viewerSays': "Voit tout dans l'espace de travail et ne modifie rien.",
  'workbench.serverAdmin.members.notOnServer':
    "Une personne qui n'est pas encore sur ce serveur est d'abord ajoutée dans Organisation › Utilisateurs.",
  'workbench.serverAdmin.access.description': 'Qui peut voir cet espace de travail, en plus de ses membres.',
  'workbench.serverAdmin.roles.description':
    "Ce que chaque rôle peut faire dans l'espace de travail et sur son serveur.",
  'workbench.serverAdmin.access.readOnlyHint': "Seul un propriétaire de l'espace de travail peut modifier qui le voit.",
  'workbench.serverAdmin.access.whoTitle': 'Qui peut le voir',
  'workbench.serverAdmin.access.publicLinksOff': 'Les liens publics sont désactivés sur ce serveur.',
  'workbench.serverAdmin.access.linkNone': 'Aucun lien',
  'workbench.serverAdmin.access.linkNoneSays': "Un espace de travail qui n'est pas public n'a pas de lien.",
  'workbench.serverAdmin.access.linkNotShared': 'Pas encore partagé',
  'workbench.serverAdmin.access.linkShared': 'Partagé',
  'workbench.serverAdmin.gate.unlockHeading': 'Ce que vous débloquerez',

  // ── Release-notes card ─────────────────────────────────────────────
  'workbench.serverAdmin.server.description':
    "Ce que les appareils ayant rejoint ce serveur peuvent y faire, le build qu'il exécute et ce qui y a été livré.",
  'workbench.serverAdmin.build.sectionTitle': 'Build',
  'workbench.serverAdmin.build.versionLabel': 'Version',
  'workbench.serverAdmin.build.versionUnknown': 'Inconnue',
  'workbench.serverAdmin.notes.sectionTitle': 'Notes de version',
  'workbench.serverAdmin.notes.empty': 'Ce build ne contient aucune note de version.',
  'workbench.serverAdmin.requests.sectionTitle': 'Requêtes et mocks des appareils',
  'workbench.serverAdmin.requests.allowLabel':
    'Autoriser les appareils connectés à exécuter des requêtes et des mocks sur ce serveur',
  'workbench.serverAdmin.requests.allowDescription':
    "Une requête envoyée depuis un appareil ayant rejoint le serveur y est d'abord préparée, puis ce serveur ouvre la connexion avec son propre accès réseau et sa propre adresse ; un mock est transmis avec les valeurs qu'il nomme et ce serveur répond à ses appels. Activé par défaut ; chacun exige toujours l'accès en écriture à l'espace de travail. Désactivé, les deux sont refusés jusqu'à la réactivation.",
  'workbench.serverAdmin.requests.pictureAllowed':
    "Sur un appareil ayant rejoint ce serveur, une requête choisit où elle s'exécute",
  'workbench.serverAdmin.requests.pictureRefused':
    'Sur un appareil ayant rejoint ce serveur, un envoi vers ce serveur indique',
  'workbench.serverAdmin.requests.enabledDone': 'Requêtes et mocks des appareils activés.',
  'workbench.serverAdmin.requests.disabledDone': 'Requêtes et mocks des appareils désactivés.',
  'workbench.serverAdmin.requests.updateFailed': 'Échec de la modification du réglage : {message}',
  // The server's address for mocks, read-only: the server's config states it.
  // `{setting}` and `{variable}` are its names there, written as they are.
  'workbench.serverAdmin.mocksAddress.sectionTitle': 'Adresse pour les mocks',
  'workbench.serverAdmin.mocksAddress.none': 'Aucune indiquée',
  'workbench.serverAdmin.mocksAddress.statedSays':
    'Indiquée dans la configuration du serveur, sous {setting}. Une modification demande un redémarrage.',
  'workbench.serverAdmin.mocksAddress.noneSays':
    "Ce serveur n'accepte aucun mock. Indiquez-en une dans sa configuration sous {setting}, ou sous {variable}, puis redémarrez-le.",
  'workbench.serverAdmin.mocksAddress.workedOutSays':
    "Aucune n'est indiquée : un serveur qui ne répond qu'à cet ordinateur répond à ses mocks sur ce port.",
  'workbench.serverAdmin.mocksAddress.picture':
    "Sur un appareil ayant rejoint ce serveur, un mock choisit où il s'exécute",
  'workbench.serverAdmin.mocks.description':
    "Les mocks qui s'exécutent sur ce serveur, quel que soit leur espace de travail.",
  'workbench.serverAdmin.mocks.searchPlaceholder': 'Rechercher des mocks par nom, espace de travail ou adresse',
  'workbench.serverAdmin.mocks.columnMock': 'Mock',
  'workbench.serverAdmin.mocks.columnAddress': 'Adresse',
  'workbench.serverAdmin.mocks.columnValues': 'Valeurs de',
  'workbench.serverAdmin.mocks.columnStarted': 'Démarré',
  'workbench.serverAdmin.mocks.columnCalls': 'Appels',
  'workbench.serverAdmin.mocks.addressWithheld': 'Visible par les membres de {workspace}',
  'workbench.serverAdmin.mocks.empty': "Aucun mock ne s'exécute",
  'workbench.serverAdmin.mocks.emptyHint': 'Un mock démarré par un membre sur ce serveur apparaît ici.',
  'workbench.serverAdmin.mocks.noAddress': "Ce serveur n'a aucune adresse pour les mocks",
  'workbench.serverAdmin.mocks.noAddressHint':
    "Il n'accepte aucun mock tant qu'aucune n'est indiquée dans sa configuration. Administration › Serveur explique comment.",
  'workbench.serverAdmin.mocks.noMatch': 'Aucun mock ne correspond.',
  'workbench.serverAdmin.mocks.stopConfirmTitle': 'Arrêter ce mock ?',
  'workbench.serverAdmin.mocks.stopConfirmBody':
    "Son adresse cesse de répondre jusqu'à ce qu'un membre de {workspace} le redémarre.",
  'workbench.serverAdmin.mocks.stopped': '{name} arrêté.',
  'workbench.serverAdmin.mocks.stopFailed': "Le mock n'a pas pu être arrêté : {message}",

  // ── Users section ──────────────────────────────────────────────────
  'workbench.serverAdmin.users.sectionTitle': 'Utilisateurs',
  'workbench.serverAdmin.users.nameRequired': 'Le nom est requis',
  'workbench.serverAdmin.users.workspaceRequired': 'Accordez au moins un espace de travail',
  'workbench.serverAdmin.users.emailPlaceholder': 'Email',
  'workbench.serverAdmin.users.emailRequired': "L'email est requis. Les utilisateurs se connectent avec.",
  'workbench.serverAdmin.users.emailInvalid': 'Saisissez un email valide',
  'workbench.serverAdmin.users.initialPasswordPlaceholder': 'Mot de passe initial (facultatif)',
  'workbench.serverAdmin.users.passwordTooShort': 'Le mot de passe doit contenir au moins 8 caractères',
  'workbench.serverAdmin.users.seatKeyPlaceholder': 'Clé de siège individuel (oh-license.…)',
  'workbench.serverAdmin.users.addUser': 'Ajouter un utilisateur',
  'workbench.serverAdmin.users.kindUser': 'Utilisateur',
  'workbench.serverAdmin.users.kindService': 'Compte de service',
  'workbench.serverAdmin.users.serviceExplainer':
    "Un compte de service détient des autorisations d'espace de travail et des jetons liés pour " +
    "l'automatisation — il ne peut jamais se connecter et n'occupe aucun siège. Générez son jeton sur la " +
    'page Appareils appairés.',
  'workbench.serverAdmin.users.serviceNamePlaceholder': 'Nom du compte de service (p. ex. déploiement CI)',
  'workbench.serverAdmin.users.addService': 'Ajouter un compte de service',
  'workbench.serverAdmin.users.serviceLimit':
    'Le plan gratuit autorise {limit} comptes de service ; toute licence payante supprime la limite.',
  'workbench.serverAdmin.users.licensesSoldAt': 'Les licences sont vendues sur',
  'workbench.serverAdmin.users.neverSeenService': 'jamais utilisé',
  'workbench.serverAdmin.users.seatLimit':
    "Ce serveur est à sa limite de sièges. Ajoutez des sièges à votre licence d'équipe, ou collez ci-dessus la clé " +
    "de siège individuel de l'utilisateur qui rejoint — elle l'admet sans consommer un siège de la réserve.",
  'workbench.serverAdmin.users.seatsSoldAt': 'Les sièges individuels sont vendus sur',
  'workbench.serverAdmin.users.emptyDirectory': "Aucun utilisateur dans l'annuaire pour le moment",
  'workbench.serverAdmin.users.emptyDirectoryHint':
    'Le serveur fonctionne en palier solo. Ajoutez un utilisateur pour ouvrir le palier équipe.',
  'workbench.serverAdmin.users.deactivatedOn': 'Désactivé le {date}',
  'workbench.serverAdmin.users.addedOn': 'ajouté le {date}',
  'workbench.serverAdmin.users.lastSeenOn': 'vu pour la dernière fois le {date}',
  'workbench.serverAdmin.users.neverSeen': 'jamais connecté',
  'workbench.serverAdmin.users.loadFailed': "Échec du chargement de l'annuaire des utilisateurs : {message}",
  'workbench.serverAdmin.users.addFailed': "Échec de l'ajout de l'utilisateur : {message}",
  'workbench.serverAdmin.users.description':
    'Qui peut se connecter à cette organisation, et ce que chacun peut ouvrir.',
  'workbench.serverAdmin.users.searchPlaceholder': 'Rechercher par nom ou email',
  'workbench.serverAdmin.users.shownPeople': 'Personnes',
  'workbench.serverAdmin.users.shownServices': 'Comptes de service',
  'workbench.serverAdmin.users.shownDeactivated': 'Désactivés',
  'workbench.serverAdmin.users.columnUser': 'Utilisateur',
  'workbench.serverAdmin.users.youMark': 'Vous',
  'workbench.serverAdmin.users.columnAccess': 'Accès aux espaces de travail',
  'workbench.serverAdmin.users.columnLastSeen': 'Dernière activité',
  'workbench.serverAdmin.users.deactivatedTag': 'Désactivé',
  'workbench.serverAdmin.users.signsInWithToken': 'Se connecte avec un jeton',
  'workbench.serverAdmin.users.noEmail': 'Aucun email',
  'workbench.serverAdmin.users.noMatch': 'Aucun utilisateur ne correspond.',
  'workbench.serverAdmin.users.nameLabel': 'Nom',
  'workbench.serverAdmin.users.emailHint': 'Sert à se connecter.',
  'workbench.serverAdmin.users.accessHint': "D'autres espaces de travail peuvent être ajoutés ensuite.",
  'workbench.serverAdmin.users.signInTitle': 'Connexion',
  'workbench.serverAdmin.users.none': 'Non défini',
  'workbench.serverAdmin.users.saved': 'Modifications enregistrées.',
  'workbench.serverAdmin.users.saveFailed': "Certaines modifications n'ont pas été enregistrées : {message}",

  // ── Personal-seat admission tag ────────────────────────────────────
  'workbench.serverAdmin.seat.tag': 'Siège individuel',
  'workbench.serverAdmin.seat.healthyTooltip':
    'Admis par son propre siège individuel ({id}) — non décompté de la réserve de ce serveur.',
  'workbench.serverAdmin.seat.lapsedTooltip':
    "Son siège individuel ({id}) est {status}. Il reste connecté — une échéance n'évince jamais — mais le siège " +
    'ne se renouvelle plus.',
  'workbench.serverAdmin.seat.absorbTitle': 'Absorber ce siège dans la réserve ?',
  'workbench.serverAdmin.seat.absorbDescription':
    "L'utilisateur devient un siège de réserve ordinaire et sa licence individuelle cesse de se renouveler ici. " +
    'Cette action ne peut pas être annulée.',
  'workbench.serverAdmin.seat.absorbOk': 'Absorber',
  'workbench.serverAdmin.seat.absorbCta': 'Absorber dans la réserve',
  'workbench.serverAdmin.seat.absorbed': 'Siège absorbé dans la réserve.',
  'workbench.serverAdmin.seat.absorbFailed': "Échec de l'absorption du siège : {message}",

  // ── Deactivation ───────────────────────────────────────────────────
  'workbench.serverAdmin.deactivate.title': 'Désactiver cet utilisateur ?',
  'workbench.serverAdmin.deactivate.description':
    'Ses jetons sont révoqués et ses connexions actives fermées. Réadmettez-le plus tard en ajoutant à nouveau ' +
    'le même email.',
  'workbench.serverAdmin.deactivate.cta': 'Désactiver',
  'workbench.serverAdmin.deactivate.done':
    'Utilisateur désactivé. Ses jetons ont été révoqués et ses connexions actives fermées.',
  'workbench.serverAdmin.deactivate.failed': 'Échec de la désactivation : {message}',

  // ── Grants editor ──────────────────────────────────────────────────
  'workbench.serverAdmin.grants.roleViewer': 'Lecteur',
  'workbench.serverAdmin.grants.roleEditor': 'Éditeur',
  'workbench.serverAdmin.grants.roleOwner': 'Propriétaire',
  'workbench.serverAdmin.grants.none': 'Aucun accès à un espace de travail pour le moment.',
  'workbench.serverAdmin.grants.idpTooltip':
    "Accordé par le mappage du fournisseur d'identité. La révocation ne tient que jusqu'à sa prochaine connexion " +
    'SSO, qui le réapplique.',
  'workbench.serverAdmin.grants.workspacePlaceholder': 'Espace de travail',
  'workbench.serverAdmin.grants.everyWorkspace': 'Accordé sur chaque espace de travail.',
  'workbench.serverAdmin.grants.grantFailed': "Échec de l'octroi : {message}",
  'workbench.serverAdmin.grants.revokeFailed': 'Échec de la révocation : {message}',
  'workbench.serverAdmin.grants.remove': 'Retirer',
  'workbench.serverAdmin.grants.undo': 'Annuler',
  'workbench.serverAdmin.grants.addPlaceholder': 'Ajouter à un espace de travail',
  'workbench.serverAdmin.grants.add': 'Ajouter',

  // ── Password modal ─────────────────────────────────────────────────
  'workbench.serverAdmin.password.setTitle': 'Définir le mot de passe — {name}',
  'workbench.serverAdmin.password.resetTitle': 'Réinitialiser le mot de passe — {name}',
  'workbench.serverAdmin.password.explainer':
    "L'utilisateur se connecte avec son email et ce mot de passe au portail web du serveur. Transmettez-le-lui " +
    'directement — il est haché sur le serveur et ne peut pas être relu.',
  'workbench.serverAdmin.password.placeholder': 'Nouveau mot de passe (8 caractères minimum)',
  'workbench.serverAdmin.password.setCta': 'Définir le mot de passe',
  'workbench.serverAdmin.password.resetCta': 'Réinitialiser le mot de passe',
  'workbench.serverAdmin.password.removeCta': 'Supprimer le mot de passe',
  'workbench.serverAdmin.password.setDone': 'Mot de passe défini.',
  'workbench.serverAdmin.password.removedDone': 'Mot de passe supprimé.',
  'workbench.serverAdmin.password.updateFailed': 'Échec de la mise à jour du mot de passe : {message}',
  'workbench.serverAdmin.password.needsEmail': "Définissez d'abord un email — les utilisateurs se connectent avec.",
  'workbench.serverAdmin.password.label': 'Mot de passe',
  'workbench.serverAdmin.password.isSet': 'Défini',

  // ── Email modal (the client sign-in plan D5) ────────────────────────
  'workbench.serverAdmin.email.setTitle': "Définir l'email — {name}",
  'workbench.serverAdmin.email.explainer':
    'Les utilisateurs se connectent avec leur email — sur la page du serveur et depuis chaque client. Sans email, cet utilisateur ne peut se connecter par aucune voie.',
  'workbench.serverAdmin.email.setCta': "Définir l'email",
  'workbench.serverAdmin.email.setDone': 'Email défini.',
  'workbench.serverAdmin.email.updateFailed': "Échec de la définition de l'email : {message}",

  // ── Git email modal ────────────────────────────────────────────────
  'workbench.serverAdmin.gitEmail.setTitle': "Définir l'email Git — {name}",
  'workbench.serverAdmin.gitEmail.changeTitle': "Changer l'email Git — {name}",
  'workbench.serverAdmin.gitEmail.explainer':
    'Les commits portant le travail de cet utilisateur sont signés avec cette adresse, et se relient donc à ' +
    "son profil d'hébergement Git. À défaut, l'email de l'annuaire est utilisé, puis une adresse noreply.",
  'workbench.serverAdmin.gitEmail.placeholder': "email de l'auteur des commits",
  'workbench.serverAdmin.gitEmail.setCta': "Définir l'email Git",
  'workbench.serverAdmin.gitEmail.changeCta': "Changer l'email Git",
  'workbench.serverAdmin.gitEmail.removeCta': 'Supprimer la surcharge',
  'workbench.serverAdmin.gitEmail.setDone': 'Email Git défini.',
  'workbench.serverAdmin.gitEmail.removedDone': "Surcharge d'email Git supprimée.",
  'workbench.serverAdmin.gitEmail.updateFailed': "Échec de la mise à jour de l'email Git : {message}",
  'workbench.serverAdmin.gitEmail.label': 'Email Git',
  'workbench.serverAdmin.gitEmail.sameAsEmail': "Identique à l'email",

  // ── Rôles fonctionnels ─────────────────────────────────────────────
  'workbench.serverAdmin.roles.daemonAdmin': 'Administrateur',
  'workbench.serverAdmin.roles.createWorkspaces': 'Créer des espaces de travail',
  'workbench.serverAdmin.roles.daemonAdminGranted': 'Désormais administrateur.',
  'workbench.serverAdmin.roles.daemonAdminRevoked': "Rôle d'administrateur révoqué.",
  'workbench.serverAdmin.roles.createWorkspacesGranted': 'Peut désormais créer des espaces de travail.',
  'workbench.serverAdmin.roles.createWorkspacesRevoked': "Ne peut plus créer d'espaces de travail.",
  'workbench.serverAdmin.roles.lastAdmin':
    "c'est le seul administrateur — nommez d'abord quelqu'un d'autre administrateur",
  'workbench.serverAdmin.roles.updateFailed': 'Échec du changement de rôle : {message}',
  'workbench.serverAdmin.roles.daemonAdminSays':
    "Gère les utilisateurs, les appareils et les rapports. N'ouvre aucun espace de travail à lui seul.",
  'workbench.serverAdmin.roles.createWorkspacesSays':
    'Peut créer de nouveaux espaces de travail dans cette organisation.',

  // ── Git section ────────────────────────────────────────────────────
  'workbench.serverAdmin.git.sectionTitle': 'Git',
  'workbench.serverAdmin.git.workspaceLabel': 'Espace de travail',
  'workbench.serverAdmin.git.description':
    'Chaque espace de travail de ce serveur et le dossier dans lequel son travail est commité. Les chemins sont sur le disque du serveur.',
  'workbench.serverAdmin.git.searchPlaceholder': 'Rechercher des espaces de travail',
  'workbench.serverAdmin.git.noMatch': 'Aucun espace de travail ne correspond.',
  'workbench.serverAdmin.git.empty': 'Ce serveur n’a encore aucun espace de travail',
  'workbench.serverAdmin.git.columnBranch': 'Branche',
  'workbench.serverAdmin.git.columnChanges': 'Modifications',
  'workbench.serverAdmin.git.columnRemote': 'Distant',
  'workbench.serverAdmin.git.columnLastCommit': 'Dernier commit',
  'workbench.serverAdmin.git.noFolder': 'Aucun dossier',
  'workbench.serverAdmin.git.withFolder': 'Avec un dossier',
  'workbench.serverAdmin.git.detached': 'Détaché',
  'workbench.serverAdmin.git.clean': 'Propre',
  'workbench.serverAdmin.git.uncommitted': '{count} à commiter',
  'workbench.serverAdmin.git.uncommittedChanges': 'Modifications non commitées',
  'workbench.serverAdmin.git.inSync': 'Synchronisé',
  'workbench.serverAdmin.git.ahead': '{count} en avance',
  'workbench.serverAdmin.git.behind': '{count} en retard',
  'workbench.serverAdmin.git.filterAhead': 'En avance',
  'workbench.serverAdmin.git.filterBehind': 'En retard',
  'workbench.serverAdmin.git.noRemote': 'Aucun distant',
  'workbench.serverAdmin.git.noCommits': 'Aucun commit pour l’instant',
  'workbench.serverAdmin.git.recentCommits': 'Commits récents',
  'workbench.serverAdmin.git.onBranch': 'Sur la branche',
  'workbench.serverAdmin.git.pickBranch': 'Choisir une branche',
  'workbench.serverAdmin.git.showMore': 'Afficher plus',
  'workbench.serverAdmin.git.showFewer': 'Afficher moins',

  // ── Audit reports ──────────────────────────────────────────────────
  'workbench.serverAdmin.audit.description':
    "Chaque décision d'autorisation prise par ce serveur et chaque admission d'appareil, la plus récente d'abord.",
  'workbench.serverAdmin.audit.capAdmission': 'Admission (connexion)',
  'workbench.serverAdmin.audit.capAdminPlane': "Plan d'administration",
  'workbench.serverAdmin.audit.capOperatorPlane': 'Opérateur uniquement',
  'workbench.serverAdmin.audit.capSsoGrant': 'Octroi SSO (mappage)',
  'workbench.serverAdmin.audit.capSsoRevoke': 'Révocation SSO (mappage)',
  'workbench.serverAdmin.audit.capSsoAdmin': 'Admin SSO (déclaré)',
  'workbench.serverAdmin.audit.capDeviceLogin': "Connexion d'un appareil (approuvée)",
  'workbench.serverAdmin.audit.capWorkspaceRead': "Lecture d'espace de travail",
  'workbench.serverAdmin.audit.capWorkspaceWrite': "Écriture d'espace de travail",
  'workbench.serverAdmin.audit.capWorkspaceList': 'Liste des espaces de travail',
  'workbench.serverAdmin.audit.searchPlaceholder': 'Rechercher dans tout le journal',
  'workbench.serverAdmin.audit.rangeLastHour': 'Dernière heure',
  'workbench.serverAdmin.audit.rangeLast24Hours': 'Dernières 24 heures',
  'workbench.serverAdmin.audit.rangeLast7Days': '7 derniers jours',
  'workbench.serverAdmin.audit.rangeLast30Days': '30 derniers jours',
  'workbench.serverAdmin.audit.colWhen': 'Quand',
  'workbench.serverAdmin.audit.colOutcome': 'Résultat',
  'workbench.serverAdmin.audit.colEvent': 'Événement',
  'workbench.serverAdmin.audit.colCapability': 'Capacité',
  'workbench.serverAdmin.audit.colWorkspace': 'Espace de travail',
  'workbench.serverAdmin.audit.outcomeAllowed': 'Autorisé',
  'workbench.serverAdmin.audit.outcomeDenied': 'Refusé',
  'workbench.serverAdmin.audit.reasonNoCurrentUser': "Personne n'était connecté",
  'workbench.serverAdmin.audit.reasonWorkspaceIdRequired': "Aucun espace de travail n'a été indiqué",
  'workbench.serverAdmin.audit.reasonNoWorkspaceRole': "N'est pas membre de l'espace de travail",
  'workbench.serverAdmin.audit.reasonInsufficientRole': 'Son rôle ne le permet pas',
  'workbench.serverAdmin.audit.reasonWorkspaceCreateNotGranted': "Ne peut pas créer d'espaces de travail",
  'workbench.serverAdmin.audit.reasonNotAdmin': "N'est pas administrateur du serveur",
  'workbench.serverAdmin.audit.reasonNotOperator': "Seul l'opérateur du serveur le peut",
  'workbench.serverAdmin.audit.reasonUnknownCapability': 'Le serveur ne connaît pas cette autorisation',
  'workbench.serverAdmin.audit.reasonAuthRequired': 'Non connecté',
  'workbench.serverAdmin.audit.reasonSeatLimit': 'Le serveur est à sa limite de sièges',
  'workbench.serverAdmin.audit.reasonServiceLimit': 'Le serveur est à sa limite de comptes de service',
  'workbench.serverAdmin.audit.reasonPersonalSeatsDisabled': 'Les sièges individuels sont désactivés',
  'workbench.serverAdmin.audit.reasonPersonalLicenseInvalid': "Sa clé de siège individuel n'est pas valide",
  'workbench.serverAdmin.audit.reasonPersonalLicenseMismatch':
    "Sa clé de siège individuel est celle de quelqu'un d'autre",
  'workbench.serverAdmin.audit.reasonPersonalLicenseNoIdentity': 'Sa clé de siège individuel ne nomme personne',
  'workbench.serverAdmin.audit.openAsked': 'Ce qui a été demandé',
  'workbench.serverAdmin.audit.openWho': 'Qui, où et quand',
  'workbench.serverAdmin.audit.openLine': "La ligne telle que l'export l'écrit",
  'workbench.serverAdmin.audit.factPermission': 'Autorisation',
  'workbench.serverAdmin.audit.factReason': 'Motif',
  'workbench.serverAdmin.audit.factUserId': 'ID utilisateur',
  'workbench.serverAdmin.audit.factWorkspaceId': "ID de l'espace de travail",
  'workbench.serverAdmin.audit.noSuchUser': "Aucun utilisateur correspondant dans l'annuaire",
  'workbench.serverAdmin.audit.refresh': 'Actualiser',
  'workbench.serverAdmin.audit.exportJsonl': 'Exporter en JSONL',
  'workbench.serverAdmin.audit.empty': "Aucune ligne d'audit pour le moment",
  'workbench.serverAdmin.audit.noMatch': "Aucune ligne d'audit ne correspond.",
  'workbench.serverAdmin.audit.readingOlder': 'Lecture des lignes plus anciennes…',
  'workbench.serverAdmin.audit.endOfLog': 'Fin du journal',

  // ── What narrows a list, on every Administration page that is one ──
  'workbench.serverAdmin.list.countShown': '{shown} sur {total}',
  'workbench.serverAdmin.list.countAndMore': '{count}+',
  'workbench.serverAdmin.list.filterBy': 'Filtre : {column}',
  'workbench.serverAdmin.list.clear': 'Effacer',
  'workbench.serverAdmin.list.clearFilters': 'Effacer les filtres',
  'workbench.serverAdmin.list.last24Hours': 'Dernières 24 heures',
  'workbench.serverAdmin.list.last7Days': '7 derniers jours',
  'workbench.serverAdmin.list.over30Days': 'Il y a plus de 30 jours',
  'workbench.serverAdmin.list.never': 'Jamais',
  'workbench.serverAdmin.list.unknownType': 'Inconnu',
  'workbench.serverAdmin.list.noAccess': 'Aucun accès',

  // ── Paired devices page ────────────────────────────────────────────
  'workbench.serverAdmin.devices.searchPlaceholder': 'Rechercher par libellé ou utilisateur',
  'workbench.serverAdmin.devices.groupDevices': 'Appareils',
  'workbench.serverAdmin.devices.groupSessions': 'Sessions de connexion',
  'workbench.serverAdmin.devices.countEnded': 'Révoqués ou expirés',
  'workbench.serverAdmin.devices.devicesHint': "Chacun se connecte avec son propre jeton d'accès.",
  'workbench.serverAdmin.devices.sessionsHint':
    "Une connexion en ouvre une ; elle se termine d'elle-même ou lorsqu'elle est révoquée.",
  'workbench.serverAdmin.devices.endedHint': 'Ils ne peuvent plus se connecter ; ils sont conservés pour mémoire.',
  'workbench.serverAdmin.devices.columnDevice': 'Appareil',
  'workbench.serverAdmin.devices.columnStatus': 'État',
  'workbench.serverAdmin.devices.columnLastUsed': 'Dernière utilisation',
  'workbench.serverAdmin.devices.stateConnected': 'Connecté',
  'workbench.serverAdmin.devices.stateNotConnected': 'Non connecté',
  'workbench.serverAdmin.devices.stateRevoked': 'Révoqué',
  'workbench.serverAdmin.devices.stateExpired': 'Expiré',
  'workbench.serverAdmin.devices.neverUsed': 'Jamais utilisé',
  'workbench.serverAdmin.devices.neverSeen': 'Jamais vue',
  'workbench.serverAdmin.devices.noUser': 'Aucun utilisateur',
  'workbench.serverAdmin.devices.noLabel': 'Sans libellé',
  'workbench.serverAdmin.devices.kind.extension': 'Extension de navigateur',
  'workbench.serverAdmin.devices.kind.desktop': 'Application de bureau',
  'workbench.serverAdmin.devices.kind.web': 'Onglet du navigateur',
  'workbench.serverAdmin.devices.kind.cli': 'Ligne de commande',
  'workbench.serverAdmin.devices.kind.daemon': 'Serveur',
  'workbench.serverAdmin.devices.kind.agent': 'Agent',
  'workbench.serverAdmin.devices.runsOn': '{what} sur {os}',
  'workbench.serverAdmin.devices.factLabel': 'Libellé',
  'workbench.serverAdmin.devices.factId': 'ID',
  'workbench.serverAdmin.devices.empty': 'Aucun appareil pour le moment',
  'workbench.serverAdmin.devices.emptyHint':
    'Générez un jeton et collez-le dans un appareil, ou appairez un appareil et faites-lui saisir le code.',
  'workbench.serverAdmin.devices.emptySessions': "Aucune session de connexion n'est ouverte",
  'workbench.serverAdmin.devices.emptyEnded': "Rien n'a été révoqué ni n'a expiré",
  'workbench.serverAdmin.devices.noMatch': 'Aucun appareil ni session ne correspond.',
  'workbench.serverAdmin.devices.generateSays':
    'Un jeton est un secret que vous collez vous-même dans un appareil ou donnez à un script. Il est affiché une seule fois.',
  'workbench.serverAdmin.devices.generateNamePlaceholder': 'p. ex. CI deploy',
  'workbench.serverAdmin.devices.advanced': 'Avancé',
  'workbench.serverAdmin.devices.new.ownerLabel': 'Pour qui est-ce ?',
  'workbench.serverAdmin.devices.new.ownerRequired': "Choisissez pour qui c'est.",
  'workbench.serverAdmin.devices.new.ownerPeople': 'Personnes',
  'workbench.serverAdmin.devices.new.ownerServices': 'Comptes de service',
  'workbench.serverAdmin.devices.new.ownerNobodyGroup': 'Personne',
  'workbench.serverAdmin.devices.new.ownerNobody': 'Personne — le serveur lui-même',
  'workbench.serverAdmin.devices.new.ownerSaysUser':
    'Il se connecte en tant que {name} et peut faire ce que {name} peut faire.',
  'workbench.serverAdmin.devices.new.ownerSaysNobody':
    "Il se connecte en tant que le serveur lui-même et peut faire tout ce qu'un administrateur peut faire.",
  'workbench.serverAdmin.devices.new.nameLabel': 'Nom',
  'workbench.serverAdmin.devices.new.nameRequired': 'Donnez-lui un nom.',
  'workbench.serverAdmin.devices.new.nameHint': "La liste l'affiche sous ce nom.",
  'workbench.serverAdmin.devices.new.kindLabel': 'Que connectez-vous ?',
  'workbench.serverAdmin.devices.new.kindRequired': 'Choisissez ce que vous connectez.',
  'workbench.serverAdmin.devices.new.kindCli': 'Ligne de commande ou script',
  'workbench.serverAdmin.devices.new.kindSays.browsers': 'Chrome, Edge, Firefox ou Safari',
  'workbench.serverAdmin.devices.new.kindSays.systems': 'macOS, Windows ou Linux',
  'workbench.serverAdmin.devices.new.kindSays.desktop': 'Une application sur un ordinateur',
  'workbench.serverAdmin.devices.new.kindSays.extension': 'Une application dans un navigateur',
  'workbench.serverAdmin.devices.new.kindSays.cli': 'Un script, une tâche ou un terminal',
  'workbench.serverAdmin.devices.new.ownerSearch': 'Rechercher des personnes et des comptes de service',
  'workbench.serverAdmin.devices.new.ownerNoMatch': 'Aucun résultat.',
  'workbench.serverAdmin.devices.new.ownerNobodyUnder': "Aucun utilisateur : tout ce qu'un administrateur peut faire",
  'workbench.serverAdmin.devices.new.ownerChange': 'Modifier',
  'workbench.serverAdmin.devices.pair.says':
    "L'appareil reçoit un code à 6 chiffres à saisir. Aucun jeton ne passe entre vos mains.",
  'workbench.serverAdmin.devices.pair.namePlaceholder': 'p. ex. Portable de Jane',
  'workbench.serverAdmin.devices.pair.start': 'Obtenir un code',
  'workbench.serverAdmin.devices.pair.waiting': "En attente que l'appareil utilise le code…",
  'workbench.serverAdmin.devices.pair.otherAddresses': 'Autres adresses de ce serveur',
  'workbench.serverAdmin.devices.pair.thisComputer': 'cet ordinateur',
  'workbench.serverAdmin.devices.pair.linkSays':
    "Pas de champ pour un code sur l'appareil ? Ouvrez-y ce lien. Sa page donne un jeton à coller.",
  'workbench.serverAdmin.devices.pair.pairedTitle': '{name} est appairé',
  'workbench.serverAdmin.devices.pair.pairedSays': 'Il est maintenant dans la liste et se connecte tout seul.',
  'workbench.serverAdmin.devices.pair.expiredTitle': 'Le code a expiré',
  'workbench.serverAdmin.devices.pair.expiredSays': "Rien n'a été appairé. Un nouveau code est valable 5 minutes.",
  'workbench.serverAdmin.devices.pair.again': 'Obtenir un nouveau code',
  'workbench.serverAdmin.devices.steps.settings': 'Réglages',
  'workbench.serverAdmin.devices.steps.address.lead': 'Dans',
  'workbench.serverAdmin.devices.steps.address.tail': 'saisissez cette adresse :',
  'workbench.serverAdmin.devices.steps.code.lead': 'Choisissez',
  'workbench.serverAdmin.devices.steps.code.tail': 'et saisissez ce code :',
  'workbench.serverAdmin.devices.steps.token.lead': 'Choisissez',
  'workbench.serverAdmin.devices.steps.token.tail': 'et collez le jeton.',
  'workbench.serverAdmin.devices.steps.command': "Sur la machine où le script s'exécute, lancez ceci une fois :",
  'workbench.serverAdmin.devices.steps.commandOr': "Ou gardez le jeton dans OH_TOKEN là où le script s'exécute.",
  'workbench.serverAdmin.devices.summary.forUser': '{kind} · pour {name}',
  'workbench.serverAdmin.devices.summary.forNobody': '{kind} · pour le serveur lui-même',
  'workbench.serverAdmin.devices.cards.open.title': 'Ouvrez {page}',
  'workbench.serverAdmin.devices.cards.open.lead': "Sur l'appareil, dans les",
  'workbench.serverAdmin.devices.cards.open.tail': "d'OpenHeaders, allez à :",
  'workbench.serverAdmin.devices.cards.address.title': "Saisissez l'adresse",
  'workbench.serverAdmin.devices.cards.address.unknown': "L'adresse de ce serveur",
  'workbench.serverAdmin.devices.cards.code.title': 'Saisissez le code',
  'workbench.serverAdmin.devices.cards.paste.title': 'Collez le jeton',
  'workbench.serverAdmin.devices.token.title': 'Le jeton',
  'workbench.serverAdmin.devices.token.once': 'affiché une seule fois',
  'workbench.serverAdmin.devices.revokeSessionBody':
    "L'utilisateur est déconnecté immédiatement. Il se reconnecte pour revenir.",
  'workbench.serverAdmin.devices.openClient': 'Client',
  'workbench.serverAdmin.devices.openToken': 'Jeton',
  'workbench.serverAdmin.devices.openSession': 'Session',
  'workbench.serverAdmin.devices.factKind': 'Type',
  'workbench.serverAdmin.devices.factBrowser': 'Navigateur',
  'workbench.serverAdmin.devices.factSystem': "Système d'exploitation",
  'workbench.serverAdmin.devices.factMachine': "Nom de l'ordinateur",
  'workbench.serverAdmin.devices.factAdded': 'Ajouté',
  'workbench.serverAdmin.devices.factSignedIn': 'Connexion',
  'workbench.serverAdmin.devices.factExpires': 'Expire',
  'workbench.serverAdmin.devices.nothingSaid': "Son client n'a pas dit ce qu'il est.",
} as const satisfies Catalog;
