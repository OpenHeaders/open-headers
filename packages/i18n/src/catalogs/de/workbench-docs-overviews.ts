/**
 * Workbench Docs panel — the Overview pages of API Requests and of
 * Workflows — German. Mirrors
 * `catalogs/en/workbench-docs-overviews.ts` key for key. The names a
 * sentence quotes ({view}, {section}, {send} …) are handed in from the
 * keys the app itself draws them with; the other words are this
 * catalog's own (collection, step, capture, run, schedule).
 */

import type { Catalog } from '../../types';

export const workbenchDocsOverviews = {
  // ── Both Overview pages ─────────────────────────────────────────────
  'workbench.docs.body.overview.more': 'Weitere Seiten zu diesem Bereich folgen.',

  // ── API Requests: Overview ──────────────────────────────────────────
  'workbench.docs.body.apiRequests.intro':
    'In {view} baust du eine Anfrage selbst und sendest sie. Anfragen werden im Arbeitsbereich gespeichert, in ' +
    'Sammlungen und Ordnern. Eine Anfrage ist von einer dieser Arten:',
  'workbench.docs.body.apiRequests.sidebarTitle': 'Anfragen in der Seitenleiste',
  'workbench.docs.body.apiRequests.sidebar1':
    'Die Ansicht {view} listet deine Sammlungen unter {section} auf. Eine Sammlung enthält Ordner und Anfragen, und ' +
    'eine Anfrage öffnet sich in einem eigenen Tab.',
  'workbench.docs.body.apiRequests.sidebar2':
    'Das + des Abschnitts bietet „{newCollection}“, „{newRequest}“ und „{importDoor}“.',
  'workbench.docs.body.apiRequests.sidebar3': 'Dieselbe Ansicht enthält außerdem {specs}, {mocks} und {packages}.',
  'workbench.docs.body.apiRequests.editor1':
    'Eine HTTP-Anfrage wird in den Tabs ihres Editors eingerichtet. {send} sendet sie, und die Antwort erscheint im ' +
    'selben Tab.',
  'workbench.docs.body.apiRequests.canTitle': 'Was eine Anfrage kann',
  'workbench.docs.body.apiRequests.canVariables':
    '— Referenzen in URL, Parametern, Headern, Auth-Feldern und Body werden beim Senden der Anfrage aufgelöst.',
  'workbench.docs.body.apiRequests.canScripts':
    '— ein Skript läuft, bevor die Anfrage gesendet wird, ein weiteres nach ihrer Antwort.',
  'workbench.docs.body.apiRequests.canWorkflow':
    '— eine HTTP- oder GraphQL-Anfrage kann ein Schritt eines Workflows sein.',

  // ── Workflows: Overview ─────────────────────────────────────────────
  'workbench.docs.body.workflows.intro':
    'Ein Workflow verkettet gespeicherte Anfragen zu Schritten. Ein Schritt kann einen Wert aus der Antwort ' +
    'erfassen, die er erhält; ein späterer Schritt kann diesen Wert lesen, und eine als Live-Variable freigegebene ' +
    'Erfassung lässt sich überall verwenden, wo eine Variable akzeptiert wird.',
  'workbench.docs.body.workflows.sidebarTitle': 'Workflows in der Seitenleiste',
  'workbench.docs.body.workflows.sidebar1':
    'Die Ansicht {view} listet deine Workflows auf, und ihr + beginnt einen neuen. In {requests} erstellt ' +
    '„{createWorkflow}“ auf einer Sammlung oder einem Ordner einen Workflow aus den Anfragen, die du auswählst, je ' +
    'ein Schritt.',
  'workbench.docs.body.workflows.sidebar2':
    'Ein Workflow öffnet sich in einem Tab: seine Schritte als Graph gezeichnet, dazu ein Panel, das den ' +
    'ausgewählten Schritt zeigt, oder den ganzen Workflow, solange keiner ausgewählt ist.',
  'workbench.docs.body.workflows.steps1':
    'Ein Schritt sendet eine gespeicherte Anfrage, HTTP oder GraphQL. Jeder Schritt hat eigene Einstellungen:',
  'workbench.docs.body.workflows.stepsSession':
    'Ein Schritt kann auch auf einer MQTT-Verbindung arbeiten: ein Schritt „{listen}“ öffnet sie und hält sie offen, ' +
    'bis der Lauf endet, ein Schritt „{send}“ veröffentlicht eine gespeicherte Nachricht, und ein Schritt „{wait}“ ' +
    'wartet auf eine Nachricht.',
  'workbench.docs.body.workflows.stepsReads':
    '— wie ein späterer Schritt eine Erfassung liest und wie aus einer Erfassung eine Live-Variable wird.',
  'workbench.docs.body.workflows.runs1':
    '{run}, oben im Tab des Workflows, führt den gespeicherten Workflow in der aktiven Umgebung aus. Der Zeitplan ' +
    'daneben führt ihn ohne dich erneut aus: „{interval}“, oder vor einem Ablauf, den ein Schritt erfasst hat. ' +
    '„{manual}“ überlässt jeden Lauf dir.',
  'workbench.docs.body.workflows.runs2':
    'Schlägt ein Lauf fehl, wird nichts veröffentlicht, und die letzten gültigen Werte bleiben.',
  'workbench.docs.body.workflows.runs3':
    'Das Panel des Workflows und das Fenster {status} zeigen, wie ein Lauf verlief:',
} as const satisfies Catalog;
