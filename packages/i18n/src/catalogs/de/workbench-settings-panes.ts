/**
 * Workbench settings — custom pane components — German. Extends the
 * de register contract (`de/shared.ts`). Mirrors
 * `catalogs/en/workbench-settings-panes.ts` key for key. Raw by
 * design: `Back-end` / `Daemon` / `vault` / `Workflow` / `seed` /
 * `Org` (f.) as dev loanwords, networking vocabulary (loopback, LAN,
 * WAN, RFC1918, mDNS, CGNAT, ULA, APIPA, TLS, `ws://` / `wss://`),
 * IANA port constants (1024 / 49152 / 65535), IP literals and range
 * notes' technical tokens (fd00::/8, 100.64/10, Docker, Tailscale,
 * Bonjour / Avahi), `MCP` / `SSO` / `RBAC` / `CLI` / `oh` /
 * `streamable HTTP`, snippet filenames (claude_desktop_config.json),
 * the `oh-license.…` key prefix and the {chord} / {token} / {url}
 * holes, git command vocabulary (`git remote add`, `--no-verify`,
 * HEAD). Settings paths quote the de shell mints (`Einstellungen →
 * Back-end`); `Daemon-Verwaltung` matches the de daemon-admin title;
 * die Stufe / der Platz / das Verzeichnis / die kostenlose Stufe
 * reuse the daemon-admin + settings mints; die Voreinstellung and
 * das Kürzel reuse de/workbench-settings-defs-keyboard. MINTS:
 * pairing = koppeln family (`Kopplungscode`); token rotation =
 * rotieren (der Token raw); mint (token) = prägen; stash = der
 * Stash / stashen (git referent).
 */

import { formatMessage, plural } from '../../runtime';
import type { Catalog } from '../../types';

