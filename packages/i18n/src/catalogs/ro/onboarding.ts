/**
 * Onboarding namespace — Romanian. Mirrors `catalogs/en/onboarding.ts` key for
 * key; see that file for the namespace rules and what stays literal.
 * Addresses the reader as the ro catalog does (dvs.); tool names, Send,
 * Enabled and the workflow's verbs are quoted from their own namespaces.
 */

import type { Catalog } from '../../types';

export const onboarding = {
  // ── Page ───────────────────────────────────────────────────────────
  'onboarding.title': 'Primii pași cu Open Headers',
  'onboarding.next': 'Înainte',
  'onboarding.stepCount': 'Pasul {current} din {total}',

  // ── Rail ───────────────────────────────────────────────────────────
  'onboarding.rail.heading': 'Primii pași',
  'onboarding.rail.lead': 'Patru pași scurți. Vă puteți opri la oricare.',
  'onboarding.rail.pin': 'Fixați-l în bara de instrumente',
  'onboarding.rail.allow': 'Permiteți-l pe site-uri',
  'onboarding.rail.workspace': 'Spațiul de lucru',
  'onboarding.rail.skip': 'Direct la spațiul de lucru',
  'onboarding.rail.migrateAsk': 'Veniți de la Postman, Insomnia sau Bruno?',

  // ── Step 1: pin ────────────────────────────────────────────────────
  'onboarding.pin.title': 'Păstrați Open Headers la un clic distanță',
  'onboarding.pin.text':
    'Butonul din bara de instrumente deschide spațiul de lucru și arată ce rulează pe pagina pe care vă aflați.',
  'onboarding.pin.step1': 'Deschideți meniul Extensii, piesa de puzzle de lângă bara de adrese.',
  'onboarding.pin.step2': 'Apăsați pioneza de lângă Open Headers.',
  'onboarding.pin.pinned': 'Fixat în bara de instrumente',
  'onboarding.pin.notPinned': 'Încă nefixat',
  'onboarding.pin.menuTitle': 'Extensii',
  'onboarding.pin.menuManage': 'Gestionați extensiile',
  'onboarding.pin.edge.menuManage': 'Gestionați extensiile',
  'onboarding.pin.firefox.step2': 'Apăsați cele trei puncte de lângă Open Headers.',
  'onboarding.pin.firefox.step3': 'Alegeți „Fixează în bara de instrumente”.',
  'onboarding.pin.firefox.menuPin': 'Fixează în bara de instrumente',
  'onboarding.pin.firefox.menuManageOne': 'Gestionează extensia',

  // ── Step 1 in Safari: allow it on websites ─────────────────────────
  'onboarding.allow.title': 'Lăsați Open Headers să lucreze pe site-urile dumneavoastră',
  'onboarding.allow.text':
    'Safari întreabă înainte ca o extensie să poată citi sau modifica un site. Până când permiteți, nicio regulă nu rulează acolo.',
  'onboarding.allow.step1':
    'În bara de meniu, alegeți Safari, apoi Configurări, apoi Extensii și selectați Open Headers.',
  'onboarding.allow.step2': 'Apăsați „Permiteți mereu pe orice site web”, apoi confirmați.',
  'onboarding.allow.allowed': 'Permis pe orice site web',
  'onboarding.allow.notAllowed': 'Încă nepermis',
  'onboarding.allow.windowTitle': 'Extensii',
  'onboarding.allow.editWebsites': 'Editați site‑urile web…',
  'onboarding.allow.alwaysAllow': 'Permiteți mereu pe orice site web…',

  // ── Step 2: Browser Interceptor ────────────────────────────────────
  'onboarding.rules.title': 'Regulile schimbă ce trimite și ce primește o pagină',
  'onboarding.rules.text':
    'Panoul DevTools listează fiecare cerere a filei și le marchează pe cele schimbate de o regulă.',
  'onboarding.rules.before': 'Înainte',
  'onboarding.rules.turnOn': 'Activați regula',
  'onboarding.rules.turnOnFact': 'Fiecare cerere trimisă de această pagină îl poartă acum',
  'onboarding.rules.after': 'După',
  'onboarding.rules.afterFact': 'Acum accesibil',
  'onboarding.rules.ruleName': 'Authorization pentru API',
  'onboarding.rules.addReplace': 'Adăugare / Înlocuire',
  'onboarding.rules.urlPattern': 'Model URL',
  'onboarding.rules.create': 'Creați prima regulă',

  // ── Step 2, follow-up: Inspect this tab ────────────────────────────
  'onboarding.inspect.title': 'Vedeți fiecare cerere a filei, în timp real',
  'onboarding.inspect.text':
    '„Inspectați această filă” deschide panoul DevTools Open Headers într-o fereastră proprie. Același panou este o filă în DevTools-ul browserului.',
  'onboarding.inspect.textInBrowser':
    'Panoul DevTools Open Headers este o filă în instrumentele pentru dezvoltatori ale browserului. „Inspectați această filă” arată cum îl deschideți.',
  'onboarding.inspect.where': 'În popup, pe pagina pe care vreți să o priviți',
  'onboarding.inspect.footprint': '1 regulă | 1 antet modificat',

  // ── Step 3: API Requests ───────────────────────────────────────────
  'onboarding.requests.title': 'Construiți și trimiteți propriile cereri',
  'onboarding.requests.text': 'Cereri HTTP, SSE, GraphQL, gRPC, WebSocket, Socket.IO și MQTT, salvate în colecții.',
  'onboarding.requests.httpLabel': 'O cerere HTTP, trimisă',
  'onboarding.requests.mqttLabel': 'O sesiune MQTT, în timp real',
  'onboarding.requests.create': 'Creați prima cerere',

  // ── Step 3, follow-up: Workflows ───────────────────────────────────
  'onboarding.workflows.title': 'Legați cererile într-un flux de lucru',
  'onboarding.workflows.text':
    'Un flux de lucru rulează cereri salvate ca pași ai săi, HTTP și MQTT împreună, manual sau după un program. Ce capturează poate fi trimis de o regulă.',
  'onboarding.workflows.name': 'Păstrează tokenul la zi',
  'onboarding.workflows.authorize': 'Autorizare',
  'onboarding.workflows.exchangeCode': 'Schimbare cod',
  'onboarding.workflows.signInEvents': 'Evenimente de autentificare',
  'onboarding.workflows.captures': 'capturează',

  // ── Step 4: the workspace ──────────────────────────────────────────
  'onboarding.workspace.title': 'Totul se află în spațiul de lucru',
  'onboarding.workspace.text':
    'O filă proprie, cu totul în ea. Butonul din bara de instrumente o deschide sau comută la ea dacă este deja deschisă.',

  // ── The sample the sketches draw ───────────────────────────────────
  'onboarding.sample.collection': 'Orders API',
  'onboarding.sample.login': 'Autentificare',
  'onboarding.sample.profile': 'Citire profil',
  'onboarding.sample.orders': 'Listare comenzi',
} as const satisfies Catalog;
