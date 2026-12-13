/**
 * Onboarding namespace — Spanish. Mirrors `catalogs/en/onboarding.ts` key for
 * key; see that file for the namespace rules and what stays literal.
 * Addresses the reader as the es catalog does (tú); tool names, Send,
 * Enabled and the workflow's verbs are quoted from their own namespaces.
 */

import type { Catalog } from '../../types';

export const onboarding = {
  // ── Page ───────────────────────────────────────────────────────────
  'onboarding.title': 'Primeros pasos con Open Headers',
  'onboarding.next': 'Siguiente',
  'onboarding.stepCount': 'Paso {current} de {total}',

  // ── Rail ───────────────────────────────────────────────────────────
  'onboarding.rail.heading': 'Primeros pasos',
  'onboarding.rail.lead': 'Cuatro pasos cortos. Puedes dejarlo en cualquiera.',
  'onboarding.rail.pin': 'Fíjalo en la barra de herramientas',
  'onboarding.rail.allow': 'Permítelo en los sitios web',
  'onboarding.rail.workspace': 'El espacio de trabajo',
  'onboarding.rail.skip': 'Ir directamente al espacio de trabajo',
  'onboarding.rail.migrateAsk': '¿Vienes de Postman, Insomnia o Bruno?',

  // ── Step 1: pin ────────────────────────────────────────────────────
  'onboarding.pin.title': 'Ten Open Headers a un clic',
  'onboarding.pin.text':
    'El botón de la barra de herramientas abre el espacio de trabajo y muestra lo que se ejecuta en la página en la que estás.',
  'onboarding.pin.step1': 'Abre el menú Extensiones, la pieza de puzle junto a la barra de direcciones.',
  'onboarding.pin.step2': 'Pulsa la chincheta junto a Open Headers.',
  'onboarding.pin.pinned': 'Fijado en la barra de herramientas',
  'onboarding.pin.notPinned': 'Aún sin fijar',
  'onboarding.pin.menuTitle': 'Extensiones',
  'onboarding.pin.menuManage': 'Gestionar extensiones',
  'onboarding.pin.edge.menuManage': 'Gestionar extensiones',
  'onboarding.pin.firefox.step2': 'Pulsa los tres puntos junto a Open Headers.',
  'onboarding.pin.firefox.step3': 'Elige «Fijar a la barra de herramientas».',
  'onboarding.pin.firefox.menuPin': 'Fijar a la barra de herramientas',
  'onboarding.pin.firefox.menuManageOne': 'Gestionar extensión',

  // ── Step 1 in Safari: allow it on websites ─────────────────────────
  'onboarding.allow.title': 'Deja que Open Headers funcione en tus sitios',
  'onboarding.allow.text':
    'Safari pregunta antes de que una extensión pueda leer o cambiar un sitio. Hasta que lo permitas, ninguna regla se ejecuta allí.',
  'onboarding.allow.step1':
    'En la barra de menús, elige Safari, luego Ajustes, luego Extensiones y selecciona Open Headers.',
  'onboarding.allow.step2': 'Pulsa «Permitir siempre en todos los sitios web» y confirma.',
  'onboarding.allow.allowed': 'Permitido en todos los sitios web',
  'onboarding.allow.notAllowed': 'Aún no permitido',
  'onboarding.allow.windowTitle': 'Extensiones',
  'onboarding.allow.editWebsites': 'Editar sitios web…',
  'onboarding.allow.alwaysAllow': 'Permitir siempre en todos los sitios web…',

  // ── Step 2: Browser Interceptor ────────────────────────────────────
  'onboarding.rules.title': 'Las reglas cambian lo que una página envía y recibe',
  'onboarding.rules.text':
    'El panel de DevTools muestra cada solicitud de la pestaña y marca las que una regla cambió.',
  'onboarding.rules.before': 'Antes',
  'onboarding.rules.turnOn': 'Activa la regla',
  'onboarding.rules.turnOnFact': 'Cada solicitud que envía esta página ahora lo lleva',
  'onboarding.rules.after': 'Después',
  'onboarding.rules.afterFact': 'Ahora accesible',
  'onboarding.rules.ruleName': 'Authorization para la API',
  'onboarding.rules.addReplace': 'Añadir / Reemplazar',
  'onboarding.rules.urlPattern': 'Patrón de URL',
  'onboarding.rules.create': 'Crear mi primera regla',

  // ── Step 2, follow-up: Inspect this tab ────────────────────────────
  'onboarding.inspect.title': 'Ve cada solicitud de la pestaña, en vivo',
  'onboarding.inspect.text':
    '«Inspeccionar esta pestaña» abre el panel de DevTools de Open Headers en una ventana propia. El mismo panel es una pestaña dentro de las DevTools del navegador.',
  'onboarding.inspect.textInBrowser':
    'El panel de DevTools de Open Headers es una pestaña dentro de las herramientas de desarrollo del navegador. «Inspeccionar esta pestaña» muestra cómo abrirlo.',
  'onboarding.inspect.where': 'En el popup, en la página que quieres mirar',
  'onboarding.inspect.footprint': '1 regla | 1 encabezado modificado',

  // ── Step 3: API Requests ───────────────────────────────────────────
  'onboarding.requests.title': 'Crea y envía tus propias solicitudes',
  'onboarding.requests.text':
    'Solicitudes HTTP, SSE, GraphQL, gRPC, WebSocket, Socket.IO y MQTT, guardadas en colecciones.',
  'onboarding.requests.httpLabel': 'Una solicitud HTTP, enviada',
  'onboarding.requests.mqttLabel': 'Una sesión MQTT, en vivo',
  'onboarding.requests.create': 'Crear mi primera solicitud',

  // ── Step 3, follow-up: Workflows ───────────────────────────────────
  'onboarding.workflows.title': 'Encadena solicitudes en un workflow',
  'onboarding.workflows.text':
    'Un workflow ejecuta solicitudes guardadas como sus pasos, HTTP y MQTT juntos, a mano o de forma programada. Lo que captura, una regla puede enviarlo.',
  'onboarding.workflows.name': 'Mantener el token al día',
  'onboarding.workflows.authorize': 'Autorizar',
  'onboarding.workflows.exchangeCode': 'Canjear el código',
  'onboarding.workflows.signInEvents': 'Eventos de inicio de sesión',
  'onboarding.workflows.captures': 'captura',

  // ── Step 4: the workspace ──────────────────────────────────────────
  'onboarding.workspace.title': 'Todo vive en el espacio de trabajo',
  'onboarding.workspace.text':
    'Una pestaña propia, con todo dentro. El botón de la barra de herramientas lo abre, o cambia a él si ya está abierto.',

  // ── The sample the sketches draw ───────────────────────────────────
  'onboarding.sample.collection': 'Orders API',
  'onboarding.sample.login': 'Iniciar sesión',
  'onboarding.sample.profile': 'Leer el perfil',
  'onboarding.sample.orders': 'Listar los pedidos',
} as const satisfies Catalog;