export const workbenchSettingsPanes = {
  // ── Backend pane body ──────────────────────────────────────────────
  'workbench.settings.backendPane.learnMore': 'Mehr erfahren',
  'workbench.settings.backendPane.rowMenuAria': 'Aktionen für {label}',
  'workbench.settings.backendPane.tierZero.title.extension': 'Dieser Browser',
  'workbench.settings.backendPane.tierZero.title.desktop': 'Dieser Computer',
  'workbench.settings.backendPane.tierZero.title.web': 'Dieser Server',
  'workbench.settings.backendPane.tierZero.copy.extension':
    'Deine Arbeitsbereiche leben hier. Sie werden nur über die Orte unten gesichert und synchronisiert.',
  'workbench.settings.backendPane.tierZero.copy.desktop':
    'Deine Arbeitsbereiche leben in der Desktop-App auf diesem Computer. Sie werden nur über die Orte unten ' +
    'gesichert und synchronisiert.',
  'workbench.settings.backendPane.tierZero.copy.web':
    'Deine Arbeitsbereiche leben auf diesem Server. Jeder Browser und jedes Gerät, das sich hier anmeldet, ' +
    'arbeitet an denselben Kopien.',
  'workbench.settings.backendPane.tierZero.alwaysOn': 'Immer an',
  'workbench.settings.backendPane.tierZero.administer': 'Verwalten…',

  // ── Backend pane: connections list ─────────────────────────────────
  'workbench.settings.backendPane.connections.title': 'Synchronisiert mit',
  'workbench.settings.backendPane.connections.connectDesktop': 'Desktop-App verbinden',
  'workbench.settings.backendPane.connections.signInServer': 'Bei einem Server anmelden…',
  'workbench.settings.backendPane.connections.emptyDesktopLine':
    'Über die Browser dieses Computers hinweg synchronisieren: die Desktop-App verbinden.',
  'workbench.settings.backendPane.connections.emptyServerLine':
    'Über deine Geräte hinweg oder mit einem Team synchronisieren: bei einem OpenHeaders Server anmelden.',
  'workbench.settings.backendPane.connections.menu.connect': 'Verbinden',
  'workbench.settings.backendPane.connections.menu.disconnect': 'Trennen',
  'workbench.settings.backendPane.connections.menu.rename': 'Umbenennen',
  'workbench.settings.backendPane.connections.menu.changeAddress': 'Adresse ändern…',
  'workbench.settings.backendPane.connections.menu.remove': 'Entfernen…',
  'workbench.settings.backendPane.connections.rename.label': 'Verbindungsname',
  'workbench.settings.backendPane.connections.place.desktopApp': 'Desktop-App auf diesem Computer',
  'workbench.settings.backendPane.placement.section': 'Neue Arbeitsbereiche',
  'workbench.settings.backendPane.placement.label': 'Wohin sie gehen',
  'workbench.settings.backendPane.placement.description':
    'Jederzeit änderbar. Bestehende Arbeitsbereiche bleiben, wo sie sind.',
  'workbench.settings.backendPane.connections.writeFailed': 'Verbindung konnte nicht gespeichert werden',
  'workbench.settings.backendPane.connections.status.connected': 'Verbunden',
  'workbench.settings.backendPane.connections.status.connecting': 'Verbinden…',
  'workbench.settings.backendPane.connections.status.authRequired': 'Neu koppeln nötig',
  'workbench.settings.backendPane.connections.status.error': 'Verbindung unten',
  'workbench.settings.backendPane.connections.status.off': 'Aus',
  'workbench.settings.backendPane.connections.autoConnect': 'Automatisch verbinden',
  'workbench.settings.backendPane.connections.orgConflict':
    'Die Org „{org}“ liefert bereits {provider} — nicht beigetreten',
  'workbench.settings.backendPane.connections.removedBackend': 'eine entfernte Verbindung',
  'workbench.settings.backendPane.connections.identityChanged.pending':
    'Unter dieser Adresse antwortet ein anderer Server — jetzt „{next}“, vorher „{previous}“. Nicht beigetreten, bis du es akzeptierst.',
  'workbench.settings.backendPane.connections.identityChanged.accept': 'Neue Identität akzeptieren',
  'workbench.settings.backendPane.connections.identityChanged.replaced':
    '{place} ist eine andere Installation als zuvor — die früheren Arbeitsbereiche bleiben als lokale Kopien erhalten.',
  'workbench.settings.backendPane.connections.identityChanged.dismiss': 'Ausblenden',

  // ── Backend pane: the row in progress ──────────────────────────────
  'workbench.settings.backendPane.signInRow.address.label': 'Serveradresse',
  'workbench.settings.backendPane.signInRow.address.placeholder': 'Serveradresse — oh.example.com',
  'workbench.settings.backendPane.signInRow.signIn': 'Anmelden',
  'workbench.settings.backendPane.signInRow.tryAgain': 'Erneut versuchen',
  'workbench.settings.backendPane.signInRow.connectAgain': 'Erneut verbinden',
  'workbench.settings.backendPane.signInRow.pair': 'Koppeln',
  'workbench.settings.backendPane.signInRow.openPlace': '{place} öffnen',
  'workbench.settings.backendPane.signInRow.check.hint':
    'Die Adresse, die dir dein Administrator gegeben hat: ein Name, Name:Port oder der Link zur Seite des Servers.',
  'workbench.settings.backendPane.signInRow.check.invalid.title': 'Das liest sich nicht als Adresse.',
  'workbench.settings.backendPane.signInRow.check.invalid.detail':
    'Ein Name, Name:Port oder der Link zur Seite des Servers.',
  'workbench.settings.backendPane.signInRow.check.looking': 'Suche nach einem Server unter {host}…',
  'workbench.settings.backendPane.signInRow.check.lookingQueued': 'Die Anmeldung öffnet sich, sobald er antwortet.',
  'workbench.settings.backendPane.signInRow.check.server': 'OpenHeaders Server',
  'workbench.settings.backendPane.signInRow.check.method.password':
    'Du meldest dich auf seiner Seite an, mit deinem eigenen Konto.',
  'workbench.settings.backendPane.signInRow.check.method.sso': 'Du meldest dich auf seiner Seite an, mit {provider}.',
  'workbench.settings.backendPane.signInRow.check.method.code':
    'Er nimmt einen Kopplungscode oder einen Token von seinem Administrator.',
  'workbench.settings.backendPane.signInRow.check.insecure':
    'Nicht verschlüsselt. Die Anmeldung und deine Daten gehen im Klartext durchs Netzwerk.',
  'workbench.settings.backendPane.signInRow.check.connected.title': 'Bereits verbunden — {place}.',
  'workbench.settings.backendPane.signInRow.check.connected.detail.extension':
    'Dieser Browser synchronisiert bereits mit diesem Server.',
  'workbench.settings.backendPane.signInRow.check.connected.detail.desktop':
    'Dieser Computer synchronisiert bereits mit diesem Server.',
  'workbench.settings.backendPane.signInRow.check.showInList': 'In der Liste zeigen',
  'workbench.settings.backendPane.signInRow.check.desktopApp.title': 'Das ist die Desktop-App auf diesem Computer.',
  'workbench.settings.backendPane.signInRow.check.desktopApp.listed': 'Sie steht bereits in der Liste.',
  'workbench.settings.backendPane.signInRow.check.desktopApp.offer':
    'Sie verbindet sich mit einem Klick, ohne Anmeldung.',
  'workbench.settings.backendPane.signInRow.check.other.title': '{host} antwortet, ist aber kein OpenHeaders Server.',
  'workbench.settings.backendPane.signInRow.check.other.detail': 'Verwende die Adresse der Seite des Servers.',
  'workbench.settings.backendPane.signInRow.check.unclaimed.title': 'Dieser Server hat noch keinen Administrator.',
  'workbench.settings.backendPane.signInRow.check.unclaimed.detail':
    'Lege einen auf seiner Seite an. Bei deiner Rückkehr wird erneut geprüft.',
  'workbench.settings.backendPane.signInRow.check.refused.title': '{host} antwortet, nimmt diesen Namen aber nicht an.',
  'workbench.settings.backendPane.signInRow.check.refused.detail':
    'Sein Administrator trägt den Namen in die erlaubten Hosts des Servers ein. Seine IP-Adresse funktioniert ohne das.',
  'workbench.settings.backendPane.signInRow.waiting.window': 'Warte im Browser auf dich…',
  'workbench.settings.backendPane.signInRow.waiting.code': 'Bestätige den Code im Browser…',
  'workbench.settings.backendPane.signInRow.waiting.openAgain': 'Seite erneut öffnen',
  'workbench.settings.backendPane.signInRow.waiting.codeLabel': 'Anmeldecode',
  'workbench.settings.backendPane.signInRow.waiting.linkHint': 'Browser nicht geöffnet?',
  'workbench.settings.backendPane.signInRow.syncing': 'Arbeitsbereiche werden synchronisiert…',
  'workbench.settings.backendPane.signInRow.syncingAs':
    'Angemeldet als {person}. Arbeitsbereiche werden synchronisiert…',
  'workbench.settings.backendPane.signInRow.credential.offer': 'Hast du einen Kopplungscode oder einen Token?',
  'workbench.settings.backendPane.signInRow.credential.codeLabel': 'Kopplungscode',
  'workbench.settings.backendPane.signInRow.credential.tokenLabel': 'Token',
  'workbench.settings.backendPane.signInRow.credential.tokenPlaceholder': 'Token einfügen',
  'workbench.settings.backendPane.signInRow.credential.useToken': 'Stattdessen einen Token verwenden',
  'workbench.settings.backendPane.signInRow.credential.useCode': 'Stattdessen einen Kopplungscode verwenden',
  'workbench.settings.backendPane.signInRow.credential.usePage': 'Stattdessen auf der Seite des Servers anmelden',
  'workbench.settings.backendPane.signInRow.credential.codeRefused': 'Dieser Code wurde nicht angenommen.',
  'workbench.settings.backendPane.signInRow.credential.tokenRefused': 'Dieser Token wurde nicht angenommen.',
  'workbench.settings.backendPane.signInRow.credential.refusedDetail': 'Hol dir einen neuen und versuche es erneut.',
  'workbench.settings.backendPane.signInRow.landed.synced': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} Arbeitsbereich synchronisiert.',
      other: '{count} Arbeitsbereiche synchronisiert.',
    }),
  'workbench.settings.backendPane.signInRow.landed.open': '{name} ist geöffnet.',
  'workbench.settings.backendPane.signInRow.landed.none.title': 'Mit dir sind noch keine Arbeitsbereiche geteilt.',
  'workbench.settings.backendPane.signInRow.landed.none.detail': 'Ein Administrator gewährt sie.',
  'workbench.settings.backendPane.signInRow.landed.signedInAs': 'Angemeldet als {person}.',
  'workbench.settings.backendPane.signInRow.landed.signedInAgainAs': 'Wieder angemeldet als {person}.',
  'workbench.settings.backendPane.signInRow.landed.notYou': 'Nicht du?',
  'workbench.settings.backendPane.signInRow.landed.dismiss': 'Ausblenden',
  'workbench.settings.backendPane.signInRow.check.silent.title': 'Unter {host} hat nichts geantwortet.',
  'workbench.settings.backendPane.signInRow.check.silent.detail':
    'Prüfe die Adresse und ob dieses Gerät im Netzwerk oder VPN des Servers ist.',
  'workbench.settings.backendPane.signInRow.check.throttled.title':
    '{host} weist Anfragen von diesem Gerät derzeit ab.',
  'workbench.settings.backendPane.signInRow.check.throttled.detail': 'Versuche es später erneut.',
  'workbench.settings.backendPane.signInRow.ending.declined':
    'Die Anmeldung wurde auf der Seite des Servers abgelehnt.',
  'workbench.settings.backendPane.signInRow.ending.closed': 'Die Anmeldung wurde im Browser nicht abgeschlossen.',
  'workbench.settings.backendPane.signInRow.ending.expired':
    'Die Anmeldeanfrage ist abgelaufen, bevor sie bestätigt wurde.',
  'workbench.settings.backendPane.signInRow.ending.lost': 'Der Server kennt diese Anmeldeanfrage nicht mehr.',
  'workbench.settings.backendPane.signInRow.ending.tooManyPending.title': 'Bei {host} warten zu viele Anmeldungen.',
  'workbench.settings.backendPane.signInRow.ending.tooManyPending.detail': 'Versuche es in ein paar Minuten erneut.',
  'workbench.settings.backendPane.signInRow.ending.forbidden': '{host} hat die Anmeldeanfrage dieses Geräts abgelehnt.',
  'workbench.settings.backendPane.signInRow.ending.error': 'Die Anmeldung konnte nicht gestartet werden.',
  'workbench.settings.backendPane.signInRow.ending.blocked.title':
    'Angemeldet, aber die Live-Verbindung ist blockiert.',
  'workbench.settings.backendPane.signInRow.ending.blocked.detail':
    'Ein Proxy vor dem Server muss WebSocket-Verbindungen durchlassen.',
  'workbench.settings.backendPane.signInRow.ending.credentialRefused':
    'Der Server hat diese Anmeldung nicht angenommen.',
  'workbench.settings.backendPane.signInRow.ending.serverNewer.title.extension':
    'Dieser Server ist neuer als diese Erweiterung.',
  'workbench.settings.backendPane.signInRow.ending.serverNewer.title.desktop': 'Dieser Server ist neuer als diese App.',
  'workbench.settings.backendPane.signInRow.ending.serverNewer.detail.extension':
    'Aktualisiere die Erweiterung und melde dich dann an.',
  'workbench.settings.backendPane.signInRow.ending.serverNewer.detail.desktop':
    'Aktualisiere die App und melde dich dann an.',
  'workbench.settings.backendPane.signInRow.ending.serverOlder.title.extension':
    'Dieser Server ist älter als diese Erweiterung.',
  'workbench.settings.backendPane.signInRow.ending.serverOlder.title.desktop': 'Dieser Server ist älter als diese App.',
  'workbench.settings.backendPane.signInRow.ending.serverOlder.detail':
    'Sein Administrator aktualisiert ihn, dann meldest du dich an.',
  'workbench.settings.backendPane.signInRow.desktop.pairing': 'Wird gekoppelt…',
  'workbench.settings.backendPane.signInRow.desktop.notPaired': 'Nicht gekoppelt',
  'workbench.settings.backendPane.signInRow.desktop.unanswered.title':
    'Die Desktop-App hat nicht geantwortet oder konnte diesen Browser nicht verifizieren.',
  'workbench.settings.backendPane.signInRow.desktop.unanswered.detail':
    'Öffne sie auf diesem Computer und versuche es dann erneut.',
  'workbench.settings.backendPane.signInRow.desktop.verifiedOnly':
    'Ein Kopplungscode ist hier nicht möglich: „Verifizierte Kopplung erzwingen“ ist aktiviert.',
  'workbench.settings.backendPane.signInRow.desktop.useCode': 'Stattdessen mit einem Code koppeln',
  'workbench.settings.backendPane.signInRow.desktop.useHandOff': 'Stattdessen automatische Kopplung versuchen',
  'workbench.settings.backendPane.signInRow.desktop.codeLabel':
    'Kopplungscode — aus der Desktop-App: Sicherung und Synchronisierung › Deine Geräte › Gerät koppeln',
  'workbench.settings.backendPane.signInRow.desktop.toast.connected': 'Mit der Desktop-App verbunden.',
  'workbench.settings.backendPane.signInRow.repair.signInNeeded': 'Anmeldung nötig',
  'workbench.settings.backendPane.signInRow.repair.pairingNeeded': 'Kopplung nötig',
  'workbench.settings.backendPane.signInRow.repair.signInAgain': 'Erneut anmelden',
  'workbench.settings.backendPane.signInRow.repair.pairAgain': 'Erneut koppeln',
  'workbench.settings.backendPane.signInRow.repair.checking': 'Wird geprüft…',
  'workbench.settings.backendPane.signInRow.change.placeholder': 'Neue Adresse',
  'workbench.settings.backendPane.signInRow.change.staysConnected':
    '{place} bleibt unter der aktuellen Adresse verbunden, bis du speicherst.',
  'workbench.settings.backendPane.signInRow.change.answers': '{place} antwortet unter dieser Adresse.',
  'workbench.settings.backendPane.signInRow.change.current': 'Das ist die aktuelle Adresse.',
  'workbench.settings.backendPane.signInRow.change.different.title':
    'Unter dieser Adresse antwortet ein anderer Server.',
  'workbench.settings.backendPane.signInRow.change.different.detail': 'Melde dich dort als eigene Verbindung an.',
  'workbench.settings.backendPane.signInRow.change.blocked': 'Die Live-Verbindung ist unter dieser Adresse blockiert.',
  'workbench.settings.backendPane.signInRow.change.saved': 'Unter der neuen Adresse verbunden.',
  'workbench.settings.backendPane.signInRow.toast.connected': ({ place, count }, locale) =>
    plural(locale, Number(count), {
      one: `Mit ${String(place)} verbunden. {count} Arbeitsbereich synchronisiert.`,
      other: `Mit ${String(place)} verbunden. {count} Arbeitsbereiche synchronisiert.`,
    }),
  'workbench.settings.backendPane.signInRow.toast.connectedNone':
    'Mit {place} verbunden. Mit dir sind noch keine Arbeitsbereiche geteilt.',
  'workbench.settings.backendPane.signInRow.toast.signedInAgain': 'Wieder bei {place} angemeldet.',

  // ── Backend pane: probe-gated enable ───────────────────────────────
  'workbench.settings.backendPane.enable.orgNotJoined':
    '{label} ist verbunden, aber seine Org ist nicht beigetreten — siehe die Verbindungszeile.',

  // ── Backend pane: remove flow ──────────────────────────────────────
  'workbench.settings.backendPane.remove.confirmTitle': '{label} entfernen?',
  'workbench.settings.backendPane.remove.confirmBody':
    'Seine Adresse und Kopplung werden vergessen. Es wurde noch nichts von ihm synchronisiert.',
  'workbench.settings.backendPane.remove.aria': '{label} entfernen',
  'workbench.settings.backendPane.remove.removed': '{label} entfernt.',
  'workbench.settings.backendPane.remove.workspaceCount': ({ count }, locale) =>
    plural(locale, Number(count), { one: '{count} Arbeitsbereich', other: '{count} Arbeitsbereiche' }),
  'workbench.settings.backendPane.remove.body.prefix': 'Diese Verbindung liefert',
  'workbench.settings.backendPane.remove.body.suffix':
    'mit {workspaces}, die auf dieses Gerät synchronisiert sind. Seine eigenen Daten werden nie berührt — ' +
    'entscheide, was mit den lokalen Kopien passiert.',
  'workbench.settings.backendPane.remove.outcomeAria': 'Ergebnis der Entfernung',
  'workbench.settings.backendPane.remove.recommendedBadge': 'Empfohlen',
  'workbench.settings.backendPane.remove.keep.title': 'Lokale Kopien behalten',
  'workbench.settings.backendPane.remove.keep.description':
    '{orgs} hören auf zu synchronisieren. Die {workspaces} bleiben als lokale Offline-Daten auf diesem Gerät.',
  'workbench.settings.backendPane.remove.discard.title': 'Lokale Kopien verwerfen',
  'workbench.settings.backendPane.remove.discard.description':
    'Jeder Arbeitsbereich wird zuerst in eine heruntergeladene Datei gesichert und dann von diesem Gerät gelöscht. ' +
    'Ein späteres erneutes Verbinden synchronisiert sie wieder herunter.',
  'workbench.settings.backendPane.remove.discard.includeSecrets':
    'vault-Secrets in die Backup-Dateien aufnehmen (Klartext — bewahre die Dateien sicher auf)',
  'workbench.settings.backendPane.remove.removeBackend': 'Verbindung entfernen',
  'workbench.settings.backendPane.remove.backupThenRemove': 'Sichern, dann entfernen',
  'workbench.settings.backendPane.remove.progress.removing': 'Verbindung wird entfernt…',
  'workbench.settings.backendPane.remove.progress.preparing': 'Backups werden vorbereitet…',
  'workbench.settings.backendPane.remove.progress.backingUp': '„{name}“ wird gesichert…',
  'workbench.settings.backendPane.remove.progress.deleting': '„{name}“ wird gelöscht…',
  'workbench.settings.backendPane.remove.keepDone':
    '{label} entfernt. {orgs} haben aufgehört zu synchronisieren; {workspaces} bleiben auf diesem Gerät.',
  'workbench.settings.backendPane.remove.discardDone':
    '{label} entfernt. {workspaces} gesichert und gelöscht; {orgs} entbunden.',
  'workbench.settings.backendPane.remove.discardStayedTitle': ({ label, count }, locale) =>
    plural(locale, Number(count), {
      one: `${String(label)} entfernt, aber {count} Arbeitsbereich blieb`,
      other: `${String(label)} entfernt, aber {count} Arbeitsbereiche blieben`,
    }),
  'workbench.settings.backendPane.remove.discardStayedBody':
    'Ließen sich nicht löschen: {names}. Sie bleiben als lokale Daten.',
  'workbench.settings.backendPane.remove.backupFailedTitle': 'Backup von „{name}“ fehlgeschlagen',
  'workbench.settings.backendPane.remove.backupFailedBody':
    'Der Export wurde nicht abgeschlossen. Es wurde nichts entfernt.',

  // ── Backend pane: pair with a code ─────────────────────────────────
  'workbench.settings.backendPane.pair.pairWithCode': 'Mit einem Code koppeln',
  'workbench.settings.backendPane.pair.fail.generic': 'Kopplung fehlgeschlagen. Versuche es erneut.',

  // ── Backend pane: port validation hints ────────────────────────────
  // The IANA boundary numbers (1024 / 49152 / 65535) are protocol
  // constants, embedded literally rather than interpolated.
  'workbench.settings.backendPane.port.missing': 'Gib einen Port ein.',
  'workbench.settings.backendPane.port.notInteger': 'Der Port muss eine ganze Zahl sein.',
  'workbench.settings.backendPane.port.privileged':
    'Ports unter 1024 sind privilegiert und brauchen erhöhte Rechte — wähle 1024 oder höher.',
  'workbench.settings.backendPane.port.aboveMax': 'Der Port muss 65535 oder niedriger sein.',
  'workbench.settings.backendPane.port.ephemeral':
    'Die Ports 49152–65535 sind der Bereich, den das Betriebssystem für ausgehende Verbindungen vergibt; ein ' +
    'Listener kann sich hier sporadisch nicht binden. Ein Port aus 1024–49151 ist zuverlässiger.',

  // ── Backend pane: LAN-peers confirm ────────────────────────────────
  'workbench.settings.backendPane.lan.confirmTitle': 'LAN-Peers erlauben?',
  'workbench.settings.backendPane.lan.confirmOk': 'LAN-Peers erlauben',
  'workbench.settings.backendPane.lan.confirmCancel': 'Nur Loopback behalten',
  'workbench.settings.backendPane.lan.confirmBody':
    'Die Desktop-App lauscht dann auf jeder lokalen Netzwerkschnittstelle, sodass sich andere Geräte in deinem ' +
    'Netzwerk verbinden können. Jede Verbindung, aus deinem Netzwerk oder von diesem Computer, muss einen ' +
    'gekoppelten Token vorlegen; es gibt keinen tokenfreien Weg. Geräte koppeln mit dem Code, den die App zeigt ' +
    '(oder fügen einen Token unter Sicherung und Synchronisierung › Synchronisierung ein).',

  // ── Backend pane: offline fallback order ───────────────────────────
  'workbench.settings.backendPane.fallback.empty':
    'Noch kein Host eingetragen. Ein Browser tritt dieser Liste bei, sobald er den seed eines exklusiven ' +
    'Live-Workflows in diesem Arbeitsbereich hält.',
  'workbench.settings.backendPane.fallback.saveFailed': 'Die neue Reihenfolge ließ sich nicht speichern',
  'workbench.settings.backendPane.fallback.removeFailed': 'Der Host ließ sich nicht entfernen',
  'workbench.settings.backendPane.fallback.dragAria': 'Zum Umsortieren ziehen',
  'workbench.settings.backendPane.fallback.selfTag': 'Dieser Browser',
  'workbench.settings.backendPane.fallback.pruneTitle': 'Diesen Host entfernen?',
  'workbench.settings.backendPane.fallback.pruneBody':
    'Er tritt automatisch wieder bei, wenn er noch den seed eines exklusiven Workflows hält.',

  // ── Keymap pane body ───────────────────────────────────────────────
  'workbench.settings.keymapPane.searchPlaceholder': 'Kürzel suchen',
  'workbench.settings.keymapPane.noMatches': 'Keine Kürzel passen auf deine Suche.',
  'workbench.settings.keymapPane.recording': 'Drücke Tasten…',
  'workbench.settings.keymapPane.unbound': 'Nicht belegt',
  'workbench.settings.keymapPane.recordTip': 'Klicken, um ein neues Kürzel aufzunehmen',
  'workbench.settings.keymapPane.recordAria': 'Kürzel für {label} ändern',
  'workbench.settings.keymapPane.unbind': 'Kürzel entfernen',
  'workbench.settings.keymapPane.unbindAria': 'Kürzel für {label} entfernen',
  'workbench.settings.keymapPane.resetAria': 'Kürzel für {label} zurücksetzen',
  'workbench.settings.keymapPane.conflictSummary': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} Kürzel hat eine kollidierende Belegung',
      other: '{count} Kürzel haben kollidierende Belegungen',
    }),
  'workbench.settings.keymapPane.conflictShowOnly': 'Konflikte anzeigen',
  'workbench.settings.keymapPane.conflictShowAll': 'Alle Kürzel anzeigen',
  'workbench.settings.keymapPane.conflictBadgeAria': 'Kürzel-Konflikt',
  'workbench.settings.keymapPane.conflictTooltip': 'Ebenfalls belegt mit: {labels}',
  'workbench.settings.keymapPane.reservedBadgeAria': 'Reserviertes Kürzel',
  'workbench.settings.keymapPane.reservedBrowser':
    'Der Browser reserviert dieses Kürzel — er kann darauf reagieren, bevor es die App erreicht.',
  'workbench.settings.keymapPane.reservedSystem':
    'Das Betriebssystem reserviert dieses Kürzel — es kann darauf reagieren, bevor es die App erreicht.',
  'workbench.settings.keymapPane.editorKeyBadgeAria': 'Taste des Code-Editors',
  'workbench.settings.keymapPane.editorKeyTaken':
    'Im Code-Editor wird dieses Kürzel anstelle der eigenen Taste des Editors ausgeführt: {action}.',
  'workbench.settings.keymapPane.editorKeyOwn':
    'Im Code-Editor ist dieses Kürzel die eigene Taste des Editors: {action}.',
  'workbench.settings.keymapPane.editorAction.twoKeyShortcuts': 'Zweitasten-Kürzel',
  'workbench.settings.keymapPane.editorAction.outdentLine': 'Zeile ausrücken',
  'workbench.settings.keymapPane.editorAction.indentLine': 'Zeile einrücken',
  'workbench.settings.keymapPane.editorAction.blockComment': 'Blockkommentar umschalten',
  'workbench.settings.keymapPane.menuKeyBadgeAria': 'Menütaste',
  'workbench.settings.keymapPane.menuKeyTaken':
    'Dieses Kürzel wird anstelle der eigenen Taste des App-Menüs ausgeführt: {item}.',
  'workbench.settings.keymapPane.menuKeyOwn': 'Dieses Kürzel ist die eigene Taste des App-Menüs: {item}.',
  'workbench.settings.keymapPane.menuItem.closeWindow': 'Fenster schließen',
  'workbench.settings.keymapPane.textViewKeyBadgeAria': 'Text- oder Ansichtstaste',
  'workbench.settings.keymapPane.textViewKeyTaken': 'Dieses Kürzel ersetzt die Taste für: {item}.',
  'workbench.settings.keymapPane.textViewKeyOwn': 'Dieses Kürzel ist die Taste für: {item}.',
  'workbench.settings.keymapPane.textViewKey.cut': 'Ausschneiden',
  'workbench.settings.keymapPane.textViewKey.paste': 'Einfügen',
  'workbench.settings.keymapPane.textViewKey.selectAll': 'Alles auswählen',
  'workbench.settings.keymapPane.textViewKey.undo': 'Rückgängig',
  'workbench.settings.keymapPane.textViewKey.redo': 'Wiederholen',
  'workbench.settings.keymapPane.textViewKey.zoomIn': 'Vergrößern',
  'workbench.settings.keymapPane.textViewKey.zoomOut': 'Verkleinern',
  'workbench.settings.keymapPane.alwaysAnswers': 'Reagiert auch im Terminal und im Suchfeld eines Code-Editors.',
  'workbench.settings.keymapPane.alwaysAnswersFindBox': 'Reagiert auch im Suchfeld eines Code-Editors.',
  'workbench.settings.keymapPane.lookupTip': 'Aktionen über ihr Kürzel finden',
  'workbench.settings.keymapPane.lookupAria': 'Aktion über Kürzel finden',
  'workbench.settings.keymapPane.lookupEmpty': 'Keine Aktion ist mit {chord} belegt.',
  'workbench.settings.keymapPane.conflictPrompt': '{chord} ist bereits belegt mit: {labels}',
  'workbench.settings.keymapPane.conflictReassign': 'Neu belegen',
  'workbench.settings.keymapPane.conflictKeepBoth': 'Beide behalten',
  'workbench.settings.keymapPane.presetAria': 'Keymap-Voreinstellung',
  'workbench.settings.keymapPane.presetSection': 'Tastenkürzel',
  'workbench.settings.keymapPane.presetRestore': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: 'Voreinstellung wiederherstellen ({count} Anpassung)',
      other: 'Voreinstellung wiederherstellen ({count} Anpassungen)',
    }),
  'workbench.settings.keymapPane.presetRestoreTip':
    'Jedes angepasste Kürzel auf die aktive Voreinstellung zurücksetzen.',

  // ── Daemon token ledger (shared by Backend + MCP panes) ────────────
  'workbench.settings.backendTokens.sectionTitle': 'Gekoppelte Geräte',
  'workbench.settings.backendTokens.sectionBlurb':
    'Jedes Gerät, das sich mit diesem Back-end verbindet, authentifiziert sich mit einem Zugriffstoken. ' +
    'Verbundene Geräte sind hervorgehoben; rotiere einen Token, um ein frisches Secret auszustellen und das ' +
    'alte auszumustern.',
  'workbench.settings.backendTokens.labelPlaceholder': 'Beschriftung (optional) — z. B. „Handy von Alice“',
  'workbench.settings.backendTokens.bindUserPlaceholder': 'An Benutzer binden (optional)',
  'workbench.settings.backendTokens.generate': 'Token erzeugen',
  'workbench.settings.backendTokens.pairDevice': 'Gerät koppeln',
  'workbench.settings.backendTokens.explainer.intro': 'Beides fügt unten einen Token hinzu.',
  'workbench.settings.backendTokens.explainer.generateText':
    'zeigt dir das Secret, damit du es selbst kopierst und auf dem Gerät einfügst.',
  'workbench.settings.backendTokens.explainer.pairText':
    'zeigt einen kurzen Code, den das Gerät unter Sicherung und Synchronisierung › Synchronisierung › Mit einem Code ' +
    'koppeln eingibt (oder als Ausweg einen Link öffnet) — nutze das, wenn jemand anderes das Gerät einrichtet.',
  'workbench.settings.backendTokens.empty':
    'Noch keine Geräte. Erzeuge einen Token und füge ihn auf dem Gerät unter Sicherung und Synchronisierung › ' +
    'Synchronisierung ein, oder kopple ein Gerät und lass es dort den Code eingeben.',
  'workbench.settings.backendTokens.mintFailed': 'Token ließ sich nicht prägen: {message}',
  'workbench.settings.backendTokens.rotateFailed': 'Rotation fehlgeschlagen: {message}',
  'workbench.settings.backendTokens.revokeFailed': 'Widerruf fehlgeschlagen: {message}',
  'workbench.settings.backendTokens.revokedDevice': 'Token widerrufen. Jedes Gerät, das ihn nutzte, wurde getrennt.',
  'workbench.settings.backendTokens.revokedSession': 'Sitzung widerrufen. Der Benutzer wurde abgemeldet.',
  'workbench.settings.backendTokens.rotate': 'Rotieren',
  'workbench.settings.backendTokens.revoke': 'Widerrufen',
  'workbench.settings.backendTokens.rotateConfirmTitle': 'Diesen Token rotieren?',
  'workbench.settings.backendTokens.rotateConfirmBody':
    'Ein frisches Secret wird geprägt und das aktuelle widerrufen. Das Gerät muss den neuen Token bekommen, ' +
    'bevor es sich wieder verbinden kann.',
  'workbench.settings.backendTokens.revokeConfirmTitle': 'Diesen Token widerrufen?',
  'workbench.settings.backendTokens.revokeConfirmBody':
    'Jedes Gerät, das ihn gerade nutzt, wird sofort getrennt und kann sich nicht wieder verbinden.',
  'workbench.settings.backendTokens.revokeSessionConfirmTitle': 'Diese Sitzung widerrufen?',
  'workbench.settings.backendTokens.revokeSessionConfirmBody':
    'Der Benutzer wird sofort abgemeldet und getrennt. Er muss sich erneut über den Identitätsanbieter ' + 'anmelden.',
  'workbench.settings.backendTokens.revokedTag': 'Widerrufen {when}',
  'workbench.settings.backendTokens.connectedTag': 'Verbunden',
  'workbench.settings.backendTokens.expiredTag': 'Abgelaufen',
  'workbench.settings.backendTokens.unlabeled': '(ohne Beschriftung)',
  'workbench.settings.backendTokens.unbound': '(ungebunden)',
  'workbench.settings.backendTokens.meta.device': 'Id {id} · erstellt {created} · zuletzt genutzt {lastUsed}',
  'workbench.settings.backendTokens.meta.boundUser': 'Benutzer {user}',
  'workbench.settings.backendTokens.meta.session':
    'angemeldet {signedIn} · läuft ab {expires} · zuletzt gesehen {lastSeen} · Id {id}',
  'workbench.settings.backendTokens.ssoTitle': 'SSO-Sitzungen',
  'workbench.settings.backendTokens.ssoBlurb':
    'Jede SSO-Anmeldung prägt eine Sitzung, die von selbst abläuft. Widerrufe eine, um den Benutzer sofort ' +
    'abzumelden — er muss sich erneut über den Identitätsanbieter anmelden.',
  'workbench.settings.backendTokens.secretTitle': 'Kopiere diesen Token jetzt',
  'workbench.settings.backendTokens.secretTitleRotated': 'Kopiere den rotierten Token jetzt',
  'workbench.settings.backendTokens.secretBody':
    'Das Back-end speichert nur einen Hash dieses Wertes. Sobald dieser Dialog schließt, lässt sich das Secret ' +
    'nicht wiederherstellen — wenn du es verlierst, widerrufe den Token und präge einen neuen.',
  'workbench.settings.backendTokens.secretBodyRotated':
    'Der vorherige Token ist jetzt widerrufen — gib dieses neue Secret an das Gerät, damit es sich wieder ' +
    'verbinden kann. Das Back-end speichert nur einen Hash dieses Wertes. Sobald dieser Dialog schließt, lässt ' +
    'sich das Secret nicht wiederherstellen — wenn du es verlierst, widerrufe den Token und präge einen neuen.',
  'workbench.settings.backendTokens.secretSaved': 'Ich habe es gesichert',

  // ── Daemon pairing modal ────────────────────────────────────────────
  'workbench.settings.backendTokens.pairModal.done': 'Fertig',
  'workbench.settings.backendTokens.pairModal.allocating': 'Code wird zugeteilt…',
  'workbench.settings.backendTokens.pairModal.startFailed': 'Kopplung konnte nicht starten',
  'workbench.settings.backendTokens.pairModal.expiredTitle': 'Kopplung abgelaufen',
  'workbench.settings.backendTokens.pairModal.expiredBody':
    'Das 5-Minuten-Fenster verstrich ohne Bestätigung. Schließe diesen Dialog und klicke erneut auf Gerät ' +
    'koppeln, um neu zu beginnen.',
  'workbench.settings.backendTokens.pairModal.pairedTitle': 'Gekoppelt',
  'workbench.settings.backendTokens.pairModal.pairedBody':
    'Das Gerät hat den Code bestätigt. Ein frischer Zugriffstoken wurde ausgestellt und auf dem Gerät ' +
    'gespeichert; es erscheint in der Liste unten. Kann sich das Gerät nicht verbinden, widerrufe den ' +
    'Eintrag und kopple erneut.',
  'workbench.settings.backendTokens.pairModal.intro.part1': 'Öffne auf dem anderen Gerät',
  'workbench.settings.backendTokens.pairModal.intro.settingsPath': 'Sicherung und Synchronisierung › Synchronisierung',
  'workbench.settings.backendTokens.pairModal.intro.part2': ', richte seine',
  'workbench.settings.backendTokens.pairModal.intro.address': 'Back-end-Adresse',
  'workbench.settings.backendTokens.pairModal.intro.part3': 'auf diese App, klicke dann auf',
  'workbench.settings.backendTokens.pairModal.intro.part4': 'und gib ein:',
  'workbench.settings.backendTokens.pairModal.codeLabel': 'Kopplungscode',
  'workbench.settings.backendTokens.pairModal.expiresIn': 'läuft ab in {remaining}',
  'workbench.settings.backendTokens.pairModal.addressListLabel': 'Back-end-Adresse dieser App',
  'workbench.settings.backendTokens.pairModal.fallback.prefix': 'Keine Option',
  'workbench.settings.backendTokens.pairModal.fallback.suffix':
    'auf dem Gerät? Öffne dort stattdessen einen dieser Links — er liefert eine Seite, die einen Token zum ' +
    'manuellen Einfügen übergibt.',

  // ── Command-line access card (MCP pane) ────────────────────────────
  'workbench.settings.cliAccess.sectionTitle': 'CLI-Zugriff',
  'workbench.settings.cliAccess.sectionBlurb':
    'Ein Klick verbindet das Kommandozeilen-Tool oh auf dieser Maschine mit der App — ein Zugriffstoken wird ' +
    'erstellt und für es gespeichert, ohne Kopieren.',
  'workbench.settings.cliAccess.statusUnconfigured': 'Die CLI auf dieser Maschine ist noch nicht verbunden.',
  'workbench.settings.cliAccess.statusConfigured': 'CLI verbunden als {label}.',
  'workbench.settings.cliAccess.statusStale':
    'Der gespeicherte CLI-Token ist nicht mehr gültig — richte den Zugriff erneut ein, um wieder zu verbinden.',
  'workbench.settings.cliAccess.statusExternal':
    'Die CLI ist derzeit mit einem anderen Back-end verbunden ({url}). Den Zugriff hier einzurichten richtet ' +
    'sie stattdessen auf diese App.',
  'workbench.settings.cliAccess.statusMalformed': 'Die CLI-Konfigurationsdatei lässt sich nicht lesen: {message}',
  'workbench.settings.cliAccess.pathNote': 'Gespeichert in {path}',
  'workbench.settings.cliAccess.setUp': 'CLI-Zugriff einrichten',
  'workbench.settings.cliAccess.rotate': 'CLI-Zugriff rotieren',
  'workbench.settings.cliAccess.connectHere': 'Mit dieser App verbinden',
  'workbench.settings.cliAccess.provisioned':
    'CLI-Zugriff eingerichtet — oh funktioniert jetzt in jedem Terminal auf dieser Maschine.',
  'workbench.settings.cliAccess.rotated': 'CLI-Token rotiert — der vorherige Token ist widerrufen.',
  'workbench.settings.cliAccess.provisionFailed': 'CLI-Einrichtung fehlgeschlagen: {message}',

  // ── MCP pane body ──────────────────────────────────────────────────
  'workbench.settings.mcpPane.connect.title': 'Client verbinden',
  'workbench.settings.mcpPane.connect.blurb':
    'Wähle deinen Client, ersetze den Token-Platzhalter durch einen Zugriffstoken und passe den App-Pfad an, ' +
    'falls du woanders installiert hast. Die App muss laufen, damit sich Clients verbinden können.',
  'workbench.settings.mcpPane.tokensHome': 'Zugriffstoken werden erzeugt und widerrufen unter',
  'workbench.settings.mcpPane.aliasOff': 'Dieser Befehl braucht den in Windows aktivierten Alias „{name}“.',
  'workbench.settings.mcpPane.snippet.claudeDesktopTitle':
    'claude_desktop_config.json — in die bestehende Datei einmischen',
  'workbench.settings.mcpPane.snippet.runOnceTitle': 'Einmal in einem Terminal ausführen',
  'workbench.settings.mcpPane.snippet.cliTitle':
    'Einmal in einem Terminal ausführen — spätere oh-Läufe brauchen keine Flags',
  'workbench.settings.mcpPane.snippet.httpTitle': 'Für Clients, die direkt streamable HTTP sprechen',

  // ── MCP consent (Add-ons popover dialog + TUI-gate checkbox info) ──
  'workbench.settings.mcpConsent.title': 'MCP-Server aktivieren',
  'workbench.settings.mcpConsent.body':
    'Agent-Clients und die oh-TUI kommunizieren mit dieser App über den MCP-Server, der derzeit aus ist.',
  'workbench.settings.mcpConsent.info.title': 'MCP-Server',
  'workbench.settings.mcpConsent.info.summary':
    'MCP-Clients erreichen diese App über den /mcp-Endpunkt des Back-ends (Model Context Protocol über ' +
    'Streaming-HTTP). Die Einstellung mcp.enabled schaltet diesen Endpunkt — solange sie aus ist, liefert er ' +
    '404. Clients authentifizieren sich mit denselben Zugriffstokens wie jede andere Verbindung.',
  'workbench.settings.mcpConsent.ok': 'Aktivieren',

  // ── License pane body ──────────────────────────────────────────────
  'workbench.settings.licensePane.invalid.malformed': 'Die installierte Datei ist kein Lizenzschlüssel.',
  'workbench.settings.licensePane.invalid.schema-mismatch':
    'Die installierte Lizenz passt auf kein Schema, das diese Version unterstützt.',
  'workbench.settings.licensePane.invalid.unknown-kid':
    'Die installierte Lizenz ist mit einem Schlüssel signiert, dem dieser Build nicht vertraut.',
  'workbench.settings.licensePane.invalid.bad-signature':
    'Die installierte Lizenz hat die Signaturprüfung nicht bestanden — der Text wurde nach dem Signieren ' +
    'verändert.',
  'workbench.settings.licensePane.installed': 'Lizenz installiert',
  'workbench.settings.licensePane.removed': 'Lizenz entfernt — zurück auf der kostenlosen Stufe',
  'workbench.settings.licensePane.removeFailed': 'Lizenz ließ sich nicht entfernen: {message}',
  'workbench.settings.licensePane.freeTier.title': 'Kostenlose Stufe',
  'workbench.settings.licensePane.freeTier.body':
    'Alles, was Open Headers heute bietet, ist enthalten — die ersten {limit} Plätze eines Servers sind ' +
    'kostenlos. Installiere einen Lizenzschlüssel, um die Platzgrenze anzuheben.',
  'workbench.settings.licensePane.invalidAlert.title': 'Die installierte Lizenz ist nicht nutzbar',
  'workbench.settings.licensePane.invalidAlert.body':
    'Die App läuft auf der kostenlosen Stufe weiter (die ersten {limit} Plätze). Füge unten einen ' +
    'frischen Schlüssel ein oder kontaktiere den Support.',
  'workbench.settings.licensePane.grace.title': 'Lizenz abgelaufen — Kulanzfrist aktiv',
  'workbench.settings.licensePane.grace.body':
    'Diese Lizenz lief am {expiredOn} ab. Verlängere vor dem {graceEndsOn} — danach fällt das Anlegen oder ' +
    'Reaktivieren von Nutzern auf die kostenlose Grenze von {limit} zurück. Bestehende Nutzer melden sich ' +
    'weiter an, und Daten sind nie betroffen.',
  'workbench.settings.licensePane.expired.title': 'Lizenz und Kulanzfrist sind beendet',
  'workbench.settings.licensePane.expired.body':
    'Das Anlegen und Reaktivieren von Nutzern folgt jetzt der kostenlosen Grenze von {limit} Plätzen. ' +
    'Bestehende Nutzer melden sich weiter an, bestehende Arbeitsbereiche funktionieren weiter, und ' +
    'Daten sind nie betroffen. Installiere einen verlängerten Schlüssel, um die lizenzierte Platzzahl ' +
    'wiederherzustellen.',
  'workbench.settings.licensePane.getLicenseCta': 'Lizenz erhalten',
  'workbench.settings.licensePane.renewLicenseCta': 'Lizenz erneuern',
  'workbench.settings.licensePane.detailsSection': 'Lizenz',
  'workbench.settings.licensePane.detail.licensedTo': 'Lizenziert für',
  'workbench.settings.licensePane.detail.contact': 'Kontakt',
  'workbench.settings.licensePane.detail.paidSeats': 'Bezahlte Plätze',
  'workbench.settings.licensePane.paidSeats.ended': '{seats}, mit der Lizenz abgelaufen',
  'workbench.settings.licensePane.seatsSection': 'Plätze',
  'workbench.settings.licensePane.detail.admits': 'Lässt zu',
  'workbench.settings.licensePane.detail.inUse': 'Belegt',
  'workbench.settings.licensePane.detail.paidSeatsNeeded': 'Benötigte bezahlte Plätze',
  'workbench.settings.licensePane.admits.withPaid': ({ count, free }, locale) =>
    plural(locale, Number(count), {
      one: `{count} Platz (die ersten ${String(free)} sind kostenlos)`,
      other: `{count} Plätze (die ersten ${String(free)} sind kostenlos)`,
    }),
  'workbench.settings.licensePane.admits.freeOnly': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} Platz, kostenlos',
      other: '{count} Plätze, alle kostenlos',
    }),
  'workbench.settings.licensePane.inUse.count': '{used} von {limit}',
  'workbench.settings.licensePane.needed.cover': ({ count, needed }, locale) =>
    plural(locale, Number(count), {
      one: `${String(needed)}, um den {count} belegten Platz abzudecken`,
      other: `${String(needed)}, um die {count} belegten Plätze abzudecken`,
    }),
  'workbench.settings.licensePane.needed.eachMore': '1 weiterer für jede Person, die Sie hinzufügen',
  'workbench.settings.licensePane.needed.each': '1 für jede Person, die Sie hinzufügen',
  'workbench.settings.licensePane.needed.none': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: 'Keine: {count} Platz ist frei',
      other: 'Keine: {count} Plätze sind frei',
    }),
  'workbench.settings.licensePane.detail.validUntil': 'Gültig bis',
  'workbench.settings.licensePane.detail.licenseId': 'Lizenz-Id',
  'workbench.settings.licensePane.tag.active': 'Aktiv',
  'workbench.settings.licensePane.tag.offline': 'Offline-Lizenz',
  'workbench.settings.licensePane.removeConfirm.title': 'Diese Lizenz entfernen?',
  'workbench.settings.licensePane.removeConfirm.body':
    'Die App fällt auf die kostenlose Stufe zurück (die ersten {limit} Plätze). Daten sind nicht betroffen.',
  'workbench.settings.licensePane.removeConfirm.ok': 'Entfernen',
  'workbench.settings.licensePane.removeButton': 'Lizenz entfernen',
  'workbench.settings.licensePane.replaceTitle': 'Lizenz ersetzen',
  'workbench.settings.licensePane.installTitle': 'Lizenz installieren',
  'workbench.settings.licensePane.pastePlaceholder': 'Füge deinen Lizenzschlüssel ein (oh-license.…)',
  'workbench.settings.licensePane.installButton': 'Installieren',
  'workbench.settings.licensePane.loadFromFile': 'Aus Datei laden…',

  // ── System-plane proxy section (the request-engine proxy design P3) ─
  'workbench.settings.systemProxy.section': 'Proxy',
  'workbench.settings.systemProxy.previewSection': 'Routenvorschau',
  'workbench.settings.systemProxy.introNote':
    'Gerätelokal und nie synchronisiert — alles folgt dem, außer eine Anfrage setzt ihren eigenen Proxy-Modus.',
  'workbench.settings.systemProxy.mode.label': 'Modus',
  'workbench.settings.systemProxy.mode.infoTitle': 'Proxy-Modi',
  'workbench.settings.systemProxy.mode.infoSummary':
    'Wie dieses Gerät die Route bestimmt, die jede Anfrage, WebSocket-Sitzung und jeder gRPC-Aufruf nimmt.',
  'workbench.settings.systemProxy.mode.infoHeading': 'Modi',
  'workbench.settings.systemProxy.mode.system': 'System',
  'workbench.settings.systemProxy.mode.systemDesc':
    'Folgt der Proxy-Konfiguration dieser Maschine — Systemeinstellungen, PAC-Dateien und automatische ' +
    'Erkennung — genau wie der Browser. Der Standard; eine unverwaltete Maschine verbindet sich einfach ' +
    'direkt.',
  'workbench.settings.systemProxy.system.valuesLabel': 'Systemwerte',
  'workbench.settings.systemProxy.system.sourcedNote':
    'Von dieser Maschine gelesen ({source}) — die Auflösung antwortet weiterhin pro URL.',
  'workbench.settings.systemProxy.system.unavailable': 'Die Systemkonfiguration konnte nicht gelesen werden: {message}',
  'workbench.settings.systemProxy.mode.manual': 'Manuell',
  'workbench.settings.systemProxy.mode.manualDesc':
    'Ein Proxy für alles — HTTP, HTTPS oder SOCKS5 je nach URL-Schema — mit Anmeldedaten aus dem vault und Ausnahmeliste.',
  'workbench.settings.systemProxy.mode.pac': 'PAC',
  'workbench.settings.systemProxy.mode.pacDesc':
    'Eine PAC-Datei per URL oder lokalem Pfad entscheidet pro URL. Das Skript läuft nur innerhalb des ' +
    'isolierten Browser-Netzwerkstapels, nie in der App.',
  'workbench.settings.systemProxy.mode.off': 'Aus',
  'workbench.settings.systemProxy.mode.offDesc': 'Immer direkt verbinden, egal was die Maschine sagt.',
  'workbench.settings.systemProxy.manual.url': 'Proxy',
  'workbench.settings.systemProxy.manual.urlPlaceholder': 'Kein Proxy — direkte Verbindung',
  'workbench.settings.systemProxy.manual.urlExample':
    'z. B. http://proxy.example:8080 oder socks5://proxy.example:1080',
  'workbench.settings.systemProxy.manual.urlError':
    'Host:Port oder eine http://-, https://- oder socks5://-Proxy-URL eingeben — SOCKS4 wird nicht unterstützt.',
  'workbench.settings.systemProxy.manual.credentials': 'Anmeldedaten',
  'workbench.settings.systemProxy.manual.credentialsPlaceholder': 'Keine Authentifizierung',
  'workbench.settings.systemProxy.manual.credentialsEmpty': 'Noch keine String-Einträge im vault dieses Geräts.',
  'workbench.settings.systemProxy.manual.credentialsManage': 'Anmeldedaten im vault verwalten',
  'workbench.settings.systemProxy.manual.bypass': 'Ausnahmeliste',
  'workbench.settings.systemProxy.manual.bypassPlaceholder': 'Keine Ausnahmen — jeder Host nutzt den Proxy',
  'workbench.settings.systemProxy.manual.bypassExample': 'z. B. localhost, .internal.example, 10.0.0.0/8',
  'workbench.settings.systemProxy.manual.bypassError':
    'Nur kommagetrennte Einträge — keine Leerzeichen innerhalb eines Eintrags, kein Schema.',
  'workbench.settings.systemProxy.manual.supported': 'Unterstützt',
  'workbench.settings.systemProxy.pac.source': 'PAC',
  'workbench.settings.systemProxy.pac.sourcePlaceholder': 'Keine PAC-URL — direkte Verbindung',
  'workbench.settings.systemProxy.pac.sourceExample': 'z. B. https://proxy.example/proxy.pac',
  'workbench.settings.systemProxy.pac.sourceError': 'Muss eine http://- oder https://-PAC-URL sein.',
  'workbench.settings.systemProxy.pac.kindUrl': 'URL',
  'workbench.settings.systemProxy.pac.kindFile': 'Datei',
  'workbench.settings.systemProxy.pac.filePlaceholder': 'Keine PAC-Datei — direkte Verbindung',
  'workbench.settings.systemProxy.pac.fileExample': 'z. B. /pfad/zu/proxy.pac',
  'workbench.settings.systemProxy.pac.fileError': 'Muss ein absoluter Dateipfad sein.',
  'workbench.settings.systemProxy.pac.browse': 'Durchsuchen…',
  'workbench.settings.systemProxy.saveFailed': 'Die Einstellung konnte nicht gespeichert werden: {message}',
  'workbench.settings.systemProxy.previewPlaceholder': 'URL-Vorschau — welche Route würde sie nehmen?',
  'workbench.settings.systemProxy.previewButton': 'Auflösen',

  // ── Proxy trust pane body (the proxy-security design §2.3 consent posture) ─
  'workbench.settings.proxyTrustPane.intro':
    'Das Entschlüsseln von HTTPS-Traffic braucht eine auf dieser Maschine erzeugte Zertifizierungsstelle. ' +
    'Nichts wird installiert, bis du hier das Vertrauen einrichtest, und alles hier Installierte lässt sich ' +
    'hier auch entfernen.',
  'workbench.settings.proxyTrustPane.refresh': 'Erneut prüfen',
  'workbench.settings.proxyTrustPane.loadFailed': 'Der Vertrauenszustand ließ sich nicht lesen: {message}',
  'workbench.settings.proxyTrustPane.ca.title': 'Zertifizierungsstelle',
  'workbench.settings.proxyTrustPane.ca.none':
    'Noch existiert keine Zertifizierungsstelle. Sie wird beim ersten Einrichten des Vertrauens auf dieser ' +
    'Maschine erzeugt — sie wird nie mit der App ausgeliefert, und ihr privater Schlüssel verlässt diesen ' +
    'Computer nie.',
  'workbench.settings.proxyTrustPane.ca.subject': 'Subject',
  'workbench.settings.proxyTrustPane.ca.fingerprint': 'SHA-256-Fingerabdruck',
  'workbench.settings.proxyTrustPane.ca.validity': 'Gültig',
  'workbench.settings.proxyTrustPane.ca.validityRange': '{from} bis {until}',
  'workbench.settings.proxyTrustPane.ca.deleteButton': 'Zertifizierungsstelle löschen',
  'workbench.settings.proxyTrustPane.ca.deleteConfirm.title': 'Die Zertifizierungsstelle löschen?',
  'workbench.settings.proxyTrustPane.ca.deleteConfirm.body':
    'Das Schlüsselpaar wird von dieser Maschine gelöscht. Ein erneutes Einrichten des Vertrauens erzeugt ' +
    'eine frische Stelle.',
  'workbench.settings.proxyTrustPane.ca.deleteConfirm.ok': 'Löschen',
  'workbench.settings.proxyTrustPane.ca.deleted': 'Zertifizierungsstelle gelöscht',
  'workbench.settings.proxyTrustPane.ca.deleteFailed': 'Die Zertifizierungsstelle ließ sich nicht löschen: {message}',
  'workbench.settings.proxyTrustPane.stores.title': 'Vertrauensspeicher',
  'workbench.settings.proxyTrustPane.stores.loginKeychain': 'Anmelde-Schlüsselbund',
  'workbench.settings.proxyTrustPane.stores.systemKeychain': 'System-Schlüsselbund',
  'workbench.settings.proxyTrustPane.stores.firefoxProfile': 'Firefox-Profil',
  'workbench.settings.proxyTrustPane.stores.firefox': 'Firefox',
  'workbench.settings.proxyTrustPane.stores.state.trusted': 'Vertraut',
  'workbench.settings.proxyTrustPane.stores.state.absent': 'Nicht installiert',
  'workbench.settings.proxyTrustPane.stores.state.untrusted': 'Vorhanden, nicht vertraut',
  'workbench.settings.proxyTrustPane.stores.state.mismatch': 'Anderes Zertifikat',
  'workbench.settings.proxyTrustPane.stores.state.unavailable': 'Nicht lesbar',
  'workbench.settings.proxyTrustPane.stores.state.covered': 'Über System-Speicher abgedeckt',
  'workbench.settings.proxyTrustPane.stores.empty': 'Auf dieser Maschine sind keine Vertrauensspeicher sichtbar.',
  'workbench.settings.proxyTrustPane.mismatchAlert.title': 'Ein Vertrauensspeicher enthält ein anderes Zertifikat',
  'workbench.settings.proxyTrustPane.mismatchAlert.body':
    'Ein Zertifikat mit dem Namen unserer Stelle ist installiert, aber sein Fingerabdruck ist nicht die ' +
    'Stelle dieser Maschine. Diese App hat es nicht installiert und nutzt es nie — prüfe den Speicher, in ' +
    'dem es liegt.',
  'workbench.settings.proxyTrustPane.recordedCount': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} aufgezeichnete Installation',
      other: '{count} aufgezeichnete Installationen',
    }),
  'workbench.settings.proxyTrustPane.installButton': 'Vertrauen einrichten…',
  'workbench.settings.proxyTrustPane.wizard.title': 'Die Proxy-Zertifizierungsstelle installieren',
  'workbench.settings.proxyTrustPane.wizard.explain.whatTitle': 'Was installiert wird',
  'workbench.settings.proxyTrustPane.wizard.explain.whatBody':
    'Ein auf dieser Maschine erzeugtes Stammzertifikat, einzigartig für diese Installation. Sein privater ' +
    'Schlüssel ist im Ruhezustand verschlüsselt und wird nirgendwohin gesendet.',
  'workbench.settings.proxyTrustPane.wizard.explain.enablesTitle': 'Was es ermöglicht',
  'workbench.settings.proxyTrustPane.wizard.explain.enablesBody':
    'Vertrauensspeicher, die es enthalten, akzeptieren die Zertifikate des Erfassungs-Proxys, sodass er ' +
    'HTTPS entschlüsseln kann — nur für Hosts, die du ausdrücklich einbeziehst. Alles andere läuft ' +
    'unberührt durch.',
  'workbench.settings.proxyTrustPane.wizard.explain.removeTitle': 'Wie es entfernt wird',
  'workbench.settings.proxyTrustPane.wizard.explain.removeBody':
    'Jede Änderung wird aufgezeichnet, und ein Klick auf dieser Seite macht genau diese Änderungen ' +
    'rückgängig. Das Deinstallieren der App tut dasselbe.',
  'workbench.settings.proxyTrustPane.wizard.explain.next': 'Vertrauensspeicher wählen',
  'workbench.settings.proxyTrustPane.wizard.choose.blurb':
    'Wähle, wo installiert wird. Nichts ändert sich, bis du bestätigst.',
  'workbench.settings.proxyTrustPane.wizard.choose.loginNote':
    'Apps, die als du laufen — keine Admin-Genehmigung nötig.',
  'workbench.settings.proxyTrustPane.wizard.choose.systemNote':
    'Jeder Benutzer dieser Maschine — fragt nach Admin-Genehmigung.',
  'workbench.settings.proxyTrustPane.wizard.choose.systemUnavailable':
    'Systemweites Vertrauen ist in diesem Build noch nicht verfügbar — es braucht den Helfer von OpenHeaders. ' +
    'Verwende vorerst den Anmelde-Schlüsselbund.',
  'workbench.settings.proxyTrustPane.wizard.choose.firefoxNote':
    'Firefox führt einen eigenen Vertrauensspeicher — installiert in jedes gefundene Profil.',
  'workbench.settings.proxyTrustPane.wizard.choose.firefoxNone':
    'Auf dieser Maschine wurden keine Firefox-Profile gefunden.',
  'workbench.settings.proxyTrustPane.wizard.choose.firefoxUnavailable':
    'Firefox-Profile wurden gefunden, aber certutil (NSS-Tools) ist nicht installiert — ihre Vertrauensspeicher können von dieser Maschine aus nicht verwaltet werden.',
  'workbench.settings.proxyTrustPane.wizard.choose.firefoxOsNote':
    'Firefox vertraut dem System-Speicher automatisch (Firefox 120+) — die Schlüsselbunde oben decken ihn ab.',
  'workbench.settings.proxyTrustPane.wizard.choose.confirm': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: 'In {count} Speicher installieren',
      other: 'In {count} Speicher installieren',
    }),
  'workbench.settings.proxyTrustPane.wizard.results.allOk':
    'Das Vertrauen ist in jedem gewählten Speicher installiert.',
  'workbench.settings.proxyTrustPane.wizard.results.partial':
    'Einige Speicher blieben unverändert. Nichts wiederholt sich von selbst — behebe die Ursache und richte ' +
    'das Vertrauen erneut ein, oder entferne das Vertrauen zum Zurückrollen.',
  'workbench.settings.proxyTrustPane.wizard.results.ok': 'Installiert und vertraut',
  'workbench.settings.proxyTrustPane.wizard.results.elevation':
    'Die Admin-Genehmigung wurde abgelehnt — der Speicher blieb unverändert.',
  'workbench.settings.proxyTrustPane.wizard.results.residue':
    'Das Zertifikat wurde hinzugefügt, konnte aber nicht als vertraut markiert werden. Verwende „Vertrauen ' +
    'entfernen“, um es zu bereinigen.',
  'workbench.settings.proxyTrustPane.wizard.results.failed': 'Fehlgeschlagen: {message}',
  'workbench.settings.proxyTrustPane.wizard.installFailed': 'Vertrauenseinrichtung fehlgeschlagen: {message}',
  'workbench.settings.proxyTrustPane.wizard.done': 'Fertig',
  'workbench.settings.proxyTrustPane.removeButton': 'Vertrauen entfernen',
  'workbench.settings.proxyTrustPane.removeConfirm.title':
    'Das Zertifikat aus jedem aufgezeichneten Speicher entfernen?',
  'workbench.settings.proxyTrustPane.removeConfirm.body':
    'Jede aufgezeichnete Installation wird rückgängig gemacht und als sauber verifiziert, bevor ihr Eintrag ' +
    'fällt. Die Zertifizierungsstelle selbst bleibt für eine spätere Neuinstallation erhalten.',
  'workbench.settings.proxyTrustPane.removeConfirm.ok': 'Entfernen',
  'workbench.settings.proxyTrustPane.removed':
    'Vertrauen entfernt — jeder aufgezeichnete Speicher ist als sauber verifiziert.',
  'workbench.settings.proxyTrustPane.removePartial':
    'Einige Speicher ließen sich nicht als sauber verifizieren. Ihre Einträge bleiben — führe die ' +
    'Entfernung erneut aus, sobald die Ursache behoben ist.',
  'workbench.settings.proxyTrustPane.removeFailed': 'Entfernung fehlgeschlagen: {message}',
  'workbench.settings.proxyTrustPane.helper.title': 'Privilegierter Helfer',
  'workbench.settings.proxyTrustPane.helper.blurb':
    'System-Schlüsselbund-Vertrauen läuft über einen signierten Helfer, der bei macOS als Hintergrundelement registriert ist. Er bewegt nur die Zertifikat-Bytes — jede Vertrauensentscheidung läuft weiterhin über den macOS-Admin-Dialog.',
  'workbench.settings.proxyTrustPane.helper.notPresent':
    'In diesem Build nicht enthalten — nur paketierte macOS-Builds.',
  'workbench.settings.proxyTrustPane.helper.registrationLabel': 'Registrierung',
  'workbench.settings.proxyTrustPane.helper.serverLabel': 'Server',
  'workbench.settings.proxyTrustPane.helper.state.enabled': 'Registriert',
  'workbench.settings.proxyTrustPane.helper.state.requiresApproval': 'Wartet auf Genehmigung',
  'workbench.settings.proxyTrustPane.helper.state.notRegistered': 'Nicht registriert',
  'workbench.settings.proxyTrustPane.helper.state.notFound':
    'Nicht gefunden — macOS hat keinen Eintrag dazu; registriere ihn erneut',
  'workbench.settings.proxyTrustPane.helper.state.unknown': 'Unbekannt',
  'workbench.settings.proxyTrustPane.helper.probe.ok': 'Antwortet',
  'workbench.settings.proxyTrustPane.helper.probe.down': 'Antwortet nicht',
  'workbench.settings.proxyTrustPane.helper.approvalHint':
    'macOS wartet auf eine Genehmigung: aktiviere OpenHeaders unter Anmeldeobjekte › „Im Hintergrund erlauben“ und prüfe dann erneut.',
  'workbench.settings.proxyTrustPane.helper.registerButton': 'Registrieren',
  'workbench.settings.proxyTrustPane.helper.unregisterButton': 'Registrierung aufheben',
  'workbench.settings.proxyTrustPane.helper.loginItemsButton': 'Anmeldeobjekte öffnen',
  'workbench.settings.proxyTrustPane.helper.actionFailed': 'Helfer-Aktion fehlgeschlagen: {message}',

  // ── Git pane (workspace-tree binding card, the git-sync plan §9) ─────────
  'workbench.settings.gitPane.notBound.title': 'Kein Ordner gebunden',
  'workbench.settings.gitPane.notBound.body':
    'Binde diesen Arbeitsbereich an einen Ordner, um einen lebenden YAML-Baum jeder Regel, Anfrage und ' +
    'Umgebung zu führen — bereit für Backups, Diffs, Handänderungen und (bald) git.',
  'workbench.settings.gitPane.pathPlaceholder': 'Absoluter Ordnerpfad',
  'workbench.settings.gitPane.chooseFolder': 'Ordner wählen…',
  'workbench.settings.gitPane.bindButton': 'Ordner binden',
  'workbench.settings.gitPane.willCreateFolder': 'Ordner wird erstellt: {path}',
  'workbench.settings.gitPane.bound': 'Ordner gebunden.',
  'workbench.settings.gitPane.boundInitialized': 'Ordner als neuer Arbeitsbereich-Baum initialisiert.',
  'workbench.settings.gitPane.boundBody':
    'Änderungen materialisieren fortlaufend in diesen Ordner; Änderungen an den Dateien landen zurück in der ' + 'App.',
  'workbench.settings.gitPane.unbindButton': 'Lösen',
  'workbench.settings.gitPane.unbindConfirm.title': 'Diesen Ordner lösen?',
  'workbench.settings.gitPane.unbindConfirm.body':
    'Der Ordner bleibt ein gültiger Arbeitsbereich-Baum auf der Platte; die App hört nur auf, ihn zu lesen ' +
    'und zu schreiben.',
  'workbench.settings.gitPane.unbindConfirm.ok': 'Lösen',
  'workbench.settings.gitPane.unbound': 'Ordner gelöst.',
  'workbench.settings.gitPane.issuesTitle': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} Datei wurde nicht übernommen und bleibt unangetastet',
      other: '{count} Dateien wurden nicht übernommen und bleiben unangetastet',
    }),
  'workbench.settings.gitPane.issuesInside': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: 'und {count} Datei darin',
      other: 'und {count} Dateien darin',
    }),
  'workbench.settings.gitPane.issuesUncontained': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} Datei in keiner Sammlung und keinem Ordner',
      other: '{count} Dateien in keiner Sammlung und keinem Ordner',
    }),
  'workbench.settings.gitPane.refusal.locked':
    'Dieser Ordner ist bereits an eine andere laufende Engine gebunden (Prozess {pid}).',
  'workbench.settings.gitPane.refusal.uuidCollision':
    'Dieser Ordner enthält einen Arbeitsbereich, der auf diesem Host bereits über eine andere Quelle ' + 'existiert.',
  'workbench.settings.gitPane.refusal.identityMismatch':
    'Dieser Ordner gehört zu einem anderen Arbeitsbereich ({uid}).',
  'workbench.settings.gitPane.refusal.invalidManifest':
    'Die workspace.yaml des Ordners ließ sich nicht lesen: {message}',
  'workbench.settings.gitPane.refusal.alreadyBound': 'Dieser Arbeitsbereich ist bereits an einen Ordner gebunden.',
  'workbench.settings.gitPane.refusal.unknownWorkspace': 'Kein Arbeitsbereich zum Binden.',
  'workbench.settings.gitPane.refusal.folderOutsideRoot':
    'Ordner für Arbeitsbereiche liegen auf diesem Server unter {root}.',
  'workbench.settings.gitPane.refusal.folderNoRoot':
    'Der Ordner wird in der App auf dem Computer gebunden, auf dem er liegt.',
  'workbench.settings.gitPane.refusal.folderOverlapsBinding':
    'Dieser Ordner liegt im Ordner eines anderen Arbeitsbereichs oder enthält einen.',
  'workbench.settings.gitPane.refusal.folderReservedName':
    'Der Ordner eines Arbeitsbereichs kann nicht in .git oder .oh liegen.',
  'workbench.settings.gitPane.adoptHint':
    'Öffnen Sie ihn stattdessen hier als eigenen Arbeitsbereich: Der Ordner behält seine Identität und bleibt der Arbeitsbereich, in den Ihr Team pusht. Für eine private Kopie eines Arbeitsbereichs, den Sie bereits über einen Server nutzen, duplizieren Sie stattdessen diesen Arbeitsbereich.',
  'workbench.settings.gitPane.adoptButton': 'Als Arbeitsbereich „{name}“ öffnen',
  'workbench.settings.gitPane.adopted': '„{name}“ wurde aus seinem Ordner als neuer Arbeitsbereich geöffnet.',
  'workbench.settings.gitPane.refusal.notAWorkspace': 'Dieser Ordner enthält keine workspace.yaml.',
  'workbench.settings.gitPane.refusal.adoptFailed':
    'Der Ordner konnte nicht als Arbeitsbereich geöffnet werden: {detail}',
  'workbench.settings.gitPane.git.available': 'Git {version} gefunden',
  'workbench.settings.gitPane.needsRepo':
    'Diese Seite braucht einen gebundenen Ordner mit Repository — binde einen unter',
  'workbench.settings.gitPane.section.workingTree': 'Arbeitsbaum',
  'workbench.settings.gitPane.section.branches': 'Branches',
  'workbench.settings.gitPane.section.commit': 'Commit',
  'workbench.settings.gitPane.section.history': 'Verlauf',
  'workbench.settings.gitPane.git.missing.title': 'Git ist nicht installiert',
  'workbench.settings.gitPane.git.missing.body':
    'Installiere git, um die Historie dieses Ordners zu committen. Alles andere funktioniert auch ohne ' + 'weiter.',
  'workbench.settings.gitPane.git.belowFloor.body':
    'Das installierte git ({version}) ist zu alt für diese Funktion. Aktualisiere git, um Commits zu ' + 'aktivieren.',
  'workbench.settings.gitPane.git.dirtyCount': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} nicht committete Änderung',
      other: '{count} nicht committete Änderungen',
    }),
  'workbench.settings.gitPane.git.clean': 'Arbeitsbaum sauber',
  'workbench.settings.gitPane.git.indexBusy':
    'Auto-Commit pausiert, solange dein eigener git-Index vorgemerkte Änderungen hat.',
  'workbench.settings.gitPane.git.messagePlaceholder': 'Commit-Nachricht',
  'workbench.settings.gitPane.git.commitButton': 'Committen',
  'workbench.settings.gitPane.git.committed': '{sha} committet.',
  'workbench.settings.gitPane.git.nothingToCommit': 'Nichts zu committen — der Baum entspricht dem letzten Commit.',
  'workbench.settings.gitPane.git.commitFailed': 'Commit fehlgeschlagen: {detail}',
  'workbench.settings.gitPane.git.cadenceLabel': 'Auto-Commit',
  'workbench.settings.gitPane.git.cadenceDescription':
    'Wann die Engine deine Änderungen von sich aus als Commits aufzeichnet. Aus lässt jeden Commit eine bewusste Geste bleiben.',
  'workbench.settings.gitPane.git.cadenceOff': 'Aus — manuell committen',
  'workbench.settings.gitPane.git.cadenceAuto': 'Nach ruhigen Änderungen',
  'workbench.settings.gitPane.git.cadenceOnBlur': 'Wenn der Fokus die App verlässt',
  'workbench.settings.gitPane.git.cadenceEvery': 'Alle {minutes} Minuten',
  'workbench.settings.gitPane.git.bypassHooksLabel': 'git-Hooks umgehen',
  'workbench.settings.gitPane.git.bypassHooksDescription':
    'Die Commits der Engine mit --no-verify ausführen und deine pre-commit- und commit-msg-Hooks überspringen.',
  'workbench.settings.gitPane.git.bypassHooksWarning':
    'Engine-Commits überspringen deine pre-commit- und commit-msg-Hooks, solange dies an ist.',
  'workbench.settings.gitPane.git.remoteInSync': '{upstream}: synchron',
  'workbench.settings.gitPane.git.remoteStatus': '{upstream}: {ahead} voraus, {behind} zurück',
  'workbench.settings.gitPane.git.noUpstream':
    'Kein Remote konfiguriert — füge eines mit git remote add hinzu und pushe mit git push -u, um Pull zu ' +
    'aktivieren.',
  'workbench.settings.gitPane.git.pullButton': 'Pull',
  'workbench.settings.gitPane.git.pulled': '{sha} gemergt.',
  'workbench.settings.gitPane.git.upToDate': 'Bereits aktuell.',
  'workbench.settings.gitPane.git.pullFailed': 'Pull fehlgeschlagen: {detail}',
  'workbench.settings.gitPane.git.pushButton': 'Push',
  'workbench.settings.gitPane.git.pushed': '{sha} gepusht.',
  'workbench.settings.gitPane.git.nothingToPush': 'Nichts zu pushen — bereits synchron.',
  'workbench.settings.gitPane.git.pushFailed': 'Push fehlgeschlagen: {detail}',
  'workbench.settings.gitPane.git.pushRejected': 'Das Remote hat neue Commits — pulle zuerst und pushe dann erneut.',
  'workbench.settings.gitPane.git.pushNoPermission.title': 'Kein Push-Zugriff',
  'workbench.settings.gitPane.git.pushNoPermission.body':
    'Dieses Remote ist für dich schreibgeschützt. Deine Commits bleiben lokal; du kannst sie als neuen ' +
    'Branch veröffentlichen und bei deinem git-Host einen Merge-Request eröffnen.',
  'workbench.settings.gitPane.git.exportBranchPlaceholder': 'neuer-branch-name',
  'workbench.settings.gitPane.git.exportBranchButton': 'Als neuen Branch pushen',
  'workbench.settings.gitPane.git.exportedBranch': 'Branch {branch} gepusht.',
  'workbench.settings.gitPane.git.autoPushLabel': 'Nach jedem Commit pushen',
  'workbench.settings.gitPane.git.autoPushDescription':
    'Den aktuellen Branch direkt nach jedem Commit der Engine zu seinem Upstream pushen.',
  'workbench.settings.gitPane.log.compactReferencesLabel': 'Kompakte Referenzen',
  'workbench.settings.gitPane.log.compactReferencesDescription':
    'Ein Label pro Zeile mit der vollständigen Liste beim Hovern; aus listet jeden Branch und Tag in der Zeile.',
  'workbench.settings.gitPane.log.referencesOnLeftLabel': 'Referenzen links',
  'workbench.settings.gitPane.log.referencesOnLeftDescription':
    'Branch- und Tag-Labels vor dem Betreff statt dahinter anzeigen.',
  'workbench.settings.gitPane.log.tagNamesLabel': 'Tag-Namen',
  'workbench.settings.gitPane.log.tagNamesDescription':
    'Tags in den Commit-Zeilen benennen; ausgeschaltet erscheint ein Tag nur als Symbol.',
  'workbench.settings.gitPane.log.commitTimestampLabel': 'Commit-Zeitstempel',
  'workbench.settings.gitPane.log.commitTimestampDescription':
    'Die Uhrzeit neben Datumsangaben anzeigen, die älter als gestern sind.',
  'workbench.settings.gitPane.log.mergeCommitsLabel': 'Merge-Commits hervorheben',
  'workbench.settings.gitPane.log.mergeCommitsDescription':
    'Den Betreff von Merge-Commits abdunkeln, damit die lineare Historie hervorsticht.',
  'workbench.settings.gitPane.log.currentBranchLabel': 'Aktuellen Branch hervorheben',
  'workbench.settings.gitPane.log.currentBranchDescription':
    'Die Zeilen der Commits auf dem ausgecheckten Branch leicht einfärben.',
  'workbench.settings.gitPane.log.authorColumnLabel': 'Spalte „Autor“',
  'workbench.settings.gitPane.log.authorColumnDescription': 'Den Namen des Autors in den Commit-Zeilen anzeigen.',
  'workbench.settings.gitPane.log.hashColumnLabel': 'Spalte „Hash“',
  'workbench.settings.gitPane.log.hashColumnDescription': 'Den kurzen Commit-Hash in den Commit-Zeilen anzeigen.',
  'workbench.settings.gitPane.log.dateColumnLabel': 'Spalte „Datum“',
  'workbench.settings.gitPane.log.dateColumnDescription': 'Das Commit-Datum in den Commit-Zeilen anzeigen.',
  'workbench.settings.gitPane.log.signatureColumnLabel': 'Spalte „Signatur“',
  'workbench.settings.gitPane.log.signatureColumnDescription':
    'Signierte Commits in den Commit-Zeilen kennzeichnen – und ob Git die jeweilige Signatur verifizieren konnte.',
  'workbench.settings.gitPane.log.viewModeLabel': 'Ansichtsmodus',
  'workbench.settings.gitPane.log.viewModeDescription':
    'Wie jede Liste geänderter Dateien dargestellt wird: Arbeitsbereich — wozu die Dateien im Arbeitsbereich gehören, mit Namen — oder Dateien, nach Pfad.',
  'workbench.settings.gitPane.log.groupByDirectoryLabel': 'Nach Verzeichnis gruppieren',
  'workbench.settings.gitPane.log.groupByDirectoryDescription':
    'Die geänderten Dateien eines Commits unter ihren Verzeichnissen verschachteln; aus listet sie flach.',
  'workbench.settings.gitPane.log.showDetailsLabel': 'Details anzeigen',
  'workbench.settings.gitPane.log.showDetailsDescription': 'Die Commit-Details unter den geänderten Dateien behalten.',
  'workbench.settings.gitPane.log.doubleClickLabel': 'Doppelklick öffnet',
  'workbench.settings.gitPane.log.doubleClickDescription':
    'Was ein Doppelklick auf eine geänderte Datei öffnet: ihren Diff oder die zugehörige Entität in ihrem Editor.',
  'workbench.settings.gitPane.log.softWrapLabel': 'Zeilenumbruch',
  'workbench.settings.gitPane.log.softWrapDescription':
    'Lange Befehlszeilen und Ausgaben am Rand des Bereichs umbrechen.',
  'workbench.settings.gitPane.log.foldOptionsLabel': 'Optionen einklappen',
  'workbench.settings.gitPane.log.foldOptionsDescription':
    'Die angehefteten globalen Optionen jedes Befehls zu einem Chip zusammenfassen; Hover liest sie, Klick klappt sie auf.',
  'workbench.settings.gitPane.log.shortenPathsLabel': 'Pfade kürzen',
  'workbench.settings.gitPane.log.shortenPathsDescription':
    'Die Mitte absoluter Pfade auslassen; Hover zeigt den ganzen Pfad.',
  'workbench.settings.gitPane.git.branch.current': 'Auf Branch {branch}',
  'workbench.settings.gitPane.git.branch.detached':
    'Detached HEAD — lege einen Branch an, um diese Historie zu behalten.',
  'workbench.settings.gitPane.git.branch.switchLabel': 'Wechseln zu',
  'workbench.settings.gitPane.git.branch.switched': 'Zu {branch} gewechselt.',
  'workbench.settings.gitPane.git.branch.switchFailed': 'Wechsel fehlgeschlagen: {detail}',
  'workbench.settings.gitPane.git.branch.dirtyTitle': 'Du hast nicht committete Änderungen',
  'workbench.settings.gitPane.git.branch.dirtyBody': ({ count, branch }, locale) =>
    formatMessage(
      plural(locale, Number(count), {
        one: 'Committe, stashe oder verwirf {count} nicht committete Änderung, bevor du zu {branch} wechselst.',
        other: 'Committe, stashe oder verwirf {count} nicht committete Änderungen, bevor du zu {branch} wechselst.',
      }),
      { branch: String(branch) },
    ),
  'workbench.settings.gitPane.git.branch.dirtyCommit': 'Committen und wechseln',
  'workbench.settings.gitPane.git.branch.dirtyStash': 'Stashen und wechseln',
  'workbench.settings.gitPane.git.branch.dirtyDiscard': 'Änderungen verwerfen',
  'workbench.settings.gitPane.git.branch.dirtyDiscardConfirm.title': 'Nicht committete Änderungen verwerfen?',
  'workbench.settings.gitPane.git.branch.dirtyDiscardConfirm.body':
    'Jede nicht committete Änderung wird gelöscht, neue Dateien eingeschlossen. Das lässt sich nicht ' +
    'rückgängig machen.',
  'workbench.settings.gitPane.git.branch.dirtyDiscardConfirm.ok': 'Verwerfen',
  'workbench.settings.gitPane.git.branch.createPlaceholder': 'neuer-branch-name',
  'workbench.settings.gitPane.git.branch.createButton': 'Anlegen & wechseln',
  'workbench.settings.gitPane.git.branch.created': 'Branch {branch} angelegt.',
  'workbench.settings.gitPane.git.branch.createFailed': 'Branch ließ sich nicht anlegen: {detail}',
  'workbench.settings.gitPane.git.branch.mergeLabel': 'In den aktuellen mergen',
  'workbench.settings.gitPane.git.branch.mergeButton': 'Mergen',
  'workbench.settings.gitPane.git.branch.merged': '{sha} gemergt.',
  'workbench.settings.gitPane.git.branch.mergeUpToDate': 'Bereits aktuell.',
  'workbench.settings.gitPane.git.branch.mergeFailed': 'Merge fehlgeschlagen: {detail}',
  'workbench.settings.gitPane.git.forcePush.title': 'Die Remote-Historie wurde umgeschrieben',
  'workbench.settings.gitPane.git.forcePush.body':
    'Der Remote-Branch enthält die zuletzt synchronisierte Historie ({sha}) nicht mehr. Wähle, wie es ' +
    'weitergeht — nichts ändert sich, bis du entscheidest.',
  'workbench.settings.gitPane.git.forcePush.abandon': 'Lokale Änderungen aufgeben',
  'workbench.settings.gitPane.git.forcePush.abandonConfirm.title': 'Lokale Änderungen aufgeben?',
  'workbench.settings.gitPane.git.forcePush.abandonConfirm.body':
    'Lokale Commits seit der letzten Synchronisierung werden verworfen, und die umgeschriebene ' +
    'Remote-Historie wird der Arbeitsbereich-Zustand.',
  'workbench.settings.gitPane.git.forcePush.abandonConfirm.ok': 'Aufgeben',
  'workbench.settings.gitPane.git.forcePush.rescue': 'Auf einem Rettungs-Branch bewahren',
  'workbench.settings.gitPane.git.forcePush.reapply': 'Obendrauf neu anwenden',
  'workbench.settings.gitPane.git.forcePush.resolved': 'Umgeschriebene Historie übernommen ({sha}).',
  'workbench.settings.gitPane.git.forcePush.rescued': 'Lokale Historie auf {branch} bewahrt.',
  'workbench.settings.gitPane.git.forcePush.failed': 'Ließ sich nicht auflösen: {detail}',
  'workbench.settings.gitPane.git.history.show': 'Verlauf anzeigen',
  'workbench.settings.gitPane.git.history.hide': 'Ausblenden',
  'workbench.settings.gitPane.git.history.empty': 'Noch keine Commits.',
  'workbench.settings.gitPane.git.history.loadFailed': 'Verlauf konnte nicht gelesen werden: {detail}',
  'workbench.settings.gitPane.git.history.authorLine': '{author} · {date}',
  'workbench.settings.gitPane.git.history.coAuthors': 'Co-Autoren: {authors}',
  'workbench.settings.gitPane.git.history.fileTitle': 'Verlauf — {path}',
  'workbench.settings.gitPane.git.history.fileEmpty': 'Noch keine Commits, die diese Datei berühren.',

  // ── Roles and permissions pane (the Permissions plan, slice 11) ───────────
  'workbench.settings.rolesPane.workspaceThing.workspace': 'Arbeitsbereich',
  'workbench.settings.rolesPane.workspaceThing.rule': 'Regeln',
  'workbench.settings.rolesPane.workspaceThing.request': 'Anfragen',
  'workbench.settings.rolesPane.workspaceThing.template': 'Vorlagen',
  'workbench.settings.rolesPane.workspaceThing.environment': 'Umgebungen',
  'workbench.settings.rolesPane.workspaceThing.workflow': 'Workflows',
  'workbench.settings.rolesPane.workspaceThing.mock': 'Mocks',
  'workbench.settings.rolesPane.workspaceThing.spec': 'Spezifikationen',
  'workbench.settings.rolesPane.workspaceThing.file': 'Dateien',
  'workbench.settings.rolesPane.workspaceThing.script': 'Scripts',
  'workbench.settings.rolesPane.workspaceThing.certificate': 'Zertifikate',
  'workbench.settings.rolesPane.workspaceThing.activity': 'Aktivität',
  'workbench.settings.rolesPane.workspaceThing.cookie': 'Cookies',
  'workbench.settings.rolesPane.workspaceThing.member': 'Mitglieder',
  'workbench.settings.rolesPane.workspaceThing.git': 'Git',
  'workbench.settings.rolesPane.serverThing.user': 'Personen',
  'workbench.settings.rolesPane.serverThing.token': 'Tokens',
  'workbench.settings.rolesPane.serverThing.audit': 'Berichte',
  'workbench.settings.rolesPane.serverThing.license': 'Lizenz',
  'workbench.settings.rolesPane.serverThing.cli': 'Kommandozeile',
  'workbench.settings.rolesPane.serverThing.server': 'Server',
  'workbench.settings.rolesPane.serverThing.workspace': 'Arbeitsbereiche',
  'workbench.settings.rolesPane.verb.seeEverything': 'alles darin sehen',
  'workbench.settings.rolesPane.verb.rename': 'umbenennen, umfärben, verschieben',
  'workbench.settings.rolesPane.verb.delete': 'löschen',
  'workbench.settings.rolesPane.verb.changeVisibility': 'ändern, wer ihn sieht',
  'workbench.settings.rolesPane.verb.publishLink': 'einen Link veröffentlichen',
  'workbench.settings.rolesPane.verb.create': 'erstellen',
  'workbench.settings.rolesPane.verb.edit': 'bearbeiten',
  'workbench.settings.rolesPane.verb.pause': 'pausieren',
  'workbench.settings.rolesPane.verb.send': 'senden',
  'workbench.settings.rolesPane.verb.run': 'ausführen',
  'workbench.settings.rolesPane.verb.stop': 'stoppen',
  'workbench.settings.rolesPane.verb.openCalls': 'Aufrufe öffnen',
  'workbench.settings.rolesPane.verb.change': 'ändern',
  'workbench.settings.rolesPane.verb.see': 'sehen',
  'workbench.settings.rolesPane.verb.markRead': 'als gelesen markieren',
  'workbench.settings.rolesPane.verb.revert': 'zurücknehmen',
  'workbench.settings.rolesPane.verb.clear': 'leeren',
  'workbench.settings.rolesPane.verb.manageMembers': 'hinzufügen, ändern, entfernen',
  'workbench.settings.rolesPane.verb.seeHistory': 'Verlauf sehen',
  'workbench.settings.rolesPane.verb.commit': 'committen',
  'workbench.settings.rolesPane.verb.sync': 'pullen, pushen, Branches',
  'workbench.settings.rolesPane.verb.setUp': 'einrichten',
  'workbench.settings.rolesPane.verb.add': 'hinzufügen',
  'workbench.settings.rolesPane.verb.deactivate': 'deaktivieren',
  'workbench.settings.rolesPane.verb.revoke': 'widerrufen',
  'workbench.settings.rolesPane.verb.setUpAccess': 'Zugriff einrichten',
  'workbench.settings.rolesPane.verb.seeSettings': 'Einstellungen sehen',
  'workbench.settings.rolesPane.verb.changeSettings': 'Einstellungen ändern',
  'workbench.settings.rolesPane.verb.administer': 'verwalten',
  'workbench.settings.rolesPane.yourRole': 'Deine Rolle in „{name}“:',
  'workbench.settings.rolesPane.you': 'Du',
  'workbench.settings.rolesPane.inWorkspace': 'In diesem Arbeitsbereich',
  'workbench.settings.rolesPane.onServer': 'Auf diesem Server',
  'workbench.settings.rolesPane.anyoneWithLink': 'Alle mit dem Link',
  'workbench.settings.rolesPane.readsPublishedCopy': 'Liest die veröffentlichte Kopie',
  'workbench.settings.rolesPane.publicLinksOff': 'Öffentliche Links sind auf diesem Server aus',
  'workbench.settings.rolesPane.permission.seeWorkspace': 'Den Arbeitsbereich und alles darin sehen',
  'workbench.settings.rolesPane.permission.changeWorkspace': 'Namen, Farbe, Symbol und Platz in der Liste ändern',
  'workbench.settings.rolesPane.permission.deleteIt': 'Ihn löschen',
  'workbench.settings.rolesPane.permission.changeWhoSees': 'Ändern, wer ihn sehen kann',
  'workbench.settings.rolesPane.permission.publishLink': 'Einen Link zu einer Kopie davon veröffentlichen',
  'workbench.settings.rolesPane.permission.pauseAndResume': 'Pausieren und fortsetzen',
  'workbench.settings.rolesPane.permission.openCall': 'Einen empfangenen Aufruf öffnen',
  'workbench.settings.rolesPane.permission.changeCertificates': 'Die vertrauenswürdigen Zertifikate ändern',
  'workbench.settings.rolesPane.permission.markActivity': 'Als gelesen markieren, stummschalten',
  'workbench.settings.rolesPane.permission.revertChange': 'Eine Änderung zurücknehmen',
  'workbench.settings.rolesPane.permission.seeMembers': 'Sehen, wer dabei ist',
  'workbench.settings.rolesPane.permission.manageMembers': 'Hinzufügen, ändern und entfernen',
  'workbench.settings.rolesPane.permission.seeHistory': 'Den Verlauf sehen',
  'workbench.settings.rolesPane.permission.syncBranches': 'Pullen, pushen und Branches wechseln',
  'workbench.settings.rolesPane.permission.setUpRepository': 'Das Repository einrichten',
  'workbench.settings.rolesPane.permission.seeSettings': 'Seine Einstellungen sehen',
  'workbench.settings.rolesPane.permission.changeSettings': 'Seine Einstellungen ändern',
  'workbench.settings.rolesPane.buildsOn.viewer': 'Alles, was ein Betrachter darf, und:',
  'workbench.settings.rolesPane.buildsOn.editor': 'Alles, was ein Bearbeiter darf, und:',
  'workbench.settings.rolesPane.yourRoleTag': 'Deine Rolle',
  'workbench.settings.rolesPane.holds': 'Ja',
} as const satisfies Catalog;
