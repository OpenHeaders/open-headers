/**
 * Workbench variables station — German. Mirrors
 * `catalogs/en/workbench-variables.ts` key for key. Technical plane
 * raw inside keyed sentences: `{{live.NAME}}` reference syntax, TOTP
 * algorithm names, PEM / Base32 / TOTP spec vocabulary, {name} /
 * {message} holes. Page titles reuse the sidebar names minted by the
 * variables doc body (Arbeitsbereich-Variablen, Live-Variablen,
 * Umgebungen, `Vault` raw); the Scope panel section titles reuse its
 * „Im Geltungsbereich“ / „Alle Geltungsbereiche“ labels,
 * Geltungsbereich throughout (separate-referent law), einfache
 * Referenz for bare refs, Namensraum for namespace. Lowercase en
 * `vault` in prose stays `vault` (per-case token law — Der vault
 * konnte …); capitalized `Vault` stays Vault. Der Seed raw; capture
 * = die Erfassung (panel-docs mint). MINTS: resolver = der Resolver
 * (raw); binding = die Bindung; Überschreibung = the live override
 * marker (rides the Überschreiben op-noun family).
 */

import { plural } from '../../runtime';
import type { Catalog } from '../../types';

export const workbenchVariables = {
  // ── Shared table chrome (VariableTable + VariableTableRow) ─────────
  'workbench.variables.table.headerVariable': 'Variable',
  'workbench.variables.table.headerSecret': 'Secret',
  'workbench.variables.table.headerValue': 'Wert',
  'workbench.variables.table.namePlaceholder': 'Name',
  'workbench.variables.table.valuePlaceholder': 'Wert',
  'workbench.variables.table.addVariable': 'Variable hinzufügen…',
  'workbench.variables.table.addSecret': 'Secret hinzufügen…',
  'workbench.variables.table.enableRow': 'Variable aktivieren',
  'workbench.variables.table.disableRow': 'Variable deaktivieren',
  'workbench.variables.table.markSensitive': 'Als sensibel markieren',
  'workbench.variables.table.unmarkSensitive': 'Markierung als sensibel aufheben',
  'workbench.variables.table.showValue': 'Wert anzeigen',
  'workbench.variables.table.hideValue': 'Wert verbergen',
  'workbench.variables.table.kindText': 'Text',
  'workbench.variables.table.kindTotp': 'TOTP',
  'workbench.variables.table.kindCertificate': 'Zertifikat',
  'workbench.variables.table.kindSecretManager': 'Secret-Manager',
  'workbench.variables.table.smProvider.onepassword': '1Password',
  'workbench.variables.table.smProvider.bitwarden': 'Bitwarden',
  'workbench.variables.table.smProvider.oskeychain': 'Anmeldedatenspeicher des Systems',
  'workbench.variables.table.smProvider.awssm': 'AWS Secrets Manager',
  'workbench.variables.table.smProvider.azurekv': 'Azure Key Vault',
  'workbench.variables.table.smProvider.hashivault': 'HashiCorp Vault',
  'workbench.variables.table.smField.provider': 'Anbieter',
  'workbench.variables.table.smField.vault': 'Vault',
  'workbench.variables.table.smField.item': 'Element',
  'workbench.variables.table.smField.field': 'Feld',
  'workbench.variables.table.smField.account': 'Konto',
  'workbench.variables.table.smField.secretId': 'Secret-ID',
  'workbench.variables.table.smField.service': 'Dienst',
  'workbench.variables.table.smField.name': 'Name',
  'workbench.variables.table.smField.stage': 'Stage',
  'workbench.variables.table.smField.region': 'Region',
  'workbench.variables.table.smField.profile': 'Profil',
  'workbench.variables.table.smField.vaultUrl': 'Vault-URL',
  'workbench.variables.table.smField.version': 'Version',
  'workbench.variables.table.smField.mount': 'Mount',
  'workbench.variables.table.smField.path': 'Pfad',
  'workbench.variables.table.smField.key': 'Schlüssel',
  'workbench.variables.table.smField.serverUrl': 'Server-URL',
  'workbench.variables.table.smFieldOptional': '{label} (optional)',
  'workbench.variables.table.smStatus.notTested': 'Nicht getestet',
  'workbench.variables.table.smStatus.connected': 'Verbunden',
  'workbench.variables.table.smStatus.connectedDetail': 'Der letzte Kontakt war um {time} erfolgreich.',
  'workbench.variables.table.smStatus.notInstalled': 'Auf diesem Gerät nicht verfügbar',
  'workbench.variables.table.smStatus.integrationDisabled': 'Integration deaktiviert',
  'workbench.variables.table.smStatus.noCredentials': 'Keine Anmeldedaten konfiguriert',
  'workbench.variables.table.smStatus.locked': 'Gesperrt',
  'workbench.variables.table.smStatus.denied': 'Zugriff verweigert',
  'workbench.variables.table.smStatus.unreachable': 'Nicht erreichbar',
  'workbench.variables.table.smStatus.brokerUnreachable': 'Desktop-App verbinden',
  'workbench.variables.table.smStatus.noConnection': 'Keine Verbindung ausgewählt',
  'workbench.variables.table.smStatus.guidance.onepassword.connected':
    '1Password fragt nach 10 Minuten Inaktivität erneut um Freigabe; die nächste Verwendung löst die Abfrage aus.',
  'workbench.variables.table.smStatus.guidance.onepassword.unreachable':
    'Die 1Password-App hat die Verbindung nicht angenommen. Prüfe, ob der Kontoname mit ihrer Seitenleiste übereinstimmt und ob Einstellungen › Entwickler › Mit 1Password-SDKs integrieren eingeschaltet ist.',
  'workbench.variables.table.smConnection': 'Verbindung',
  'workbench.variables.table.smConnectionPlaceholder': 'Verbindung …',
  'workbench.variables.table.smConnectionDesktopOnly': 'In der Desktop-App einrichten',
  'workbench.variables.table.smConnectionConnectDesktop': 'Desktop-App verbinden',
  'workbench.variables.table.smConnectionNone': 'Noch keine Verbindung für diesen Anbieter',
  'workbench.variables.table.smConnectionManage': 'Verwalten …',
  'workbench.variables.table.smField.auth': 'Authentifizierung',
  'workbench.variables.table.smField.auth.app': 'Desktop-App (biometrisch)',
  'workbench.variables.table.smField.auth.serviceAccount': 'Dienstkonto-Token (Umgebung)',
  'workbench.variables.table.smField.auth.appHint':
    'Benötigt die 1Password-App mit eingeschaltetem Einstellungen › Entwickler › Mit 1Password-SDKs integrieren; der Kontoname ist der aus ihrer Seitenleiste.',
  'workbench.variables.table.smField.namespace': 'Namespace',
  'workbench.variables.table.smField.authMethod': 'Authentifizierungsmethode',
  'workbench.variables.table.smField.authMethod.token': 'Token',
  'workbench.variables.table.smField.authMethod.approle': 'AppRole',
  'workbench.variables.table.smField.authMethod.oidc': 'OIDC',
  'workbench.variables.secretManagers.addDesktopOnly': 'Verbindungen fügst du in der Desktop-App hinzu.',
  'workbench.variables.secretManagers.editDesktopOnly':
    'Verbindungen bearbeitest oder entfernst du in der Desktop-App.',
  'workbench.variables.secretManagers.add': 'Verbindung hinzufügen',
  'workbench.variables.secretManagers.empty': 'Noch keine Secret-Manager-Verbindungen',
  'workbench.variables.secretManagers.emptyHint':
    'Verbinden Sie einen Secret-Manager einmal; Vault-Einträge verweisen dann über ihn per Pfad auf Secrets, und das Secret wird nur beim Ausführen einer Anfrage abgerufen.',
  'workbench.variables.secretManagers.header.label': 'Name',
  'workbench.variables.secretManagers.header.provider': 'Anbieter',
  'workbench.variables.secretManagers.header.target': 'Konto oder Server',
  'workbench.variables.secretManagers.header.status': 'Status',
  'workbench.variables.secretManagers.row.test': 'Testen',
  'workbench.variables.secretManagers.row.edit': 'Bearbeiten',
  'workbench.variables.secretManagers.row.remove': 'Entfernen',
  'workbench.variables.secretManagers.form.provider': 'Anbieter',
  'workbench.variables.secretManagers.form.label': 'Name',
  'workbench.variables.secretManagers.form.labelPlaceholder': 'Arbeit',
  'workbench.variables.secretManagers.form.save': 'Speichern',
  'workbench.variables.secretManagers.form.cancel': 'Abbrechen',
  'workbench.variables.secretManagers.form.incomplete': 'Füllen Sie die Pflichtfelder aus.',
  'workbench.variables.secretManagers.test.ok': 'Verbunden – {label} ist auf diesem Gerät autorisiert.',
  'workbench.variables.secretManagers.test.failed': 'Verbindung nicht möglich: {detail}',
  'workbench.variables.secretManagers.saveFailedDetail': 'Verbindung konnte nicht gespeichert werden: {message}',
  'workbench.variables.secretManagers.browserNote':
    'Secret-Manager-Verbindungen liegen in der Desktop-App. Öffnen Sie sie, um eine hinzuzufügen oder zu testen.',
  'workbench.variables.secretManagers.browserNoteConnected':
    'Diese Verbindungen gehören der Desktop-App. Teste sie von hier aus; hinzufügen oder bearbeiten kannst du sie in der Desktop-App.',
  'workbench.variables.table.smInfo.exampleCaption': 'Beispiel für Verbindung und Verweis',
  'workbench.variables.table.smInfo.referenceTitle': 'Verweis',
  'workbench.variables.table.smInfo.fieldsHeading': 'Felder',
  'workbench.variables.table.smInfo.reference':
    'Der Pfad zu einem Secret im Manager. Der Wert wird nur beim Ausführen einer Anfrage über die Verbindung abgerufen und nie hier gespeichert.',
  'workbench.variables.table.smInfo.label':
    'Dein eigener Name für diese Verbindung – das, was die Verbindungsauswahl der Vault-Zeile anzeigt. Er erreicht den Manager nie.',
  'workbench.variables.table.smInfo.provider.onepassword':
    'Secrets bleiben in 1Password. Ein Vault-Eintrag nennt einen vault, ein Element und ein Feld; der Wert wird nur beim Ausführen einer Anfrage über die 1Password-App auf diesem Gerät (sie bittet dich um Freigabe) oder ein Dienstkonto-Token abgerufen.',
  'workbench.variables.table.smInfo.provider.bitwarden':
    'Secrets bleiben im Bitwarden Secrets Manager. Ein Vault-Eintrag nennt ein Secret über seine ID; der Wert wird nur beim Ausführen einer Anfrage mit dem Zugriffstoken des Maschinenkontos auf diesem Gerät abgerufen.',
  'workbench.variables.table.smInfo.provider.oskeychain':
    'Secrets bleiben im Anmeldedatenspeicher dieses Computers – macOS-Schlüsselbund, Windows-Anmeldeinformationsverwaltung oder Secret Service unter Linux. Ein Vault-Eintrag nennt einen Dienst und ein Konto; der Wert wird nur beim Ausführen einer Anfrage gelesen.',
  'workbench.variables.table.smInfo.provider.awssm':
    'Secrets bleiben im AWS Secrets Manager. Ein Vault-Eintrag nennt ein Secret und optional eine Stufe; der Wert wird nur beim Ausführen einer Anfrage mit den AWS-Anmeldedaten dieses Geräts abgerufen.',
  'workbench.variables.table.smInfo.provider.azurekv':
    'Secrets bleiben im Azure Key Vault. Ein Vault-Eintrag nennt ein Secret und optional eine Version in einem Key Vault; der Wert wird nur beim Ausführen einer Anfrage mit der Azure-Identität dieses Geräts abgerufen.',
  'workbench.variables.table.smInfo.provider.hashivault':
    'Secrets bleiben im HashiCorp Vault. Ein Vault-Eintrag nennt einen Mount, einen Pfad und einen Schlüssel; der Wert wird nur beim Ausführen einer Anfrage mit der gewählten Authentifizierungsmethode vom Server abgerufen.',
  'workbench.variables.table.smInfo.connection.onepassword.account':
    'Der Kontoname genau so, wie die 1Password-App ihn in ihrer Seitenleiste führt – die App gleicht über diesen Namen ab.',
  'workbench.variables.table.smInfo.connection.onepassword.auth':
    'Wie sich dieses Gerät anmeldet: über die 1Password-Desktop-App, die jede Sitzung von dir freigeben lässt (Touch ID, wo verfügbar), oder über ein Dienstkonto-Token aus OP_SERVICE_ACCOUNT_TOKEN in der Umgebung dieser App für Rechner ohne die App.',
  'workbench.variables.table.smInfo.connection.bitwarden.serverUrl':
    'Leer lassen für bitwarden.com; trage die Adresse eines selbst gehosteten oder EU-Servers ein.',
  'workbench.variables.table.smInfo.connection.awssm.profile':
    'Das benannte Profil aus der AWS-Anmeldedatendatei auf diesem Gerät; leer nutzt die Standard-Anmeldedatenkette.',
  'workbench.variables.table.smInfo.connection.awssm.region':
    'Die Region, in der die Secrets liegen; leer nutzt die Standardregion des Profils oder der Umgebung.',
  'workbench.variables.table.smInfo.connection.azurekv.vaultUrl':
    'Die eigene URL des Key Vault (https://<name>.vault.azure.net) – eine Verbindung pro Key Vault.',
  'workbench.variables.table.smInfo.connection.hashivault.serverUrl':
    'Die Adresse des HashiCorp-Vault-Servers einschließlich Port.',
  'workbench.variables.table.smInfo.connection.hashivault.namespace':
    'Der Namespace auf einem Enterprise-Server; leer für den Root-Namespace.',
  'workbench.variables.table.smInfo.connection.hashivault.authMethod':
    'Wie sich dieses Gerät beim Server authentifiziert: mit einem Token, einer AppRole oder per OIDC über deinen Identitätsanbieter.',
  'workbench.variables.table.smInfo.locator.onepassword.vault':
    'Der 1Password-vault, der das Element enthält, nach Namen.',
  'workbench.variables.table.smInfo.locator.onepassword.item': 'Der Titel des Elements, wie 1Password ihn anzeigt.',
  'workbench.variables.table.smInfo.locator.onepassword.field':
    'Das Feld im Element – password, credential oder die Bezeichnung eines eigenen Felds; schreibe Abschnitt/Feld, wenn das Feld in einem Abschnitt liegt.',
  'workbench.variables.table.smInfo.locator.bitwarden.secretId':
    'Die ID des Secrets im Bitwarden Secrets Manager – die UUID auf seiner Seite.',
  'workbench.variables.table.smInfo.locator.oskeychain.service':
    'Der Dienst, unter dem der Eintrag gespeichert ist – der Name des Eintrags in der Schlüsselbundverwaltung oder das Ziel in der Anmeldeinformationsverwaltung.',
  'workbench.variables.table.smInfo.locator.oskeychain.account': 'Der Kontoname dieses Eintrags.',
  'workbench.variables.table.smInfo.locator.awssm.name': 'Der Name des Secrets oder sein vollständiger ARN.',
  'workbench.variables.table.smInfo.locator.awssm.stage': 'Die zu lesende Staging-Bezeichnung; leer liest AWSCURRENT.',
  'workbench.variables.table.smInfo.locator.azurekv.name': 'Der Name des Secrets im Key Vault.',
  'workbench.variables.table.smInfo.locator.azurekv.version':
    'Eine bestimmte zu lesende Version; leer liest die neueste.',
  'workbench.variables.table.smInfo.locator.hashivault.mount':
    'Der Mount-Pfad der Secrets-Engine – secret für die Standard-KV-Engine.',
  'workbench.variables.table.smInfo.locator.hashivault.path': 'Der Pfad zum Secret unter diesem Mount.',
  'workbench.variables.table.smInfo.locator.hashivault.key': 'Der Schlüssel im Secret, dessen Wert gelesen wird.',
  'workbench.variables.table.certPlaceholder': 'Zertifikat (PEM)',
  'workbench.variables.table.certKeyPlaceholder': 'Privater Schlüssel (PEM)',
  'workbench.variables.table.passphrasePlaceholder': 'Passphrase des Schlüssels (optional)',
  'workbench.variables.table.showCertificate': 'Zertifikat anzeigen',
  'workbench.variables.table.hideCertificate': 'Zertifikat verbergen',
  'workbench.variables.table.seedPlaceholder': 'Base32-Seed',
  'workbench.variables.table.showSeed': 'Seed anzeigen',
  'workbench.variables.table.hideSeed': 'Seed verbergen',
  'workbench.variables.table.totpSummary': '{algorithm} · {digits} Stellen · {period}s',
  'workbench.variables.table.totpSummaryIssuer': '{algorithm} · {digits} Stellen · {period}s · {issuer}',
  'workbench.variables.table.issuerPlaceholder': 'Aussteller',

  // ── Shared page chrome ──────────────────────────────────────────────
  'workbench.variables.variablesCount': 'VARIABLEN ({count})',

  // ── Workspace variables page ────────────────────────────────────────
  'workbench.variables.workspace.title': 'Arbeitsbereich-Variablen',
  'workbench.variables.workspace.description':
    'Geteilt über alle Umgebungen dieses Arbeitsbereichs. Niedrigste Priorität — überschrieben von den ' +
    'Geltungsbereichen Sammlung, Umgebung und vault.',
  'workbench.variables.workspace.saveFailed': 'Arbeitsbereich-Variablen konnten nicht gespeichert werden',
  'workbench.variables.workspace.saveFailedDetail':
    'Arbeitsbereich-Variablen konnten nicht gespeichert werden: {message}',

  // ── Environment page ────────────────────────────────────────────────
  'workbench.variables.environment.notFound': 'Umgebung nicht gefunden.',
  'workbench.variables.environment.activeTag': 'Aktiv',
  'workbench.variables.environment.defaultTag': 'Standard',
  'workbench.variables.environment.defaultTooltip':
    'Der Resolver fällt hierauf zurück, wenn der aktiven Umgebung eine Variable fehlt.',
  'workbench.variables.environment.setActive': 'Aktiv setzen',
  'workbench.variables.environment.setDefault': 'Als Standard festlegen',
  'workbench.variables.environment.unsetDefault': 'Standard aufheben',
  'workbench.variables.environment.setDefaultTooltip':
    'Als Standard festlegen — der Resolver fällt hierauf zurück, wenn der aktiven Umgebung eine Variable fehlt.',
  'workbench.variables.environment.unsetDefaultTooltip':
    'Als Standard aufheben — der Resolver fällt nicht mehr auf diese Umgebung zurück.',
  'workbench.variables.environment.deletedElsewhere': 'Die Umgebung wurde in einem anderen Tab gelöscht',
  'workbench.variables.environment.updateFailed': 'Umgebung konnte nicht aktualisiert werden',
  'workbench.variables.environment.updateFailedDetail': 'Umgebung konnte nicht aktualisiert werden: {message}',

  // ── Collection variables page ───────────────────────────────────────
  'workbench.variables.collection.descriptionRule':
    'Variablen, die jeder Regel in dieser Sammlung zur Verfügung stehen. Überschrieben von den ' +
    'Geltungsbereichen Umgebung und vault; überschreiben den Geltungsbereich des Arbeitsbereichs. Im Klartext ' +
    'gespeichert — nutze den Vault für Secrets.',
  'workbench.variables.collection.descriptionRequest':
    'Variablen, die jeder Anfrage in dieser Sammlung zur Verfügung stehen. Überschrieben von den ' +
    'Geltungsbereichen Umgebung und vault; überschreiben den Geltungsbereich des Arbeitsbereichs. Im Klartext ' +
    'gespeichert — nutze den Vault für Secrets.',
  'workbench.variables.collection.descriptionTemplate':
    'Variablen, die jeder Vorlage in dieser Sammlung zur Verfügung stehen. Überschrieben von den ' +
    'Geltungsbereichen Umgebung und vault; überschreiben den Geltungsbereich des Arbeitsbereichs. Im Klartext ' +
    'gespeichert — nutze den Vault für Secrets.',
  'workbench.variables.collection.deletedElsewhere': 'Die Sammlung wurde in einem anderen Tab gelöscht',
  'workbench.variables.collection.saveFailed': 'Sammlungsvariablen konnten nicht gespeichert werden',
  'workbench.variables.collection.saveFailedDetail': 'Sammlungsvariablen konnten nicht gespeichert werden: {message}',

  // ── Vault page ──────────────────────────────────────────────────────
  'workbench.variables.vault.title': 'Vault',
  'workbench.variables.vault.infoBanner':
    'Vault-Secrets sind im Ruhezustand verschlüsselt, verlassen dieses Gerät nie und haben Vorrang vor jedem ' +
    'anderen Geltungsbereich.',
  'workbench.variables.vault.trustedRootsNote':
    'CA-Zertifikate gesucht? Vertrauenswürdige Zertifikate sind Arbeitsbereichsdaten, keine Geheimnisse — ' +
    'sie haben ihren eigenen Tab.',
  'workbench.variables.vault.trustedRootsLink': 'Vertrauenswürdige Zertifikate öffnen',
  'workbench.variables.vault.secretManagersNote':
    'Konten und Server von Secret-Managern sind Geräteeinstellungen, keine Vault-Einträge.',
  'workbench.variables.vault.secretManagersLink': 'Secret-Manager öffnen',
  'workbench.variables.vault.cipherLocked':
    'Der Secret-Speicher ist gesperrt — das System hat den Zugriff auf seinen Schlüsselbund verweigert, daher ' +
    'können Secrets aus dem vault in dieser Sitzung weder gelesen noch gespeichert werden.',
  'workbench.variables.vault.cipherLockedRelaunch': 'App neu starten',
  'workbench.variables.vault.lockedTitle': 'Vault gesperrt — Schlüssel für den Ruhezustand verloren',
  'workbench.variables.vault.lockedDescription':
    'Die Secrets in diesem vault sind weiterhin auf diesem Gerät gespeichert, lassen sich aber nicht mehr ' +
    'entschlüsseln: Der Schlüssel für den Ruhezustand, der sie versiegelt hat, ist weg (gelöschte ' +
    'Browserdaten, ein neues Profil oder ein zurückgesetzter Erweiterungsschlüssel). Die Bearbeitung ist ' +
    'deaktiviert, damit ein neuer Eintrag die versiegelten Daten nicht überschreiben kann. Gib die Secrets ' +
    'erneut ein, um den vault zu entsperren — die bestehenden Einträge werden ersetzt.',
  'workbench.variables.vault.secretsCount':
    'SECRETS ({strings} String · {totps} TOTP · {certs} Zertifikat · {refs} Secret-Manager)',
  'workbench.variables.vault.saveFailed': 'Der vault konnte nicht gespeichert werden',
  'workbench.variables.vault.saveFailedDetail': 'Der vault konnte nicht gespeichert werden: {message}',

  // ── Live variables list page ────────────────────────────────────────
  'workbench.variables.live.title': 'Live-Variablen',
  'workbench.variables.live.newVariable': 'Neue Live-Variable',
  'workbench.variables.live.descriptionPrefix':
    'Jede Bindung verknüpft einen Namen mit einer Erfassung aus einem Workflow (einer geplanten ' +
    'Anfragekette). In Regeln und Anfragen referenziert als',
  'workbench.variables.live.descriptionSuffix': '.',
  'workbench.variables.live.headerName': 'Name',
  'workbench.variables.live.headerValue': 'Wert',
  'workbench.variables.live.headerWorkflow': 'Workflow',
  'workbench.variables.live.empty':
    'Noch keine Live-Variablen. Erstelle eine, um einen Namen an den erfassten Wert eines Workflows zu binden.',
  'workbench.variables.live.draftMarker': 'Entwurf',
  'workbench.variables.live.offMarker': 'aus',
  'workbench.variables.live.overrideMarker': 'Überschreibung',
  'workbench.variables.live.clickEyeToReveal': 'Klicke auf das Auge zum Aufdecken',
  'workbench.variables.live.showValue': 'Wert anzeigen',
  'workbench.variables.live.hideValue': 'Wert verbergen',
  'workbench.variables.live.notCapturedYet': 'noch nicht erfasst',
  'workbench.variables.live.missingWorkflow': 'Workflow fehlt',
  'workbench.variables.live.refreshNow': 'Workflow jetzt aktualisieren',
  'workbench.variables.live.refreshAria': '{name} aktualisieren',
  'workbench.variables.live.editBinding': 'Bindung bearbeiten (Name / aktiv / Überschreibung)',
  'workbench.variables.live.editAria': '{name} bearbeiten',
  'workbench.variables.live.delete': 'Löschen',
  'workbench.variables.live.deleteAria': '{name} löschen',
  'workbench.variables.live.deleteFailed': '„{name}“ konnte nicht gelöscht werden',

  // ── Variable Scope tool window (Scope panel) ────────────────────────
  'workbench.variables.panel.scope.vault': 'Vault',
  'workbench.variables.panel.scope.environment': 'Umgebung',
  'workbench.variables.panel.scope.collection': 'Sammlung',
  'workbench.variables.panel.scope.workspace': 'Arbeitsbereich',
  'workbench.variables.panel.scope.live': 'Live',
  'workbench.variables.panel.inContextTitle': 'Im Geltungsbereich',
  'workbench.variables.panel.inContextTitleNamed': 'Im Geltungsbereich: {name}',
  'workbench.variables.panel.inContextSummary':
    'Die Variablen, die die aktive Regel, Anfrage oder Vorlage referenziert — jede durch alle ' +
    'Geltungsbereiche aufgelöst, sodass du genau den Wert siehst, der gelten wird. Leer, bis du eine öffnest.',
  'workbench.variables.panel.allScopesTitle': 'Alle Geltungsbereiche',
  'workbench.variables.panel.allScopesSummary':
    'Jede Variable, die über alle Geltungsbereiche hinweg definiert ist, gruppiert nach ' +
    'Auflösungspriorität. Öffne das (i) eines Geltungsbereichs, um zu sehen, wie du ihn referenzierst und wo ' +
    'er rangiert.',
  'workbench.variables.panel.sectionAboutAria': 'Über {title}',
  'workbench.variables.panel.scopeAboutAria': 'Über {scope}-Variablen',
  'workbench.variables.panel.scopeSummary.vault':
    'Secrets pro Nutzer, gespeichert in deinem vault und nie synchronisiert.',
  'workbench.variables.panel.scopeSummary.environment':
    'Variablen aus der aktiven Umgebung, mit Rückfall auf die Standard-Umgebung.',
  'workbench.variables.panel.scopeSummary.collection': 'Variablen, begrenzt auf die aktive Sammlung.',
  'workbench.variables.panel.scopeSummary.workspace': 'Variablen, geteilt über den ganzen Arbeitsbereich.',
  'workbench.variables.panel.scopeSummary.live': 'Ein Workflow-gestützter Wert, aufgelöst aus dem letzten Lauf.',
  'workbench.variables.panel.scopeInfo.title': '{label} {qualifier}',
  'workbench.variables.panel.scopeInfo.qualifierSecret': 'Secret',
  'workbench.variables.panel.scopeInfo.qualifierVariable': 'Variable',
  'workbench.variables.panel.scopeInfo.writePrefix': 'Schreibe',
  'workbench.variables.panel.scopeInfo.liveOnlyMiddle': 'nur — nicht einfach als',
  'workbench.variables.panel.scopeInfo.orJustMiddle': 'oder einfach',
  'workbench.variables.panel.scopeInfo.sentenceEnd': '.',
  'workbench.variables.panel.scopeInfo.barePrefix': 'Die einfache Referenz',
  'workbench.variables.panel.scopeInfo.bareSuffix': 'löst sich nach Priorität auf:',
  'workbench.variables.panel.scopeInfo.liveOutside': 'Live steht außerhalb dieser Reihenfolge.',
  'workbench.variables.panel.env.subtitleActiveDefault': '{active} · Standard: {default}',
  'workbench.variables.panel.env.subtitleNoneDefault': 'Keine Umgebung · Standard: {default}',
  'workbench.variables.panel.env.subtitleNone': 'Keine Umgebung',
  'workbench.variables.panel.env.editTooltip': 'Den Editor für Umgebungsvariablen öffnen',
  'workbench.variables.panel.env.createTooltip': 'Erstelle deine erste Umgebung',
  'workbench.variables.panel.env.selectTooltip': 'Die aktive Umgebung wählen',
  'workbench.variables.panel.collection.noneActive': 'Keine aktive Sammlung',
  'workbench.variables.panel.live.resolvedCount': '{resolved}/{total} aufgelöst',
  'workbench.variables.panel.live.noneDefined': 'keine Live-Variablen definiert',
  'workbench.variables.panel.action.edit': 'Bearbeiten',
  'workbench.variables.panel.action.editTooltip': 'Den Editor für {scope}-Variablen öffnen',
  'workbench.variables.panel.action.create': 'Erstellen',
  'workbench.variables.panel.action.select': 'Auswählen',
  'workbench.variables.panel.emptyScopeSecrets': 'Keine Secrets definiert.',
  'workbench.variables.panel.emptyScopeVariables': 'Keine Variablen definiert.',
  'workbench.variables.panel.openHint':
    'Öffne eine Anfrage oder Regel, um die Variablen zu sehen, die sie referenziert.',
  'workbench.variables.panel.noneReferenced': 'Keine Variablen in dieser {noun} referenziert.',
  'workbench.variables.panel.noun.rule': 'Regel',
  'workbench.variables.panel.noun.request': 'Anfrage',
  'workbench.variables.panel.noun.template': 'Vorlage',
  'workbench.variables.panel.allResolved': ({ count }, locale) =>
    plural(locale, Number(count), { one: '{count} Variable aufgelöst', other: 'Alle {count} Variablen aufgelöst' }),
  'workbench.variables.panel.unresolvedCount': '{count} nicht aufgelöst',
  'workbench.variables.panel.valueUnresolved': 'nicht aufgelöst',
  'workbench.variables.panel.valueEmpty': '(leer)',
  'workbench.variables.panel.showValue': 'Wert anzeigen',
  'workbench.variables.panel.hideValue': 'Wert verbergen',
  'workbench.variables.panel.copyValue': 'Wert kopieren',
  'workbench.variables.panel.copied': 'Kopiert',
  'workbench.variables.panel.errors.title': 'Auflösungsprobleme ({count})',
  'workbench.variables.panel.errors.referenceTooltip': 'Die rohe Referenz innerhalb von {{…}}',
  'workbench.variables.panel.errors.reason.unresolved': 'nicht aufgelöst',
  'workbench.variables.panel.errors.reason.unsetInScope': 'nicht im Geltungsbereich',
  'workbench.variables.panel.errors.reason.unknownNamespace': 'unbekannter Namensraum',
  'workbench.variables.panel.errors.reason.stepOutOfContext': 'Schritt-Referenz außerhalb des Geltungsbereichs',
  'workbench.variables.panel.errors.reason.callOutOfContext': 'Aufruf-Referenz außerhalb des Geltungsbereichs',
  'workbench.variables.panel.errors.reason.mockOutOfContext': 'Mock-Referenz außerhalb des Geltungsbereichs',
  'workbench.variables.panel.errors.reason.mockNotRunning': 'Mock läuft nicht',
  'workbench.variables.panel.errors.reason.mockNoPlace': 'Mocks können hier nicht laufen',
  'workbench.variables.panel.errors.reason.mockUnasked': 'Desktop-App hat nicht geantwortet',
  'workbench.variables.panel.errors.reason.mockUnreachable': 'Mock nicht erreichbar',
  'workbench.variables.panel.errors.reason.empty': 'leer',
  'workbench.variables.panel.errors.reason.invalidResolvedValue': 'ungültiger Wert',
  'workbench.variables.panel.errors.reason.secretAuthorizationRequired': 'Autorisierung erforderlich',
  'workbench.variables.panel.errors.reason.secretNotFound': 'Secret nicht gefunden',
  'workbench.variables.panel.errors.reason.secretUnavailable': 'Manager nicht verfügbar',
  'workbench.variables.panel.errors.reason.secretBrokerUnreachable': 'Desktop-App nicht verbunden',

  // ── TOTP preview (workbench-pane-shared component) ─────────────────
  'workbench.totpPreview.copyCode': 'Code kopieren',
  'workbench.totpPreview.copied': 'Kopiert',
  'workbench.totpPreview.refreshesTooltip': 'Aktualisiert sich in {seconds}s',
  'workbench.totpPreview.refreshesAria': 'Der TOTP-Code aktualisiert sich in {seconds} Sekunden',
} as const satisfies Catalog;
