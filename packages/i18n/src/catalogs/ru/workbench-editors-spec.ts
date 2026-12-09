/**
 * Workbench editors — the API spec editor — Russian. Mirrors
 * `catalogs/en/workbench-editors-spec.ts` key for key. Outline group
 * labels mirror the document's own keywords (`paths:`, `components:`,
 * `schemas:`, AsyncAPI `channels:`/`operations:`, proto `package` /
 * `import` / `service` / `message` / `enum`) and ride raw; `Files` is
 * app grouping and translates (Файлы). The AsyncAPI Send/Receive
 * badges mirror the document's `action` enum and stay raw — a
 * different referent from the Send button mint Отправить. `ROOT` badge
 * raw; `baseUrl` verbatim as a bare variable name (never compounded).
 * Field chips translate per the de/es parity lock (имя / описание /
 * заголовки / параметры / тело) with `auth` riding raw as the code-ish
 * field id. спецификация = spec; коллекция = collection; Обзор = the
 * Overview pane title (the outline). MINTS: streaming modes унарный /
 * серверная потоковая передача / клиентская потоковая передача /
 * двунаправленная потоковая передача — editors-grpc ru reuses; файл
 * Root = Root file (Root raw); синхронизировано = in sync;
 * расхождение = the drift / differences.
 */

import { plural } from '../../runtime';
import type { Catalog } from '../../types';

