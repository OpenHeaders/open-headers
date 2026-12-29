/**
 * Shared component families — German. Mirrors
 * `catalogs/en/shared-components.ts` key for key; see that file for the
 * family rules and the raw-by-design technical plane. Mints: stale =
 * veraltet; override (Live) = Überschreibung; mock verbs = simulieren;
 * dock rides raw (n.); JWT Header/Payload/Claims/Signature ride raw
 * (RFC 7519 structure vocabulary, fr/es precedent); tool window =
 * Werkzeugfenster (n.); Workbench surface label = Arbeitsbereich-Editor
 * (awareness mint).
 */

import { formatMessage, plural } from '../../runtime';
import type { Catalog } from '../../types';

export const sharedComponents = {
  // ── TemplateInput field chrome ─────────────────────────────────────
  'shared.templateInput.editValue': 'Wert bearbeiten',
  'shared.templateInput.showValue': 'Wert anzeigen',
  'shared.templateInput.hideValue': 'Wert ausblenden',
  'shared.templateInput.clearValue': 'Wert löschen',
  'shared.templateInput.unresolvedDot': 'Enthält eine unaufgelöste Variable',

  // ── Suggestion popover ─────────────────────────────────────────────
  'shared.templateInput.createNamed': 'Variable „{name}“ erstellen',
  'shared.templateInput.createNamedInScope': 'Variable „{name}“ in {scope} erstellen',
  'shared.templateInput.noMatches': 'Keine Treffer',
  'shared.templateInput.footerNavigate': '↑↓ navigieren',
  'shared.templateInput.footerSelect': '↵ auswählen',
  'shared.templateInput.footerClose': 'esc schließen',

  // ── Suggestion rows (previews + badges) ────────────────────────────
  'shared.templateInput.capturedAtRuntime': 'Zur Laufzeit erfasst',
  'shared.templateInput.totpPreview': 'TOTP {digits}-stellig · {period}s',
  'shared.templateInput.totpPreviewIssuer': 'TOTP {digits}-stellig · {period}s · {issuer}',
  'shared.templateInput.emptyValue': '(leer)',
  'shared.templateInput.staleBadge': 'veraltet',
  'shared.templateInput.needsRerunBadge': 'Neuausführung nötig',
  'shared.templateInput.disabledBadge': 'deaktiviert',
  // Namespace-scaffold / reserved rows: core mints the English subtitle
  // for its own (locale-free) plane; the UI resolves these keys from the
  // row's kind + scope instead of rendering core's copy.
  'shared.templateInput.scaffold.vault': 'Secret hinzufügen',
  'shared.templateInput.scaffold.env': 'Umgebungsvariable hinzufügen',
  'shared.templateInput.scaffold.collection': 'Sammlungsvariable hinzufügen',
  'shared.templateInput.scaffold.workspace': 'Arbeitsbereich-Variable hinzufügen',
  'shared.templateInput.scaffold.dynamic': 'Integrierte Generatoren — uuid, timestamp, …',
  'shared.templateInput.scaffold.call': 'Werte des Aufrufs — method, path, headers, …',
  'shared.templateInput.reservedFile': 'Dateireferenzen kommen bald',

  // ── Variable hover / create popover ────────────────────────────────
  'shared.templateInput.enterValue': 'Wert eingeben',

  // ── Path parameter hover popover (the URL bar's `:name` token) ───
  'shared.templateInput.pathParam.blank': 'Kein Wert – das Segment wird unverändert gesendet',
  'shared.templateInput.pathParam.unresolved': 'Eine Referenz darin hat keinen Wert – wird unverändert gesendet',
  'shared.templateInput.pathParam.resolved': 'Ersetzt das :name-Segment beim Senden',
  'shared.templateInput.foundIn': 'Gefunden in:',
  'shared.templateInput.scopeFixedTooltip':
    'Der Geltungsbereich ist durch das Präfix {prefix} festgelegt — ändere die Referenz, um ihn zu wechseln.',
  'shared.templateInput.addToScope': 'Hinzufügen zu: {scope}',
  'shared.templateInput.addToPickScope': 'Hinzufügen zu: Geltungsbereich wählen',
  'shared.templateInput.resolvedDefault': 'Aufgelöst: Standard',
  'shared.templateInput.resolvedDefaultNoEnv': 'Aufgelöst: Standard (keine aktive Umgebung)',
  'shared.templateInput.noActiveEnvHint':
    'Keine Umgebung ausgewählt — wähle eine im Umgebungsumschalter, um eine Umgebungsvariable hinzuzufügen.',
  'shared.templateInput.noCollectionHint':
    'Keine aktive Sammlung — öffne eine Sammlung, um eine Sammlungsvariable hinzuzufügen.',

  // Resolved-scope labels (badge line in the hover popover).
  'shared.templateInput.scope.vault': 'Vault',
  'shared.templateInput.scope.vaultTotp': 'Vault · TOTP',
  'shared.templateInput.scope.environmentNamed': 'Umgebung · {name}',
  'shared.templateInput.scope.collectionNamed': 'Sammlung · {name}',
  'shared.templateInput.scope.workspace': 'Arbeitsbereich',
  'shared.templateInput.scope.stepNamed': 'Schritt · {capture}',
  'shared.templateInput.scope.fileNamed': 'Datei · {name}',
  'shared.templateInput.scope.dynamic': 'Dynamisch',
  'shared.templateInput.scope.unresolved': 'Unaufgelöst',

  // Create-flow destination scopes ("Add to" picker).
  'shared.templateInput.createScope.environment': 'Umgebung',
  'shared.templateInput.createScope.collection': 'Sammlung',
  'shared.templateInput.createScope.workspace': 'Arbeitsbereich',
  'shared.templateInput.createScope.vault': 'Vault',
  'shared.templateInput.createScope.noActiveEnvHint': 'keine aktive Umgebung',

  // Why a reference is unresolved.
  'shared.templateInput.unresolved.emptyReference': 'Leere Referenz',
  'shared.templateInput.unresolved.unknownNamespace': 'Unbekannter Namespace',
  'shared.templateInput.unresolved.dynamic':
    'Kein integrierter Generator mit diesem Namen. Wähle einen aus der {{dynamic.…}}-Vorschlagsliste.',
  'shared.templateInput.unresolved.step': 'Löst sich nur auf, während eine Live-Workflow-Kette läuft.',
  'shared.templateInput.unresolved.envNotSet': 'In Umgebung „{name}“ nicht gesetzt.',
  'shared.templateInput.unresolved.noActiveEnv': 'Keine aktive Umgebung ausgewählt.',
  'shared.templateInput.unresolved.notDefined': 'In keinem Geltungsbereich definiert.',
  'shared.templateInput.live.filledBy': 'Befüllt von:',
  'shared.templateInput.live.step': 'Schritt {id}',
  'shared.templateInput.live.noVariable': 'Noch kein Workflow befüllt diesen Wert.',
  'shared.templateInput.live.notRun': 'Noch nicht ausgeführt.',
  'shared.templateInput.live.notRunInEnvironment': 'In {name} noch nicht ausgeführt.',
  'shared.templateInput.live.notRunNoEnvironment': 'Ohne Umgebung noch nicht ausgeführt.',
  'shared.templateInput.live.running': 'Läuft gerade.',
  'shared.templateInput.live.failed': 'Der letzte Lauf ist fehlgeschlagen.',
  'shared.templateInput.live.noValue': 'Der letzte Lauf fand keinen Wert für diese Erfassung.',
  'shared.templateInput.live.variableOff': 'Die Variable ist ausgeschaltet.',
  'shared.templateInput.live.workflowOff': 'Der Workflow ist ausgeschaltet.',
  'shared.templateInput.live.workflowUnfinished': 'Der Workflow kann noch nicht ausgeführt werden.',
  'shared.templateInput.live.workflowMissing': 'Der Workflow, der diesen Wert befüllt hat, existiert nicht mehr.',
  'shared.templateInput.live.overridden': 'Von Hand überschrieben. Der Wert des Workflows wird nicht verwendet.',
  'shared.templateInput.live.override': 'Überschreiben…',
  'shared.templateInput.live.clearOverride': 'Überschreibung entfernen',
  'shared.templateInput.live.runAgain': 'Erneut ausführen',
  'shared.templateInput.call.filledByCall': 'Wird von jedem Aufruf gefüllt, den der Mock beantwortet.',
  'shared.templateInput.call.noMember': 'Benennt keinen Wert des Aufrufs und bleibt daher wie geschrieben.',

  // Save dispatch results (update + create + toast surface).
  'shared.templateInput.save.pickScope': 'Wähle einen Geltungsbereich unter „Hinzufügen zu“',
  'shared.templateInput.save.totpInVaultEditor': 'TOTP-Secrets müssen im Vault-Editor bearbeitet werden',
  'shared.templateInput.save.vaultKindChanged': 'Die Art des Vault-Eintrags hat sich zwischenzeitlich geändert',
  'shared.templateInput.save.notEditable': 'Nicht bearbeitbar',
  'shared.templateInput.save.noActiveEnv': 'Keine aktive Umgebung',
  'shared.templateInput.save.noCollection': 'Keine Sammlung im Kontext',
  'shared.templateInput.save.saved': 'Gespeichert',
  'shared.templateInput.save.duplicateName':
    'Eine Variable mit diesem Namen existiert in diesem Geltungsbereich bereits.',
  'shared.templateInput.save.notFound': 'Variable nicht gefunden — sie wurde möglicherweise gelöscht.',
  'shared.templateInput.save.failed': 'Speichern fehlgeschlagen',

  // ── Set-as-variable popover + selection context menu ───────────────
  'shared.templateInput.setAsVariable': 'Als Variable setzen',
  'shared.templateInput.setAsNewVariable': 'Als neue Variable setzen',
  'shared.templateInput.variableName': 'Variablenname',
  'shared.templateInput.variableValue': 'Variablenwert',
  'shared.templateInput.valuePlaceholder': 'Wert',
  'shared.templateInput.menu.cut': 'Ausschneiden',
  'shared.templateInput.menu.paste': 'Einfügen',

  // ── Value editors: shared chrome ───────────────────────────────────
  'shared.valueEditors.decoded': 'Dekodiert',
  'shared.valueEditors.encodedPreview': 'Kodierte Vorschau',
  'shared.valueEditors.cannotEncode': 'Kodieren nicht möglich — der bearbeitete Wert ist für diesen Typ ungültig',
  'shared.valueEditors.encodedCopied': 'Kodierter Wert in die Zwischenablage kopiert',
  'shared.valueEditors.copyFailed': 'Kopieren in die Zwischenablage fehlgeschlagen',
  'shared.valueEditors.openAsDocument': 'Als Dokument öffnen',
  'shared.valueEditors.decode': 'Dekodieren',
  'shared.valueEditors.decodeChipView': 'Dekodiert ansehen — {title}',
  'shared.valueEditors.decodeChipEdit': 'Dekodieren und bearbeiten — {title}',
  'shared.valueEditors.editJwt': 'JWT bearbeiten',
  'shared.valueEditors.viewJwt': 'JWT ansehen',

  // ── Value editors: glance popover ──────────────────────────────────
  'shared.valueEditors.glance.title': 'Dekodierter Wert',
  'shared.valueEditors.glance.openTab': 'In neuem Tab öffnen',
  'shared.valueEditors.glance.openModal': 'Als Modal öffnen',
  'shared.valueEditors.glance.moreClaims': '+{count} weitere',
  'shared.valueEditors.glance.signatureElided':
    'Signature wird nicht angezeigt — öffne Dokument oder Modal für den vollständigen Token.',

  // ── Value editors: pair grid ───────────────────────────────────────
  'shared.valueEditors.grid.name': 'Name',
  'shared.valueEditors.grid.key': 'Schlüssel',
  'shared.valueEditors.grid.value': 'Wert',
  'shared.valueEditors.grid.flag': 'Flag',
  'shared.valueEditors.grid.ariaNamePairs': 'Name/Wert-Paare',
  'shared.valueEditors.grid.ariaKeyPairs': 'Schlüssel/Wert-Paare',
  'shared.valueEditors.grid.ariaRowName': 'Name von Zeile {row}',
  'shared.valueEditors.grid.ariaRowKey': 'Schlüssel von Zeile {row}',
  'shared.valueEditors.grid.ariaRowValue': 'Wert von Zeile {row}',
  'shared.valueEditors.grid.moveRowUp': 'Zeile {row} nach oben verschieben',
  'shared.valueEditors.grid.moveRowDown': 'Zeile {row} nach unten verschieben',
  'shared.valueEditors.grid.deleteRow': 'Zeile {row} löschen',
  'shared.valueEditors.grid.addRow': 'Zeile hinzufügen',

  // ── Value editors: JWT modal ───────────────────────────────────────
  'shared.valueEditors.jwt.title': 'JWT-Editor',
  'shared.valueEditors.jwt.titleViewer': 'JWT',
  'shared.valueEditors.jwt.modified': 'Geändert',
  'shared.valueEditors.jwt.decodeErrorTitle': 'Token konnte nicht dekodiert werden',
  'shared.valueEditors.jwt.decoded': 'Dekodiert',
  'shared.valueEditors.jwt.encoded': 'Kodiert',
  'shared.valueEditors.jwt.header': 'Header',
  'shared.valueEditors.jwt.payload': 'Payload',
  'shared.valueEditors.jwt.claims': 'Claims:',
  'shared.valueEditors.jwt.rawToken': 'Roher Token',
  'shared.valueEditors.jwt.pasteOrEdit': 'Rohen Token einfügen oder bearbeiten',
  'shared.valueEditors.jwt.notDecodable': 'Kein dekodierbarer JWT',
  'shared.valueEditors.jwt.structure': 'Struktur:',
  'shared.valueEditors.jwt.resignWithSecret': 'Mit Secret neu signieren',
  'shared.valueEditors.jwt.algFromHeader': '{algorithm} aus dem Header',
  'shared.valueEditors.jwt.signingSecret': 'Signatur-Secret',
  'shared.valueEditors.jwt.secretMemoryNote': 'Bleibt nur im Speicher und wird beim Schließen des Editors verworfen.',
  'shared.valueEditors.jwt.tokenExpired': 'Token abgelaufen',
  'shared.valueEditors.jwt.tokenNotExpired': 'Token nicht abgelaufen',
  'shared.valueEditors.jwt.expiredOn': 'Abgelaufen am {date}',
  'shared.valueEditors.jwt.expiresOn': 'Läuft ab am {date}',
  'shared.valueEditors.jwt.resigned': 'Token mit {algorithm} neu signiert',
  'shared.valueEditors.jwt.resignedDescription':
    'Speichern schreibt den mit deinem Secret signierten Token — die Vorschau oben ist genau das, was ' +
    'gespeichert wird.',
  'shared.valueEditors.jwt.cannotResign': 'Dieser Algorithmus kann nicht neu signiert werden',
  'shared.valueEditors.jwt.cannotResignDescription':
    'Nur HMAC-Algorithmen (HS256, HS384, HS512) können hier neu signiert werden. Die ursprüngliche Signature ' +
    'wird stattdessen übernommen.',
  'shared.valueEditors.jwt.signError': 'Token konnte nicht signiert werden',
  'shared.valueEditors.jwt.signatureInvalid': 'Signature nicht mehr gültig',
  'shared.valueEditors.jwt.signatureInvalidDescription':
    'Die ursprüngliche Signature bleibt unverändert, daher lehnen Server, die sie prüfen, den bearbeiteten ' +
    'Token ab. Gib ein Signatur-Secret ein, um ihn neu zu signieren.',
  'shared.valueEditors.jwt.copied': 'JWT in die Zwischenablage kopiert',

  // ── Value editors: detected-value titles ───────────────────────────
  'shared.valueEditors.valueTitle.jwt': 'JWT-Payload',
  'shared.valueEditors.valueTitle.urlEncoded': 'URL-kodierter Wert',
  'shared.valueEditors.valueTitle.base64': 'Base64-Wert',
  'shared.valueEditors.valueTitle.hex': 'Hex-kodierter Wert',
  'shared.valueEditors.valueTitle.timestamp': 'Unix-Timestamp',
  'shared.valueEditors.valueTitle.json': 'JSON-Wert',
  'shared.valueEditors.valueTitle.jsonString': 'String in Anführungszeichen',
  'shared.valueEditors.valueTitle.dataUri': 'Data-URI',
  'shared.valueEditors.valueTitle.cookie': 'Cookie-Wert',
  'shared.valueEditors.valueTitle.csp': 'Content Security Policy',
  'shared.valueEditors.valueTitle.httpDate': 'HTTP-Datum',
  'shared.valueEditors.valueTitle.queryString': 'Query-String',
  'shared.valueEditors.valueTitle.cacheControl': 'Cache-Control',
  'shared.valueEditors.valueTitle.hsts': 'Strict-Transport-Security',
  'shared.valueEditors.valueTitle.contentDisposition': 'Content-Disposition',
  'shared.valueEditors.valueTitle.link': 'Link-Header',
  'shared.valueEditors.valueTitle.authParams': 'Autorisierungsparameter',
  'shared.valueEditors.valueTitle.acceptList': 'Accept-Liste',

  // ── Scope-colors registry (canonical scope labels — badges, rows) ──
  'shared.scopeColors.vault': 'Vault-Secret',
  'shared.scopeColors.environment': 'Umgebungsvariable',
  'shared.scopeColors.collection': 'Sammlungsvariable',
  'shared.scopeColors.workspace': 'Arbeitsbereich-Variable',
  'shared.scopeColors.live': 'Live-Variable (Workflow-gestützt)',
  'shared.scopeColors.step': 'Workflow-Schritt-Capture',
  'shared.scopeColors.file': 'Dateireferenz',
  'shared.scopeColors.dynamic': 'Dynamischer Generator',
  'shared.scopeColors.call': 'Wert des Aufrufs',

  // ── Value editors: in-field edit tooltips ──────────────────────────
  'shared.valueEditors.editTooltip.jwt': 'Als JWT bearbeiten',
  'shared.valueEditors.editTooltip.urlEncoded': 'URL-kodierten Wert bearbeiten',
  'shared.valueEditors.editTooltip.base64': 'Base64-Wert bearbeiten',
  'shared.valueEditors.editTooltip.hex': 'Hex-kodierten Wert bearbeiten',
  'shared.valueEditors.editTooltip.timestamp': 'Timestamp bearbeiten',
  'shared.valueEditors.editTooltip.json': 'Als JSON bearbeiten',
  'shared.valueEditors.editTooltip.jsonString': 'String in Anführungszeichen bearbeiten',
  'shared.valueEditors.editTooltip.dataUri': 'Data-URI-Inhalt bearbeiten',
  'shared.valueEditors.editTooltip.cookie': 'Cookie-Paare bearbeiten',
  'shared.valueEditors.editTooltip.csp': 'CSP-Direktiven bearbeiten',
  'shared.valueEditors.editTooltip.httpDate': 'HTTP-Datum bearbeiten',
  'shared.valueEditors.editTooltip.queryString': 'Query-Paare bearbeiten',
  'shared.valueEditors.editTooltip.cacheControl': 'Cache-Direktiven bearbeiten',
  'shared.valueEditors.editTooltip.hsts': 'HSTS-Direktiven bearbeiten',
  'shared.valueEditors.editTooltip.contentDisposition': 'Disposition-Parameter bearbeiten',
  'shared.valueEditors.editTooltip.link': 'Links bearbeiten',
  'shared.valueEditors.editTooltip.authParams': 'Auth-Parameter bearbeiten',
  'shared.valueEditors.editTooltip.acceptList': 'Accept-Liste bearbeiten',

  // ── Default entity names (multi-surface: sidebar create actions +
  //    save-modal prefilled collection create). 'User Templates' is NOT
  //    here — it identity-compares against the background seed and
  //    stays raw everywhere. ───────────────────────────────────────────
  'shared.defaults.newRulesCollection': 'Neue Regelsammlung',
  'shared.defaults.newRequestsCollection': 'Neue Anfragensammlung',
  'shared.defaults.newEnvironment': 'Neue Umgebung',
  'shared.defaults.newSpec': 'Neue Spezifikation',
  'shared.defaults.newMock': 'Neuer Mock',

  // ── Rule-type registry (multi-surface: workbench create menus +
  //    overviews + command palette + tool-window info, popup
  //    AddRulePalette). Labels and descriptions single-source every
  //    create/picker menu; type ids and code badges (HDR…) stay raw. ──
  'shared.ruleTypes.header.label': 'Header ändern',
  'shared.ruleTypes.header.description': 'HTTP-Header hinzufügen, überschreiben oder entfernen',
  'shared.ruleTypes.requestBody.label': 'API-Anfrage-Body ändern',
  'shared.ruleTypes.requestBody.description': 'API-Anfrage-Body überschreiben oder transformieren (nur fetch/XHR)',
  'shared.ruleTypes.response.label': 'API-Antwort ändern',
  'shared.ruleTypes.response.description':
    'API-Antwortstatus, -Body und -Header simulieren oder ändern (nur fetch/XHR)',
  'shared.ruleTypes.queryParam.label': 'Query-Parameter ändern',
  'shared.ruleTypes.queryParam.description': 'URL-Parameter hinzufügen, überschreiben oder entfernen',
  'shared.ruleTypes.inject.label': 'Skript/Stylesheet injizieren',
  'shared.ruleTypes.inject.description': 'JavaScript oder CSS in Seiten injizieren',
  'shared.ruleTypes.ws.label': 'WebSocket-Nachrichten ändern',
  'shared.ruleTypes.ws.description': 'WebSocket-Frames ersetzen, injizieren oder verwerfen (nur Seiten-Sockets)',
  'shared.ruleTypes.sse.label': 'Server-Sent Events ändern',
  'shared.ruleTypes.sse.description': 'SSE-Events ersetzen, injizieren oder verwerfen (nur Seiten-Streams)',
  'shared.ruleTypes.block.label': 'Anfragen blockieren',
  'shared.ruleTypes.block.description': 'Verhindert, dass Anfragen abgeschlossen werden',
  'shared.ruleTypes.redirect.label': 'Anfragen umleiten',
  'shared.ruleTypes.redirect.description': 'Zu einer anderen URL umleiten',
  'shared.ruleTypes.delay.label': 'Anfragen verzögern',
  'shared.ruleTypes.delay.description': 'Netzwerk-Anfragen mit Latenz versehen (nur fetch/XHR)',
  'shared.ruleTypes.auth.label': 'Auth-Challenge beantworten',
  'shared.ruleTypes.auth.description':
    'Anmeldedaten für eine HTTP-/Proxy-Auth-Challenge bereitstellen (erfordert Debug-Modus)',

  // ── Request-kind registry ──────────────────────────────────────────
  'shared.requestKinds.http.label': 'HTTP',
  'shared.requestKinds.grpc.label': 'gRPC',
  'shared.requestKinds.websocket.label': 'WebSocket',
  'shared.requestKinds.socketio.label': 'Socket.IO',
  'shared.requestKinds.mqtt.label': 'MQTT',
  'shared.requestKinds.graphql.label': 'GraphQL',

  // ── System rule-template registry (same surfaces as the rule types).
  //    Template keys, icons, conditions, and form values stay raw data;
  //    embedded code/URLs inside descriptions travel inside the value. ──
  'shared.ruleTemplates.blankRule': 'Leere Regel',

  'shared.ruleTemplates.folder.authentication': 'Authentifizierung',
  'shared.ruleTemplates.folder.classics': 'Klassiker',
  'shared.ruleTemplates.folder.development': 'Entwicklung',
  'shared.ruleTemplates.folder.mocks': 'Erfundene Antworten',
  'shared.ruleTemplates.folder.errors': 'Fehler',
  'shared.ruleTemplates.folder.realResponses': 'Echte Antworten',

  'shared.ruleTemplates.liveBearer.name': 'Bearer-Token, den ein Workflow aktuell hält',
  'shared.ruleTemplates.liveBearer.description':
    'Sendet die Live-Variable accessToken als Bearer-Token — erstelle sie und lass einen Workflow sie aktuell halten.',
  'shared.ruleTemplates.apiAuth.name': 'API-Schlüssel aus dem vault',
  'shared.ruleTemplates.apiAuth.description':
    'Sendet X-API-Key aus dem vault — erstelle ein Secret im vault mit dem Namen API_KEY.',
  'shared.ruleTemplates.corsBypass.name': 'Cross-Origin-Aufrufe erlauben (CORS)',
  'shared.ruleTemplates.corsBypass.description':
    'Fügt die Antwort-Header hinzu, mit denen eine Seite eines anderen Ursprungs diesen Host aufrufen darf.',
  'shared.ruleTemplates.removeCsp.name': 'Content-Security-Policy entfernen',
  'shared.ruleTemplates.removeCsp.description':
    'Entfernt beide Content-Security-Policy-Antwort-Header, damit ein injiziertes Skript laufen kann.',
  'shared.ruleTemplates.envHeader.name': 'Ein Header, der der Umgebung folgt',
  'shared.ruleTemplates.envHeader.description':
    'Sendet X-Tenant aus der aktiven Umgebung — erstelle eine Umgebungsvariable mit dem Namen TENANT.',
  'shared.ruleTemplates.noCache.name': 'Kein Cache beim Entwickeln',
  'shared.ruleTemplates.noCache.description':
    'Fordert bei jeder Anfrage eine frische Kopie an und weist den Browser an, keine zu behalten.',
  'shared.ruleTemplates.customUa.name': 'Mobiler User-Agent',
  'shared.ruleTemplates.customUa.description':
    'Sendet den User-Agent eines Smartphone-Browsers, damit die Website ihre mobile Seite ausliefert.',
  'shared.ruleTemplates.restBodyOverride.name': 'Einen JSON-Body ersetzen',
  'shared.ruleTemplates.restBodyOverride.description': 'Ersetzt den Anfrage-Body durch eine feste JSON-Notiz.',
  'shared.ruleTemplates.graphqlOverride.name': 'Variablen einer GraphQL-Operation festlegen',
  'shared.ruleTemplates.graphqlOverride.description':
    'Ersetzt den Body der Operation CreateNote; jede andere Operation geht unverändert durch.',
  'shared.ruleTemplates.bodyAddField.name': 'Jedem POST ein Feld hinzufügen',
  'shared.ruleTemplates.bodyAddField.description':
    'Eine kurze Funktion, die dem JSON-Body jedes POST ein Feld hinzufügt.',
  'shared.ruleTemplates.mock200.name': 'Einen Endpunkt simulieren, den es noch nicht gibt',
  'shared.ruleTemplates.mock200.description':
    'Beantwortet /api/notes mit einer Liste von Notizen; die Anfrage verlässt den Browser nie.',
  'shared.ruleTemplates.mockEmpty.name': 'Leere Liste',
  'shared.ruleTemplates.mockEmpty.description':
    'Beantwortet /api/notes mit einer leeren Liste, um den Leerzustand zu sehen.',
  'shared.ruleTemplates.mockGraphql.name': 'Eine GraphQL-Operation simulieren',
  'shared.ruleTemplates.mockGraphql.description':
    'Beantwortet die Operation ViewerNotes von hier aus; jede andere Operation erreicht den Server.',
  'shared.ruleTemplates.mock401.name': 'Abgemeldet (401)',
  'shared.ruleTemplates.mock401.description':
    'Beantwortet /api/notes mit 401, um zu sehen, was die Seite tut, wenn die Sitzung endet.',
  'shared.ruleTemplates.mock429.name': 'Ratenlimit erreicht (429)',
  'shared.ruleTemplates.mock429.description':
    'Beantwortet /api/notes mit 429 und einem Retry-After-Header von 30 Sekunden.',
  'shared.ruleTemplates.mock500.name': 'Serverfehler auf Abruf',
  'shared.ruleTemplates.mock500.description': 'Beantwortet /api/notes mit 500, um den Fehlerbildschirm zu sehen.',
  'shared.ruleTemplates.mockDynamic.name': 'Die echte Antwort bearbeiten',
  'shared.ruleTemplates.mockDynamic.description': 'Eine kurze Funktion, die ein Feld der echten JSON-Antwort ändert.',
  'shared.ruleTemplates.mockDynamicGraphql.name': 'Eine GraphQL-Antwort mit einem fehlerhaften Feld',
  'shared.ruleTemplates.mockDynamicGraphql.description':
    'Eine kurze Funktion, die die echten Daten behält und errors um einen Eintrag ergänzt.',
  'shared.ruleTemplates.addDebug.name': 'Debug-Flag für API-Aufrufe',
  'shared.ruleTemplates.addDebug.description': 'Hängt debug=true an jeden Aufruf unter /api an.',
  'shared.ruleTemplates.featureFlag.name': 'Ein Feature-Flag einschalten',
  'shared.ruleTemplates.featureFlag.description': 'Hängt feature=new-editor an die Adresse jeder Seite der Website an.',
  'shared.ruleTemplates.envRibbon.name': 'Umgebungsband',
  'shared.ruleTemplates.envRibbon.description':
    'Zeichnet oben auf der Seite einen farbigen Streifen mit der Aufschrift STAGING.',
  'shared.ruleTemplates.seedFlags.name': 'Feature-Flags, bevor die App startet',
  'shared.ruleTemplates.seedFlags.description':
    'Schreibt Flags in localStorage, bevor die Skripte der Seite sie lesen.',
  'shared.ruleTemplates.consoleLogger.name': 'Jeden fetch protokollieren',
  'shared.ruleTemplates.consoleLogger.description': 'Protokolliert jeden fetch-Aufruf der Seite in der Konsole.',
  'shared.ruleTemplates.wsInjectOpen.name': 'Eine Servernachricht, wenn der Socket sich öffnet',
  'shared.ruleTemplates.wsInjectOpen.description':
    'Stellt der Seite eine Nachricht zu, als hätte der Server sie gesendet, sobald der Socket sich öffnet.',
  'shared.ruleTemplates.wsRewrite.name': 'Eine passende Nachricht umschreiben',
  'shared.ruleTemplates.wsRewrite.description': 'Ersetzt jede eingehende Nachricht, die "change":"updated" enthält.',
  'shared.ruleTemplates.wsDrop.name': 'Passende Nachrichten verwerfen',
  'shared.ruleTemplates.wsDrop.description': 'Verwirft jede eingehende Nachricht, die heartbeat enthält.',
  'shared.ruleTemplates.sseInjectOpen.name': 'Ein Ereignis, wenn der Stream sich öffnet',
  'shared.ruleTemplates.sseInjectOpen.description':
    'Stellt ein Ereignis mit dem Namen notification zu, sobald der Stream sich öffnet.',
  'shared.ruleTemplates.sseRewrite.name': 'Die Daten eines Ereignisses ersetzen',
  'shared.ruleTemplates.sseRewrite.description': 'Ersetzt die Daten jedes Ereignisses mit dem Namen update.',
  'shared.ruleTemplates.blockTrackers.name': 'Keine Analyse beim Testen',
  'shared.ruleTemplates.blockTrackers.description':
    'Blockiert Skripte und Aufrufe an zwei Analyse-Hosts, damit Testsitzungen nicht in die Zahlen einfließen.',
  'shared.ruleTemplates.blockDependency.name': 'Eine Abhängigkeit ausfallen lassen',
  'shared.ruleTemplates.blockDependency.description':
    'Blockiert Skripte von einem Host, um zu sehen, wie die Seite ohne ihn zurechtkommt.',
  'shared.ruleTemplates.redirectDomain.name': 'Produktionsseite, lokaler Build',
  'shared.ruleTemplates.redirectDomain.description':
    'Lädt die /assets-Dateien der Website vom Server auf localhost:5173 — der Browser fragt einmal, bevor die Seite deinen Rechner erreichen darf.',
  'shared.ruleTemplates.redirectEnv.name': 'API-Aufrufe an den Server der Umgebung',
  'shared.ruleTemplates.redirectEnv.description':
    'Sendet /api-Aufrufe an den Server der Umgebung — erstelle eine Umgebungsvariable mit dem Namen API_URL.',
  'shared.ruleTemplates.slowApi.name': 'Langsame API (2 s)',
  'shared.ruleTemplates.slowApi.description':
    'Verzögert jeden Aufruf unter /api um zwei Sekunden, um Ladezustände zu sehen.',
  'shared.ruleTemplates.authStaging.name': 'Staging-Anmeldung aus dem vault',
  'shared.ruleTemplates.authStaging.description':
    'Beantwortet die Passwortabfrage des Browsers auf einem Tab im Debug-Modus — erstelle STAGING_USER in der Umgebung und STAGING_PW im vault.',

  // ── The sample request collection — API Requests' starting content.
  //    Identifiers (baseUrl, accessToken) stay as written in every locale.
  'shared.sampleCollection.name': 'Notizen-Beispiel',
  'shared.sampleCollection.folder.http': 'Notizen über HTTP',
  'shared.sampleCollection.folder.graphql': 'Notizen über GraphQL',
  'shared.sampleCollection.signIn.name': 'Anmelden',
  'shared.sampleCollection.signIn.description':
    'Tauscht den API-Schlüssel aus dem vault gegen ein Token. Der Workflow „{workflow}“ sendet diese Anfrage und füllt die Live-Variable accessToken, die die anderen Anfragen senden. Der Mock, der mit dieser Sammlung kam, beantwortet ihre HTTP-Anfragen und ihre erste GraphQL-Abfrage, sobald er gestartet ist. Die anderen Anfragen brauchen einen eigenen Server, als baseUrl in der Sammlung gesetzt.',
  'shared.sampleCollection.listNotes.name': 'Notizen auflisten',
  'shared.sampleCollection.readNote.name': 'Eine Notiz lesen',
  'shared.sampleCollection.createNote.name': 'Eine Notiz erstellen',
  'shared.sampleCollection.viewerNotes.name': 'Der angemeldete Benutzer und seine Notizen',
  'shared.sampleCollection.noteCreated.name': 'Eine Notiz wird erstellt',
  'shared.sampleCollection.noteEvents.name': 'Notiz-Ereignisse',
  'shared.sampleCollection.subscribe.name': 'Einem Tag folgen',
  'shared.sampleCollection.joinRoom.name': 'Einem Raum beitreten',
  'shared.sampleCollection.noteTopics.name': 'Notiz-Ereignisse nach Topic',
  'shared.sampleCollection.noteUpdated.name': 'Eine Notiz wird geändert',
  'shared.sampleCollection.folder.workflow': 'Notizen in einem Workflow',
  'shared.sampleCollection.createNoteStep.name': 'Notiz zum Zurücklesen anlegen',
  'shared.sampleCollection.readCreatedNote.name': 'Angelegte Notiz lesen',
  'shared.sampleCollection.inWorkflow.description':
    'Liest, was die Schritte davor erfasst haben, und wird deshalb als Schritt eines Workflows gesendet, nicht allein.',
  'shared.sampleCollection.example.name': 'Notiz anlegen, dann zurücklesen',
  'shared.sampleCollection.workflow.name': 'Token aktuell halten',
  'shared.sampleCollection.mock.answer.token': 'Token',
  'shared.sampleCollection.mock.answer.noApiKey': 'Kein API-Schlüssel',
  'shared.sampleCollection.mock.answer.viewerNotes': 'Der Benutzer und seine Notizen',
  'shared.sampleCollection.mock.answer.otherOperation': 'Jede andere Operation',
  'shared.sampleCollection.add': 'Beispielsammlung hinzufügen',
  'shared.sampleCollection.menu': 'Beispielsammlung',
  'shared.sampleCollection.added':
    '„{name}“ mit ihrer Protobuf-Spezifikation und ihrem Mock hinzugefügt — starte den Mock, bevor du sendest.',
  'shared.sampleCollection.addedWithKey':
    '„{name}“ mit ihrer Protobuf-Spezifikation, ihrem Mock und einem Beispiel-API_KEY im vault hinzugefügt — starte den Mock, bevor du sendest.',
  'shared.sampleCollection.addedWithWorkflow':
    '„{name}“ mit ihrer Protobuf-Spezifikation, ihrem Mock, dem Workflow „{workflow}“ und der Live-Variable accessToken hinzugefügt — starte den Mock, bevor du sendest.',
  'shared.sampleCollection.addedWithWorkflowAndKey':
    '„{name}“ mit ihrer Protobuf-Spezifikation, ihrem Mock, dem Workflow „{workflow}“, der Live-Variable accessToken und einem Beispiel-API_KEY im vault hinzugefügt — starte den Mock, bevor du sendest.',
  'shared.sampleCollection.partial': '„{name}“ mit Lücken hinzugefügt — {created} erstellt, {failed} fehlgeschlagen.',
  'shared.sampleCollection.failed': 'Die Beispielsammlung konnte nicht hinzugefügt werden.',

  // ── Dock-layout chrome (shared shell: workbench + devtools panel).
  //    Slot labels feed the Move-to submenu, drop-zone overlays, and
  //    the restore rows on both surfaces. ────────────────────────────
  'shared.dock.slot.leftTop': 'Links oben',
  'shared.dock.slot.leftBottom': 'Links unten',
  'shared.dock.slot.rightTop': 'Rechts oben',
  'shared.dock.slot.rightBottom': 'Rechts unten',
  'shared.dock.slot.bottomLeft': 'Unten links',
  'shared.dock.slot.bottomRight': 'Unten rechts',
  'shared.dock.slot.bottomTop': 'Unten oberer Bereich',
  'shared.dock.slot.bottomBottom': 'Unten unterer Bereich',
  'shared.dock.hide': 'Ausblenden',
  'shared.dock.moveTo': 'Verschieben nach',
  'shared.dock.currentSlot': 'aktueller Platz',
  'shared.dock.showToolWindowNames': 'Namen der Werkzeugfenster anzeigen',
  'shared.dock.hideThisDock': 'Dieses Dock ausblenden',
  'shared.dock.closeDock': 'Dock schließen',
  'shared.dock.panelOptions': 'Panel-Optionen',
  'shared.dock.hidePanel': 'Panel ausblenden',

  // ── Docs panel chrome (shared reader: workbench + devtools panel).
  //    Registry titles/summaries resolve per-surface via the
  //    raw-or-key DocSection idiom; these are the reader's own
  //    labels. Key caps / chords (↑↓ ↵ esc ← →) stay raw. ─────────────
  'shared.docs.title': 'Docs',
  'shared.docs.back': 'Zurück',
  'shared.docs.searchPlaceholder': 'Docs durchsuchen',
  'shared.docs.noAnswers': 'Nichts passt zu „{term}“.',
  'shared.docs.insideAPage': 'Innerhalb einer Seite',
  'shared.docs.partIn': 'in {page}',
  'shared.docs.pageCount': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} Seite',
      other: '{count} Seiten',
    }),
  'shared.docs.newArea': 'neu',
  'shared.docs.previous': 'Zurück',
  'shared.docs.next': 'Weiter',
  'shared.docs.previousPage': 'Zurück: {title}',
  'shared.docs.nextPage': 'Weiter: {title}',

  // ── Docs section primitives (shared: workbench + devtools panel).
  //    Callout kind labels, the Example block's structural labels, the
  //    surface-context banner, and the in-section TOC header. The DNR
  //    engine tag, BrowserTag versions, and every SVG-internal label
  //    (incl. the surface-glyph <title>s) stay raw. ────────────────────
  'shared.docs.callout.note': 'Hinweis',
  'shared.docs.callout.warning': 'Warnung',
  'shared.docs.callout.tip': 'Tipp',
  'shared.docs.callout.limitation': 'Einschränkung',
  'shared.docs.example.rule': 'Regel:',
  'shared.docs.example.before': 'Vorher:',
  'shared.docs.example.after': 'Nachher:',
  'shared.docs.example.appliesTo': 'Gilt für:',
  'shared.docs.example.wontApply': 'Gilt nicht für:',
  'shared.docs.example.suggestion': 'Vorschlag:',
  'shared.docs.onThisPage': 'Auf dieser Seite',
  'shared.docs.copyCode': 'Code kopieren',
  'shared.docs.surfaces.header': 'Wo du das siehst',
  'shared.docs.surfaces.popup': 'Popup',
  'shared.docs.surfaces.sidePanel': 'Seitenpanel',
  'shared.docs.surfaces.workbench': 'Arbeitsbereich-Editor',
  'shared.docs.surfaces.devtools': 'DevTools',
  'shared.docs.engineScript': 'Skriptbasiert',

  // ── Split-layout orientation (shared/split-layout) — overflow-menu
  //    entries for the two-pane split direction. ─────────────────────
  'shared.splitLayout.horizontal': 'Horizontales Layout — nebeneinander',
  'shared.splitLayout.vertical': 'Vertikales Layout — gestapelt',

  // Grouped-timeline row window — the per-group escape hatch when the
  // rows-per-group limit hides a group's older messages (gRPC + WS
  // message timelines share these).
  'shared.timelineGroup.showOlder': '{count} ältere anzeigen',
  'shared.timelineGroup.showNewestOnly': 'Nur die neuesten {count} anzeigen',
  // Compose-editor toolbar wrap toggle + the "Editor" dropdown.
  'shared.codeEditor.wrap': 'Zeilenumbruch',
  'shared.codeEditor.find': 'Suchen',
  'shared.codeEditor.replace': 'Ersetzen',
  'shared.codeEditor.format': 'Formatieren',
  'shared.codeEditor.formatUnavailableTitle': 'Kein Formatierer für dieses Format',
  'shared.codeEditor.formatUnavailableHint': 'Ein strukturiertes Format wählen, etwa JSON, dann erneut formatieren.',
  'shared.codeEditor.formatNotDetectedHint':
    'Die Nachricht ist kein JSON. Ein strukturiertes Format wählen, etwa JSON, um sie zu formatieren.',
  'shared.codeEditor.formatError': 'Formatieren nicht möglich — Parsefehler',
  'shared.editorMenu.label': 'Editor',
  'shared.editorMenu.viewerLabel': 'Ansicht',
  'shared.editorMenu.tooltip': 'Anzeigeoptionen',
  'shared.editorMenu.settings': 'Einstellungen',
  'shared.editorMenu.thisEditor': 'Dieser Editor',
  'shared.editorMenu.thisViewer': 'Diese Ansicht',
  'shared.editorMenu.allEditors': 'Alle Editoren',
  'shared.editorMenu.lineNumbers': 'Zeilennummern',
  'shared.editorMenu.whitespace': 'Leerzeichen',
  'shared.editorMenu.lineEnds': 'Zeilenenden',
  'shared.editorMenu.stickyScroll': 'Fixierter Bildlauf',
  // Peer-execute refusal notice (the quoted phrases are the settings
  // rows' own labels, verbatim).
  'shared.peerExecute.localDisabled':
    'Das Senden über die Browser dieses Geräts ist in der Desktop-App ausgeschaltet. Aktiviere „Browsern ' +
    'dieses Geräts das Senden von Anfragen erlauben“ unter Sicherung und Synchronisierung › Deine Geräte.',
  'shared.peerExecute.remoteDisabled':
    'Das Senden von anderen Geräten ist auf dem verbundenen Host ausgeschaltet. Aktiviere „Anderen ' +
    'verbundenen Geräten das Senden von Anfragen erlauben“ in dessen Sicherung und Synchronisierung › Deine Geräte auf jener ' +
    'Maschine.',
  'shared.peerExecute.enableCta': 'In der Desktop-App aktivieren',
  'shared.peerExecute.serverDisabled':
    'Das Ausführen von Anfragen für verbundene Geräte ist auf {place} ausgeschaltet. Ein Administrator kann es unter Verwaltung › Server einschalten.',
  'shared.peerExecute.openServerAdmin': 'Verwaltung öffnen',
  'shared.peerExecute.openPlace': '{place} öffnen',

  // ── Desktop teaser ─────────────────────────────────────────────────
  // ── Execution place (the place button after Save) ───────────────────
  'shared.executionPlace.info': 'Wo diese Anfrage läuft',
  'shared.executionPlace.tip.localBrowser': 'Läuft lokal: in dieser Browser-Erweiterung',
  'shared.executionPlace.tip.localDesktop': 'Läuft lokal: in der Desktop-App',
  'shared.executionPlace.tip.remoteServer': 'Läuft entfernt: auf {place}',
  'shared.executionPlace.tip.needsPlace': 'Kann hier nicht laufen: benötigt die Desktop-App oder einen Server',
  'shared.executionPlace.tip.notForwarded': 'Auf {place} noch nicht verfügbar',
  'shared.executionPlace.tip.unavailable': 'Hier nicht verfügbar',
  'shared.executionPlace.tip.cannotRunOn': 'Ausführung auf {place} noch nicht möglich',
  'shared.executionPlace.tip.serverOff': 'Nicht auf einem Server: in den Einstellungen ausgeschaltet',
  'shared.executionPlace.role.here': 'diesem Gerät',
  'shared.executionPlace.role.desktopApp': 'der Desktop-App',
  'shared.executionPlace.role.server': 'dem Server',
  'shared.executionPlace.reason.runsHere': 'Läuft in dieser App, auf diesem Computer.',
  'shared.executionPlace.reason.runsHereBrowser': 'Läuft in der Erweiterung, auf diesem Computer.',
  'shared.executionPlace.reason.runsHerePageRealm':
    'Läuft in der Erweiterung über den Browser-Socket, auf diesem Computer.',
  'shared.executionPlace.reason.contextSend':
    'Gesendet von {place}, dem verbundenen Back-end, und dort aufgelöst. Das Ziel sieht die Adresse und den Netzwerkstandort dieser Maschine.',
  'shared.executionPlace.reason.companionRequired':
    'Verbinde die Desktop-App zum Aufrufen — Verfassen und Speichern funktioniert hier.',
  'shared.executionPlace.reason.tcpScheme':
    'mqtt:// und mqtts:// öffnen einen rohen TCP-Socket, was der Browser nicht kann. Öffne diese Anfrage in der Desktop-App oder wechsle zu ws:// oder wss://, um dich hier zu verbinden.',
  'shared.executionPlace.reason.sessionNotForwarded': 'Sitzungen werden noch nicht an {place} weitergeleitet.',
  'shared.executionPlace.reason.noRuntime': 'Diese Art von Anfrage läuft in der Desktop-App oder auf einem Server.',
  'shared.executionPlace.reason.delegatedDesktopApp':
    'Läuft in der Desktop-App. Dieser Browser vervollständigt die Anfrage zuerst und übergibt sie dann an die Desktop-App auf diesem Computer, die die Verbindung öffnet.',
  'shared.executionPlace.reason.delegatedServer':
    'Läuft auf {place}. Die Anfrage wird zuerst hier vervollständigt, Variablen und Geheimnisse eingeschlossen, und dann an {place} gesendet, das die Verbindung öffnet.',
  'shared.executionPlace.reason.delegatedServerSecrets': ({ place, count }, locale) =>
    formatMessage(
      plural(locale, Number(count), {
        one: 'Läuft auf {place}. Die Anfrage wird zuerst hier vervollständigt, Variablen und Geheimnisse eingeschlossen – darunter {count} Wert aus einem Geheimnis-Manager –, und dann an {place} gesendet, das die Verbindung öffnet.',
        other:
          'Läuft auf {place}. Die Anfrage wird zuerst hier vervollständigt, Variablen und Geheimnisse eingeschlossen – darunter {count} Werte aus Geheimnis-Managern –, und dann an {place} gesendet, das die Verbindung öffnet.',
      }),
      { place },
    ),
  'shared.executionPlace.picker.title': 'Anfrage ausführen auf',
  'shared.executionPlace.roster.browser': 'Browser-Erweiterung',
  'shared.executionPlace.roster.desktopApp': 'Desktop-App',
  'shared.executionPlace.roster.server': 'Server',
  'shared.executionPlace.roster.reason.kindNotHere': 'Diese Art von Anfrage kann nicht im Browser laufen',
  'shared.executionPlace.roster.reason.desktopNotRunning': 'Läuft nicht',
  'shared.executionPlace.roster.reason.desktopNotPaired': 'Nicht gekoppelt',
  'shared.executionPlace.roster.reason.desktopNotInstalled': 'Nicht installiert',
  'shared.executionPlace.roster.reason.desktopConnecting': 'Verbindung wird hergestellt…',
  'shared.executionPlace.roster.reason.desktopUnavailable': 'Nicht verbunden',
  'shared.executionPlace.roster.reason.desktopNoMocks': 'Aktualisieren, um Mocks auszuführen',
  'shared.executionPlace.roster.reason.noServer': 'Verfügbar in einem Server-Arbeitsbereich',
  'shared.executionPlace.roster.reason.serverNotConnected': 'Nicht verbunden',
  'shared.executionPlace.roster.reason.notForwarded': 'Hier noch nicht verfügbar',
  'shared.executionPlace.roster.reason.inExtension': 'Verfügbar in der Browser-Erweiterung',
  'shared.executionPlace.roster.reason.inDesktopApp': 'Verfügbar in der Desktop-App',
  'shared.executionPlace.roster.install': 'Installieren',
  'shared.executionPlace.roster.openSync': 'Sicherung und Synchronisierung öffnen',
  'shared.executionPlace.roster.reset': 'Auf Automatisch zurücksetzen',
  'shared.executionPlace.roster.seeDocs': 'Dokumentation ansehen',
  'shared.executionPlace.roster.reason.serverOff': 'In den Einstellungen ausgeschaltet',
  'shared.executionPlace.roster.openSettings': 'Einstellungen öffnen',
  'shared.executionPlace.hint.cannotRunHere':
    'Diese Anfrage kann nicht im Browser laufen. Führe sie in der Desktop-App oder auf einem Server aus.',
  'shared.executionPlace.hint.choose': 'Ausführungsort wählen',
  'shared.executionPlace.hint.setTo': 'Diese Anfrage ist auf {place} eingestellt.',
  'shared.executionPlace.knob.cookieJar': 'das Cookie-Glas',
  'shared.executionPlace.knobsNotApplied': 'Auf {place} nicht angewendet: {knobs}.',
  'shared.executionPlace.reason.serverOff':
    'Das Ausführen von Anfragen auf einem Server ist auf diesem Gerät in den Einstellungen ausgeschaltet.',
  'shared.executionPlace.reason.preferenceUnavailable':
    'Diese Anfrage soll auf {place} laufen; von hier aus ist das noch nicht möglich.',
  'shared.executionPlace.mock.picker.title': 'Mock ausführen auf',
  'shared.executionPlace.mock.tip.needsPlace': 'Kann hier nicht laufen: benötigt die Desktop-App',
  'shared.executionPlace.mock.reason.companionRequired':
    'Verbinde die Desktop-App, um diesen Mock zu starten — Bearbeiten und Speichern funktioniert hier.',
  'shared.executionPlace.mock.reason.updateRequired':
    'Aktualisiere die Desktop-App, um diesen Mock zu starten — Bearbeiten und Speichern funktioniert hier.',
  'shared.executionPlace.mock.reason.delegatedDesktopApp':
    'Läuft in der Desktop-App. Dieser Browser übergibt ihr den Mock und die Werte, die er nennt, und die Desktop-App auf diesem Computer beantwortet die Aufrufe.',
  'shared.executionPlace.mock.roster.reason.serverNoAddress': 'Keine Adresse für Mocks',
  'shared.executionPlace.mock.reason.delegatedServer':
    'Läuft auf {place}. Dieser Browser übergibt den Mock und die Werte, die er nennt, Geheimnisse eingeschlossen; die Aufrufe werden dort beantwortet.',
  'shared.executionPlace.mock.reason.delegatedServerFromDesktopApp':
    'Läuft auf {place}. Die Desktop-App übergibt den Mock und die Werte, die er nennt, Geheimnisse eingeschlossen; die Aufrufe werden dort beantwortet.',
  'shared.executionPlace.mock.hint.setTo': 'Dieser Mock ist auf {place} eingestellt.',
  'shared.executionPlace.mock.reason.preferenceUnavailable':
    'Dieser Mock soll auf {place} laufen; von hier aus ist das noch nicht möglich.',
  'shared.executionPlace.mock.roster.reason.kindNotHere': 'Ein Mock kann nicht im Browser laufen',
  'shared.executionPlace.mock.hint.cannotRunHere':
    'Ein Mock kann nicht im Browser laufen. Führe ihn in der Desktop-App aus.',
  'shared.executionPlace.workflow.picker.title': 'Workflow ausführen auf',
  'shared.executionPlace.workflow.roster.reason.kindNotHere':
    'Ein Schritt dieses Workflows kann nicht im Browser laufen',
  'shared.executionPlace.workflow.hint.cannotRunHere':
    'Dieser Workflow enthält einen Schritt, der nicht im Browser laufen kann. Führe ihn in der Desktop-App oder auf einem Server aus.',
  'shared.executionPlace.workflow.hint.setTo': 'Dieser Workflow ist auf {place} eingestellt.',
  'shared.executionPlace.workflow.reason.preferenceUnavailable':
    'Dieser Workflow soll auf {place} laufen; von hier aus ist das noch nicht möglich.',
  'shared.executionPlace.workflow.reason.delegatedDesktopApp':
    'Läuft in der Desktop-App. Dieser Browser vervollständigt zuerst jeden Schritt und übergibt ihn dann an die Desktop-App auf diesem Computer, die die Verbindung öffnet.',
  'shared.executionPlace.workflow.reason.delegatedServer':
    'Läuft auf {place}. Jeder Schritt wird zuerst hier vervollständigt, Variablen und Geheimnisse eingeschlossen, und dann an {place} gesendet, das die Verbindung öffnet.',
  'shared.executionPlace.workflow.reason.delegatedServerSecrets': ({ place, count }, locale) =>
    formatMessage(
      plural(locale, Number(count), {
        one: 'Läuft auf {place}. Jeder Schritt wird zuerst hier vervollständigt, Variablen und Geheimnisse eingeschlossen – darunter {count} Wert aus einem Geheimnis-Manager –, und dann an {place} gesendet, das die Verbindung öffnet.',
        other:
          'Läuft auf {place}. Jeder Schritt wird zuerst hier vervollständigt, Variablen und Geheimnisse eingeschlossen – darunter {count} Werte aus Geheimnis-Managern –, und dann an {place} gesendet, das die Verbindung öffnet.',
      }),
      { place },
    ),
  'shared.executionPlace.workflow.reason.tcpScheme':
    'Ein Lauschen-Schritt dieses Workflows öffnet einen rohen TCP-Socket (mqtt:// oder mqtts://), was der Browser nicht kann. Verbinde die Desktop-App oder einen Server, um ihn auszuführen.',
  'shared.desktopTeaser.cta': 'Desktop-App herunterladen',
  'shared.desktopTeaser.openApp': 'In der Desktop-App öffnen',
  'shared.desktopTeaser.launchApp': 'Desktop-App öffnen',
  'shared.desktopTeaser.otherPlatforms': 'Weitere Plattformen und Kanäle',
  'shared.desktopTeaser.badge': 'Desktop-App',
  'shared.desktopTeaser.terminal.title': 'Integriertes Terminal',
  'shared.desktopTeaser.terminal.body':
    'Öffne ein echtes Terminal direkt im Arbeitsbereich — deine eigene Shell, lokal ausgeführt, gleich neben deinen Regeln und Anfragen.',
  'shared.desktopTeaser.git.title': 'Git-Verlauf',
  'shared.desktopTeaser.git.body':
    'Durchstöbere die Commit-Chronik deines Arbeitsbereichs — mit Details pro Commit und Datei-Diffs.',
  'shared.desktopTeaser.commit.title': 'Commit',
  'shared.desktopTeaser.commit.body':
    'Prüfe und committe die Änderungen deines Arbeitsbereichs — ein abhakbarer Dateibaum mit Datei-Diffs und einem Feld für die Commit-Nachricht.',
  'shared.desktopTeaser.proxy.title': 'Capture-Proxy',
  'shared.desktopTeaser.proxy.body':
    'Erfasse laufenden HTTP(S)-Verkehr mit dem integrierten Proxy und untersuche jede Anfrage in dem Moment, in dem sie passiert.',
  'shared.desktopTeaser.mcp.title': 'KI · MCP-Server',
  'shared.desktopTeaser.mcp.body':
    'Verbinde KI-Assistenten über den integrierten MCP-Server mit deinen Arbeitsbereichen.',
  'shared.desktopTeaser.liveNetwork.title': 'Live-Netzwerk',
  'shared.desktopTeaser.liveNetwork.body':
    'Beobachte den Verkehr eines Browser-Tabs live in der Desktop-App, gestreamt von der Erweiterung — ganz ohne ' +
    'DevTools.',
  'shared.desktopTeaser.secretManagers.title': 'Secret Manager',
  'shared.desktopTeaser.secretManagers.body':
    'Bewahre Zugangsdaten in deinem Secret Manager auf und referenziere sie aus dem Vault. Die Desktop-App hält die Verbindungen und löst sie für diesen Browser auf diesem Computer auf.',
  'shared.desktopTeaser.activityMonitor.title': 'Aktivitätsmonitor',
  'shared.desktopTeaser.activityMonitor.body':
    'Sieh, was die Desktop-App ausführt und was jeder Teil kostet — ihre Prozesse mit CPU und Arbeitsspeicher, live.',
  'shared.desktopTeaser.serverAdmin.title': 'Verwaltung',
  'shared.desktopTeaser.serverAdmin.body':
    'Verwalte Benutzer, gekoppelte Geräte und den Zugriff auf Arbeitsbereiche in der ' +
    'Admin-Konsole, die mit der Desktop-App ausgeliefert wird.',
  'shared.desktopTeaser.license.title': 'Lizenz',
  'shared.desktopTeaser.license.body':
    'Ein Server lässt seine ersten 6 Personen kostenlos zu, und eine Lizenz fügt Plätze für ein größeres Team hinzu. Die Desktop-App betreibt einen eigenen Server und verwaltet seine Plätze und seine Lizenz.',

  // ── Settings rows ──────────────────────────────────────────────────
  'shared.settingsRows.enabled': 'Aktiviert',
  'shared.settingsRows.disabled': 'Deaktiviert',
  'shared.settingsRows.reset': '{label} auf Standard zurücksetzen',
} as const satisfies Catalog;
