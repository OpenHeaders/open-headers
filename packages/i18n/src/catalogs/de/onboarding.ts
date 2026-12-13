/**
 * Onboarding namespace — German. Mirrors `catalogs/en/onboarding.ts` key for
 * key; see that file for the namespace rules and what stays literal.
 * Addresses the reader as the de catalog does (du); tool names, Send,
 * Enabled and the workflow's verbs are quoted from their own namespaces.
 */

import type { Catalog } from '../../types';

export const onboarding = {
  // ── Page ───────────────────────────────────────────────────────────
  'onboarding.title': 'Erste Schritte mit Open Headers',
  'onboarding.next': 'Weiter',
  'onboarding.stepCount': 'Schritt {current} von {total}',

  // ── Rail ───────────────────────────────────────────────────────────
  'onboarding.rail.heading': 'Erste Schritte',
  'onboarding.rail.lead': 'Vier kurze Schritte. Du kannst bei jedem aufhören.',
  'onboarding.rail.pin': 'An die Symbolleiste anheften',
  'onboarding.rail.allow': 'Auf Websites erlauben',
  'onboarding.rail.workspace': 'Der Arbeitsbereich',
  'onboarding.rail.skip': 'Direkt zum Arbeitsbereich',
  'onboarding.rail.migrateAsk': 'Du kommst von Postman, Insomnia oder Bruno?',

  // ── Step 1: pin ────────────────────────────────────────────────────
  'onboarding.pin.title': 'Open Headers immer einen Klick entfernt',
  'onboarding.pin.text':
    'Die Schaltfläche in der Symbolleiste öffnet den Arbeitsbereich und zeigt, was auf der Seite läuft, auf der du gerade bist.',
  'onboarding.pin.step1': 'Öffne das Menü „Erweiterungen“, das Puzzleteil neben der Adressleiste.',
  'onboarding.pin.step2': 'Klicke auf die Stecknadel neben Open Headers.',
  'onboarding.pin.pinned': 'An die Symbolleiste angeheftet',
  'onboarding.pin.notPinned': 'Noch nicht angeheftet',
  'onboarding.pin.menuTitle': 'Erweiterungen',
  'onboarding.pin.menuManage': 'Erweiterungen verwalten',
  'onboarding.pin.edge.menuManage': 'Erweiterungen verwalten',
  'onboarding.pin.firefox.step2': 'Klicke auf die drei Punkte neben Open Headers.',
  'onboarding.pin.firefox.step3': 'Wähle „An Symbolleiste anheften“.',
  'onboarding.pin.firefox.menuPin': 'An Symbolleiste anheften',
  'onboarding.pin.firefox.menuManageOne': 'Erweiterung verwalten',

  // ── Step 1 in Safari: allow it on websites ─────────────────────────
  'onboarding.allow.title': 'Lass Open Headers auf deinen Websites arbeiten',
  'onboarding.allow.text':
    'Safari fragt, bevor eine Erweiterung eine Website lesen oder ändern darf. Bis du es erlaubst, läuft dort keine Regel.',
  'onboarding.allow.step1':
    'Wähle in der Menüleiste „Safari“, dann „Einstellungen“, dann „Erweiterungen“ und dort Open Headers.',
  'onboarding.allow.step2': 'Klicke auf „Auf jeder Website immer erlauben“ und bestätige.',
  'onboarding.allow.allowed': 'Auf jeder Website erlaubt',
  'onboarding.allow.notAllowed': 'Noch nicht erlaubt',
  'onboarding.allow.windowTitle': 'Erweiterungen',
  'onboarding.allow.editWebsites': 'Websites bearbeiten …',
  'onboarding.allow.alwaysAllow': 'Auf jeder Website immer erlauben …',

  // ── Step 2: Browser Interceptor ────────────────────────────────────
  'onboarding.rules.title': 'Regeln ändern, was eine Seite sendet und zurückbekommt',
  'onboarding.rules.text':
    'Das DevTools-Panel listet jede Anfrage des Tabs auf und markiert die, die eine Regel geändert hat.',
  'onboarding.rules.before': 'Vorher',
  'onboarding.rules.turnOn': 'Regel einschalten',
  'onboarding.rules.turnOnFact': 'Jede Anfrage dieser Seite trägt ihn jetzt',
  'onboarding.rules.after': 'Nachher',
  'onboarding.rules.afterFact': 'Jetzt erreichbar',
  'onboarding.rules.ruleName': 'Authorization für die API',
  'onboarding.rules.addReplace': 'Hinzufügen / Überschreiben',
  'onboarding.rules.urlPattern': 'URL-Muster',
  'onboarding.rules.create': 'Meine erste Regel erstellen',

  // ── Step 2, follow-up: Inspect this tab ────────────────────────────
  'onboarding.inspect.title': 'Jede Anfrage des Tabs sehen, live',
  'onboarding.inspect.text':
    '„Diesen Tab untersuchen“ öffnet das DevTools-Panel von Open Headers in einem eigenen Fenster. Dasselbe Panel ist ein Tab in den DevTools des Browsers.',
  'onboarding.inspect.textInBrowser':
    'Das DevTools-Panel von Open Headers ist ein Tab in den Entwicklertools des Browsers. „Diesen Tab untersuchen“ zeigt, wie du es öffnest.',
  'onboarding.inspect.where': 'Im Popup, auf der Seite, die du ansehen willst',
  'onboarding.inspect.footprint': '1 Regel | 1 Header geändert',

  // ── Step 3: API Requests ───────────────────────────────────────────
  'onboarding.requests.title': 'Eigene Anfragen bauen und senden',
  'onboarding.requests.text':
    'HTTP-, SSE-, GraphQL-, gRPC-, WebSocket-, Socket.IO- und MQTT-Anfragen, gespeichert in Sammlungen.',
  'onboarding.requests.httpLabel': 'Eine HTTP-Anfrage, gesendet',
  'onboarding.requests.mqttLabel': 'Eine MQTT-Sitzung, live',
  'onboarding.requests.create': 'Meine erste Anfrage erstellen',

  // ── Step 3, follow-up: Workflows ───────────────────────────────────
  'onboarding.workflows.title': 'Anfragen zu einem Workflow verketten',
  'onboarding.workflows.text':
    'Ein Workflow führt gespeicherte Anfragen als seine Schritte aus, HTTP und MQTT zusammen, von Hand oder nach Zeitplan. Was er erfasst, kann eine Regel senden.',
  'onboarding.workflows.name': 'Token aktuell halten',
  'onboarding.workflows.authorize': 'Autorisieren',
  'onboarding.workflows.exchangeCode': 'Code eintauschen',
  'onboarding.workflows.signInEvents': 'Anmeldeereignisse',
  'onboarding.workflows.captures': 'erfasst',

  // ── Step 4: the workspace ──────────────────────────────────────────
  'onboarding.workspace.title': 'Alles liegt im Arbeitsbereich',
  'onboarding.workspace.text':
    'Ein eigener Tab mit allem darin. Die Schaltfläche in der Symbolleiste öffnet ihn oder wechselt zu ihm, wenn er schon geöffnet ist.',

  // ── The sample the sketches draw ───────────────────────────────────
  'onboarding.sample.collection': 'Orders API',
  'onboarding.sample.login': 'Anmelden',
  'onboarding.sample.profile': 'Profil lesen',
  'onboarding.sample.orders': 'Bestellungen auflisten',
} as const satisfies Catalog;