export const workbenchEditorsSpec = {
  // ── Spec editor (API specification documents) ─────────────────────
  'workbench.editors.spec.notFound': 'Спецификация не найдена.',
  'workbench.editors.spec.deletedElsewhere': 'Эта спецификация была удалена в другом сеансе.',
  'workbench.editors.spec.saveFailed': 'Не удалось сохранить спецификацию.',
  'workbench.editors.spec.toolbar.goToSymbol': 'К символу',
  'workbench.editors.spec.convert.refused': 'Не удалось преобразовать текст: {reason}',
  'workbench.editors.spec.convert.confirmTitle': 'Преобразовать в JSON?',
  'workbench.editors.spec.convert.confirmBody': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: 'В этом YAML {count} комментарий. JSON не может содержать комментарии, поэтому он не сохранится. Отмена вернёт YAML.',
      few: 'В этом YAML {count} комментария. JSON не может содержать комментарии, поэтому они не сохранятся. Отмена вернёт YAML.',
      many: 'В этом YAML {count} комментариев. JSON не может содержать комментарии, поэтому они не сохранятся. Отмена вернёт YAML.',
      other:
        'В этом YAML {count} комментариев. JSON не может содержать комментарии, поэтому они не сохранятся. Отмена вернёт YAML.',
    }),
  'workbench.editors.spec.convert.confirmOk': 'Преобразовать',
  'workbench.editors.spec.nameKept': 'Файл сохраняет имя {name}: в этой спецификации уже есть файл с именем {taken}.',
  'workbench.editors.spec.outline.renameHoldsYaml':
    'Этот файл содержит YAML, поэтому его имя не может оканчиваться на .json.',
  'workbench.editors.spec.outline.renameHoldsJson': 'Этот файл содержит JSON, поэтому его имя оканчивается на .json.',
  'workbench.editors.spec.validation.clean': 'Проблем не найдено',
  'workbench.editors.spec.validation.errors': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} ошибка',
      few: '{count} ошибки',
      many: '{count} ошибок',
      other: '{count} ошибок',
    }),
  'workbench.editors.spec.validation.warnings': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} предупреждение',
      few: '{count} предупреждения',
      many: '{count} предупреждений',
      other: '{count} предупреждений',
    }),
  'workbench.editors.spec.validation.hints': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} подсказка',
      few: '{count} подсказки',
      many: '{count} подсказок',
      other: '{count} подсказок',
    }),
  'workbench.editors.spec.problems.line': 'Строка {line}',
  'workbench.editors.spec.rules.builtIn': 'Правила {format}, встроенные',
  'workbench.editors.spec.rules.fromRulesFile': 'Правила {format}, из файла правил',
  'workbench.editors.spec.rules.rulesFileNotUsed': 'Правила {format}, встроенные: файл правил не использован',
  'workbench.editors.spec.rules.leftOut': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: 'ещё {count} замечание не показано',
      few: 'ещё {count} замечания не показаны',
      many: 'ещё {count} замечаний не показано',
      other: 'ещё {count} замечаний не показано',
    }),
  'workbench.editors.spec.rules.elsewhere': 'Правила {format} выполняются в Chrome и Edge',
  'workbench.editors.spec.rules.gaveUp': 'Правила не завершились на этом тексте',
  'workbench.editors.spec.rules.failed': 'Не удалось выполнить правила: {reason}',
  'workbench.editors.spec.rules.checking': 'Проверка правил…',
  'workbench.editors.spec.rules.again': 'Повторить',
  'workbench.editors.spec.lint.button': 'Lint',
  'workbench.editors.spec.lint.tab.here': 'В этом редакторе',
  'workbench.editors.spec.lint.tab.command': 'Команда',
  'workbench.editors.spec.lint.tab.ci': 'CI',
  'workbench.editors.spec.lint.showCommand': 'Показать команду',
  'workbench.editors.spec.lint.ci.provider': 'Провайдер',
  'workbench.editors.spec.lint.command.run': 'Выполнить в терминале',
  'workbench.editors.spec.lint.command.noFolder': 'У этого рабочего пространства нет папки на диске.',
  'workbench.editors.spec.lint.command.installBody':
    'Эту строку выполняет инструмент командной строки oh, который ещё не установлен на этой машине. Выполните это в любом терминале, чтобы установить его, затем снова нажмите «Выполнить в терминале»:',
  'workbench.editors.spec.lint.notCheckedHere':
    'Правила {format} не проверяли этот текст здесь; это делает команда {command}.',
  'workbench.editors.spec.lint.formatHasNoRules':
    'У этого формата нет правил: проверяется только, разбирается ли текст.',
  'workbench.editors.spec.lint.command.how':
    'Запустите из корня папки рабочего пространства, чтобы проверить сохранённый файл.',
  'workbench.editors.spec.lint.command.pathHeld':
    'В пути этой спецификации есть символы, которые оболочка читает по-своему: введите его вместо {placeholder}.',
  'workbench.editors.spec.rulesFile.empty': 'В этом рабочем пространстве нет файла правил.',
  'workbench.editors.spec.rulesFile.start': 'Начать файл правил',
  'workbench.editors.spec.rulesFile.reads': 'Файл правил корректен',
  'workbench.editors.spec.rulesFile.elsewhere': 'Файл правил проверяется в Chrome и Edge',
  'workbench.editors.spec.rulesFile.tooLong': 'Файл правил слишком длинный для сохранения: не более {max} символов.',
  'workbench.editors.spec.rulesFile.saveFailed': 'Не удалось сохранить файл правил.',
  'workbench.editors.spec.rulesFile.refusal.tooLarge': 'Текст больше, чем допускается для файла правил',
  'workbench.editors.spec.rulesFile.refusal.unreadable': 'Текст не читается ни как YAML, ни как JSON',
  'workbench.editors.spec.rulesFile.refusal.notARulesFile':
    'Это не файл правил: в нём нет ни ключа rules, ни ключа extends',
  'workbench.editors.spec.rulesFile.refusal.unknownKey': 'Ключ «{name}» не может находиться здесь в файле правил',
  'workbench.editors.spec.rulesFile.refusal.unknownSet': 'Набор «{name}» не является встроенным',
  'workbench.editors.spec.rulesFile.refusal.unknownSetUnnamed': 'Это не имя встроенного набора',
  'workbench.editors.spec.rulesFile.refusal.ruleName': 'Имя «{name}» не подходит для правила',
  'workbench.editors.spec.rulesFile.refusal.unknownRule':
    'Ни один набор, который расширяет этот файл, не содержит правила с именем «{name}»',
  'workbench.editors.spec.rulesFile.refusal.unknownFunction': 'Функция «{name}» не входит в функции правил',
  'workbench.editors.spec.rulesFile.refusal.unknownFunctionUnnamed': 'Это правило не называет функцию',
  'workbench.editors.spec.rulesFile.refusal.evaluatedText': 'Файл правил не может содержать метку {mark} в тексте',
  'workbench.editors.spec.rulesFile.refusal.fieldAsPath':
    'Здесь ключ field задаёт имя, а не путь, начинающийся с символа $',
  'workbench.editors.spec.rulesFile.refusal.given.other': 'Такой путь given нельзя записать в файле правил',
  'workbench.editors.spec.rulesFile.refusal.given.noRoot': 'Путь given начинается с корня документа, символа $',
  'workbench.editors.spec.rulesFile.refusal.given.tooLong': 'Этот путь given длиннее допустимого',
  'workbench.editors.spec.rulesFile.refusal.given.unknownStep':
    'В этом пути given есть шаг, который нельзя записать в файле правил',
  'workbench.editors.spec.rulesFile.refusal.given.openName':
    'Имя в кавычках в этом пути given не закрыто либо содержит обратную косую черту или перевод строки',
  'workbench.editors.spec.rulesFile.refusal.given.unclosed':
    'Фильтр в этом пути given не закрыт, либо после конца пути идёт текст',
  'workbench.editors.spec.rulesFile.refusal.given.call':
    'Фильтр в этом пути given что-то вызывает, а в файле правил это запрещено',
  'workbench.editors.spec.rulesFile.refusal.given.computedMember':
    'Фильтр в этом пути given обращается к элементу не по имени и не по индексу',
  'workbench.editors.spec.rulesFile.refusal.given.refusedName':
    'Этот путь given использует имя, недопустимое в файле правил',
  'workbench.editors.spec.rulesFile.refusal.given.unknownWord':
    'Фильтр в этом пути given содержит слово или знак, неизвестный файлу правил',
  'workbench.editors.spec.rulesFile.refusal.given.tooDeep': 'Фильтры в этом пути given вложены слишком глубоко',
  'workbench.editors.spec.rulesFile.refusal.engine': 'Движок правил отклонил этот файл',
  'workbench.editors.spec.rulesFile.refusal.unnamed': 'Файл правил не может этого содержать',
  'workbench.editors.spec.outline.rootBadge': 'ROOT',
  'workbench.editors.spec.outline.makeRoot': 'Пометить как файл Root',
  'workbench.editors.spec.outline.groups.servers': 'Servers',
  'workbench.editors.spec.outline.groups.tags': 'Tags',
  'workbench.editors.spec.outline.groups.paths': 'Paths',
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
  'workbench.editors.spec.outline.groups.types': 'Types',
  'workbench.editors.spec.outline.groups.interfaces': 'Interfaces',
  'workbench.editors.spec.outline.groups.unions': 'Unions',
  'workbench.editors.spec.outline.groups.inputs': 'Inputs',
  'workbench.editors.spec.outline.groups.scalars': 'Scalars',
  'workbench.editors.spec.outline.groups.directives': 'Directives',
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
  'workbench.editors.spec.outline.groups.files': 'Файлы',
  'workbench.editors.spec.outline.streaming.unary': 'Унарный',
  'workbench.editors.spec.outline.streaming.server': 'Серверная потоковая передача',
  'workbench.editors.spec.outline.streaming.client': 'Клиентская потоковая передача',
  'workbench.editors.spec.outline.streaming.bidi': 'Двунаправленная потоковая передача',
  'workbench.editors.spec.outline.action.send': 'Send',
  'workbench.editors.spec.outline.action.receive': 'Receive',
  'workbench.editors.spec.outline.add.server': 'Добавить сервер',
  'workbench.editors.spec.outline.add.tag': 'Добавить тег',
  'workbench.editors.spec.outline.add.path': 'Добавить путь',
  'workbench.editors.spec.outline.add.operation': 'Добавить операцию',
  'workbench.editors.spec.outline.add.schema': 'Добавить схему',
  'workbench.editors.spec.outline.add.securityScheme': 'Добавить схему безопасности',
  'workbench.editors.spec.outline.add.securityRequirement': 'Добавить требование безопасности',
  'workbench.editors.spec.outline.add.channel': 'Добавить канал',
  'workbench.editors.spec.outline.add.message': 'Добавить сообщение',
  'workbench.editors.spec.outline.add.field': 'Добавить поле',
  'workbench.editors.spec.outline.add.type': 'Добавить тип',
  'workbench.editors.spec.outline.add.interface': 'Добавить интерфейс',
  'workbench.editors.spec.outline.add.union': 'Добавить объединение',
  'workbench.editors.spec.outline.add.enum': 'Добавить перечисление',
  'workbench.editors.spec.outline.add.input': 'Добавить входной тип',
  'workbench.editors.spec.outline.add.scalar': 'Добавить скаляр',
  'workbench.editors.spec.outline.add.directive': 'Добавить директиву',
  'workbench.editors.spec.outline.add.service': 'Добавить сервис',
  'workbench.editors.spec.outline.add.rpc': 'Добавить rpc',
  'workbench.editors.spec.outline.add.serverVariable': 'Добавить переменную сервера',
  'workbench.editors.spec.outline.add.reply': 'Добавить ответ',
  'workbench.editors.spec.outline.add.replyAddress': 'Добавить адрес ответа',
  'workbench.editors.spec.outline.add.parameter': 'Добавить параметр',
  'workbench.editors.spec.outline.add.correlationId': 'Добавить идентификатор корреляции',
  'workbench.editors.spec.outline.add.operationTrait': 'Добавить трейт операции',
  'workbench.editors.spec.outline.add.messageTrait': 'Добавить трейт сообщения',
  'workbench.editors.spec.outline.add.externalDocs': 'Добавить внешнюю документацию',
  'workbench.editors.spec.outline.add.serverBinding': 'Добавить привязку сервера',
  'workbench.editors.spec.outline.add.channelBinding': 'Добавить привязку канала',
  'workbench.editors.spec.outline.add.operationBinding': 'Добавить привязку операции',
  'workbench.editors.spec.outline.add.messageBinding': 'Добавить привязку сообщения',
  'workbench.editors.spec.face.code': 'Код',
  'workbench.editors.spec.face.visual': 'Визуально',
  'workbench.editors.spec.visual.none': '«Визуально» читает документ AsyncAPI 3.',
  'workbench.editors.spec.visual.unread': '«Визуально» не может прочитать этот документ.',
  'workbench.editors.spec.visual.behind':
    'Этот текст не разбирается. Страница — по последнему тексту, который разобрался.',
  'workbench.editors.spec.visual.add': 'Добавить',
  'workbench.editors.spec.visual.showInCode': 'Показать в коде',
  'workbench.editors.spec.visual.rename': 'Переименовать',
  'workbench.editors.spec.visual.delete': 'Удалить',
  'workbench.editors.spec.visual.deleteTitle': 'Удалить {name}?',
  'workbench.editors.spec.visual.deleteUsedBy': 'Ссылки на эту часть в {names} останутся как написаны.',
  'workbench.editors.spec.visual.removeMember': 'Удалить {value}',
  'workbench.editors.spec.visual.more.kinds': 'Другие виды',
  'workbench.editors.spec.visual.more.kindsNote': 'нет в этом тексте',
  'workbench.editors.spec.visual.more.fields': 'Другие поля',
  'workbench.editors.spec.visual.more.fieldsNote': 'Что эта часть ещё может сказать и пока не говорит.',
  'workbench.editors.spec.visual.lack.servers': 'Где доступно приложение: хост и его протокол.',
  'workbench.editors.spec.visual.lack.tags': 'Имя, которое объединяет операции.',
  'workbench.editors.spec.visual.lack.paths': 'Адрес, на который идут вызовы, и операции, которые он принимает.',
  'workbench.editors.spec.visual.lack.security': 'Схемы, которые должен нести каждый вызов.',
  'workbench.editors.spec.visual.lack.channels': 'Адрес, по которому идут сообщения.',
  'workbench.editors.spec.visual.lack.operations': 'Что приложение отправляет или получает в канале.',
  'workbench.editors.spec.visual.lack.components.schemas':
    'Форма данных, на которую ссылаются полезные нагрузки и заголовки.',
  'workbench.editors.spec.visual.lack.components.messages':
    'Сообщение, написанное один раз, для каналов, которые его несут.',
  'workbench.editors.spec.visual.lack.components.securitySchemes': 'Как клиент доказывает серверу, кто он.',
  'workbench.editors.spec.visual.lack.components.servers': 'Сервер, написанный один раз и используемый по ссылке.',
  'workbench.editors.spec.visual.lack.components.serverVariables':
    'Часть хоста, которая меняется, с её допустимыми значениями.',
  'workbench.editors.spec.visual.lack.components.channels': 'Канал, написанный один раз и используемый по ссылке.',
  'workbench.editors.spec.visual.lack.components.operations': 'Операция, написанная один раз и используемая по ссылке.',
  'workbench.editors.spec.visual.lack.components.replies': 'Куда возвращается ответ и с какими сообщениями.',
  'workbench.editors.spec.visual.lack.components.replyAddresses': 'Где в сообщении читается адрес его ответа.',
  'workbench.editors.spec.visual.lack.components.parameters': 'Часть адреса канала, которая меняется.',
  'workbench.editors.spec.visual.lack.components.correlationIds':
    'Где в сообщении читается идентификатор, связывающий ответ с его вопросом.',
  'workbench.editors.spec.visual.lack.components.operationTraits': 'Поля, общие для нескольких операций.',
  'workbench.editors.spec.visual.lack.components.messageTraits': 'Поля, общие для нескольких сообщений.',
  'workbench.editors.spec.visual.lack.components.tags': 'Тег с описанием, используемый по имени.',
  'workbench.editors.spec.visual.lack.components.externalDocs': 'Ссылка на документацию вне документа.',
  'workbench.editors.spec.visual.lack.components.serverBindings': 'Что сервер задаёт для своего протокола.',
  'workbench.editors.spec.visual.lack.components.channelBindings': 'Что канал задаёт для своего протокола.',
  'workbench.editors.spec.visual.lack.components.operationBindings': 'Что операция задаёт для своего протокола.',
  'workbench.editors.spec.visual.lack.components.messageBindings': 'Что сообщение задаёт для своего протокола.',
  'workbench.editors.spec.preview.empty': 'Откройте спецификацию, чтобы прочитать здесь часть под курсором.',
  'workbench.editors.spec.preview.unread': 'Этот текст не разбирается, поэтому читать нечего.',
  'workbench.editors.spec.preview.button': 'Просмотр',
  'workbench.editors.spec.preview.behind':
    'Этот текст не разбирается. Карточка — по последнему тексту, который разобрался.',
  'workbench.editors.spec.preview.external': 'Ссылка на другой файл приводится как написана; она не читается.',
  'workbench.editors.spec.preview.required': 'Обязательно',
  'workbench.editors.spec.preview.fact.termsOfService': 'Условия использования',
  'workbench.editors.spec.preview.fact.contact': 'Контакт',
  'workbench.editors.spec.preview.fact.license': 'Лицензия',
  'workbench.editors.spec.preview.fact.externalDocs': 'Документация',
  'workbench.editors.spec.preview.fact.id': 'ID',
  'workbench.editors.spec.preview.fact.defaultContentType': 'Тип содержимого',
  'workbench.editors.spec.preview.fact.contentType': 'Тип содержимого',
  'workbench.editors.spec.preview.fact.tags': 'Tags',
  'workbench.editors.spec.preview.fact.title': 'Заголовок',
  'workbench.editors.spec.preview.fact.summary': 'Краткое описание',
  'workbench.editors.spec.preview.fact.host': 'Хост',
  'workbench.editors.spec.preview.fact.pathname': 'Путь',
  'workbench.editors.spec.preview.fact.protocol': 'Протокол',
  'workbench.editors.spec.preview.fact.protocolVersion': 'Версия протокола',
  'workbench.editors.spec.preview.fact.address': 'Адрес',
  'workbench.editors.spec.preview.fact.action': 'Действие',
  'workbench.editors.spec.preview.fact.channel': 'Channel',
  'workbench.editors.spec.preview.fact.messages': 'Messages',
  'workbench.editors.spec.preview.fact.name': 'Имя',
  'workbench.editors.spec.preview.fact.location': 'Расположение',
  'workbench.editors.spec.preview.fact.type': 'Тип',
  'workbench.editors.spec.preview.fact.scheme': 'Схема',
  'workbench.editors.spec.preview.fact.bearerFormat': 'Формат Bearer',
  'workbench.editors.spec.preview.fact.openIdConnectUrl': 'URL OpenID Connect',
  'workbench.editors.spec.preview.fact.url': 'URL',
  'workbench.editors.spec.preview.fact.correlationId': 'ID корреляции',
  'workbench.editors.spec.preview.fact.scopes': 'Области доступа',
  'workbench.editors.spec.preview.fact.format': 'Формат',
  'workbench.editors.spec.preview.fact.const': 'Константа',
  'workbench.editors.spec.preview.fact.default': 'По умолчанию',
  'workbench.editors.spec.preview.fact.enum': 'Допустимые значения',
  'workbench.editors.spec.preview.fact.minimum': 'Минимум',
  'workbench.editors.spec.preview.fact.maximum': 'Максимум',
  'workbench.editors.spec.preview.fact.minLength': 'Мин. длина',
  'workbench.editors.spec.preview.fact.maxLength': 'Макс. длина',
  'workbench.editors.spec.preview.fact.pattern': 'Шаблон',
  'workbench.editors.spec.preview.fact.examples': 'Примеры',
  'workbench.editors.spec.preview.fact.deprecated': 'Устарело',
  'workbench.editors.spec.preview.fact.items': 'Элементы',
  'workbench.editors.spec.preview.heading.cookies': 'Cookies',
  'workbench.editors.spec.preview.heading.responses': 'Ответы',
  'workbench.editors.spec.preview.heading.variables': 'Переменные',
  'workbench.editors.spec.preview.heading.usedBy': 'Используется в',
  'workbench.editors.spec.preview.usedByNone': 'На это ничто не ссылается.',
  'workbench.editors.spec.preview.heading.payload': 'Полезная нагрузка',
  'workbench.editors.spec.preview.heading.example': 'Пример',
  'workbench.editors.spec.preview.heading.reply': 'Ответ',
  'workbench.editors.spec.preview.note.everyServer': 'На каждом сервере документа.',
  'workbench.editors.spec.preview.note.everyMessage':
    'Сообщения не перечислены, поэтому применяется каждое сообщение канала.',
  'workbench.editors.spec.preview.note.madeFromSchema': 'Составлен по схеме.',
  'workbench.editors.spec.preview.note.sharedParameters': 'Общие для всех операций того же пути или вебхука.',
  'workbench.editors.spec.generate.button': 'Сгенерировать коллекцию',
  'workbench.editors.spec.generate.collectionsButton': 'Коллекции',
  'workbench.editors.spec.generate.popoverTitle': 'Сгенерированные коллекции',
  'workbench.editors.spec.generate.modalTitle': 'ГЕНЕРАЦИЯ КОЛЛЕКЦИИ',
  'workbench.editors.spec.generate.namePlaceholder': 'Имя коллекции',
  'workbench.editors.spec.generate.nameRequired': 'Коллекции нужно имя',
  'workbench.editors.spec.generate.dirtyHint':
    'Несохранённые правки редактора не учитываются — генерация использует последний сохранённый документ.',
  'workbench.editors.spec.generate.parseFailed': 'Эта спецификация не разбирается',
  'workbench.editors.spec.generate.requestsCount': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} запрос',
      few: '{count} запроса',
      many: '{count} запросов',
      other: '{count} запросов',
    }),
  'workbench.editors.spec.generate.foldersCount': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} папка',
      few: '{count} папки',
      many: '{count} папок',
      other: '{count} папок',
    }),
  'workbench.editors.spec.generate.variablesCount': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} переменная коллекции',
      few: '{count} переменные коллекции',
      many: '{count} переменных коллекции',
      other: '{count} переменных коллекции',
    }),
  'workbench.editors.spec.generate.action': 'Сгенерировать',
  'workbench.editors.spec.generate.success': 'Сгенерировано «{name}» — {summary}',
  'workbench.editors.spec.generate.failed': 'Не удалось создать коллекцию.',
  'workbench.editors.spec.generate.linkFailed':
    'Коллекция сгенерирована, но записать её привязку к спецификации не удалось — в этом списке она не появится.',
  'workbench.editors.spec.generate.field.name': 'Имя',
  'workbench.editors.spec.generate.field.requestNames': 'Имена запросов',
  'workbench.editors.spec.generate.field.requestNamesHelp':
    'Краткое описание; если у операции его нет — её идентификатор, затем метод и путь.',
  'workbench.editors.spec.generate.field.folders': 'Папки',
  'workbench.editors.spec.generate.field.foldersHelp': 'Папка на каждый тег, папка на каждый шаг пути или без папок.',
  'workbench.editors.spec.generate.field.optionalParameters': 'Необязательные параметры',
  'workbench.editors.spec.generate.field.optionalParametersHelp': 'Выключены в каждом запросе или включены.',
  'workbench.editors.spec.generate.field.deprecatedOperations': 'Устаревшие операции',
  'workbench.editors.spec.generate.field.deprecatedOperationsHelp': 'Включены и помечены или пропущены.',
  'workbench.editors.spec.generate.field.authorizationHelp':
    'На коллекции и наследуется или записана в каждом запросе.',
  'workbench.editors.spec.generate.option.summary': 'Краткое описание',
  'workbench.editors.spec.generate.option.path': 'Путь',
  'workbench.editors.spec.generate.option.none': 'Нет',
  'workbench.editors.spec.generate.option.off': 'Выкл.',
  'workbench.editors.spec.generate.option.on': 'Вкл.',
  'workbench.editors.spec.generate.option.included': 'Включены',
  'workbench.editors.spec.generate.option.leftOut': 'Пропущены',
  'workbench.editors.spec.generate.option.inherited': 'Наследуется',
  'workbench.editors.spec.generate.option.eachRequest': 'В каждом запросе',
  'workbench.editors.spec.generate.more': 'Ещё',
  'workbench.editors.spec.generate.treeCaption': 'Что получится',
  'workbench.editors.spec.generateProto.blurb':
    'Сгенерировать коллекцию из этой спецификации. Методы сервисов становятся запросами gRPC с заранее заполненными примерами сообщений, сгруппированными по папке на каждый сервис. Коллекция остаётся привязанной к этой спецификации.',
  'workbench.editors.spec.generateProto.requestsCount': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} запрос gRPC',
      few: '{count} запроса gRPC',
      many: '{count} запросов gRPC',
      other: '{count} запросов gRPC',
    }),
  'workbench.editors.spec.generateProto.empty':
    'Документ не объявляет методов сервисов, из которых можно генерировать.',
  'workbench.editors.spec.generateProto.partial':
    'Сгенерировано с пропусками — создано: {created}, с ошибкой: {failed}.',
  'workbench.editors.spec.generateWs.blurb':
    'Сгенерировать коллекцию из этой спецификации. Операции становятся запросами WebSocket к серверу ws/wss документа или запросами MQTT к его серверу mqtt, с примером сообщения, заранее заполненным из схемы канала. Коллекция остаётся привязанной к этой спецификации.',
  'workbench.editors.spec.generateWs.requestsCount': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} запрос WebSocket',
      few: '{count} запроса WebSocket',
      many: '{count} запросов WebSocket',
      other: '{count} запросов WebSocket',
    }),
  'workbench.editors.spec.generateWs.mqttRequestsCount': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} запрос MQTT',
      few: '{count} запроса MQTT',
      many: '{count} запросов MQTT',
      other: '{count} запросов MQTT',
    }),
  'workbench.editors.spec.generateWs.empty': 'Документ не объявляет операций, из которых можно генерировать.',
  'workbench.editors.spec.generateWs.noServer':
    'Документ не объявляет сервера ws, wss или mqtt, к которому можно подключиться.',
  'workbench.editors.spec.generateWs.partial': 'Сгенерировано с пропусками — создано: {created}, с ошибкой: {failed}.',
  'workbench.editors.spec.generateWs.skippedUnknownChannel': ({ count, operations }, locale) =>
    `${plural(locale, Number(count), {
      one: 'Не включена {count} операция',
      few: 'Не включены {count} операции',
      many: 'Не включено {count} операций',
      other: 'Не включено {count} операций',
    })} (${operations}) — в документе нет такого канала.`,
  'workbench.editors.spec.generateGraphql.blurb':
    'Сгенерировать коллекцию из этой схемы. Корневые поля Query и Mutation становятся запросами GraphQL с заранее заполненными документом и примерами переменных, сгруппированными по папке на каждый корневой тип, если есть оба; поля подписок не включаются. Коллекция остаётся привязанной к этой спецификации.',
  'workbench.editors.spec.generateGraphql.requestsCount': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} запрос GraphQL',
      few: '{count} запроса GraphQL',
      many: '{count} запросов GraphQL',
      other: '{count} запросов GraphQL',
    }),
  'workbench.editors.spec.generateGraphql.empty':
    'Схема не объявляет полей Query или Mutation, из которых можно генерировать.',
  'workbench.editors.spec.generateGraphql.partial':
    'Сгенерировано с пропусками — создано: {created}, с ошибкой: {failed}.',
  'workbench.editors.spec.generateGraphql.urlPlaceholder': 'https://api.openheaders.com/graphql',
  'workbench.editors.spec.generateGraphql.urlHint':
    'Каждый сгенерированный запрос нацелен на эту конечную точку; оставьте пустым, чтобы заполнить URL-адрес позже.',
  'workbench.editors.spec.generateGraphql.subscriptionsSkipped': ({ count, fields }, locale) =>
    `${plural(locale, Number(count), {
      one: 'Не включено {count} поле подписки',
      few: 'Не включены {count} поля подписки',
      many: 'Не включено {count} полей подписки',
      other: 'Не включено {count} полей подписки',
    })} (${fields}) — подписки не поддерживаются.`,
  'workbench.editors.spec.generateGraphql.problem': 'Проблема со схемой: {message}',
  'workbench.editors.spec.update.button': 'Обновить',
  'workbench.editors.spec.update.protoUnavailable':
    'Обновление из спецификации Protobuf пока недоступно — сгенерируйте новую коллекцию, чтобы подхватить изменения.',
  'workbench.editors.spec.update.graphqlUnavailable':
    'Обновление из схемы GraphQL пока недоступно — сгенерируйте новую коллекцию, чтобы подхватить изменения.',
  'workbench.editors.spec.update.inSyncBadge': 'Синхронизировано с сохранённым документом',
  'workbench.editors.spec.update.driftedBadge': 'Спецификация изменилась с последнего обновления',
  'workbench.editors.spec.update.modalTitle': 'ОБНОВЛЕНИЕ КОЛЛЕКЦИИ',
  'workbench.editors.spec.update.blurb':
    'Просмотрите расхождения между сохранённым документом и «{name}», затем примените выбранные обновления. Неотмеченные строки остаются нетронутыми.',
  'workbench.editors.spec.update.dirtyHint':
    'Несохранённые правки редактора не учитываются — обновление использует последний сохранённый документ.',
  'workbench.editors.spec.update.parseFailed': 'Эта спецификация не разбирается',
  'workbench.editors.spec.update.inSync':
    'Расхождений на уровне запросов нет — применение пометит коллекцию как синхронизированную с сохранённым документом.',
  'workbench.editors.spec.update.groupAdded': 'Добавлено ({count})',
  'workbench.editors.spec.update.groupChanged': 'Изменено ({count})',
  'workbench.editors.spec.update.groupRemoved': 'Удалено из спецификации ({count})',
  'workbench.editors.spec.update.removeHint': 'Неотмеченные запросы остаются в коллекции.',
  'workbench.editors.spec.update.groupCollection': 'Коллекция',
  'workbench.editors.spec.update.variablesRow': 'Переменные коллекции',
  'workbench.editors.spec.update.authRow': 'Авторизация коллекции',
  'workbench.editors.spec.update.field.name': 'имя',
  'workbench.editors.spec.update.field.description': 'описание',
  'workbench.editors.spec.update.field.url': 'URL',
  'workbench.editors.spec.update.field.headers': 'заголовки',
  'workbench.editors.spec.update.field.params': 'параметры',
  'workbench.editors.spec.update.field.pathParams': 'параметры пути',
  'workbench.editors.spec.update.field.auth': 'auth',
  'workbench.editors.spec.update.field.body': 'тело',
  'workbench.editors.spec.update.action': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: 'Применить {count} обновление',
      few: 'Применить {count} обновления',
      many: 'Применить {count} обновлений',
      other: 'Применить {count} обновлений',
    }),
  'workbench.editors.spec.update.markInSync': 'Пометить как синхронизированную',
  'workbench.editors.spec.update.hashNote':
    'Применение записывает эту версию документа в привязку коллекции, так что привязка читается как синхронизированная, даже если строки остались неотмеченными.',
  'workbench.editors.spec.update.success': 'Обновлено «{name}» — применено: {count}',
  'workbench.editors.spec.update.partial':
    'Применено: {applied}, с ошибкой: {failed} — коллекция может быть обновлена частично.',
  'workbench.editors.spec.update.failed': 'Не удалось обновить коллекцию.',
} as const satisfies Catalog;
