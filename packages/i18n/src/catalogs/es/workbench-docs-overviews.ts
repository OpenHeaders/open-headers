/**
 * Workbench Docs panel — the Overview pages of API Requests and of
 * Workflows — Spanish. Mirrors
 * `catalogs/en/workbench-docs-overviews.ts` key for key. The names a
 * sentence quotes ({view}, {section}, {send} …) are handed in from the
 * keys the app itself draws them with; the other words are this
 * catalog's own (collection, step, capture, run, schedule).
 */

import type { Catalog } from '../../types';

export const workbenchDocsOverviews = {
  // ── Both Overview pages ─────────────────────────────────────────────
  'workbench.docs.body.overview.more': 'Pronto habrá más páginas de esta área.',

  // ── API Requests: Overview ──────────────────────────────────────────
  'workbench.docs.body.apiRequests.intro':
    'En {view} creas tú mismo una solicitud y la envías. Las solicitudes se guardan en el espacio de trabajo, en ' +
    'colecciones y carpetas. Una solicitud es de uno de estos tipos:',
  'workbench.docs.body.apiRequests.sidebarTitle': 'Las solicitudes en la barra lateral',
  'workbench.docs.body.apiRequests.sidebar1':
    'La vista {view} lista tus colecciones bajo {section}. Una colección contiene carpetas y solicitudes, y cada ' +
    'solicitud se abre en su propia pestaña.',
  'workbench.docs.body.apiRequests.sidebar2':
    'El + de la sección ofrece «{newCollection}», «{newRequest}» y «{importDoor}».',
  'workbench.docs.body.apiRequests.sidebar3': 'La misma vista contiene además {specs}, {mocks} y {packages}.',
  'workbench.docs.body.apiRequests.editor1':
    'Una solicitud HTTP se configura en las pestañas de su editor. {send} la envía, y la respuesta se muestra en la ' +
    'misma pestaña.',
  'workbench.docs.body.apiRequests.canTitle': 'Qué puede hacer una solicitud',
  'workbench.docs.body.apiRequests.canVariables':
    '— las referencias en la URL, los parámetros, los encabezados, los campos de autenticación y el cuerpo se ' +
    'resuelven al enviar la solicitud.',
  'workbench.docs.body.apiRequests.canScripts':
    '— un script se ejecuta antes de enviar la solicitud y otro después de su respuesta.',
  'workbench.docs.body.apiRequests.canWorkflow': '— una solicitud HTTP o GraphQL puede ser un paso de un workflow.',

  // ── Workflows: Overview ─────────────────────────────────────────────
  'workbench.docs.body.workflows.intro':
    'Un workflow encadena solicitudes guardadas en pasos. Un paso puede capturar un valor de la respuesta que ' +
    'recibe; un paso posterior puede leer ese valor, y una captura expuesta como variable Live se puede usar allí ' +
    'donde se acepte una variable.',
  'workbench.docs.body.workflows.sidebarTitle': 'Los workflows en la barra lateral',
  'workbench.docs.body.workflows.sidebar1':
    'La vista {view} lista tus workflows, y su + inicia uno nuevo. En {requests}, «{createWorkflow}» sobre una ' +
    'colección o una carpeta crea un workflow con las solicitudes que elijas, un paso por cada una.',
  'workbench.docs.body.workflows.sidebar2':
    'Un workflow se abre en una pestaña: sus pasos dibujados como un grafo, y un panel que muestra el paso que ' +
    'seleccionas, o el workflow entero mientras no haya ninguno seleccionado.',
  'workbench.docs.body.workflows.steps1':
    'Un paso envía una solicitud guardada, HTTP o GraphQL. Cada paso tiene sus propios ajustes:',
  'workbench.docs.body.workflows.stepsSession':
    'Un paso también puede trabajar sobre una conexión MQTT: un paso «{listen}» la abre y la mantiene abierta hasta ' +
    'que termina la ejecución, un paso «{send}» publica un mensaje guardado y un paso «{wait}» espera un mensaje.',
  'workbench.docs.body.workflows.stepsReads':
    '— cómo un paso posterior lee una captura y cómo una captura se convierte en una variable Live.',
  'workbench.docs.body.workflows.runs1':
    '{run}, en la parte superior de la pestaña del workflow, ejecuta el workflow guardado en el entorno activo. La ' +
    'programación que tiene al lado lo vuelve a ejecutar sin ti: «{interval}», o antes de una caducidad que capturó ' +
    'un paso. «{manual}» te deja a ti cada ejecución.',
  'workbench.docs.body.workflows.runs2':
    'Cuando una ejecución falla no se publica nada, y se mantienen los últimos valores válidos.',
  'workbench.docs.body.workflows.runs3': 'El panel del workflow y la ventana {status} dicen cómo fue una ejecución:',
} as const satisfies Catalog;
