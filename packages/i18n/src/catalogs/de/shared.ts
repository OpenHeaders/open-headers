/**
 * Shared namespace — German. Mirrors `catalogs/en/shared.ts` key for
 * key; see that file for the namespace rules. Register contract for the
 * de catalogs (pattern-setter): informal `du` imperative (`kopiere`,
 * `aktualisiere`), sentence-case labels with German noun capitalization
 * kept mid-label, „deutsche Anführungszeichen“ when quoting, figure
 * grouping stays the epic's plain space (`30 000 ms`), `{percent} %`
 * with a space before the sign, `e.g.` → `z. B.`. Loanwords ride raw,
 * noun-capitalized per German orthography: der Token, das Popup, der
 * Handshake, das Back-end (en fragment spelling kept), der Header
 * (HTTP referent — universal German dev vocabulary), das Cookie, der
 * Tab, das Update. Workspace = Arbeitsbereich (m.); request = Anfrage
 * (f.); response = Antwort (f.); rule = Regel (f.); pair = koppeln;
 * Switch = Wechseln; Settings = Einstellungen.
 */

import { plural } from '../../runtime';
import type { Catalog } from '../../types';

export const shared = {
  'shared.action.save': 'Speichern',
  'shared.action.cancel': 'Abbrechen',
  'shared.action.close': 'Schließen',
  'shared.action.copy': 'Kopieren',
  'shared.action.remove': 'Entfernen',
  'shared.action.openWindowsSettings': 'Windows-Einstellungen öffnen',
  'shared.permissions.readOnlyLine':
    'Du kannst diesen Arbeitsbereich nur lesen. Änderungen hier werden nicht gespeichert.',
  'shared.toast.copiedToClipboard': 'In die Zwischenablage kopiert',
  'shared.toast.copyFailed': 'Zugriff auf die Zwischenablage verweigert — kopiere den Wert manuell',
  'shared.count.rules': ({ count }, locale) =>
    plural(locale, Number(count), { one: '{count} Regel', other: '{count} Regeln' }),

  // ── Top-level error boundary ─────────────────────────────────────────
  'shared.errorBoundary.title': 'Etwas ist schiefgelaufen',
  'shared.errorBoundary.reload': 'Neu laden',
  'shared.errorBoundary.rootSubtitle':
    'Open Headers ist auf einen Fehler gestoßen, von dem es sich nicht erholen konnte. Lade neu, um fortzufahren – deine Daten sind sicher.',
  'shared.errorBoundary.reportIssue': 'Problem melden',
  'shared.errorBoundary.communityChat': 'Mit uns auf Discord chatten',
  'shared.errorBoundary.unit.tabTitle': 'Dieser Tab ist auf einen Fehler gestoßen',
  'shared.errorBoundary.unit.windowTitle': 'Dieses Werkzeugfenster ist auf einen Fehler gestoßen',
  'shared.errorBoundary.unit.hint': 'Der Rest der App funktioniert weiter. „Neu laden“ lädt es neu.',
  'shared.errorBoundary.unit.closeTab': 'Tab schließen',
  'shared.errorBoundary.unit.hideWindow': 'Fenster ausblenden',

  // ── Invalidated-context notice (DevTools panel orphan watch) ────────
  'shared.contextInvalidated.title': 'Open Headers wurde aktualisiert oder neu geladen',
  'shared.contextInvalidated.body': 'Schließe DevTools und öffne es erneut, um fortzufahren.',
} as const satisfies Catalog;
