/**
 * Shared component families — Russian. Mirrors
 * `catalogs/en/shared-components.ts` key for key; see that file for
 * the family map and the raw technical plane (`{{ns.*}}` references,
 * claim/algorithm names, key caps and glyphs, format examples). Mints:
 * переменная = variable; окружение = environment; коллекция =
 * collection; секрет = secret; генератор = generator; область = scope;
 * ссылка = reference; устаревший = stale; захват = capture; док =
 * dock; окно инструментов = tool window; оглавление = table of
 * contents; параметр = parameter; директива = directive; имитация /
 * имитировать = mock; внедрить = inject; отбросить = drop; заменить =
 * replace; переопределение = override (Live). JWT part names (Header /
 * Payload / Signature) and header field names ride raw — RFC
 * vocabulary; the hyphenated apposition carries them into prose
 * (JWT-редактор, JSON-значение, URL-параметры, CSP-директивы). The two
 * peer-execute notices quote the Backup and Sync › Your devices row
 * labels — the ru settings file quotes THESE values verbatim when it
 * lands («Разрешить браузерам этого устройства отправлять запросы»,
 * «Разрешить другим подключённым устройствам отправлять запросы»,
 * «Резервное копирование и синхронизация › Ваши устройства»).
 */

import { formatMessage, plural } from '../../runtime';
import type { Catalog } from '../../types';

