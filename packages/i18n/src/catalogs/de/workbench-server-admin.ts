/**
 * Daemon-admin family — German. Mirrors
 * `catalogs/en/workbench-server-admin.ts` key for key. Raw by design
 * inside keyed sentences: capability ids (`daemon.admin`),
 * admission-status enum values and audit `reason` strings ({status} /
 * {reason} holes carry server data), license ids ({id}), the
 * `oh-license.` key prefix and `openheaders.com/pricing` URL, `IdP` /
 * `SSO` / `JSONL` vocabulary, and der Daemon as the product loanword
 * (register mint). Seat vocabulary reuses `de/web.ts` verbatim
 * (der Platz, der Einzelplatz, `Einzelplatz-Schlüssel (oh-license.…)`).
 * Mints: pool = der Pool (m., raw); solo/team tier = Solo-Stufe /
 * Team-Stufe (die Stufe = tier).
 */

import type { Catalog } from '../../types';

export const workbenchServerAdmin = {
  // ── Console shell ──────────────────────────────────────────────────
  'workbench.serverAdmin.title': 'Server-Verwaltung',
  'workbench.serverAdmin.intro':
    'Verzeichnisbenutzer melden sich mit einem gebundenen Token oder per SSO an und sehen genau die hier ' +
    'gewährten Arbeitsbereiche. Die Deaktivierung widerruft die Tokens des Benutzers und trennt ihn sofort.',
  'workbench.serverAdmin.deniedDescription': 'Die Verwaltung dieses Servers erfordert die Capability daemon.admin.',
  'workbench.serverAdmin.cancel': 'Abbrechen',

  // ── Server admin panel (the administration nav — one row per
  //    domain, each opening its own slim tab) ─────────────────────────
  'workbench.serverAdmin.panel.members': 'Mitglieder',
  'workbench.serverAdmin.panel.access': 'Zugriff',
  'workbench.serverAdmin.panel.roles': 'Rollen und Berechtigungen',
  'workbench.serverAdmin.panel.users': 'Benutzer',
  'workbench.serverAdmin.panel.usersHint': 'Verzeichnis, Rollen und Workspace-Zugriff',
  'workbench.serverAdmin.panel.devices': 'Gekoppelte Geräte',
  'workbench.serverAdmin.panel.devicesHint': 'Tokens, Kopplung und angemeldete Sitzungen',
  'workbench.serverAdmin.panel.git': 'Git',
  'workbench.serverAdmin.panel.gitHint': 'Workspaces an Repositories binden',
  'workbench.serverAdmin.panel.mocks': 'Mocks',
  'workbench.serverAdmin.panel.mocksHint': 'Mocks sehen und stoppen, die auf diesem Server laufen',
  'workbench.serverAdmin.panel.audit': 'Audit',
  'workbench.serverAdmin.panel.auditHint': 'Das Audit-Protokoll abfragen',
  'workbench.serverAdmin.panel.server': 'Server',
  'workbench.serverAdmin.panel.serverHint': 'Anfragen und Mocks von Geräten, Build, Version und Release Notes',
  'workbench.serverAdmin.nav.workspaceGroup': 'Arbeitsbereich',
  'workbench.serverAdmin.nav.organizationGroup': 'Organisation',
  'workbench.serverAdmin.members.description': 'Wer in diesem Arbeitsbereich ist und welche Rolle jede Person hat.',
  'workbench.serverAdmin.members.searchPlaceholder': 'Mitglieder suchen',
  'workbench.serverAdmin.members.addMember': 'Mitglied hinzufügen',
  'workbench.serverAdmin.members.columnMember': 'Mitglied',
  'workbench.serverAdmin.members.columnRole': 'Rolle',
  'workbench.serverAdmin.members.noMatch': 'Kein Mitglied passt.',
  'workbench.serverAdmin.members.personLabel': 'Person oder Dienstkonto',
  'workbench.serverAdmin.members.personPlaceholder': 'Personen auf diesem Server suchen …',
  'workbench.serverAdmin.members.editorSays':
    'Sieht und ändert, was der Arbeitsbereich enthält; kann weder Mitglieder noch die Sichtbarkeit ändern.',
  'workbench.serverAdmin.members.viewerSays': 'Sieht alles im Arbeitsbereich und ändert nichts.',
  'workbench.serverAdmin.members.notOnServer':
    'Wer noch nicht auf diesem Server ist, wird zuerst unter Organisation › Benutzer hinzugefügt.',
  'workbench.serverAdmin.access.description': 'Wer diesen Arbeitsbereich außer seinen Mitgliedern sehen kann.',
  'workbench.serverAdmin.roles.description': 'Was jede Rolle im Arbeitsbereich und auf dessen Server tun darf.',
  'workbench.serverAdmin.access.readOnlyHint': 'Nur Besitzer eines Arbeitsbereichs können ändern, wer ihn sieht.',
  'workbench.serverAdmin.access.whoTitle': 'Wer ihn sehen kann',
  'workbench.serverAdmin.access.publicLinksOff': 'Öffentliche Links sind auf diesem Server aus.',
  'workbench.serverAdmin.access.linkNone': 'Kein Link',
  'workbench.serverAdmin.access.linkNoneSays': 'Ein Arbeitsbereich, der nicht öffentlich ist, hat keinen Link.',
  'workbench.serverAdmin.access.linkNotShared': 'Noch nicht geteilt',
  'workbench.serverAdmin.access.linkShared': 'Geteilt',
  'workbench.serverAdmin.gate.unlockHeading': 'Was du freischaltest',

  // ── Release-notes card ─────────────────────────────────────────────
  'workbench.serverAdmin.server.description':
    'Was beigetretene Geräte auf diesem Server tun dürfen, welchen Build er ausführt und was darin enthalten ist.',
  'workbench.serverAdmin.build.sectionTitle': 'Build',
  'workbench.serverAdmin.build.versionLabel': 'Version',
  'workbench.serverAdmin.build.versionUnknown': 'Unbekannt',
  'workbench.serverAdmin.notes.sectionTitle': 'Versionshinweise',
  'workbench.serverAdmin.notes.empty': 'Dieser Build enthält keine Versionshinweise.',
  'workbench.serverAdmin.requests.sectionTitle': 'Anfragen und Mocks von Geräten',
  'workbench.serverAdmin.requests.allowLabel':
    'Verbundenen Geräten das Ausführen von Anfragen und Mocks auf diesem Server erlauben',
  'workbench.serverAdmin.requests.allowDescription':
    'Eine von einem beigetretenen Gerät gesendete Anfrage wird zuerst dort ausgefüllt, dann öffnet dieser Server die Verbindung mit seinem eigenen Netzwerkzugang und seiner Adresse; ein Mock wird mit den Werten übergeben, die er nennt, und dieser Server beantwortet seine Aufrufe. Standardmäßig eingeschaltet; beides braucht weiterhin Schreibzugriff auf den Arbeitsbereich. Ausgeschaltet wird beides abgewiesen, bis es wieder eingeschaltet ist.',
  'workbench.serverAdmin.requests.pictureAllowed':
    'Auf einem beigetretenen Gerät wählt eine Anfrage, wo sie ausgeführt wird',
  'workbench.serverAdmin.requests.pictureRefused': 'Auf einem beigetretenen Gerät meldet ein Senden an diesen Server',
  'workbench.serverAdmin.requests.enabledDone': 'Anfragen und Mocks von Geräten eingeschaltet.',
  'workbench.serverAdmin.requests.disabledDone': 'Anfragen und Mocks von Geräten ausgeschaltet.',
  'workbench.serverAdmin.requests.updateFailed': 'Einstellung konnte nicht geändert werden: {message}',
  // The server's address for mocks, read-only: the server's config states it.
  // `{setting}` and `{variable}` are its names there, written as they are.
  'workbench.serverAdmin.mocksAddress.sectionTitle': 'Adresse für Mocks',
  'workbench.serverAdmin.mocksAddress.none': 'Keine angegeben',
  'workbench.serverAdmin.mocksAddress.statedSays':
    'In der Konfiguration des Servers als {setting} angegeben. Eine Änderung dort braucht einen Neustart.',
  'workbench.serverAdmin.mocksAddress.noneSays':
    'Dieser Server nimmt keinen Mock an. Gib eine in seiner Konfiguration als {setting} oder als {variable} an und starte ihn dann neu.',
  'workbench.serverAdmin.mocksAddress.workedOutSays':
    'Keine angegeben: Ein Server, der nur diesem Computer antwortet, beantwortet seine Mocks an diesem Port.',
  'workbench.serverAdmin.mocksAddress.picture': 'Auf einem beigetretenen Gerät wählt ein Mock, wo er ausgeführt wird',
  'workbench.serverAdmin.mocks.description':
    'Die Mocks, die auf diesem Server laufen, gleich zu welchem Arbeitsbereich sie gehören.',
  'workbench.serverAdmin.mocks.searchPlaceholder': 'Mocks nach Name, Arbeitsbereich oder Adresse suchen',
  'workbench.serverAdmin.mocks.columnMock': 'Mock',
  'workbench.serverAdmin.mocks.columnAddress': 'Adresse',
  'workbench.serverAdmin.mocks.columnValues': 'Werte von',
  'workbench.serverAdmin.mocks.columnStarted': 'Gestartet',
  'workbench.serverAdmin.mocks.columnCalls': 'Aufrufe',
  'workbench.serverAdmin.mocks.addressWithheld': 'Für Mitglieder von {workspace} sichtbar',
  'workbench.serverAdmin.mocks.empty': 'Kein Mock läuft',
  'workbench.serverAdmin.mocks.emptyHint':
    'Ein Mock, den ein Mitglied auf diesem Server startet, wird hier aufgeführt.',
  'workbench.serverAdmin.mocks.noAddress': 'Dieser Server hat keine Adresse für Mocks',
  'workbench.serverAdmin.mocks.noAddressHint':
    'Er nimmt keinen Mock an, bis eine in seiner Konfiguration angegeben ist. Verwaltung › Server sagt, wie.',
  'workbench.serverAdmin.mocks.noMatch': 'Kein Mock passt.',
  'workbench.serverAdmin.mocks.stopConfirmTitle': 'Diesen Mock stoppen?',
  'workbench.serverAdmin.mocks.stopConfirmBody':
    'Seine Adresse antwortet nicht mehr, bis ein Mitglied von {workspace} ihn wieder startet.',
  'workbench.serverAdmin.mocks.stopped': '{name} gestoppt.',
  'workbench.serverAdmin.mocks.stopFailed': 'Der Mock konnte nicht gestoppt werden: {message}',

  // ── Users section ──────────────────────────────────────────────────
  'workbench.serverAdmin.users.sectionTitle': 'Benutzer',
  'workbench.serverAdmin.users.nameRequired': 'Ein Name ist erforderlich',
  'workbench.serverAdmin.users.workspaceRequired': 'Mindestens ein Arbeitsbereich muss gewährt werden',
  'workbench.serverAdmin.users.emailPlaceholder': 'E-Mail',
  'workbench.serverAdmin.users.emailRequired': 'E-Mail ist erforderlich. Nutzer melden sich damit an.',
  'workbench.serverAdmin.users.emailInvalid': 'Gib eine gültige E-Mail-Adresse ein',
  'workbench.serverAdmin.users.initialPasswordPlaceholder': 'Anfangspasswort (optional)',
  'workbench.serverAdmin.users.passwordTooShort': 'Das Passwort muss mindestens 8 Zeichen lang sein',
  'workbench.serverAdmin.users.seatKeyPlaceholder': 'Einzelplatz-Schlüssel (oh-license.…)',
  'workbench.serverAdmin.users.addUser': 'Benutzer hinzufügen',
  'workbench.serverAdmin.users.kindUser': 'Benutzer',
  'workbench.serverAdmin.users.kindService': 'Dienstkonto',
  'workbench.serverAdmin.users.serviceExplainer':
    'Ein Dienstkonto hält Arbeitsbereichs-Berechtigungen und gebundene Token für Automatisierung — es kann ' +
    'sich nie anmelden und belegt keinen Platz. Sein Token wird auf der Seite „Gekoppelte Geräte“ erzeugt.',
  'workbench.serverAdmin.users.serviceNamePlaceholder': 'Name des Dienstkontos (z. B. CI-Deploy)',
  'workbench.serverAdmin.users.addService': 'Dienstkonto hinzufügen',
  'workbench.serverAdmin.users.serviceLimit':
    'Der kostenlose Plan erlaubt {limit} Dienstkonten; jede bezahlte Lizenz hebt das Limit auf.',
  'workbench.serverAdmin.users.licensesSoldAt': 'Lizenzen gibt es unter',
  'workbench.serverAdmin.users.neverSeenService': 'nie verwendet',
  'workbench.serverAdmin.users.seatLimit':
    'Dieser Server ist an seinem Platzlimit. Erweitere deine Team-Lizenz um Plätze, oder füge oben den ' +
    'eigenen Einzelplatz-Schlüssel der neuen Person ein — er lässt sie zu, ohne einen Platz aus dem Pool zu ' +
    'verbrauchen.',
  'workbench.serverAdmin.users.seatsSoldAt': 'Einzelplätze gibt es unter',
  'workbench.serverAdmin.users.emptyDirectory': 'Noch keine Verzeichnisbenutzer',
  'workbench.serverAdmin.users.emptyDirectoryHint':
    'Der Server läuft in seiner Solo-Stufe. Füge einen Benutzer hinzu, um die Team-Stufe zu öffnen.',
  'workbench.serverAdmin.users.deactivatedOn': 'Deaktiviert am {date}',
  'workbench.serverAdmin.users.addedOn': 'hinzugefügt am {date}',
  'workbench.serverAdmin.users.lastSeenOn': 'zuletzt gesehen am {date}',
  'workbench.serverAdmin.users.neverSeen': 'nie angemeldet',
  'workbench.serverAdmin.users.loadFailed': 'Benutzerverzeichnis konnte nicht geladen werden: {message}',
  'workbench.serverAdmin.users.addFailed': 'Benutzer konnte nicht hinzugefügt werden: {message}',
  'workbench.serverAdmin.users.description':
    'Wer sich bei dieser Organisation anmelden kann und was jede Person öffnen darf.',
  'workbench.serverAdmin.users.searchPlaceholder': 'Nach Name oder E-Mail suchen',
  'workbench.serverAdmin.users.shownPeople': 'Personen',
  'workbench.serverAdmin.users.shownServices': 'Dienstkonten',
  'workbench.serverAdmin.users.shownDeactivated': 'Deaktiviert',
  'workbench.serverAdmin.users.columnUser': 'Benutzer',
  'workbench.serverAdmin.users.youMark': 'Du',
  'workbench.serverAdmin.users.columnAccess': 'Zugriff auf Arbeitsbereiche',
  'workbench.serverAdmin.users.columnLastSeen': 'Zuletzt gesehen',
  'workbench.serverAdmin.users.deactivatedTag': 'Deaktiviert',
  'workbench.serverAdmin.users.signsInWithToken': 'Meldet sich mit einem Token an',
  'workbench.serverAdmin.users.noEmail': 'Keine E-Mail',
  'workbench.serverAdmin.users.noMatch': 'Kein Benutzer passt.',
  'workbench.serverAdmin.users.nameLabel': 'Name',
  'workbench.serverAdmin.users.emailHint': 'Damit erfolgt die Anmeldung.',
  'workbench.serverAdmin.users.accessHint': 'Weitere Arbeitsbereiche lassen sich danach hinzufügen.',
  'workbench.serverAdmin.users.signInTitle': 'Anmeldung',
  'workbench.serverAdmin.users.none': 'Nicht festgelegt',
  'workbench.serverAdmin.users.saved': 'Änderungen gespeichert.',
  'workbench.serverAdmin.users.saveFailed': 'Einige Änderungen wurden nicht gespeichert: {message}',

  // ── Personal-seat admission tag ────────────────────────────────────
  'workbench.serverAdmin.seat.tag': 'Einzelplatz',
  'workbench.serverAdmin.seat.healthyTooltip':
    'Zugelassen über den eigenen Einzelplatz ({id}) — zählt nicht gegen den Pool dieses Servers.',
  'workbench.serverAdmin.seat.lapsedTooltip':
    'Der Einzelplatz ({id}) ist {status}. Die Person bleibt angemeldet — ein Ablauf wirft nie hinaus — aber ' +
    'der Platz verlängert sich nicht mehr.',
  'workbench.serverAdmin.seat.absorbTitle': 'Diesen Platz in den Pool übernehmen?',
  'workbench.serverAdmin.seat.absorbDescription':
    'Der Benutzer wird ein regulärer Platz im Pool, und seine Einzellizenz verlängert sich hier nicht mehr. ' +
    'Das lässt sich nicht rückgängig machen.',
  'workbench.serverAdmin.seat.absorbOk': 'Übernehmen',
  'workbench.serverAdmin.seat.absorbCta': 'In den Pool übernehmen',
  'workbench.serverAdmin.seat.absorbed': 'Platz in den Pool übernommen.',
  'workbench.serverAdmin.seat.absorbFailed': 'Platz konnte nicht übernommen werden: {message}',

  // ── Deactivation ───────────────────────────────────────────────────
  'workbench.serverAdmin.deactivate.title': 'Diesen Benutzer deaktivieren?',
  'workbench.serverAdmin.deactivate.description':
    'Seine Tokens werden widerrufen und aktive Verbindungen geschlossen. Zum erneuten Zulassen später ' +
    'dieselbe E-Mail neu hinzufügen.',
  'workbench.serverAdmin.deactivate.cta': 'Deaktivieren',
  'workbench.serverAdmin.deactivate.done':
    'Benutzer deaktiviert. Seine Tokens wurden widerrufen und aktive Verbindungen geschlossen.',
  'workbench.serverAdmin.deactivate.failed': 'Deaktivieren fehlgeschlagen: {message}',

  // ── Grants editor ──────────────────────────────────────────────────
  'workbench.serverAdmin.grants.roleViewer': 'Betrachter',
  'workbench.serverAdmin.grants.roleEditor': 'Bearbeiter',
  'workbench.serverAdmin.grants.roleOwner': 'Eigentümer',
  'workbench.serverAdmin.grants.none': 'Noch kein Zugriff auf Arbeitsbereiche.',
  'workbench.serverAdmin.grants.idpTooltip':
    'Gewährt durch die Zuordnung des Identitätsanbieters. Ein Widerruf hält nur, bis die nächste ' +
    'SSO-Anmeldung sie erneut anwendet.',
  'workbench.serverAdmin.grants.workspacePlaceholder': 'Arbeitsbereich',
  'workbench.serverAdmin.grants.everyWorkspace': 'Auf jedem Arbeitsbereich gewährt.',
  'workbench.serverAdmin.grants.grantFailed': 'Gewähren fehlgeschlagen: {message}',
  'workbench.serverAdmin.grants.revokeFailed': 'Widerruf fehlgeschlagen: {message}',
  'workbench.serverAdmin.grants.remove': 'Entfernen',
  'workbench.serverAdmin.grants.undo': 'Rückgängig',
  'workbench.serverAdmin.grants.addPlaceholder': 'Zu einem Arbeitsbereich hinzufügen',
  'workbench.serverAdmin.grants.add': 'Hinzufügen',

  // ── Password modal ─────────────────────────────────────────────────
  'workbench.serverAdmin.password.setTitle': 'Passwort festlegen — {name}',
  'workbench.serverAdmin.password.resetTitle': 'Passwort zurücksetzen — {name}',
  'workbench.serverAdmin.password.explainer':
    'Der Benutzer meldet sich mit seiner E-Mail und diesem Passwort am Web-Zugang des Servers an. Teile es ' +
    'der Person direkt mit — es wird auf dem Server gehasht und lässt sich nicht wieder auslesen.',
  'workbench.serverAdmin.password.placeholder': 'Neues Passwort (mindestens 8 Zeichen)',
  'workbench.serverAdmin.password.setCta': 'Passwort festlegen',
  'workbench.serverAdmin.password.resetCta': 'Passwort zurücksetzen',
  'workbench.serverAdmin.password.removeCta': 'Passwort entfernen',
  'workbench.serverAdmin.password.setDone': 'Passwort festgelegt.',
  'workbench.serverAdmin.password.removedDone': 'Passwort entfernt.',
  'workbench.serverAdmin.password.updateFailed': 'Passwort konnte nicht aktualisiert werden: {message}',
  'workbench.serverAdmin.password.needsEmail': 'Lege zuerst eine E-Mail fest — Nutzer melden sich damit an.',
  'workbench.serverAdmin.password.label': 'Passwort',
  'workbench.serverAdmin.password.isSet': 'Festgelegt',

  // ── Email modal (the client sign-in plan D5) ────────────────────────
  'workbench.serverAdmin.email.setTitle': 'E-Mail festlegen — {name}',
  'workbench.serverAdmin.email.explainer':
    'Nutzer melden sich mit ihrer E-Mail an — auf der Seite des Servers und von jedem Client aus. Ohne E-Mail kann sich dieser Nutzer auf keinem Weg anmelden.',
  'workbench.serverAdmin.email.setCta': 'E-Mail festlegen',
  'workbench.serverAdmin.email.setDone': 'E-Mail festgelegt.',
  'workbench.serverAdmin.email.updateFailed': 'E-Mail konnte nicht festgelegt werden: {message}',

  // ── Git email modal ────────────────────────────────────────────────
  'workbench.serverAdmin.gitEmail.setTitle': 'Git-E-Mail festlegen — {name}',
  'workbench.serverAdmin.gitEmail.changeTitle': 'Git-E-Mail ändern — {name}',
  'workbench.serverAdmin.gitEmail.explainer':
    'Commits, die die Arbeit dieses Benutzers tragen, werden mit dieser Adresse verfasst und verweisen so auf ' +
    'sein Git-Hosting-Profil. Ohne eine wird die Verzeichnis-E-Mail verwendet, danach eine noreply-Adresse.',
  'workbench.serverAdmin.gitEmail.placeholder': 'E-Mail des Commit-Autors',
  'workbench.serverAdmin.gitEmail.setCta': 'Git-E-Mail festlegen',
  'workbench.serverAdmin.gitEmail.changeCta': 'Git-E-Mail ändern',
  'workbench.serverAdmin.gitEmail.removeCta': 'Überschreibung entfernen',
  'workbench.serverAdmin.gitEmail.setDone': 'Git-E-Mail festgelegt.',
  'workbench.serverAdmin.gitEmail.removedDone': 'Git-E-Mail-Überschreibung entfernt.',
  'workbench.serverAdmin.gitEmail.updateFailed': 'Git-E-Mail konnte nicht aktualisiert werden: {message}',
  'workbench.serverAdmin.gitEmail.label': 'Git-E-Mail',
  'workbench.serverAdmin.gitEmail.sameAsEmail': 'Wie die E-Mail',

  // ── Funktionsrollen ────────────────────────────────────────────────
  'workbench.serverAdmin.roles.daemonAdmin': 'Administrator',
  'workbench.serverAdmin.roles.createWorkspaces': 'Workspaces erstellen',
  'workbench.serverAdmin.roles.daemonAdminGranted': 'Jetzt Administrator.',
  'workbench.serverAdmin.roles.daemonAdminRevoked': 'Administrator-Rolle entzogen.',
  'workbench.serverAdmin.roles.createWorkspacesGranted': 'Kann jetzt Workspaces erstellen.',
  'workbench.serverAdmin.roles.createWorkspacesRevoked': 'Kann keine Workspaces mehr erstellen.',
  'workbench.serverAdmin.roles.lastAdmin':
    'dies ist der einzige Administrator — machen Sie zuerst jemand anderen zum Administrator',
  'workbench.serverAdmin.roles.updateFailed': 'Rolle konnte nicht geändert werden: {message}',
  'workbench.serverAdmin.roles.daemonAdminSays':
    'Verwaltet Benutzer, Geräte und Berichte. Öffnet von sich aus keinen Arbeitsbereich.',
  'workbench.serverAdmin.roles.createWorkspacesSays': 'Darf in dieser Organisation neue Arbeitsbereiche erstellen.',

  // ── Git section ────────────────────────────────────────────────────
  'workbench.serverAdmin.git.sectionTitle': 'Git',
  'workbench.serverAdmin.git.workspaceLabel': 'Arbeitsbereich',
  'workbench.serverAdmin.git.description':
    'Jeder Arbeitsbereich dieses Servers und der Ordner, in den seine Arbeit committet wird. Pfade liegen auf der Festplatte des Servers.',
  'workbench.serverAdmin.git.searchPlaceholder': 'Arbeitsbereiche suchen',
  'workbench.serverAdmin.git.noMatch': 'Kein Arbeitsbereich passt.',
  'workbench.serverAdmin.git.empty': 'Dieser Server hat noch keinen Arbeitsbereich',
  'workbench.serverAdmin.git.columnBranch': 'Branch',
  'workbench.serverAdmin.git.columnChanges': 'Änderungen',
  'workbench.serverAdmin.git.columnRemote': 'Remote',
  'workbench.serverAdmin.git.columnLastCommit': 'Letzter Commit',
  'workbench.serverAdmin.git.noFolder': 'Kein Ordner',
  'workbench.serverAdmin.git.withFolder': 'Mit Ordner',
  'workbench.serverAdmin.git.detached': 'Losgelöst',
  'workbench.serverAdmin.git.clean': 'Sauber',
  'workbench.serverAdmin.git.uncommitted': '{count} nicht committet',
  'workbench.serverAdmin.git.uncommittedChanges': 'Nicht committete Änderungen',
  'workbench.serverAdmin.git.inSync': 'Synchron',
  'workbench.serverAdmin.git.ahead': '{count} voraus',
  'workbench.serverAdmin.git.behind': '{count} zurück',
  'workbench.serverAdmin.git.filterAhead': 'Voraus',
  'workbench.serverAdmin.git.filterBehind': 'Zurück',
  'workbench.serverAdmin.git.noRemote': 'Kein Remote',
  'workbench.serverAdmin.git.noCommits': 'Noch keine Commits',
  'workbench.serverAdmin.git.recentCommits': 'Letzte Commits',
  'workbench.serverAdmin.git.onBranch': 'Auf Branch',
  'workbench.serverAdmin.git.pickBranch': 'Branch wählen',
  'workbench.serverAdmin.git.showMore': 'Mehr anzeigen',
  'workbench.serverAdmin.git.showFewer': 'Weniger anzeigen',

  // ── Audit reports ──────────────────────────────────────────────────
  'workbench.serverAdmin.audit.description':
    'Jede Berechtigungsentscheidung dieses Servers und jede Gerätezulassung, die neueste zuerst.',
  'workbench.serverAdmin.audit.capAdmission': 'Zulassung (Verbindung)',
  'workbench.serverAdmin.audit.capAdminPlane': 'Verwaltungsebene',
  'workbench.serverAdmin.audit.capOperatorPlane': 'Nur Betreiber',
  'workbench.serverAdmin.audit.capSsoGrant': 'SSO-Gewährung (Zuordnung)',
  'workbench.serverAdmin.audit.capSsoRevoke': 'SSO-Widerruf (Zuordnung)',
  'workbench.serverAdmin.audit.capSsoAdmin': 'SSO-Admin (deklariert)',
  'workbench.serverAdmin.audit.capDeviceLogin': 'Geräteanmeldung (genehmigt)',
  'workbench.serverAdmin.audit.capWorkspaceRead': 'Arbeitsbereich lesen',
  'workbench.serverAdmin.audit.capWorkspaceWrite': 'Arbeitsbereich schreiben',
  'workbench.serverAdmin.audit.capWorkspaceList': 'Arbeitsbereiche auflisten',
  'workbench.serverAdmin.audit.searchPlaceholder': 'Gesamtes Protokoll durchsuchen',
  'workbench.serverAdmin.audit.rangeLastHour': 'Letzte Stunde',
  'workbench.serverAdmin.audit.rangeLast24Hours': 'Letzte 24 Stunden',
  'workbench.serverAdmin.audit.rangeLast7Days': 'Letzte 7 Tage',
  'workbench.serverAdmin.audit.rangeLast30Days': 'Letzte 30 Tage',
  'workbench.serverAdmin.audit.colWhen': 'Wann',
  'workbench.serverAdmin.audit.colOutcome': 'Ergebnis',
  'workbench.serverAdmin.audit.colEvent': 'Ereignis',
  'workbench.serverAdmin.audit.colCapability': 'Capability',
  'workbench.serverAdmin.audit.colWorkspace': 'Arbeitsbereich',
  'workbench.serverAdmin.audit.outcomeAllowed': 'Erlaubt',
  'workbench.serverAdmin.audit.outcomeDenied': 'Abgelehnt',
  'workbench.serverAdmin.audit.reasonNoCurrentUser': 'Niemand war angemeldet',
  'workbench.serverAdmin.audit.reasonWorkspaceIdRequired': 'Kein Arbeitsbereich wurde genannt',
  'workbench.serverAdmin.audit.reasonNoWorkspaceRole': 'Kein Mitglied des Arbeitsbereichs',
  'workbench.serverAdmin.audit.reasonInsufficientRole': 'Die Rolle erlaubt es nicht',
  'workbench.serverAdmin.audit.reasonWorkspaceCreateNotGranted': 'Darf keine Arbeitsbereiche erstellen',
  'workbench.serverAdmin.audit.reasonNotAdmin': 'Kein Serveradministrator',
  'workbench.serverAdmin.audit.reasonNotOperator': 'Nur der Betreiber des Servers darf das',
  'workbench.serverAdmin.audit.reasonUnknownCapability': 'Der Server kennt diese Berechtigung nicht',
  'workbench.serverAdmin.audit.reasonAuthRequired': 'Nicht angemeldet',
  'workbench.serverAdmin.audit.reasonSeatLimit': 'Der Server ist an seinem Platzlimit',
  'workbench.serverAdmin.audit.reasonServiceLimit': 'Der Server ist an seinem Limit für Dienstkonten',
  'workbench.serverAdmin.audit.reasonPersonalSeatsDisabled': 'Einzelplätze sind ausgeschaltet',
  'workbench.serverAdmin.audit.reasonPersonalLicenseInvalid': 'Der Einzelplatzschlüssel ist ungültig',
  'workbench.serverAdmin.audit.reasonPersonalLicenseMismatch': 'Der Einzelplatzschlüssel gehört jemand anderem',
  'workbench.serverAdmin.audit.reasonPersonalLicenseNoIdentity': 'Der Einzelplatzschlüssel nennt niemanden',
  'workbench.serverAdmin.audit.openAsked': 'Was angefragt wurde',
  'workbench.serverAdmin.audit.openWho': 'Wer, wo und wann',
  'workbench.serverAdmin.audit.openLine': 'Die Zeile, wie der Export sie schreibt',
  'workbench.serverAdmin.audit.factPermission': 'Berechtigung',
  'workbench.serverAdmin.audit.factReason': 'Grund',
  'workbench.serverAdmin.audit.factUserId': 'Benutzer-ID',
  'workbench.serverAdmin.audit.factWorkspaceId': 'Arbeitsbereichs-ID',
  'workbench.serverAdmin.audit.noSuchUser': 'Kein solcher Benutzer im Verzeichnis',
  'workbench.serverAdmin.audit.refresh': 'Aktualisieren',
  'workbench.serverAdmin.audit.exportJsonl': 'JSONL exportieren',
  'workbench.serverAdmin.audit.empty': 'Noch keine Audit-Zeilen',
  'workbench.serverAdmin.audit.noMatch': 'Keine Audit-Zeile passt.',
  'workbench.serverAdmin.audit.readingOlder': 'Ältere Zeilen werden gelesen…',
  'workbench.serverAdmin.audit.endOfLog': 'Das Ende des Protokolls',

  // ── What narrows a list, on every Administration page that is one ──
  'workbench.serverAdmin.list.countShown': '{shown} von {total}',
  'workbench.serverAdmin.list.countAndMore': '{count}+',
  'workbench.serverAdmin.list.filterBy': 'Filter: {column}',
  'workbench.serverAdmin.list.clear': 'Zurücksetzen',
  'workbench.serverAdmin.list.clearFilters': 'Filter zurücksetzen',
  'workbench.serverAdmin.list.last24Hours': 'Letzte 24 Stunden',
  'workbench.serverAdmin.list.last7Days': 'Letzte 7 Tage',
  'workbench.serverAdmin.list.over30Days': 'Vor über 30 Tagen',
  'workbench.serverAdmin.list.never': 'Nie',
  'workbench.serverAdmin.list.unknownType': 'Unbekannt',
  'workbench.serverAdmin.list.noAccess': 'Kein Zugriff',

  // ── Paired devices page ────────────────────────────────────────────
  'workbench.serverAdmin.devices.searchPlaceholder': 'Nach Beschriftung oder Benutzer suchen',
  'workbench.serverAdmin.devices.groupDevices': 'Geräte',
  'workbench.serverAdmin.devices.groupSessions': 'Anmeldesitzungen',
  'workbench.serverAdmin.devices.countEnded': 'Widerrufen oder abgelaufen',
  'workbench.serverAdmin.devices.devicesHint': 'Jedes verbindet sich mit einem eigenen Zugriffstoken.',
  'workbench.serverAdmin.devices.sessionsHint':
    'Eine Anmeldung beginnt eine Sitzung; sie endet von selbst oder wenn sie widerrufen wird.',
  'workbench.serverAdmin.devices.endedHint':
    'Sie können sich nicht mehr verbinden; sie bleiben zur Nachverfolgung erhalten.',
  'workbench.serverAdmin.devices.columnDevice': 'Gerät',
  'workbench.serverAdmin.devices.columnStatus': 'Status',
  'workbench.serverAdmin.devices.columnLastUsed': 'Zuletzt genutzt',
  'workbench.serverAdmin.devices.stateConnected': 'Verbunden',
  'workbench.serverAdmin.devices.stateNotConnected': 'Nicht verbunden',
  'workbench.serverAdmin.devices.stateRevoked': 'Widerrufen',
  'workbench.serverAdmin.devices.stateExpired': 'Abgelaufen',
  'workbench.serverAdmin.devices.neverUsed': 'Nie verwendet',
  'workbench.serverAdmin.devices.neverSeen': 'Nie gesehen',
  'workbench.serverAdmin.devices.noUser': 'Kein Benutzer',
  'workbench.serverAdmin.devices.noLabel': 'Ohne Beschriftung',
  'workbench.serverAdmin.devices.kind.extension': 'Browser-Erweiterung',
  'workbench.serverAdmin.devices.kind.desktop': 'Desktop-App',
  'workbench.serverAdmin.devices.kind.web': 'Browser-Tab',
  'workbench.serverAdmin.devices.kind.cli': 'Kommandozeile',
  'workbench.serverAdmin.devices.kind.daemon': 'Server',
  'workbench.serverAdmin.devices.kind.agent': 'Agent',
  'workbench.serverAdmin.devices.runsOn': '{what} unter {os}',
  'workbench.serverAdmin.devices.factLabel': 'Beschriftung',
  'workbench.serverAdmin.devices.factId': 'ID',
  'workbench.serverAdmin.devices.empty': 'Noch keine Geräte',
  'workbench.serverAdmin.devices.emptyHint':
    'Erzeuge einen Token und füge ihn auf einem Gerät ein, oder kopple ein Gerät und lass es den Code eingeben.',
  'workbench.serverAdmin.devices.emptySessions': 'Keine Anmeldesitzung ist offen',
  'workbench.serverAdmin.devices.emptyEnded': 'Nichts wurde widerrufen oder ist abgelaufen',
  'workbench.serverAdmin.devices.noMatch': 'Kein Gerät und keine Sitzung passt.',
  'workbench.serverAdmin.devices.generateSays':
    'Ein Token ist ein Geheimnis, das du selbst in ein Gerät einfügst oder einem Skript gibst. Er wird einmal angezeigt.',
  'workbench.serverAdmin.devices.generateNamePlaceholder': 'z. B. CI deploy',
  'workbench.serverAdmin.devices.advanced': 'Erweitert',
  'workbench.serverAdmin.devices.new.ownerLabel': 'Für wen ist es?',
  'workbench.serverAdmin.devices.new.ownerRequired': 'Wähle, für wen es ist.',
  'workbench.serverAdmin.devices.new.ownerPeople': 'Personen',
  'workbench.serverAdmin.devices.new.ownerServices': 'Dienstkonten',
  'workbench.serverAdmin.devices.new.ownerNobodyGroup': 'Niemand',
  'workbench.serverAdmin.devices.new.ownerNobody': 'Niemand — der Server selbst',
  'workbench.serverAdmin.devices.new.ownerSaysUser': 'Es verbindet sich als {name} und darf, was {name} darf.',
  'workbench.serverAdmin.devices.new.ownerSaysNobody':
    'Es verbindet sich als der Server selbst und darf alles, was ein Administrator darf.',
  'workbench.serverAdmin.devices.new.nameLabel': 'Name',
  'workbench.serverAdmin.devices.new.nameRequired': 'Gib ihm einen Namen.',
  'workbench.serverAdmin.devices.new.nameHint': 'Die Liste zeigt es unter diesem Namen.',
  'workbench.serverAdmin.devices.new.kindLabel': 'Was verbindest du?',
  'workbench.serverAdmin.devices.new.kindRequired': 'Wähle, was du verbindest.',
  'workbench.serverAdmin.devices.new.kindCli': 'Kommandozeile oder Skript',
  'workbench.serverAdmin.devices.new.kindSays.browsers': 'Chrome, Edge, Firefox oder Safari',
  'workbench.serverAdmin.devices.new.kindSays.systems': 'macOS, Windows oder Linux',
  'workbench.serverAdmin.devices.new.kindSays.desktop': 'Eine App auf einem Rechner',
  'workbench.serverAdmin.devices.new.kindSays.extension': 'Eine App in einem Browser',
  'workbench.serverAdmin.devices.new.kindSays.cli': 'Ein Skript, ein Job oder ein Terminal',
  'workbench.serverAdmin.devices.new.ownerSearch': 'Personen und Dienstkonten suchen',
  'workbench.serverAdmin.devices.new.ownerNoMatch': 'Niemand passt.',
  'workbench.serverAdmin.devices.new.ownerNobodyUnder': 'Kein Benutzer: alles, was ein Administrator darf',
  'workbench.serverAdmin.devices.new.ownerChange': 'Ändern',
  'workbench.serverAdmin.devices.pair.says':
    'Das Gerät bekommt einen 6-stelligen Code zum Eintippen. Kein Token geht durch deine Hände.',
  'workbench.serverAdmin.devices.pair.namePlaceholder': 'z. B. Janes Laptop',
  'workbench.serverAdmin.devices.pair.start': 'Code holen',
  'workbench.serverAdmin.devices.pair.waiting': 'Warten, bis das Gerät den Code annimmt…',
  'workbench.serverAdmin.devices.pair.otherAddresses': 'Weitere Adressen dieses Servers',
  'workbench.serverAdmin.devices.pair.thisComputer': 'dieser Computer',
  'workbench.serverAdmin.devices.pair.linkSays':
    'Kein Feld für einen Code auf dem Gerät? Öffne dort diesen Link. Seine Seite gibt einen Token zum Einfügen.',
  'workbench.serverAdmin.devices.pair.pairedTitle': '{name} ist gekoppelt',
  'workbench.serverAdmin.devices.pair.pairedSays': 'Es steht jetzt in der Liste und verbindet sich von selbst.',
  'workbench.serverAdmin.devices.pair.expiredTitle': 'Der Code ist abgelaufen',
  'workbench.serverAdmin.devices.pair.expiredSays': 'Nichts wurde gekoppelt. Ein neuer Code gilt 5 Minuten.',
  'workbench.serverAdmin.devices.pair.again': 'Neuen Code holen',
  'workbench.serverAdmin.devices.steps.settings': 'Einstellungen',
  'workbench.serverAdmin.devices.steps.address.lead': 'Trage bei',
  'workbench.serverAdmin.devices.steps.address.tail': 'diese Adresse ein:',
  'workbench.serverAdmin.devices.steps.code.lead': 'Wähle',
  'workbench.serverAdmin.devices.steps.code.tail': 'und tippe diesen Code ein:',
  'workbench.serverAdmin.devices.steps.token.lead': 'Wähle',
  'workbench.serverAdmin.devices.steps.token.tail': 'und füge den Token ein.',
  'workbench.serverAdmin.devices.steps.command': 'Führe dies einmal auf dem Rechner aus, auf dem das Skript läuft:',
  'workbench.serverAdmin.devices.steps.commandOr': 'Oder halte den Token in OH_TOKEN bereit, wo das Skript läuft.',
  'workbench.serverAdmin.devices.summary.forUser': '{kind} · für {name}',
  'workbench.serverAdmin.devices.summary.forNobody': '{kind} · für den Server selbst',
  'workbench.serverAdmin.devices.cards.open.title': '{page} öffnen',
  'workbench.serverAdmin.devices.cards.open.lead': 'Gehe auf dem Gerät in OpenHeaders unter',
  'workbench.serverAdmin.devices.cards.open.tail': 'zu:',
  'workbench.serverAdmin.devices.cards.address.title': 'Adresse eintragen',
  'workbench.serverAdmin.devices.cards.address.unknown': 'Die Adresse dieses Servers',
  'workbench.serverAdmin.devices.cards.code.title': 'Code eintippen',
  'workbench.serverAdmin.devices.cards.paste.title': 'Token einfügen',
  'workbench.serverAdmin.devices.token.title': 'Der Token',
  'workbench.serverAdmin.devices.token.once': 'wird einmal gezeigt',
  'workbench.serverAdmin.devices.revokeSessionBody':
    'Der Benutzer wird sofort abgemeldet und getrennt. Er meldet sich erneut an, um zurückzukommen.',
  'workbench.serverAdmin.devices.openClient': 'Client',
  'workbench.serverAdmin.devices.openToken': 'Token',
  'workbench.serverAdmin.devices.openSession': 'Sitzung',
  'workbench.serverAdmin.devices.factKind': 'Art',
  'workbench.serverAdmin.devices.factBrowser': 'Browser',
  'workbench.serverAdmin.devices.factSystem': 'Betriebssystem',
  'workbench.serverAdmin.devices.factMachine': 'Gerätename',
  'workbench.serverAdmin.devices.factAdded': 'Hinzugefügt',
  'workbench.serverAdmin.devices.factSignedIn': 'Angemeldet',
  'workbench.serverAdmin.devices.factExpires': 'Läuft ab',
  'workbench.serverAdmin.devices.nothingSaid': 'Sein Client hat nicht gesagt, was er ist.',
} as const satisfies Catalog;
