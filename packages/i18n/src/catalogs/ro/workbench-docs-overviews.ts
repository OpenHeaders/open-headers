/**
 * Workbench Docs panel — the Overview pages of API Requests and of
 * Workflows — Romanian. Mirrors
 * `catalogs/en/workbench-docs-overviews.ts` key for key. The names a
 * sentence quotes ({view}, {section}, {send} …) are handed in from the
 * keys the app itself draws them with; the other words are this
 * catalog's own (collection, step, capture, run, schedule).
 */

import type { Catalog } from '../../types';

export const workbenchDocsOverviews = {
  // ── Both Overview pages ─────────────────────────────────────────────
  'workbench.docs.body.overview.more': 'Urmează și alte pagini pentru această zonă.',

  // ── API Requests: Overview ──────────────────────────────────────────
  'workbench.docs.body.apiRequests.intro':
    'În {view} construiți chiar dvs. o cerere și o trimiteți. Cererile se salvează în spațiul de lucru, în colecții ' +
    'și foldere. O cerere este de unul dintre aceste tipuri:',
  'workbench.docs.body.apiRequests.sidebarTitle': 'Cererile în bara laterală',
  'workbench.docs.body.apiRequests.sidebar1':
    'Vizualizarea {view} listează colecțiile dvs. sub {section}. O colecție conține foldere și cereri, iar o cerere ' +
    'se deschide într-o filă proprie.',
  'workbench.docs.body.apiRequests.sidebar2':
    'Butonul + al secțiunii oferă „{newCollection}”, „{newRequest}” și „{importDoor}”.',
  'workbench.docs.body.apiRequests.sidebar3': 'Aceeași vizualizare conține și {specs}, {mocks} și {packages}.',
  'workbench.docs.body.apiRequests.editor1':
    'O cerere HTTP se configurează în filele editorului ei. Butonul {send} o trimite, iar răspunsul se afișează în ' +
    'aceeași filă.',
  'workbench.docs.body.apiRequests.canTitle': 'Ce poate face o cerere',
  'workbench.docs.body.apiRequests.canVariables':
    '— referințele din adresa URL, parametri, antete, câmpurile de autentificare și corp se rezolvă la trimiterea ' +
    'cererii.',
  'workbench.docs.body.apiRequests.canScripts':
    '— un script rulează înainte de trimiterea cererii, altul după răspunsul ei.',
  'workbench.docs.body.apiRequests.canWorkflow': '— o cerere HTTP sau GraphQL poate fi un pas al unui flux de lucru.',

  // ── Workflows: Overview ─────────────────────────────────────────────
  'workbench.docs.body.workflows.intro':
    'Un flux de lucru înlănțuie cereri salvate în pași. Un pas poate captura o valoare din răspunsul pe care îl ' +
    'primește; un pas următor poate citi acea valoare, iar o captură expusă ca variabilă Live poate fi folosită ' +
    'oriunde este acceptată o variabilă.',
  'workbench.docs.body.workflows.sidebarTitle': 'Fluxurile de lucru în bara laterală',
  'workbench.docs.body.workflows.sidebar1':
    'Vizualizarea {view} listează fluxurile dvs. de lucru, iar butonul ei + începe unul nou. În {requests}, ' +
    '„{createWorkflow}” pe o colecție sau pe un folder creează un flux de lucru din cererile pe care le alegeți, ' +
    'câte un pas pentru fiecare.',
  'workbench.docs.body.workflows.sidebar2':
    'Un flux de lucru se deschide într-o filă: pașii lui desenați ca un graf și un panou care afișează pasul ' +
    'selectat sau întregul flux de lucru cât timp niciunul nu este selectat.',
  'workbench.docs.body.workflows.steps1':
    'Un pas trimite o cerere salvată, HTTP sau GraphQL. Fiecare pas are propriile setări:',
  'workbench.docs.body.workflows.stepsSession':
    'Un pas poate lucra și pe o conexiune MQTT: un pas „{listen}” o deschide și o ține deschisă până la sfârșitul ' +
    'rulării, un pas „{send}” publică un mesaj salvat, iar un pas „{wait}” așteaptă un mesaj.',
  'workbench.docs.body.workflows.stepsReads':
    '— cum citește un pas următor o captură și cum devine o captură o variabilă Live.',
  'workbench.docs.body.workflows.runs1':
    'Butonul {run}, din partea de sus a filei fluxului de lucru, rulează fluxul de lucru salvat în mediul activ. ' +
    'Programarea de alături îl rulează din nou fără dvs.: „{interval}” sau înaintea unei expirări capturate de un ' +
    'pas. „{manual}” vă lasă dvs. fiecare rulare.',
  'workbench.docs.body.workflows.runs2': 'Când o rulare eșuează nu se publică nimic, iar ultimele valori bune rămân.',
  'workbench.docs.body.workflows.runs3': 'Panoul fluxului de lucru și fereastra {status} arată cum a decurs o rulare:',
} as const satisfies Catalog;
