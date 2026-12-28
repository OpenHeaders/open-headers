/**
 * Workbench editors — the API spec editor, Spanish. Extends the es
 * register contract (`es/shared.ts`). Outline group labels mirror the
 * document's own keywords (`paths:`, `components:`, `schemas:`,
 * AsyncAPI `channels:`/`operations:`, proto
 * `package`/`import`/`service`/`message`/`enum`) and ride raw; `Files`
 * is app grouping and translates (`Archivos`). The AsyncAPI
 * Send/Receive badges mirror the document's `action` enum and stay
 * raw — a different referent from the Send button mint `Enviar`.
 * MINTS: outline (document tree) = `índice` (esquema stays schema);
 * path = `ruta`; streaming modes = `Unario` / `Streaming de servidor` /
 * `Streaming de cliente` / `Streaming bidireccional` (editors-grpc must
 * reuse). `tags` rides raw (m.) in prose; `baseUrl` verbatim.
 */

import { plural } from '../../runtime';
import type { Catalog } from '../../types';

export const workbenchEditorsSpec = {
  // ── Spec editor (API specification documents) ─────────────────────
  'workbench.editors.spec.notFound': 'Especificación no encontrada.',
  'workbench.editors.spec.deletedElsewhere': 'Esta especificación se eliminó en otra sesión.',
  'workbench.editors.spec.saveFailed': 'No se pudo guardar la especificación.',
  'workbench.editors.spec.toolbar.goToSymbol': 'Ir al símbolo',
  'workbench.editors.spec.convert.refused': 'No se pudo convertir el texto: {reason}',
  'workbench.editors.spec.convert.confirmTitle': '¿Convertir a JSON?',
  'workbench.editors.spec.convert.confirmBody': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: 'Este YAML contiene {count} comentario. JSON no admite comentarios, así que no se conservará. Deshacer recupera el YAML.',
      many: 'Este YAML contiene {count} comentarios. JSON no admite comentarios, así que no se conservarán. Deshacer recupera el YAML.',
      other:
        'Este YAML contiene {count} comentarios. JSON no admite comentarios, así que no se conservarán. Deshacer recupera el YAML.',
    }),
  'workbench.editors.spec.convert.confirmOk': 'Convertir',
  'workbench.editors.spec.upgrade.pick': 'Actualizar a {format}',
  'workbench.editors.spec.upgrade.refused': 'No se pudo actualizar el texto: {reason}',
  'workbench.editors.spec.upgrade.confirmTitle': '¿Actualizar a {format}?',
  'workbench.editors.spec.upgrade.confirmLead': 'Todo el texto se reescribe como {format}. Deshacer lo recupera.',
  'workbench.editors.spec.upgrade.confirmLeft': 'El texto nuevo no tiene sitio para:',
  'workbench.editors.spec.upgrade.confirmOk': 'Actualizar',
  'workbench.editors.spec.upgrade.left.socketSchemes': 'Esquemas por los que no se envía ninguna solicitud: {schemes}',
  'workbench.editors.spec.upgrade.left.listFormat': 'Cómo se escribe una lista: {format} ({place})',
  'workbench.editors.spec.upgrade.left.emptyValue': 'Un valor vacío permitido en un campo de formulario ({place})',
  'workbench.editors.spec.upgrade.left.bodyName': 'El nombre de un cuerpo: «{name}» ({place})',
  'workbench.editors.spec.upgrade.left.contentTypes':
    'Tipos de contenido listados sin nada que llevar: {keyword} ({place})',
  'workbench.editors.spec.upgrade.left.unusedBody': 'Un cuerpo reutilizable que ninguna operación usa ({place})',
  'workbench.editors.spec.upgrade.left.comments': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} comentario',
      many: '{count} comentarios',
      other: '{count} comentarios',
    }),
  'workbench.editors.spec.nameKept':
    'El archivo conserva el nombre {name}: esta especificación ya tiene un archivo llamado {taken}.',
  'workbench.editors.spec.outline.renameHoldsYaml':
    'Este archivo contiene YAML, así que su nombre no puede terminar en .json.',
  'workbench.editors.spec.outline.renameHoldsJson': 'Este archivo contiene JSON, así que su nombre termina en .json.',
  'workbench.editors.spec.validation.clean': 'No se encontraron problemas',
  'workbench.editors.spec.validation.errors': ({ count }, locale) =>
    plural(locale, Number(count), { one: '{count} error', many: '{count} errores', other: '{count} errores' }),
  'workbench.editors.spec.validation.warnings': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} advertencia',
      many: '{count} advertencias',
      other: '{count} advertencias',
    }),
  'workbench.editors.spec.validation.hints': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} sugerencia',
      many: '{count} sugerencias',
      other: '{count} sugerencias',
    }),
  'workbench.editors.spec.problems.line': 'Línea {line}',
  'workbench.editors.spec.rules.builtIn': 'Reglas de {format}, integradas',
  'workbench.editors.spec.rules.fromRulesFile':
    'Reglas de {format}, de las reglas de especificación de este espacio de trabajo',
  'workbench.editors.spec.rules.rulesFileNotUsed':
    'Reglas de {format}, integradas: no se usaron las reglas de especificación de este espacio de trabajo',
  'workbench.editors.spec.rules.leftOut': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} hallazgo más sin listar',
      many: '{count} hallazgos más sin listar',
      other: '{count} hallazgos más sin listar',
    }),
  'workbench.editors.spec.rules.elsewhere': 'Las reglas de {format} se ejecutan en Chrome y Edge',
  'workbench.editors.spec.rules.gaveUp': 'Las reglas no terminaron con este texto',
  'workbench.editors.spec.rules.failed': 'No se pudieron ejecutar las reglas: {reason}',
  'workbench.editors.spec.rules.checking': 'Comprobando las reglas…',
  'workbench.editors.spec.rules.again': 'Reintentar',
  'workbench.editors.spec.lint.button': 'Lint',
  'workbench.editors.spec.lint.tab.here': 'En este editor',
  'workbench.editors.spec.lint.tab.command': 'Comando',
  'workbench.editors.spec.lint.tab.ci': 'CI',
  'workbench.editors.spec.lint.showCommand': 'Mostrar el comando',
  'workbench.editors.spec.lint.ci.provider': 'Proveedor',
  'workbench.editors.spec.lint.command.run': 'Ejecutar en el terminal',
  'workbench.editors.spec.lint.command.noFolder': 'Este espacio de trabajo no tiene carpeta en el disco.',
  'workbench.editors.spec.lint.command.installBody':
    'Esta línea la ejecuta la herramienta de línea de comandos oh, que aún no está instalada en esta ' +
    'máquina. Ejecuta esto en cualquier terminal para instalarla y vuelve a pulsar «Ejecutar en el terminal»:',
  'workbench.editors.spec.lint.notCheckedHere':
    'Las reglas de {format} no comprobaron este texto aquí; el comando {command} sí lo hace.',
  'workbench.editors.spec.lint.formatHasNoRules':
    'Este formato no tiene reglas: solo se comprueba que el texto se pueda analizar.',
  'workbench.editors.spec.lint.command.how':
    'Ejecútalo desde la raíz de la carpeta del espacio de trabajo para comprobar el archivo guardado.',
  'workbench.editors.spec.lint.command.pathHeld':
    'La ruta de esta especificación tiene caracteres que un shell lee a su manera: escríbela en lugar de {placeholder}.',
  'workbench.editors.spec.rulesFile.empty': 'Este espacio de trabajo no tiene reglas de especificación propias.',
  'workbench.editors.spec.rulesFile.none.title': 'Aún no hay reglas de especificación',
  'workbench.editors.spec.rulesFile.none.sentence':
    'Las reglas con las que se comprueban las especificaciones OpenAPI y AsyncAPI de este espacio de trabajo. Sin unas propias, se aplican las reglas integradas.',
  'workbench.editors.spec.rulesFile.start.builtIn.label': 'Empezar con las reglas integradas',
  'workbench.editors.spec.rulesFile.start.builtIn.description': 'Los dos conjuntos integrados, sin cambios',
  'workbench.editors.spec.rulesFile.start.regrade.label': 'Desactivar una regla o convertirla en error',
  'workbench.editors.spec.rulesFile.start.regrade.description': 'Con un ejemplo de cada caso activado',
  'workbench.editors.spec.rulesFile.start.ownRule.label': 'Escribir una regla propia',
  'workbench.editors.spec.rulesFile.start.ownRule.description': 'Con una regla de ejemplo activada',
  'workbench.editors.spec.rulesFile.start.preview': 'Así empieza el texto',
  'workbench.editors.spec.rulesFile.says':
    'Cada especificación OpenAPI y AsyncAPI de este espacio de trabajo se comprueba con estas reglas.',
  'workbench.editors.spec.rulesFile.info.title': 'Qué hacen las reglas de especificación',
  'workbench.editors.spec.rulesFile.info.summary':
    'Las lee el comando {command}, y se aplican mientras escribes en Chrome y Edge.',
  'workbench.editors.spec.rulesFile.info.examples': 'Ejemplos',
  'workbench.editors.spec.rulesFile.info.off': 'desactiva una regla integrada',
  'workbench.editors.spec.rulesFile.info.grade': 'convierte una en error',
  'workbench.editors.spec.rulesFile.info.ownRule': 'añade una regla propia',
  'workbench.editors.spec.rulesFile.reads': 'Las reglas de especificación son válidas',
  'workbench.editors.spec.rulesFile.elsewhere': 'Las reglas de especificación se comprueban en Chrome y Edge',
  'workbench.editors.spec.rulesFile.tooLong':
    'Las reglas de especificación son demasiado largas para guardarlas: {max} caracteres como máximo.',
  'workbench.editors.spec.rulesFile.saveFailed': 'No se pudieron guardar las reglas de especificación.',
  'workbench.editors.spec.rulesFile.refusal.tooLarge':
    'El texto supera el tamaño permitido para unas reglas de especificación',
  'workbench.editors.spec.rulesFile.refusal.unreadable': 'El texto no se lee como YAML ni como JSON',
  'workbench.editors.spec.rulesFile.refusal.notARulesFile':
    'Esto no son reglas de especificación: el texto no contiene ni rules ni extends',
  'workbench.editors.spec.rulesFile.refusal.unknownKey':
    '«{name}» no es una clave que las reglas de especificación puedan tener aquí',
  'workbench.editors.spec.rulesFile.refusal.unknownSet': '«{name}» no es un conjunto integrado',
  'workbench.editors.spec.rulesFile.refusal.unknownSetUnnamed': 'Esto no es el nombre de un conjunto integrado',
  'workbench.editors.spec.rulesFile.refusal.ruleName': '«{name}» no es un nombre que una regla pueda tener',
  'workbench.editors.spec.rulesFile.refusal.unknownRule':
    'Ningún conjunto que este archivo extiende contiene una regla llamada «{name}»',
  'workbench.editors.spec.rulesFile.refusal.unknownFunction': '«{name}» no es una de las funciones de las reglas',
  'workbench.editors.spec.rulesFile.refusal.unknownFunctionUnnamed': 'Esta regla no nombra ninguna función',
  'workbench.editors.spec.rulesFile.refusal.evaluatedText':
    'Las reglas de especificación no pueden contener {mark} en un texto',
  'workbench.editors.spec.rulesFile.refusal.fieldAsPath': 'Aquí field es un nombre, no una ruta que empieza por $',
  'workbench.editors.spec.rulesFile.refusal.given.other':
    'Este given no es uno que las reglas de especificación puedan escribir',
  'workbench.editors.spec.rulesFile.refusal.given.noRoot': 'Un given empieza en la raíz del documento, $',
  'workbench.editors.spec.rulesFile.refusal.given.tooLong': 'Este given supera la longitud permitida',
  'workbench.editors.spec.rulesFile.refusal.given.unknownStep':
    'Este given da un paso que las reglas de especificación no pueden escribir',
  'workbench.editors.spec.rulesFile.refusal.given.openName':
    'Un nombre entre comillas de este given no está cerrado, o contiene una barra invertida o un salto de línea',
  'workbench.editors.spec.rulesFile.refusal.given.unclosed':
    'Un filtro de este given no está cerrado, o hay texto después del final de la ruta',
  'workbench.editors.spec.rulesFile.refusal.given.call':
    'Un filtro de este given llama a algo, y las reglas de especificación no pueden hacerlo',
  'workbench.editors.spec.rulesFile.refusal.given.computedMember':
    'Un filtro de este given accede a un miembro por algo que no es un nombre ni un índice',
  'workbench.editors.spec.rulesFile.refusal.given.refusedName':
    'Este given usa un nombre que las reglas de especificación no pueden usar',
  'workbench.editors.spec.rulesFile.refusal.given.unknownWord':
    'Un filtro de este given contiene una palabra o un signo que las reglas de especificación no conocen',
  'workbench.editors.spec.rulesFile.refusal.given.tooDeep':
    'Los filtros de este given están anidados a demasiada profundidad',
  'workbench.editors.spec.rulesFile.refusal.engine': 'El motor de reglas rechazó este archivo',
  'workbench.editors.spec.rulesFile.refusal.unnamed': 'Las reglas de especificación no pueden contener esto',
  'workbench.editors.spec.outline.rootBadge': 'RAÍZ',
  'workbench.editors.spec.outline.makeRoot': 'Marcar como archivo raíz',
  'workbench.editors.spec.outline.groups.servers': 'Servers',
  'workbench.editors.spec.outline.groups.tags': 'Tags',
  'workbench.editors.spec.outline.groups.paths': 'Paths / Endpoints',
  'workbench.editors.spec.outline.groups.components': 'Components',
  'workbench.editors.spec.outline.groups.schemas': 'Schemas',
  'workbench.editors.spec.outline.groups.securitySchemes': 'Security Schemes',
  'workbench.editors.spec.outline.groups.security': 'Security',
  'workbench.editors.spec.outline.groups.package': 'Package',
  'workbench.editors.spec.outline.groups.imports': 'Imports',
  'workbench.editors.spec.outline.groups.services': 'Services',
  'workbench.editors.spec.outline.groups.messages': 'Messages',
  'workbench.editors.spec.outline.groups.enums': 'Enums',
  'workbench.editors.spec.outline.groups.channels': 'Channels',
  'workbench.editors.spec.outline.groups.operations': 'Operations',
  'workbench.editors.spec.outline.groups.query': 'Query',
  'workbench.editors.spec.outline.groups.mutation': 'Mutation',
  'workbench.editors.spec.outline.groups.subscription': 'Subscription',
  'workbench.editors.spec.outline.groups.types': 'Tipos',
  'workbench.editors.spec.outline.groups.interfaces': 'Interfaces',
  'workbench.editors.spec.outline.groups.unions': 'Uniones',
  'workbench.editors.spec.outline.groups.inputs': 'Entradas',
  'workbench.editors.spec.outline.groups.scalars': 'Escalares',
  'workbench.editors.spec.outline.groups.directives': 'Directivas',
  'workbench.editors.spec.outline.groups.serverVariables': 'Server Variables',
  'workbench.editors.spec.outline.groups.replies': 'Replies',
  'workbench.editors.spec.outline.groups.replyAddresses': 'Reply Addresses',
  'workbench.editors.spec.outline.groups.parameters': 'Parameters',
  'workbench.editors.spec.outline.groups.correlationIds': 'Correlation IDs',
  'workbench.editors.spec.outline.groups.operationTraits': 'Operation Traits',
  'workbench.editors.spec.outline.groups.messageTraits': 'Message Traits',
  'workbench.editors.spec.outline.groups.externalDocs': 'External Docs',
  'workbench.editors.spec.outline.groups.serverBindings': 'Server Bindings',
  'workbench.editors.spec.outline.groups.channelBindings': 'Channel Bindings',
  'workbench.editors.spec.outline.groups.operationBindings': 'Operation Bindings',
  'workbench.editors.spec.outline.groups.messageBindings': 'Message Bindings',
  'workbench.editors.spec.outline.groups.webhooks': 'Webhooks',
  'workbench.editors.spec.outline.groups.responses': 'Responses',
  'workbench.editors.spec.outline.groups.examples': 'Examples',
  'workbench.editors.spec.outline.groups.requestBodies': 'Request Bodies',
  'workbench.editors.spec.outline.groups.headers': 'Headers',
  'workbench.editors.spec.outline.groups.links': 'Links',
  'workbench.editors.spec.outline.groups.callbacks': 'Callbacks',
  'workbench.editors.spec.outline.groups.pathItems': 'Path Items',
  'workbench.editors.spec.outline.groups.mediaTypes': 'Media Types',
  'workbench.editors.spec.outline.groups.files': 'Archivos',
  'workbench.editors.spec.outline.streaming.unary': 'Unario',
  'workbench.editors.spec.outline.streaming.server': 'Streaming de servidor',
  'workbench.editors.spec.outline.streaming.client': 'Streaming de cliente',
  'workbench.editors.spec.outline.streaming.bidi': 'Streaming bidireccional',
  'workbench.editors.spec.outline.action.send': 'Send',
  'workbench.editors.spec.outline.action.receive': 'Receive',
  'workbench.editors.spec.outline.add.server': 'Añadir servidor',
  'workbench.editors.spec.outline.add.tag': 'Añadir tag',
  'workbench.editors.spec.outline.add.path': 'Añadir ruta',
  'workbench.editors.spec.outline.add.operation': 'Añadir operación',
  'workbench.editors.spec.outline.add.schema': 'Añadir esquema',
  'workbench.editors.spec.outline.add.securityScheme': 'Añadir esquema de seguridad',
  'workbench.editors.spec.outline.add.securityRequirement': 'Añadir requisito de seguridad',
  'workbench.editors.spec.outline.add.channel': 'Añadir canal',
  'workbench.editors.spec.outline.add.message': 'Añadir mensaje',
  'workbench.editors.spec.outline.add.field': 'Añadir campo',
  'workbench.editors.spec.outline.add.type': 'Añadir tipo',
  'workbench.editors.spec.outline.add.interface': 'Añadir interfaz',
  'workbench.editors.spec.outline.add.union': 'Añadir unión',
  'workbench.editors.spec.outline.add.enum': 'Añadir enum',
  'workbench.editors.spec.outline.add.input': 'Añadir input',
  'workbench.editors.spec.outline.add.scalar': 'Añadir escalar',
  'workbench.editors.spec.outline.add.directive': 'Añadir directiva',
  'workbench.editors.spec.outline.add.service': 'Añadir servicio',
  'workbench.editors.spec.outline.add.rpc': 'Añadir rpc',
  'workbench.editors.spec.outline.add.serverVariable': 'Añadir variable de servidor',
  'workbench.editors.spec.outline.add.reply': 'Añadir respuesta',
  'workbench.editors.spec.outline.add.replyAddress': 'Añadir dirección de respuesta',
  'workbench.editors.spec.outline.add.parameter': 'Añadir parámetro',
  'workbench.editors.spec.outline.add.correlationId': 'Añadir ID de correlación',
  'workbench.editors.spec.outline.add.operationTrait': 'Añadir trait de operación',
  'workbench.editors.spec.outline.add.messageTrait': 'Añadir trait de mensaje',
  'workbench.editors.spec.outline.add.externalDocs': 'Añadir documentación externa',
  'workbench.editors.spec.outline.add.serverBinding': 'Añadir binding de servidor',
  'workbench.editors.spec.outline.add.channelBinding': 'Añadir binding de canal',
  'workbench.editors.spec.outline.add.operationBinding': 'Añadir binding de operación',
  'workbench.editors.spec.outline.add.messageBinding': 'Añadir binding de mensaje',
  'workbench.editors.spec.face.code': 'Código',
  'workbench.editors.spec.face.visual': 'Visual',
  'workbench.editors.spec.visual.unread': 'Visual no puede leer este documento.',
  'workbench.editors.spec.visual.behind':
    'Este texto no se puede analizar. La página es del último texto que sí se pudo analizar.',
  'workbench.editors.spec.visual.add': 'Añadir',
  'workbench.editors.spec.visual.showInCode': 'Mostrar en el código',
  'workbench.editors.spec.visual.rename': 'Renombrar',
  'workbench.editors.spec.visual.prompt': ({ fieldInSentence }) => `Añadir ${fieldInSentence}`,
  'workbench.editors.spec.visual.delete': 'Eliminar',
  'workbench.editors.spec.visual.deleteTitle': '¿Eliminar {name}?',
  'workbench.editors.spec.visual.deleteUsedBy': 'Las referencias a esta parte en {names} quedan como están escritas.',
  'workbench.editors.spec.visual.removeMember': 'Quitar {value}',
  'workbench.editors.spec.visual.another.header': 'Añadir un encabezado',
  'workbench.editors.spec.visual.another.contentType': 'Añadir un tipo de contenido',
  'workbench.editors.spec.visual.another.parameter': 'Añadir un parámetro',
  'workbench.editors.spec.visual.another.field': 'Añadir un campo',
  'workbench.editors.spec.visual.another.existing': 'Usar uno existente',
  'workbench.editors.spec.visual.schema.extract': 'Extraer a un componente',
  'workbench.editors.spec.visual.ways.document': 'El del documento',
  'workbench.editors.spec.visual.ways.own': 'El suyo',
  'workbench.editors.spec.visual.ways.none': 'Ninguno',
  'workbench.editors.spec.visual.groupBy': 'Agrupar por:',
  'workbench.editors.spec.visual.groupBy.paths': 'Paths',
  'workbench.editors.spec.visual.groupBy.tags': 'Tags',
  'workbench.editors.spec.visual.untagged': 'Sin tag',
  'workbench.editors.spec.visual.info': 'Información',
  'workbench.editors.spec.visual.server': 'Servidor {n}',
  'workbench.editors.spec.visual.reply': 'Solicitud/Respuesta',
  'workbench.editors.spec.visual.more.kinds': 'Más tipos',
  'workbench.editors.spec.visual.more.kindsNote': 'no están en este texto',
  'workbench.editors.spec.visual.more.fields': 'Más campos',
  'workbench.editors.spec.visual.more.fieldsNote': 'Lo que esta parte también puede decir y aún no dice.',
  'workbench.editors.spec.visual.lack.servers': 'Dónde se alcanza la aplicación: un host y su protocolo.',
  'workbench.editors.spec.visual.lack.tags': 'Un nombre que agrupa operaciones.',
  'workbench.editors.spec.visual.lack.asyncTags': 'Un nombre que agrupa partes del documento.',
  'workbench.editors.spec.visual.uses': ({ count }, locale) =>
    plural(locale, Number(count), { one: '{count} uso', many: '{count} usos', other: '{count} usos' }),
  'workbench.editors.spec.visual.lack.paths':
    'Una dirección a la que van las llamadas, con las operaciones que acepta.',
  'workbench.editors.spec.visual.lack.security': 'Los esquemas que toda llamada debe llevar.',
  'workbench.editors.spec.visual.lack.channels': 'Una dirección por la que viajan los mensajes.',
  'workbench.editors.spec.visual.lack.operations': 'Lo que la aplicación envía o recibe en un canal.',
  'workbench.editors.spec.visual.lack.components.schemas':
    'Una forma de datos a la que se refieren los payloads y las cabeceras.',
  'workbench.editors.spec.visual.lack.components.messages':
    'Un mensaje escrito una vez, para los canales que lo llevan.',
  'workbench.editors.spec.visual.lack.components.securitySchemes':
    'Cómo un cliente demuestra quién es ante un servidor.',
  'workbench.editors.spec.visual.lack.components.servers': 'Un servidor escrito una vez y usado por referencia.',
  'workbench.editors.spec.visual.lack.components.serverVariables':
    'Una parte de un host que cambia, con sus valores permitidos.',
  'workbench.editors.spec.visual.lack.components.channels': 'Un canal escrito una vez y usado por referencia.',
  'workbench.editors.spec.visual.lack.components.operations': 'Una operación escrita una vez y usada por referencia.',
  'workbench.editors.spec.visual.lack.components.replies': 'Dónde vuelve una respuesta y con qué mensajes.',
  'workbench.editors.spec.visual.lack.components.replyAddresses':
    'Dónde se lee, en un mensaje, la dirección de su respuesta.',
  'workbench.editors.spec.visual.lack.components.parameters': 'Una parte de la dirección de un canal que cambia.',
  'workbench.editors.spec.visual.lack.components.correlationIds':
    'Dónde se lee, en un mensaje, el ID que une una respuesta con su pregunta.',
  'workbench.editors.spec.visual.lack.components.operationTraits': 'Campos que comparten varias operaciones.',
  'workbench.editors.spec.visual.lack.components.messageTraits': 'Campos que comparten varios mensajes.',
  'workbench.editors.spec.visual.lack.components.tags': 'Un tag con su descripción, usado por su nombre.',
  'workbench.editors.spec.visual.lack.components.externalDocs':
    'Un enlace a documentación guardada fuera del documento.',
  'workbench.editors.spec.visual.lack.components.serverBindings': 'Lo que un servidor fija para su protocolo.',
  'workbench.editors.spec.visual.lack.components.channelBindings': 'Lo que un canal fija para su protocolo.',
  'workbench.editors.spec.visual.lack.components.operationBindings': 'Lo que una operación fija para su protocolo.',
  'workbench.editors.spec.visual.lack.components.messageBindings': 'Lo que un mensaje fija para su protocolo.',
  'workbench.editors.spec.preview.none.title': 'No hay ninguna especificación que previsualizar',
  'workbench.editors.spec.preview.none.hint':
    'Abre una especificación y coloca el cursor en una parte: aquí se lee como documentación.',
  'workbench.editors.spec.preview.unread.title': 'Este texto no se puede analizar',
  'workbench.editors.spec.preview.unread.hint': 'No hay ninguna parte que leer hasta que se pueda.',
  'workbench.editors.spec.preview.button': 'Vista previa',
  'workbench.editors.spec.preview.behind':
    'Este texto no se puede analizar. La tarjeta es del último texto que sí se pudo analizar.',
  'workbench.editors.spec.preview.external':
    'Una referencia a otro archivo se nombra tal como está escrita; no se lee.',
  'workbench.editors.spec.preview.required': 'Obligatorio',
  'workbench.editors.spec.preview.deprecated': 'Obsoleto',
  'workbench.editors.spec.preview.properties': 'Propiedades',
  'workbench.editors.spec.preview.fact.termsOfService': 'Términos del servicio',
  'workbench.editors.spec.preview.fact.contact': 'Contacto',
  'workbench.editors.spec.preview.fact.license': 'Licencia',
  'workbench.editors.spec.preview.fact.externalDocs': 'Documentación',
  'workbench.editors.spec.preview.fact.id': 'ID',
  'workbench.editors.spec.preview.fact.operationId': 'ID de operación',
  'workbench.editors.spec.preview.fact.defaultContentType': 'Tipo de contenido',
  'workbench.editors.spec.preview.fact.contentType': 'Tipo de contenido',
  'workbench.editors.spec.preview.fact.tags': 'Tags',
  'workbench.editors.spec.preview.fact.title': 'Título',
  'workbench.editors.spec.preview.fact.summary': 'Resumen',
  'workbench.editors.spec.preview.fact.host': 'Host',
  'workbench.editors.spec.preview.fact.pathname': 'Ruta',
  'workbench.editors.spec.preview.fact.protocol': 'Protocolo',
  'workbench.editors.spec.preview.fact.protocolVersion': 'Versión del protocolo',
  'workbench.editors.spec.preview.fact.address': 'Dirección',
  'workbench.editors.spec.preview.fact.action': 'Acción',
  'workbench.editors.spec.preview.fact.direction': 'Dirección',
  'workbench.editors.spec.preview.fact.channel': 'Channel',
  'workbench.editors.spec.preview.fact.messages': 'Messages',
  'workbench.editors.spec.preview.fact.name': 'Nombre',
  'workbench.editors.spec.preview.fact.description': 'Descripción',
  'workbench.editors.spec.preview.fact.location': 'Ubicación',
  'workbench.editors.spec.preview.fact.type': 'Tipo',
  'workbench.editors.spec.preview.fact.scheme': 'Esquema',
  'workbench.editors.spec.preview.fact.bearerFormat': 'Formato Bearer',
  'workbench.editors.spec.preview.fact.openIdConnectUrl': 'URL de OpenID Connect',
  'workbench.editors.spec.preview.fact.url': 'URL',
  'workbench.editors.spec.preview.fact.correlationId': 'ID de correlación',
  'workbench.editors.spec.preview.fact.scopes': 'Ámbitos',
  'workbench.editors.spec.preview.fact.format': 'Formato',
  'workbench.editors.spec.preview.fact.const': 'Constante',
  'workbench.editors.spec.preview.fact.default': 'Predeterminado',
  'workbench.editors.spec.preview.fact.enum': 'Valores permitidos',
  'workbench.editors.spec.preview.fact.minimum': 'Mínimo',
  'workbench.editors.spec.preview.fact.maximum': 'Máximo',
  'workbench.editors.spec.preview.fact.minLength': 'Longitud mínima',
  'workbench.editors.spec.preview.fact.maxLength': 'Longitud máxima',
  'workbench.editors.spec.preview.fact.pattern': 'Patrón',
  'workbench.editors.spec.preview.fact.examples': 'Ejemplos',
  'workbench.editors.spec.preview.fact.deprecated': 'Obsoleto',
  'workbench.editors.spec.preview.fact.items': 'Elementos',
  'workbench.editors.spec.preview.fact.basePath': 'Ruta base',
  'workbench.editors.spec.preview.fact.schemes': 'Esquemas',
  'workbench.editors.spec.preview.fact.consumes': 'Tipos de contenido de la solicitud',
  'workbench.editors.spec.preview.fact.produces': 'Tipos de contenido de la respuesta',
  'workbench.editors.spec.preview.place.path': 'en la ruta',
  'workbench.editors.spec.preview.place.query': 'en la consulta',
  'workbench.editors.spec.preview.place.cookie': 'en una Cookie',
  'workbench.editors.spec.preview.place.other': 'en {place}',
  'workbench.editors.spec.preview.key.statusCode': 'Código de estado',
  'workbench.editors.spec.preview.reading.json': 'JSON',
  'workbench.editors.spec.preview.reading.fields': 'Campos',
  'workbench.editors.spec.preview.heading.parameters': 'Parámetros',
  'workbench.editors.spec.preview.heading.responses': 'Respuestas',
  'workbench.editors.spec.preview.heading.schema': 'Schema',
  'workbench.editors.spec.preview.heading.variables': 'Variables',
  'workbench.editors.spec.preview.heading.bindings': 'Bindings',
  'workbench.editors.spec.preview.heading.usedBy': 'Usado por',
  'workbench.editors.spec.preview.usedByNone': 'Nada hace referencia a esto.',
  'workbench.editors.spec.preview.ways.or': 'o',
  'workbench.editors.spec.preview.ways.and': 'y',
  'workbench.editors.spec.preview.ways.noSignIn': 'Sin inicio de sesión',
  'workbench.editors.spec.preview.ways.none': 'No se pide inicio de sesión.',
  'workbench.editors.spec.preview.ways.fromDocument': 'De la sección Security del documento',
  'workbench.editors.spec.preview.heading.payload': 'Carga útil',
  'workbench.editors.spec.preview.heading.example': 'Ejemplo',
  'workbench.editors.spec.preview.heading.data': 'Datos',
  'workbench.editors.spec.preview.heading.asSent': 'Tal como se envía',
  'workbench.editors.spec.preview.heading.eachItem': 'Cada elemento',
  'workbench.editors.spec.preview.heading.queryString': 'Cadena de consulta',
  'workbench.editors.spec.preview.typedEach': 'cada {type}',
  'workbench.editors.spec.preview.heading.reply': 'Respuesta',
  'workbench.editors.spec.preview.note.everyServer': 'En todos los servidores del documento.',
  'workbench.editors.spec.preview.note.everyMessage':
    'No se indica ningún mensaje, así que se aplican todos los mensajes del canal.',
  'workbench.editors.spec.preview.note.madeFromSchema': 'Generado a partir del esquema.',
  'workbench.editors.spec.preview.note.sharedParameters':
    'Compartidos por todas las operaciones de la misma ruta o webhook.',
  'workbench.editors.spec.preview.note.definedByReference':
    'Definido por una referencia: edítelo en el componente referenciado.',
  'workbench.editors.spec.generate.button': 'Generar colección',
  'workbench.editors.spec.generate.collectionsButton': 'Colecciones',
  'workbench.editors.spec.generate.popoverTitle': 'Colecciones generadas',
  'workbench.editors.spec.generate.modalTitle': 'GENERAR COLECCIÓN',
  'workbench.editors.spec.generate.namePlaceholder': 'Nombre de la colección',
  'workbench.editors.spec.generate.nameRequired': 'La colección necesita un nombre',
  'workbench.editors.spec.generate.dirtyHint':
    'Los cambios sin guardar del editor no se incluyen — la generación usa el último documento guardado.',
  'workbench.editors.spec.generate.parseFailed': 'Esta especificación no se puede analizar',
  'workbench.editors.spec.generate.requestsCount': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} solicitud',
      many: '{count} solicitudes',
      other: '{count} solicitudes',
    }),
  'workbench.editors.spec.generate.foldersCount': ({ count }, locale) =>
    plural(locale, Number(count), { one: '{count} carpeta', many: '{count} carpetas', other: '{count} carpetas' }),
  'workbench.editors.spec.generate.variablesCount': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} variable de colección',
      many: '{count} variables de colección',
      other: '{count} variables de colección',
    }),
  'workbench.editors.spec.generate.action': 'Generar',
  'workbench.editors.spec.generate.success': 'Se generó «{name}» — {summary}',
  'workbench.editors.spec.generate.failed': 'No se pudo crear la colección.',
  'workbench.editors.spec.generate.linkFailed':
    'La colección se generó, pero no se pudo registrar su vínculo con la especificación — no aparecerá en esta ' +
    'lista.',
  'workbench.editors.spec.generate.field.name': 'Nombre',
  'workbench.editors.spec.generate.field.requestNames': 'Nombres de las solicitudes',
  'workbench.editors.spec.generate.field.requestNamesHelp':
    'El resumen; si una operación no tiene, su id y, después, su método y su ruta.',
  'workbench.editors.spec.generate.field.folders': 'Carpetas',
  'workbench.editors.spec.generate.field.foldersHelp':
    'Una carpeta por tag, una carpeta por cada paso de la ruta, o ninguna.',
  'workbench.editors.spec.generate.field.optionalParameters': 'Parámetros opcionales',
  'workbench.editors.spec.generate.field.optionalParametersHelp': 'Desactivados en cada solicitud, o activados.',
  'workbench.editors.spec.generate.field.deprecatedOperations': 'Operaciones obsoletas',
  'workbench.editors.spec.generate.field.deprecatedOperationsHelp': 'Incluidas y marcadas, u omitidas.',
  'workbench.editors.spec.generate.field.authorizationHelp': 'En la colección y heredada, o escrita en cada solicitud.',
  'workbench.editors.spec.generate.option.summary': 'Resumen',
  'workbench.editors.spec.generate.option.path': 'Ruta',
  'workbench.editors.spec.generate.option.paths': 'Paths',
  'workbench.editors.spec.generate.option.none': 'Ninguna',
  'workbench.editors.spec.generate.option.off': 'Desactivados',
  'workbench.editors.spec.generate.option.on': 'Activados',
  'workbench.editors.spec.generate.option.included': 'Incluidas',
  'workbench.editors.spec.generate.option.leftOut': 'Omitidas',
  'workbench.editors.spec.generate.option.inherited': 'Heredada',
  'workbench.editors.spec.generate.option.eachRequest': 'Cada solicitud',
  'workbench.editors.spec.generate.more': 'Más',
  'workbench.editors.spec.generate.treeCaption': 'Lo que obtienes',
  'workbench.editors.spec.generateProto.blurb':
    'Genera una colección a partir de esta especificación. Los métodos de servicio se convierten en solicitudes ' +
    'gRPC con sus mensajes de ejemplo prerrellenados, agrupadas en una carpeta por servicio. La colección ' +
    'permanece vinculada a esta especificación.',
  'workbench.editors.spec.generateProto.requestsCount': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} solicitud gRPC',
      many: '{count} solicitudes gRPC',
      other: '{count} solicitudes gRPC',
    }),
  'workbench.editors.spec.generateProto.empty':
    'El documento no declara métodos de servicio a partir de los cuales generar.',
  'workbench.editors.spec.generateProto.partial': 'Generación incompleta — {created} creadas, {failed} fallidas.',
  'workbench.editors.spec.generateWs.blurb':
    'Genera una colección a partir de esta especificación. Las operaciones se convierten en solicitudes ' +
    'WebSocket dirigidas al servidor ws/wss del documento, o en solicitudes MQTT dirigidas a su servidor mqtt, ' +
    'con un mensaje de ejemplo prerrellenado a partir del esquema del canal. La colección permanece vinculada a ' +
    'esta especificación.',
  'workbench.editors.spec.generateWs.requestsCount': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} solicitud WebSocket',
      many: '{count} solicitudes WebSocket',
      other: '{count} solicitudes WebSocket',
    }),
  'workbench.editors.spec.generateWs.mqttRequestsCount': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} solicitud MQTT',
      many: '{count} solicitudes MQTT',
      other: '{count} solicitudes MQTT',
    }),
  'workbench.editors.spec.generateWs.empty': 'El documento no declara operaciones a partir de las cuales generar.',
  'workbench.editors.spec.generateWs.noServer':
    'El documento no declara ningún servidor ws, wss o mqtt al que conectarse.',
  'workbench.editors.spec.generateWs.partial': 'Generación incompleta — {created} creadas, {failed} fallidas.',
  'workbench.editors.spec.generateWs.skippedUnknownChannel': ({ count, operations }, locale) =>
    `${plural(locale, Number(count), {
      one: '{count} operación omitida',
      many: '{count} operaciones omitidas',
      other: '{count} operaciones omitidas',
    })} (${operations}) — el documento no tiene ese canal.`,
  'workbench.editors.spec.generateGraphql.blurb':
    'Genera una colección a partir de este esquema. Los campos raíz de Query y Mutation se convierten en solicitudes ' +
    'GraphQL con su documento y variables de ejemplo prellenados, agrupadas en una carpeta por tipo raíz cuando ' +
    'existen ambos; los campos de suscripción se omiten. La colección permanece vinculada a esta especificación.',
  'workbench.editors.spec.generateGraphql.requestsCount': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} solicitud GraphQL',
      many: '{count} solicitudes GraphQL',
      other: '{count} solicitudes GraphQL',
    }),
  'workbench.editors.spec.generateGraphql.empty':
    'El esquema no declara campos de Query ni de Mutation a partir de los cuales generar.',
  'workbench.editors.spec.generateGraphql.partial': 'Generación incompleta — {created} creadas, {failed} fallidas.',
  'workbench.editors.spec.generateGraphql.urlPlaceholder': 'https://api.openheaders.com/graphql',
  'workbench.editors.spec.generateGraphql.urlHint':
    'Cada solicitud generada apunta a este endpoint; déjalo en blanco para completar la URL más tarde.',
  'workbench.editors.spec.generateGraphql.subscriptionsSkipped': ({ count, fields }, locale) =>
    `${plural(locale, Number(count), {
      one: '{count} campo de suscripción omitido',
      many: '{count} campos de suscripción omitidos',
      other: '{count} campos de suscripción omitidos',
    })} (${fields}) — las suscripciones no son compatibles.`,
  'workbench.editors.spec.generateGraphql.problem': 'Problema del esquema: {message}',
  'workbench.editors.spec.update.button': 'Actualizar',
  'workbench.editors.spec.update.protoUnavailable':
    'Actualizar desde una especificación Protobuf aún no está disponible — genera una colección nueva para ' +
    'recoger los cambios.',
  'workbench.editors.spec.update.graphqlUnavailable':
    'Actualizar desde un esquema GraphQL aún no está disponible — genera una colección nueva para recoger los cambios.',
  'workbench.editors.spec.update.inSyncBadge': 'Sincronizada con el documento guardado',
  'workbench.editors.spec.update.driftedBadge': 'La especificación cambió desde la última actualización',
  'workbench.editors.spec.update.modalTitle': 'ACTUALIZAR COLECCIÓN',
  'workbench.editors.spec.update.blurb':
    'Revisa las diferencias entre el documento guardado y «{name}» y aplica las actualizaciones seleccionadas. ' +
    'Las filas sin marcar quedan intactas.',
  'workbench.editors.spec.update.dirtyHint':
    'Los cambios sin guardar del editor no se incluyen — la actualización usa el último documento guardado.',
  'workbench.editors.spec.update.parseFailed': 'Esta especificación no se puede analizar',
  'workbench.editors.spec.update.inSync':
    'Sin diferencias a nivel de solicitud — aplicar marca la colección como sincronizada con el documento ' +
    'guardado.',
  'workbench.editors.spec.update.groupAdded': 'Añadidas ({count})',
  'workbench.editors.spec.update.groupChanged': 'Modificadas ({count})',
  'workbench.editors.spec.update.groupRemoved': 'Retiradas de la especificación ({count})',
  'workbench.editors.spec.update.removeHint': 'Las solicitudes sin marcar permanecen en la colección.',
  'workbench.editors.spec.update.groupCollection': 'Colección',
  'workbench.editors.spec.update.variablesRow': 'Variables de colección',
  'workbench.editors.spec.update.authRow': 'Autenticación de la colección',
  'workbench.editors.spec.update.field.name': 'nombre',
  'workbench.editors.spec.update.field.description': 'descripción',
  'workbench.editors.spec.update.field.url': 'URL',
  'workbench.editors.spec.update.field.headers': 'encabezados',
  'workbench.editors.spec.update.field.params': 'parámetros',
  'workbench.editors.spec.update.field.pathParams': 'parámetros de ruta',
  'workbench.editors.spec.update.field.auth': 'auth',
  'workbench.editors.spec.update.field.body': 'cuerpo',
  'workbench.editors.spec.update.action': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: 'Aplicar {count} actualización',
      many: 'Aplicar {count} actualizaciones',
      other: 'Aplicar {count} actualizaciones',
    }),
  'workbench.editors.spec.update.markInSync': 'Marcar como sincronizada',
  'workbench.editors.spec.update.hashNote':
    'Aplicar registra esta versión del documento en el vínculo de la colección, por lo que el vínculo se lee ' +
    'como sincronizado aunque algunas filas quedaran sin marcar.',
  'workbench.editors.spec.update.success': 'Se actualizó «{name}» — {count} aplicadas',
  'workbench.editors.spec.update.partial':
    '{applied} aplicadas, {failed} fallidas — la colección puede quedar actualizada solo parcialmente.',
  'workbench.editors.spec.update.failed': 'No se pudo actualizar la colección.',
} as const satisfies Catalog;