export const sharedComponents = {
  // ── TemplateInput field chrome ─────────────────────────────────────
  'shared.templateInput.editValue': 'Изменить значение',
  'shared.templateInput.showValue': 'Показать значение',
  'shared.templateInput.hideValue': 'Скрыть значение',
  'shared.templateInput.clearValue': 'Очистить значение',
  'shared.templateInput.unresolvedDot': 'Содержит неразрешённую переменную',

  // ── Suggestion popover ─────────────────────────────────────────────
  'shared.templateInput.createNamed': 'Создать переменную «{name}»',
  'shared.templateInput.createNamedInScope': 'Создать переменную «{name}» в области {scope}',
  'shared.templateInput.noMatches': 'Нет совпадений',
  'shared.templateInput.footerNavigate': '↑↓ переход',
  'shared.templateInput.footerSelect': '↵ выбрать',
  'shared.templateInput.footerClose': 'esc закрыть',

  // ── Suggestion rows (previews + badges) ────────────────────────────
  'shared.templateInput.capturedAtRuntime': 'Захватывается во время выполнения',
  'shared.templateInput.totpPreview': 'TOTP, {digits} цифр · {period}s',
  'shared.templateInput.totpPreviewIssuer': 'TOTP, {digits} цифр · {period}s · {issuer}',
  'shared.templateInput.emptyValue': '(пусто)',
  'shared.templateInput.staleBadge': 'устарело',
  'shared.templateInput.needsRerunBadge': 'нужен повторный запуск',
  'shared.templateInput.disabledBadge': 'выключено',
  // Namespace-scaffold / reserved rows: core mints the English subtitle
  // for its own (locale-free) plane; the UI resolves these keys from the
  // row's kind + scope instead of rendering core's copy.
  'shared.templateInput.scaffold.vault': 'Добавить секрет',
  'shared.templateInput.scaffold.env': 'Добавить переменную окружения',
  'shared.templateInput.scaffold.collection': 'Добавить переменную коллекции',
  'shared.templateInput.scaffold.workspace': 'Добавить переменную рабочего пространства',
  'shared.templateInput.scaffold.dynamic': 'Встроенные генераторы — uuid, timestamp, …',
  'shared.templateInput.scaffold.call': 'Значения вызова — method, path, headers, …',
  'shared.templateInput.reservedFile': 'Ссылки на файлы появятся позже',

  // ── Variable hover / create popover ────────────────────────────────
  'shared.templateInput.enterValue': 'Введите значение',

  // ── Path parameter hover popover (the URL bar's `:name` token) ───
  'shared.templateInput.pathParam.blank': 'Нет значения — сегмент отправляется как написано',
  'shared.templateInput.pathParam.unresolved': 'Ссылка внутри не имеет значения — отправляется как написано',
  'shared.templateInput.pathParam.resolved': 'Заменяет сегмент :name при отправке',
  'shared.templateInput.foundIn': 'Найдено в:',
  'shared.templateInput.scopeFixedTooltip':
    'Область задана префиксом {prefix} — чтобы изменить её, отредактируйте ссылку.',
  'shared.templateInput.addToScope': 'Добавить в: {scope}',
  'shared.templateInput.addToPickScope': 'Добавить в: выберите область',
  'shared.templateInput.resolvedDefault': 'Разрешено: по умолчанию',
  'shared.templateInput.resolvedDefaultNoEnv': 'Разрешено: по умолчанию (нет активного окружения)',
  'shared.templateInput.noActiveEnvHint':
    'Окружение не выбрано — выберите его в переключателе окружений, чтобы добавить переменную окружения.',
  'shared.templateInput.noCollectionHint':
    'Нет активной коллекции — откройте коллекцию, чтобы добавить переменную коллекции.',

  // Resolved-scope labels (badge line in the hover popover).
  'shared.templateInput.scope.vault': 'Vault',
  'shared.templateInput.scope.vaultTotp': 'Vault · TOTP',
  'shared.templateInput.scope.environmentNamed': 'Окружение · {name}',
  'shared.templateInput.scope.collectionNamed': 'Коллекция · {name}',
  'shared.templateInput.scope.workspace': 'Рабочее пространство',
  'shared.templateInput.scope.stepNamed': 'Шаг · {capture}',
  'shared.templateInput.scope.fileNamed': 'Файл · {name}',
  'shared.templateInput.scope.dynamic': 'Динамическая',
  'shared.templateInput.scope.unresolved': 'Не разрешена',

  // Create-flow destination scopes ("Add to" picker).
  'shared.templateInput.createScope.environment': 'Окружение',
  'shared.templateInput.createScope.collection': 'Коллекция',
  'shared.templateInput.createScope.workspace': 'Рабочее пространство',
  'shared.templateInput.createScope.vault': 'Vault',
  'shared.templateInput.createScope.noActiveEnvHint': 'нет активного окружения',

  // Why a reference is unresolved.
  'shared.templateInput.unresolved.emptyReference': 'Пустая ссылка',
  'shared.templateInput.unresolved.unknownNamespace': 'Неизвестное пространство имён',
  'shared.templateInput.unresolved.dynamic':
    'Встроенного генератора с таким именем нет. Выберите его из списка подсказок {{dynamic.…}}.',
  'shared.templateInput.unresolved.step': 'Разрешается только во время выполнения цепочки рабочего процесса Live.',
  'shared.templateInput.unresolved.envNotSet': 'Не задана в окружении «{name}».',
  'shared.templateInput.unresolved.noActiveEnv': 'Активное окружение не выбрано.',
  'shared.templateInput.unresolved.notDefined': 'Не определена ни в одной области.',
  'shared.templateInput.live.filledBy': 'Заполняет:',
  'shared.templateInput.live.step': 'шаг {id}',
  'shared.templateInput.live.noVariable': 'Пока ни один рабочий процесс её не заполняет.',
  'shared.templateInput.live.notRun': 'Ещё не запускался.',
  'shared.templateInput.live.notRunInEnvironment': 'В окружении {name} ещё не запускался.',
  'shared.templateInput.live.notRunNoEnvironment': 'Без окружения ещё не запускался.',
  'shared.templateInput.live.running': 'Выполняется.',
  'shared.templateInput.live.failed': 'Последний запуск завершился сбоем.',
  'shared.templateInput.live.noValue': 'Последний запуск не нашёл значения для этого захвата.',
  'shared.templateInput.live.variableOff': 'Переменная выключена.',
  'shared.templateInput.live.workflowOff': 'Рабочий процесс выключен.',
  'shared.templateInput.live.workflowUnfinished': 'Рабочий процесс пока нельзя запустить.',
  'shared.templateInput.live.workflowMissing': 'Рабочего процесса, который её заполнял, больше нет.',
  'shared.templateInput.live.overridden': 'Переопределена вручную. Значение рабочего процесса не используется.',
  'shared.templateInput.live.override': 'Переопределить…',
  'shared.templateInput.live.clearOverride': 'Снять переопределение',
  'shared.templateInput.live.runAgain': 'Запустить снова',
  'shared.templateInput.call.filledByCall': 'Заполняется каждым вызовом, на который отвечает мок.',
  'shared.templateInput.call.noMember': 'Не называет ни одного значения вызова, поэтому остаётся как написано.',

  // Save dispatch results (update + create + toast surface).
  'shared.templateInput.save.pickScope': 'Выберите область в поле «Добавить в»',
  'shared.templateInput.save.totpInVaultEditor': 'Секреты TOTP редактируются в редакторе Vault',
  'shared.templateInput.save.vaultKindChanged': 'Тип записи Vault изменился в процессе работы',
  'shared.templateInput.save.notEditable': 'Недоступно для редактирования',
  'shared.templateInput.save.noActiveEnv': 'Нет активного окружения',
  'shared.templateInput.save.noCollection': 'Нет коллекции в контексте',
  'shared.templateInput.save.saved': 'Сохранено',
  'shared.templateInput.save.duplicateName': 'Переменная с таким именем уже существует в этой области.',
  'shared.templateInput.save.notFound': 'Переменная не найдена — возможно, она была удалена.',
  'shared.templateInput.save.failed': 'Не удалось сохранить',

  // ── Set-as-variable popover + selection context menu ───────────────
  'shared.templateInput.setAsVariable': 'Сделать переменной',
  'shared.templateInput.setAsNewVariable': 'Сделать новой переменной',
  'shared.templateInput.variableName': 'Имя переменной',
  'shared.templateInput.variableValue': 'Значение переменной',
  'shared.templateInput.valuePlaceholder': 'Значение',
  'shared.templateInput.menu.cut': 'Вырезать',
  'shared.templateInput.menu.paste': 'Вставить',

  // ── Value editors: shared chrome ───────────────────────────────────
  'shared.valueEditors.decoded': 'Декодировано',
  'shared.valueEditors.encodedPreview': 'Предпросмотр в закодированном виде',
  'shared.valueEditors.cannotEncode': 'Не удаётся закодировать — изменённое значение недопустимо для этого типа',
  'shared.valueEditors.encodedCopied': 'Закодированное значение скопировано в буфер обмена',
  'shared.valueEditors.copyFailed': 'Не удалось скопировать в буфер обмена',
  'shared.valueEditors.openAsDocument': 'Открыть как документ',
  'shared.valueEditors.decode': 'Декодировать',
  'shared.valueEditors.decodeChipView': 'Просмотреть декодированное — {title}',
  'shared.valueEditors.decodeChipEdit': 'Декодировать и изменить — {title}',
  'shared.valueEditors.editJwt': 'Изменить JWT',
  'shared.valueEditors.viewJwt': 'Просмотреть JWT',

  // ── Value editors: glance popover ──────────────────────────────────
  'shared.valueEditors.glance.title': 'Декодированное значение',
  'shared.valueEditors.glance.openTab': 'Открыть в новой вкладке',
  'shared.valueEditors.glance.openModal': 'Открыть в модальном окне',
  'shared.valueEditors.glance.moreClaims': 'ещё {count}',
  'shared.valueEditors.glance.signatureElided':
    'Подпись не показана — откройте документ или модальное окно, чтобы увидеть токен целиком.',

  // ── Value editors: pair grid ───────────────────────────────────────
  'shared.valueEditors.grid.name': 'Имя',
  'shared.valueEditors.grid.key': 'Ключ',
  'shared.valueEditors.grid.value': 'Значение',
  'shared.valueEditors.grid.flag': 'флаг',
  'shared.valueEditors.grid.ariaNamePairs': 'Пары имя/значение',
  'shared.valueEditors.grid.ariaKeyPairs': 'Пары ключ/значение',
  'shared.valueEditors.grid.ariaRowName': 'Имя в строке {row}',
  'shared.valueEditors.grid.ariaRowKey': 'Ключ в строке {row}',
  'shared.valueEditors.grid.ariaRowValue': 'Значение в строке {row}',
  'shared.valueEditors.grid.moveRowUp': 'Переместить строку {row} вверх',
  'shared.valueEditors.grid.moveRowDown': 'Переместить строку {row} вниз',
  'shared.valueEditors.grid.deleteRow': 'Удалить строку {row}',
  'shared.valueEditors.grid.addRow': 'Добавить строку',

  // ── Value editors: JWT modal ───────────────────────────────────────
  'shared.valueEditors.jwt.title': 'JWT-редактор',
  'shared.valueEditors.jwt.titleViewer': 'JWT',
  'shared.valueEditors.jwt.modified': 'Изменено',
  'shared.valueEditors.jwt.decodeErrorTitle': 'Не удалось декодировать токен',
  'shared.valueEditors.jwt.decoded': 'Декодировано',
  'shared.valueEditors.jwt.encoded': 'Закодировано',
  'shared.valueEditors.jwt.header': 'Header',
  'shared.valueEditors.jwt.payload': 'Payload',
  'shared.valueEditors.jwt.claims': 'Claims:',
  'shared.valueEditors.jwt.rawToken': 'Исходный токен',
  'shared.valueEditors.jwt.pasteOrEdit': 'Вставьте или отредактируйте исходный токен',
  'shared.valueEditors.jwt.notDecodable': 'Не является декодируемым JWT',
  'shared.valueEditors.jwt.structure': 'Структура:',
  'shared.valueEditors.jwt.resignWithSecret': 'Переподписать секретом',
  'shared.valueEditors.jwt.algFromHeader': '{algorithm} из части Header',
  'shared.valueEditors.jwt.signingSecret': 'Секрет для подписи',
  'shared.valueEditors.jwt.secretMemoryNote': 'Хранится только в памяти и удаляется при закрытии редактора.',
  'shared.valueEditors.jwt.tokenExpired': 'Срок действия токена истёк',
  'shared.valueEditors.jwt.tokenNotExpired': 'Срок действия токена не истёк',
  'shared.valueEditors.jwt.expiredOn': 'Истёк {date}',
  'shared.valueEditors.jwt.expiresOn': 'Истекает {date}',
  'shared.valueEditors.jwt.resigned': 'Токен переподписан алгоритмом {algorithm}',
  'shared.valueEditors.jwt.resignedDescription':
    'При сохранении записывается токен, подписанный вашим секретом — предпросмотр выше в точности совпадает с тем, ' +
    'что будет сохранено.',
  'shared.valueEditors.jwt.cannotResign': 'Этот алгоритм нельзя переподписать',
  'shared.valueEditors.jwt.cannotResignDescription':
    'Здесь можно переподписать только алгоритмы HMAC (HS256, HS384, HS512). Вместо этого сохраняется исходная ' +
    'часть Signature.',
  'shared.valueEditors.jwt.signError': 'Не удалось подписать токен',
  'shared.valueEditors.jwt.signatureInvalid': 'Часть Signature больше не действительна',
  'shared.valueEditors.jwt.signatureInvalidDescription':
    'Исходная часть Signature сохраняется как есть, поэтому серверы, проверяющие её, отклонят изменённый токен. ' +
    'Введите секрет для подписи, чтобы переподписать его.',
  'shared.valueEditors.jwt.copied': 'JWT скопирован в буфер обмена',

  // ── Value editors: detected-value titles ───────────────────────────
  'shared.valueEditors.valueTitle.jwt': 'Payload JWT',
  'shared.valueEditors.valueTitle.urlEncoded': 'URL-кодированное значение',
  'shared.valueEditors.valueTitle.base64': 'Значение Base64',
  'shared.valueEditors.valueTitle.hex': 'Hex-кодированное значение',
  'shared.valueEditors.valueTitle.timestamp': 'Метка времени Unix',
  'shared.valueEditors.valueTitle.json': 'JSON-значение',
  'shared.valueEditors.valueTitle.jsonString': 'Строка в кавычках',
  'shared.valueEditors.valueTitle.dataUri': 'Data URI',
  'shared.valueEditors.valueTitle.cookie': 'Значение Cookie',
  'shared.valueEditors.valueTitle.csp': 'Content Security Policy',
  'shared.valueEditors.valueTitle.httpDate': 'HTTP-дата',
  'shared.valueEditors.valueTitle.queryString': 'Строка запроса',
  'shared.valueEditors.valueTitle.cacheControl': 'Cache-Control',
  'shared.valueEditors.valueTitle.hsts': 'Strict-Transport-Security',
  'shared.valueEditors.valueTitle.contentDisposition': 'Content-Disposition',
  'shared.valueEditors.valueTitle.link': 'Заголовок Link',
  'shared.valueEditors.valueTitle.authParams': 'Параметры Authorization',
  'shared.valueEditors.valueTitle.acceptList': 'Список Accept',

  // ── Scope-colors registry (canonical scope labels — badges, rows) ──
  'shared.scopeColors.vault': 'Секрет Vault',
  'shared.scopeColors.environment': 'Переменная окружения',
  'shared.scopeColors.collection': 'Переменная коллекции',
  'shared.scopeColors.workspace': 'Переменная рабочего пространства',
  'shared.scopeColors.live': 'Переменная Live (из рабочего процесса)',
  'shared.scopeColors.step': 'Захват шага рабочего процесса',
  'shared.scopeColors.file': 'Ссылка на файл',
  'shared.scopeColors.dynamic': 'Динамический генератор',
  'shared.scopeColors.call': 'Значение вызова',

  // ── Value editors: in-field edit tooltips ──────────────────────────
  'shared.valueEditors.editTooltip.jwt': 'Изменить как JWT',
  'shared.valueEditors.editTooltip.urlEncoded': 'Изменить URL-кодированное значение',
  'shared.valueEditors.editTooltip.base64': 'Изменить значение Base64',
  'shared.valueEditors.editTooltip.hex': 'Изменить hex-кодированное значение',
  'shared.valueEditors.editTooltip.timestamp': 'Изменить метку времени',
  'shared.valueEditors.editTooltip.json': 'Изменить как JSON',
  'shared.valueEditors.editTooltip.jsonString': 'Изменить строку в кавычках',
  'shared.valueEditors.editTooltip.dataUri': 'Изменить содержимое data URI',
  'shared.valueEditors.editTooltip.cookie': 'Изменить пары cookie',
  'shared.valueEditors.editTooltip.csp': 'Изменить CSP-директивы',
  'shared.valueEditors.editTooltip.httpDate': 'Изменить HTTP-дату',
  'shared.valueEditors.editTooltip.queryString': 'Изменить пары запроса',
  'shared.valueEditors.editTooltip.cacheControl': 'Изменить директивы кеширования',
  'shared.valueEditors.editTooltip.hsts': 'Изменить директивы HSTS',
  'shared.valueEditors.editTooltip.contentDisposition': 'Изменить параметры disposition',
  'shared.valueEditors.editTooltip.link': 'Изменить ссылки',
  'shared.valueEditors.editTooltip.authParams': 'Изменить параметры авторизации',
  'shared.valueEditors.editTooltip.acceptList': 'Изменить список Accept',

  // ── Default entity names (multi-surface: sidebar create actions +
  //    save-modal prefilled collection create). 'User Templates' is NOT
  //    here — it identity-compares against the background seed and
  //    stays raw everywhere. ───────────────────────────────────────────
  'shared.defaults.newRulesCollection': 'Новая коллекция правил',
  'shared.defaults.newRequestsCollection': 'Новая коллекция запросов',
  'shared.defaults.newEnvironment': 'Новое окружение',
  'shared.defaults.newSpec': 'Новая спецификация',
  'shared.defaults.newMock': 'Новый мок',

  // ── Rule-type registry (multi-surface: workbench create menus +
  //    overviews + command palette + tool-window info, popup
  //    AddRulePalette). Labels and descriptions single-source every
  //    create/picker menu; type ids and code badges (HDR…) stay raw. ──
  'shared.ruleTypes.header.label': 'Изменить заголовки',
  'shared.ruleTypes.header.description': 'Добавить, переопределить или удалить HTTP-заголовки',
  'shared.ruleTypes.requestBody.label': 'Изменить тело API-запроса',
  'shared.ruleTypes.requestBody.description': 'Переопределить или преобразовать тело API-запроса (только fetch/XHR)',
  'shared.ruleTypes.response.label': 'Изменить API-ответ',
  'shared.ruleTypes.response.description':
    'Имитировать или изменить статус, тело и заголовки API-ответа (только fetch/XHR)',
  'shared.ruleTypes.queryParam.label': 'Изменить параметры запроса',
  'shared.ruleTypes.queryParam.description': 'Добавить, переопределить или удалить URL-параметры',
  'shared.ruleTypes.inject.label': 'Внедрить скрипт/стили',
  'shared.ruleTypes.inject.description': 'Внедрить JavaScript или CSS на страницы',
  'shared.ruleTypes.ws.label': 'Изменить сообщения WebSocket',
  'shared.ruleTypes.ws.description': 'Заменить, внедрить или отбросить фреймы WebSocket (только сокеты страницы)',
  'shared.ruleTypes.sse.label': 'Изменить Server-Sent Events',
  'shared.ruleTypes.sse.description': 'Заменить, внедрить или отбросить события SSE (только потоки страницы)',
  'shared.ruleTypes.block.label': 'Блокировать запросы',
  'shared.ruleTypes.block.description': 'Не давать запросам завершиться',
  'shared.ruleTypes.redirect.label': 'Перенаправлять запросы',
  'shared.ruleTypes.redirect.description': 'Перенаправлять на другой URL-адрес',
  'shared.ruleTypes.delay.label': 'Задерживать запросы',
  'shared.ruleTypes.delay.description': 'Добавить задержку к сетевым запросам (только fetch/XHR)',
  'shared.ruleTypes.auth.label': 'Отвечать на запрос аутентификации',
  'shared.ruleTypes.auth.description':
    'Передавать учётные данные в ответ на запрос аутентификации HTTP или прокси (требуется режим отладки)',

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
  'shared.ruleTemplates.blankRule': 'Пустое правило',

  'shared.ruleTemplates.folder.authentication': 'Аутентификация',
  'shared.ruleTemplates.folder.classics': 'Классика',
  'shared.ruleTemplates.folder.development': 'Разработка',
  'shared.ruleTemplates.folder.mocks': 'Выдуманные ответы',
  'shared.ruleTemplates.folder.errors': 'Ошибки',
  'shared.ruleTemplates.folder.realResponses': 'Настоящие ответы',

  'shared.ruleTemplates.liveBearer.name': 'Токен Bearer, который обновляет рабочий процесс',
  'shared.ruleTemplates.liveBearer.description':
    'Отправляет переменную Live accessToken как bearer-токен — создайте её, и пусть рабочий процесс поддерживает её актуальной.',
  'shared.ruleTemplates.apiAuth.name': 'API-ключ из vault',
  'shared.ruleTemplates.apiAuth.description':
    'Отправляет заголовок X-API-Key из vault — создайте секрет vault с именем API_KEY.',
  'shared.ruleTemplates.corsBypass.name': 'Разрешить вызовы между источниками (CORS)',
  'shared.ruleTemplates.corsBypass.description':
    'Добавляет заголовки ответа, которые позволяют странице с другого источника обращаться к этому хосту.',
  'shared.ruleTemplates.removeCsp.name': 'Удалить Content-Security-Policy',
  'shared.ruleTemplates.removeCsp.description':
    'Удаляет оба заголовка ответа Content-Security-Policy, чтобы внедрённый скрипт мог выполниться.',
  'shared.ruleTemplates.envHeader.name': 'Заголовок, который следует за окружением',
  'shared.ruleTemplates.envHeader.description':
    'Отправляет заголовок X-Tenant из активного окружения — создайте переменную окружения с именем TENANT.',
  'shared.ruleTemplates.noCache.name': 'Без кеша во время разработки',
  'shared.ruleTemplates.noCache.description':
    'Запрашивает свежую копию при каждом запросе и велит браузеру не хранить ни одной.',
  'shared.ruleTemplates.customUa.name': 'Мобильный User-Agent',
  'shared.ruleTemplates.customUa.description':
    'Отправляет User-Agent браузера телефона, чтобы сайт отдал мобильную страницу.',
  'shared.ruleTemplates.restBodyOverride.name': 'Заменить JSON-тело',
  'shared.ruleTemplates.restBodyOverride.description': 'Заменяет тело запроса фиксированной JSON-заметкой.',
  'shared.ruleTemplates.graphqlOverride.name': 'Закрепить переменные одной GraphQL-операции',
  'shared.ruleTemplates.graphqlOverride.description':
    'Заменяет тело операции CreateNote; остальные операции проходят без изменений.',
  'shared.ruleTemplates.bodyAddField.name': 'Добавить поле в каждый POST',
  'shared.ruleTemplates.bodyAddField.description':
    'Короткая функция, которая добавляет одно поле в JSON-тело каждого POST-запроса.',
  'shared.ruleTemplates.mock200.name': 'Имитировать конечную точку, которой ещё нет',
  'shared.ruleTemplates.mock200.description': 'Отвечает на /api/notes списком заметок; запрос не покидает браузер.',
  'shared.ruleTemplates.mockEmpty.name': 'Пустой список',
  'shared.ruleTemplates.mockEmpty.description':
    'Отвечает на /api/notes пустым списком, чтобы увидеть пустое состояние.',
  'shared.ruleTemplates.mockGraphql.name': 'Имитировать одну GraphQL-операцию',
  'shared.ruleTemplates.mockGraphql.description':
    'Отвечает на операцию ViewerNotes отсюда; остальные операции доходят до сервера.',
  'shared.ruleTemplates.mock401.name': 'Сеанс завершён (401)',
  'shared.ruleTemplates.mock401.description':
    'Отвечает на /api/notes кодом 401, чтобы увидеть, что делает страница, когда сеанс заканчивается.',
  'shared.ruleTemplates.mock429.name': 'Превышен лимит запросов (429)',
  'shared.ruleTemplates.mock429.description': 'Отвечает на /api/notes кодом 429 и заголовком Retry-After на 30 секунд.',
  'shared.ruleTemplates.mock500.name': 'Ошибка сервера по требованию',
  'shared.ruleTemplates.mock500.description': 'Отвечает на /api/notes кодом 500, чтобы увидеть экран ошибки.',
  'shared.ruleTemplates.mockDynamic.name': 'Изменить настоящий ответ',
  'shared.ruleTemplates.mockDynamic.description': 'Короткая функция, которая меняет одно поле настоящего JSON-ответа.',
  'shared.ruleTemplates.mockDynamicGraphql.name': 'GraphQL-ответ с ошибкой в одном поле',
  'shared.ruleTemplates.mockDynamicGraphql.description':
    'Короткая функция, которая сохраняет настоящие данные и добавляет одну запись в errors.',
  'shared.ruleTemplates.addDebug.name': 'Флаг отладки в API-вызовах',
  'shared.ruleTemplates.addDebug.description': 'Добавляет debug=true к каждому вызову под /api.',
  'shared.ruleTemplates.featureFlag.name': 'Включить флаг функции',
  'shared.ruleTemplates.featureFlag.description': 'Добавляет feature=new-editor к адресу каждой страницы сайта.',
  'shared.ruleTemplates.envRibbon.name': 'Лента окружения',
  'shared.ruleTemplates.envRibbon.description': 'Рисует вверху страницы цветную полосу с надписью STAGING.',
  'shared.ruleTemplates.seedFlags.name': 'Флаги функций до запуска приложения',
  'shared.ruleTemplates.seedFlags.description':
    'Записывает флаги в localStorage до того, как их прочитают скрипты страницы.',
  'shared.ruleTemplates.consoleLogger.name': 'Логировать каждый fetch',
  'shared.ruleTemplates.consoleLogger.description': 'Выводит в консоль каждый fetch-вызов страницы.',
  'shared.ruleTemplates.wsInjectOpen.name': 'Сообщение сервера при открытии сокета',
  'shared.ruleTemplates.wsInjectOpen.description':
    'При открытии сокета доставляет странице одно сообщение, как если бы его отправил сервер.',
  'shared.ruleTemplates.wsRewrite.name': 'Переписать совпавшее сообщение',
  'shared.ruleTemplates.wsRewrite.description':
    'Заменяет каждое входящее сообщение, которое содержит "change":"updated".',
  'shared.ruleTemplates.wsDrop.name': 'Отбросить совпавшие сообщения',
  'shared.ruleTemplates.wsDrop.description': 'Отбрасывает каждое входящее сообщение, которое содержит heartbeat.',
  'shared.ruleTemplates.sseInjectOpen.name': 'Событие при открытии потока',
  'shared.ruleTemplates.sseInjectOpen.description':
    'При открытии потока доставляет одно событие с именем notification.',
  'shared.ruleTemplates.sseRewrite.name': 'Заменить данные события',
  'shared.ruleTemplates.sseRewrite.description': 'Заменяет данные каждого события с именем update.',
  'shared.ruleTemplates.blockTrackers.name': 'Без аналитики во время тестов',
  'shared.ruleTemplates.blockTrackers.description':
    'Блокирует скрипты и вызовы к двум хостам аналитики, чтобы тестовые сеансы не попадали в статистику.',
  'shared.ruleTemplates.blockDependency.name': 'Отключить одну зависимость',
  'shared.ruleTemplates.blockDependency.description':
    'Блокирует скрипты с одного хоста, чтобы увидеть, как страница справляется без него.',
  'shared.ruleTemplates.redirectDomain.name': 'Рабочая страница, локальная сборка',
  'shared.ruleTemplates.redirectDomain.description':
    'Загружает файлы /assets сайта с сервера на localhost:5173 — браузер один раз спросит, прежде чем страница сможет обратиться к вашему компьютеру.',
  'shared.ruleTemplates.redirectEnv.name': 'API-вызовы на сервер окружения',
  'shared.ruleTemplates.redirectEnv.description':
    'Отправляет вызовы /api на сервер окружения — создайте переменную окружения с именем API_URL.',
  'shared.ruleTemplates.slowApi.name': 'Медленный API (2 с)',
  'shared.ruleTemplates.slowApi.description':
    'Добавляет две секунды к каждому вызову под /api, чтобы увидеть состояния загрузки.',
  'shared.ruleTemplates.authStaging.name': 'Вход на staging с данными из vault',
  'shared.ruleTemplates.authStaging.description':
    'Отвечает на запрос пароля в браузере на вкладке в режиме отладки — создайте STAGING_USER в окружении и STAGING_PW в vault.',

  // ── The sample request collection — API Requests' starting content.
  //    Identifiers (baseUrl, accessToken) stay as written in every locale.
  'shared.sampleCollection.name': 'Пример с заметками',
  'shared.sampleCollection.folder.http': 'Заметки по HTTP',
  'shared.sampleCollection.folder.graphql': 'Заметки по GraphQL',
  'shared.sampleCollection.signIn.name': 'Вход',
  'shared.sampleCollection.signIn.description':
    'Обменивает API-ключ из vault на токен. Рабочий процесс «{workflow}» отправляет этот запрос и заполняет переменную Live accessToken, которую отправляют остальные запросы. Мок, добавленный вместе с этой коллекцией, отвечает на её HTTP-запросы и на её первый запрос GraphQL, когда он запущен. Остальным запросам нужен свой сервер, указанный в baseUrl коллекции.',
  'shared.sampleCollection.listNotes.name': 'Список заметок',
  'shared.sampleCollection.readNote.name': 'Прочитать заметку',
  'shared.sampleCollection.createNote.name': 'Создать заметку',
  'shared.sampleCollection.viewerNotes.name': 'Вошедший пользователь и его заметки',
  'shared.sampleCollection.noteCreated.name': 'Заметка создана',
  'shared.sampleCollection.noteEvents.name': 'События заметок',
  'shared.sampleCollection.subscribe.name': 'Следить за тегом',
  'shared.sampleCollection.joinRoom.name': 'Войти в комнату',
  'shared.sampleCollection.noteTopics.name': 'События заметок по темам',
  'shared.sampleCollection.noteUpdated.name': 'Заметка изменена',
  'shared.sampleCollection.folder.workflow': 'Заметки в рабочем процессе',
  'shared.sampleCollection.createNoteStep.name': 'Создать заметку для повторного чтения',
  'shared.sampleCollection.readCreatedNote.name': 'Прочитать созданную заметку',
  'shared.sampleCollection.inWorkflow.description':
    'Читает то, что захватили предыдущие шаги, поэтому отправляется как шаг рабочего процесса, а не отдельно.',
  'shared.sampleCollection.example.name': 'Создать заметку, затем прочитать её',
  'shared.sampleCollection.workflow.name': 'Поддерживать токен актуальным',
  'shared.sampleCollection.mock.answer.token': 'Токен',
  'shared.sampleCollection.mock.answer.noApiKey': 'Нет API-ключа',
  'shared.sampleCollection.mock.answer.viewerNotes': 'Пользователь и его заметки',
  'shared.sampleCollection.mock.answer.otherOperation': 'Любая другая операция',
  'shared.sampleCollection.add': 'Добавить пример коллекции',
  'shared.sampleCollection.menu': 'Пример коллекции',
  'shared.sampleCollection.added':
    'Добавлено «{name}» со спецификацией Protobuf и моком — запустите мок перед отправкой.',
  'shared.sampleCollection.addedWithKey':
    'Добавлено «{name}» со спецификацией Protobuf, моком и примером API_KEY в vault — запустите мок перед отправкой.',
  'shared.sampleCollection.addedWithWorkflow':
    'Добавлено «{name}» со спецификацией Protobuf, моком, рабочим процессом «{workflow}» и переменной Live accessToken — запустите мок перед отправкой.',
  'shared.sampleCollection.addedWithWorkflowAndKey':
    'Добавлено «{name}» со спецификацией Protobuf, моком, рабочим процессом «{workflow}», переменной Live accessToken и примером API_KEY в vault — запустите мок перед отправкой.',
  'shared.sampleCollection.partial': '«{name}» добавлено с пропусками — создано: {created}, с ошибкой: {failed}.',
  'shared.sampleCollection.failed': 'Не удалось добавить пример коллекции.',

  // ── Dock-layout chrome (shared shell: workbench + devtools panel).
  //    Slot labels feed the Move-to submenu, drop-zone overlays, and
  //    the restore rows on both surfaces. ────────────────────────────
  'shared.dock.slot.leftTop': 'Слева сверху',
  'shared.dock.slot.leftBottom': 'Слева снизу',
  'shared.dock.slot.rightTop': 'Справа сверху',
  'shared.dock.slot.rightBottom': 'Справа снизу',
  'shared.dock.slot.bottomLeft': 'Снизу слева',
  'shared.dock.slot.bottomRight': 'Снизу справа',
  // Stacked (rows) bottom-split names for the same two slots.
  'shared.dock.slot.bottomTop': 'Снизу, верхняя часть',
  'shared.dock.slot.bottomBottom': 'Снизу, нижняя часть',
  'shared.dock.hide': 'Скрыть',
  'shared.dock.moveTo': 'Переместить в',
  'shared.dock.currentSlot': 'текущая позиция',
  'shared.dock.showToolWindowNames': 'Показывать названия окон инструментов',
  'shared.dock.hideThisDock': 'Скрыть этот док',
  'shared.dock.closeDock': 'Закрыть док',
  'shared.dock.panelOptions': 'Параметры панели',
  'shared.dock.hidePanel': 'Скрыть панель',

  // ── Docs panel chrome (shared reader: workbench + devtools panel).
  //    Registry titles/summaries resolve per-surface via the
  //    raw-or-key DocSection idiom; these are the reader's own
  //    labels. Key caps / chords (↑↓ ↵ esc ← →) stay raw. ─────────────
  'shared.docs.title': 'Документация',
  'shared.docs.back': 'Назад',
  'shared.docs.searchPlaceholder': 'Поиск по документации',
  'shared.docs.noAnswers': 'Ничего не совпадает с «{term}».',
  'shared.docs.insideAPage': 'Внутри страницы',
  'shared.docs.partIn': 'в «{page}»',
  'shared.docs.pageCount': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} страница',
      few: '{count} страницы',
      many: '{count} страниц',
      other: '{count} страницы',
    }),
  'shared.docs.newArea': 'новое',
  'shared.docs.previous': 'Назад',
  'shared.docs.next': 'Далее',
  'shared.docs.previousPage': 'Назад: {title}',
  'shared.docs.nextPage': 'Далее: {title}',

  // ── Docs section primitives (shared: workbench + devtools panel).
  //    Callout kind labels, the Example block's structural labels, the
  //    surface-context banner, and the in-section TOC header. The DNR
  //    engine tag, BrowserTag versions, and every SVG-internal label
  //    (incl. the surface-glyph <title>s) stay raw. ────────────────────
  'shared.docs.callout.note': 'Примечание',
  'shared.docs.callout.warning': 'Предупреждение',
  'shared.docs.callout.tip': 'Совет',
  'shared.docs.callout.limitation': 'Ограничение',
  'shared.docs.example.rule': 'Правило:',
  'shared.docs.example.before': 'До:',
  'shared.docs.example.after': 'После:',
  'shared.docs.example.appliesTo': 'Применяется к:',
  'shared.docs.example.wontApply': 'Не применяется к:',
  'shared.docs.example.suggestion': 'Рекомендация:',
  'shared.docs.onThisPage': 'На этой странице',
  'shared.docs.copyCode': 'Копировать код',
  'shared.docs.surfaces.header': 'Где это отображается',
  'shared.docs.surfaces.popup': 'Всплывающее окно',
  'shared.docs.surfaces.sidePanel': 'Боковая панель',
  'shared.docs.surfaces.workbench': 'Рабочая среда',
  'shared.docs.surfaces.devtools': 'DevTools',
  'shared.docs.engineScript': 'На основе скрипта',

  // ── Split-layout orientation (shared/split-layout) — overflow-menu
  //    entries for the two-pane split direction. ─────────────────────
  'shared.splitLayout.horizontal': 'Горизонтальная раскладка — рядом',
  'shared.splitLayout.vertical': 'Вертикальная раскладка — друг под другом',

  // Grouped-timeline row window — the per-group escape hatch when the
  // rows-per-group limit hides a group's older messages (gRPC + WS
  // message timelines share these).
  'shared.timelineGroup.showOlder': 'Показать ещё {count} (старые)',
  'shared.timelineGroup.showNewestOnly': 'Показать только новейшие {count}',
  // Compose-editor toolbar wrap toggle + the "Editor" dropdown.
  'shared.codeEditor.wrap': 'Перенос',
  'shared.codeEditor.find': 'Найти',
  'shared.codeEditor.replace': 'Заменить',
  'shared.codeEditor.format': 'Форматировать',
  'shared.codeEditor.formatUnavailableTitle': 'Для этого формата нет форматировщика',
  'shared.codeEditor.formatUnavailableHint':
    'Выберите структурированный формат, например JSON, и отформатируйте снова.',
  'shared.codeEditor.formatNotDetectedHint':
    'Сообщение не является JSON. Выберите структурированный формат, например JSON, чтобы отформатировать его.',
  'shared.codeEditor.formatError': 'Не удаётся отформатировать — ошибка разбора',
  'shared.editorMenu.label': 'Редактор',
  'shared.editorMenu.viewerLabel': 'Просмотр',
  'shared.editorMenu.tooltip': 'Параметры отображения',
  'shared.editorMenu.settings': 'Настройки',
  'shared.editorMenu.thisEditor': 'Этот редактор',
  'shared.editorMenu.thisViewer': 'Этот просмотр',
  'shared.editorMenu.allEditors': 'Все редакторы',
  'shared.editorMenu.lineNumbers': 'Номера строк',
  'shared.editorMenu.whitespace': 'Пробелы',
  'shared.editorMenu.lineEnds': 'Концы строк',
  'shared.editorMenu.stickyScroll': 'Закреплённая прокрутка',
  // Peer-execute refusal notice (the quoted phrases are the settings
  // rows' own labels, verbatim).
  'shared.peerExecute.localDisabled':
    'Отправка из браузеров этого устройства выключена в настольном приложении. Включите «Разрешить браузерам ' +
    'этого устройства отправлять запросы» в разделе «Резервное копирование и синхронизация › Ваши устройства».',
  'shared.peerExecute.remoteDisabled':
    'Отправка с других устройств выключена на подключённом хосте. Включите «Разрешить другим подключённым ' +
    'устройствам отправлять запросы» в его разделе «Резервное копирование и синхронизация › Ваши устройства» на ' +
    'той машине.',
  'shared.peerExecute.enableCta': 'Включить в настольном приложении',
  'shared.peerExecute.serverDisabled':
    'Выполнение запросов для подключённых устройств выключено на {place}. Администратор может включить его в разделе «Администрирование › Сервер».',
  'shared.peerExecute.openServerAdmin': 'Открыть администрирование',
  'shared.peerExecute.openPlace': 'Открыть {place}',

  // ── Desktop teaser ─────────────────────────────────────────────────
  // ── Execution place (the place button after Save) ───────────────────
  'shared.executionPlace.info': 'Где выполняется этот запрос',
  'shared.executionPlace.tip.localBrowser': 'Выполняется локально: в этом расширении браузера',
  'shared.executionPlace.tip.localDesktop': 'Выполняется локально: в настольном приложении',
  'shared.executionPlace.tip.remoteServer': 'Выполняется удалённо: {place}',
  'shared.executionPlace.tip.needsPlace': 'Здесь выполнить нельзя: нужно настольное приложение или сервер',
  'shared.executionPlace.tip.notForwarded': 'Пока недоступно: {place}',
  'shared.executionPlace.tip.unavailable': 'Здесь недоступно',
  'shared.executionPlace.tip.cannotRunOn': 'Пока нельзя выполнить: {place}',
  'shared.executionPlace.tip.serverOff': 'Не на сервере: выключено в настройках',
  'shared.executionPlace.role.here': 'это устройство',
  'shared.executionPlace.role.desktopApp': 'настольное приложение',
  'shared.executionPlace.role.server': 'сервер',
  'shared.executionPlace.reason.runsHere': 'Выполняется в этом приложении, на этом компьютере.',
  'shared.executionPlace.reason.runsHereBrowser': 'Выполняется в расширении, на этом компьютере.',
  'shared.executionPlace.reason.runsHerePageRealm':
    'Выполняется в расширении через сокет браузера, на этом компьютере.',
  'shared.executionPlace.reason.contextSend':
    'Отправлен подключённым бэкендом {place} и разрешён там. Целевой сервер видит адрес и сетевое расположение той машины.',
  'shared.executionPlace.reason.companionRequired':
    'Подключите настольное приложение, чтобы вызвать — составление и сохранение работают здесь.',
  'shared.executionPlace.reason.tcpScheme':
    'Адреса mqtt:// и mqtts:// открывают «сырой» сокет TCP, что браузеру недоступно. Откройте этот запрос в настольном приложении или перейдите на ws:// или wss://, чтобы подключиться здесь.',
  'shared.executionPlace.reason.sessionNotForwarded': 'Сеансы пока не перенаправляются: {place}.',
  'shared.executionPlace.reason.noRuntime': 'Запросы этого вида выполняются в настольном приложении или на сервере.',
  'shared.executionPlace.reason.delegatedDesktopApp':
    'Выполняется в настольном приложении. Этот браузер сначала заполняет запрос, затем передаёт его настольному приложению на этом компьютере, которое открывает соединение.',
  'shared.executionPlace.reason.delegatedServer':
    'Выполняется на {place}. Запрос сначала заполняется здесь, включая переменные и секреты, затем отправляется на {place}, где открывается соединение.',
  'shared.executionPlace.reason.delegatedServerSecrets': ({ place, count }, locale) =>
    formatMessage(
      plural(locale, Number(count), {
        one: 'Выполняется на {place}. Запрос сначала заполняется здесь, включая переменные и секреты — среди них {count} значение из менеджера секретов, — затем отправляется на {place}, где открывается соединение.',
        few: 'Выполняется на {place}. Запрос сначала заполняется здесь, включая переменные и секреты — среди них {count} значения из менеджеров секретов, — затем отправляется на {place}, где открывается соединение.',
        many: 'Выполняется на {place}. Запрос сначала заполняется здесь, включая переменные и секреты — среди них {count} значений из менеджеров секретов, — затем отправляется на {place}, где открывается соединение.',
        other:
          'Выполняется на {place}. Запрос сначала заполняется здесь, включая переменные и секреты — среди них {count} значения из менеджеров секретов, — затем отправляется на {place}, где открывается соединение.',
      }),
      { place },
    ),
  'shared.executionPlace.picker.title': 'Выполнять запрос на',
  'shared.executionPlace.roster.browser': 'Расширение браузера',
  'shared.executionPlace.roster.desktopApp': 'Настольное приложение',
  'shared.executionPlace.roster.server': 'Сервер',
  'shared.executionPlace.roster.reason.kindNotHere': 'Запросы этого вида нельзя выполнить в браузере',
  'shared.executionPlace.roster.reason.desktopNotRunning': 'Не запущено',
  'shared.executionPlace.roster.reason.desktopNotPaired': 'Не сопряжено',
  'shared.executionPlace.roster.reason.desktopNotInstalled': 'Не установлено',
  'shared.executionPlace.roster.reason.desktopConnecting': 'Подключение…',
  'shared.executionPlace.roster.reason.desktopUnavailable': 'Не подключено',
  'shared.executionPlace.roster.reason.desktopNoMocks': 'Обновите, чтобы запускать моки',
  'shared.executionPlace.roster.reason.noServer': 'Доступно в рабочем пространстве на сервере',
  'shared.executionPlace.roster.reason.serverNotConnected': 'Не подключён',
  'shared.executionPlace.roster.reason.notForwarded': 'Здесь пока недоступно',
  'shared.executionPlace.roster.reason.inExtension': 'Доступно в расширении браузера',
  'shared.executionPlace.roster.reason.inDesktopApp': 'Доступно в настольном приложении',
  'shared.executionPlace.roster.install': 'Установить',
  'shared.executionPlace.roster.openSync': 'Открыть «Резервное копирование и синхронизация»',
  'shared.executionPlace.roster.reset': 'Сбросить на «Автоматически»',
  'shared.executionPlace.roster.seeDocs': 'Открыть документацию',
  'shared.executionPlace.roster.reason.serverOff': 'Выключено в настройках',
  'shared.executionPlace.roster.openSettings': 'Открыть настройки',
  'shared.executionPlace.hint.cannotRunHere':
    'Этот запрос нельзя выполнить в браузере. Выполните его в настольном приложении или на сервере.',
  'shared.executionPlace.hint.choose': 'Выбрать место выполнения',
  'shared.executionPlace.hint.setTo': 'Этот запрос настроен на выполнение: {place}.',
  'shared.executionPlace.knob.cookieJar': 'хранилище cookie',
  'shared.executionPlace.knobsNotApplied': '{place} не применяет: {knobs}.',
  'shared.executionPlace.reason.serverOff': 'Выполнение запросов на сервере выключено в настройках этого устройства.',
  'shared.executionPlace.reason.preferenceUnavailable':
    'Для этого запроса задано место выполнения: {place}. Отсюда оно пока недоступно.',
  'shared.executionPlace.mock.picker.title': 'Запускать мок на',
  'shared.executionPlace.mock.tip.needsPlace': 'Здесь запустить нельзя: нужно настольное приложение',
  'shared.executionPlace.mock.reason.companionRequired':
    'Подключите настольное приложение, чтобы запустить этот мок — редактирование и сохранение работают здесь.',
  'shared.executionPlace.mock.reason.updateRequired':
    'Обновите настольное приложение, чтобы запустить этот мок — редактирование и сохранение работают здесь.',
  'shared.executionPlace.mock.reason.delegatedDesktopApp':
    'Выполняется в настольном приложении. Этот браузер передаёт ему мок и значения, которые тот называет, и настольное приложение на этом компьютере отвечает на вызовы.',
  'shared.executionPlace.mock.roster.reason.serverNoAddress': 'Нет адреса для моков',
  'shared.executionPlace.mock.reason.delegatedServer':
    'Выполняется на {place}. Этот браузер передаёт мок и значения, которые тот называет, включая секреты, и на вызовы отвечают там.',
  'shared.executionPlace.mock.reason.delegatedServerFromDesktopApp':
    'Выполняется на {place}. Настольное приложение передаёт мок и значения, которые тот называет, включая секреты, и на вызовы отвечают там.',
  'shared.executionPlace.mock.hint.setTo': 'Этот мок настроен на выполнение: {place}.',
  'shared.executionPlace.mock.reason.preferenceUnavailable':
    'Для этого мока задано место выполнения: {place}. Отсюда оно пока недоступно.',
  'shared.executionPlace.mock.roster.reason.kindNotHere': 'Мок нельзя запустить в браузере',
  'shared.executionPlace.mock.hint.cannotRunHere':
    'Мок нельзя запустить в браузере. Запустите его в настольном приложении.',
  'shared.executionPlace.workflow.picker.title': 'Выполнять рабочий процесс на',
  'shared.executionPlace.workflow.roster.reason.kindNotHere':
    'Один из шагов этого рабочего процесса нельзя выполнить в браузере',
  'shared.executionPlace.workflow.hint.cannotRunHere':
    'В этом рабочем процессе есть шаг, который нельзя выполнить в браузере. Выполните его в настольном приложении или на сервере.',
  'shared.executionPlace.workflow.hint.setTo': 'Этот рабочий процесс настроен на выполнение: {place}.',
  'shared.executionPlace.workflow.reason.preferenceUnavailable':
    'Для этого рабочего процесса задано место выполнения: {place}. Отсюда оно пока недоступно.',
  'shared.executionPlace.workflow.reason.delegatedDesktopApp':
    'Выполняется в настольном приложении. Этот браузер сначала заполняет каждый шаг, затем передаёт его настольному приложению на этом компьютере, которое открывает соединение.',
  'shared.executionPlace.workflow.reason.delegatedServer':
    'Выполняется на {place}. Каждый шаг сначала заполняется здесь, включая переменные и секреты, затем отправляется на {place}, где открывается соединение.',
  'shared.executionPlace.workflow.reason.delegatedServerSecrets': ({ place, count }, locale) =>
    formatMessage(
      plural(locale, Number(count), {
        one: 'Выполняется на {place}. Каждый шаг сначала заполняется здесь, включая переменные и секреты — среди них {count} значение из менеджера секретов, — затем отправляется на {place}, где открывается соединение.',
        few: 'Выполняется на {place}. Каждый шаг сначала заполняется здесь, включая переменные и секреты — среди них {count} значения из менеджеров секретов, — затем отправляется на {place}, где открывается соединение.',
        many: 'Выполняется на {place}. Каждый шаг сначала заполняется здесь, включая переменные и секреты — среди них {count} значений из менеджеров секретов, — затем отправляется на {place}, где открывается соединение.',
        other:
          'Выполняется на {place}. Каждый шаг сначала заполняется здесь, включая переменные и секреты — среди них {count} значения из менеджеров секретов, — затем отправляется на {place}, где открывается соединение.',
      }),
      { place },
    ),
  'shared.executionPlace.workflow.reason.tcpScheme':
    'Шаг «Прослушивание» этого рабочего процесса открывает «сырой» сокет TCP (mqtt:// или mqtts://), что браузеру недоступно. Подключите настольное приложение или сервер, чтобы выполнить его.',
  'shared.desktopTeaser.cta': 'Скачать настольное приложение',
  'shared.desktopTeaser.openApp': 'Открыть в настольном приложении',
  'shared.desktopTeaser.launchApp': 'Открыть настольное приложение',
  'shared.desktopTeaser.otherPlatforms': 'Другие платформы и каналы',
  'shared.desktopTeaser.badge': 'Настольное приложение',
  'shared.desktopTeaser.terminal.title': 'Встроенный терминал',
  'shared.desktopTeaser.terminal.body':
    'Откройте настоящий терминал прямо в рабочем пространстве — ваша собственная оболочка, запущенная локально ' +
    'рядом с правилами и запросами.',
  'shared.desktopTeaser.git.title': 'История Git',
  'shared.desktopTeaser.git.body':
    'Просматривайте хронологию коммитов рабочего пространства с подробностями по каждому коммиту и диффами файлов.',
  'shared.desktopTeaser.commit.title': 'Коммит',
  'shared.desktopTeaser.commit.body':
    'Просматривайте и коммитьте изменения рабочего пространства — дерево файлов с флажками, диффы по каждому ' +
    'файлу и поле для сообщения коммита.',
  'shared.desktopTeaser.proxy.title': 'Прокси для захвата',
  'shared.desktopTeaser.proxy.body':
    'Захватывайте живой HTTP(S)-трафик встроенным прокси и изучайте каждый запрос в момент его выполнения.',
  'shared.desktopTeaser.mcp.title': 'ИИ · MCP-сервер',
  'shared.desktopTeaser.mcp.body':
    'Подключайте ИИ-ассистентов к своим рабочим пространствам через встроенный MCP-сервер.',
  'shared.desktopTeaser.liveNetwork.title': 'Сеть Live',
  'shared.desktopTeaser.liveNetwork.body':
    'Наблюдайте за трафиком вкладки браузера в реальном времени в настольном приложении — поток идёт из ' +
    'расширения, DevTools не нужны.',
  'shared.desktopTeaser.secretManagers.title': 'Менеджеры секретов',
  'shared.desktopTeaser.secretManagers.body':
    'Храните учётные данные в менеджере секретов и ссылайтесь на них из Vault. Настольное приложение хранит подключения и разрешает их для этого браузера на этом компьютере.',
  'shared.desktopTeaser.activityMonitor.title': 'Монитор активности',
  'shared.desktopTeaser.activityMonitor.body':
    'Смотрите, что выполняет настольное приложение и во что обходится каждая часть — его процессы с их ЦП и памятью, в реальном времени.',
  'shared.desktopTeaser.serverAdmin.title': 'Администрирование',
  'shared.desktopTeaser.serverAdmin.body':
    'Управляйте пользователями, сопряжёнными устройствами и доступом к рабочим пространствам в консоли ' +
    'администратора, которая поставляется с настольным приложением.',
  'shared.desktopTeaser.license.title': 'Лицензия',
  'shared.desktopTeaser.license.body':
    'Сервер бесплатно допускает первых 6 человек, а лицензия добавляет места для команды побольше. Настольное приложение запускает собственный сервер и управляет его местами и лицензией.',

  // ── Settings rows ──────────────────────────────────────────────────
  'shared.settingsRows.enabled': 'Включено',
  'shared.settingsRows.disabled': 'Выключено',
  'shared.settingsRows.reset': 'Сбросить {label} к значению по умолчанию',
} as const satisfies Catalog;
