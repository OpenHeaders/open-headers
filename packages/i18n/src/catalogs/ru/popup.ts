/**
 * Popup namespace — Russian. Mirrors `catalogs/en/popup.ts` key for
 * key; see that file for the namespace rules and English boundary.
 * Extends the ru register contract (`ru/shared.ts`). Mints: совпавший
 * запрос = matched request; срабатывание = fire ({count} срабатываний);
 * evidence chips перекрыт = shadowed (обнаружение перекрытий = shadow
 * detection) / подтверждён = confirmed / косвенный = fallback / тихий =
 * silent / совпал = matched — short masculine forms agreeing with
 * запрос; delivery chips: live raw / кеш / raw sw; доставка = delivery
 * (column); признак = evidence (column); экскурсия = tour guide; значок
 * = badge; арбитраж = arbitration; связанный домен = related domain;
 * Настольное = Desktop tag; пустое правило = blank rule; меню
 * переполнения = overflow menu; exclude chip prefix = Кроме; инициатор
 * = initiator (condition label); режим отладки = debug mode (carried);
 * живой трафик = live traffic (carried); боковая панель = side panel
 * (carried). Rule-type option labels translate (product vocabulary);
 * resource-type parity labels stay literal in the components. Chip
 * sandwiches keep a structural `—` after a label chip (the hint
 * fragments); the `[chip] tab` sandwiches restructure so the chip
 * reads as an apposition (вкладку [OH] / вкладка «Open Headers»).
 * Browser-menu mocks quote the browsers' own ru UI (Chrome Вид →
 * Разработчикам → Инструменты разработчика, Safari Настройки →
 * Дополнения → Показывать функции для веб-разработчиков); the
 * status-popover subsystem names (Sync, Rules, …) ride verbatim raw.
 * The desktop-watch tooltip quotes the settings row «Разрешить
 * настольному приложению видеть этот браузер» — the ru settings file
 * quotes THIS value verbatim when it lands.
 */

import { plural } from '../../runtime';
import type { Catalog } from '../../types';

export const popup = {
  // ── Header ─────────────────────────────────────────────────────────
  'popup.header.switchFailed': 'Не удалось переключить вид',
  'popup.header.switchToSidePanel': 'Переключиться на боковую панель (остаётся открытой при просмотре)',
  'popup.header.switchToPopup': 'Переключиться в режим всплывающего окна (по клику на панели инструментов)',
  'popup.header.rulesResumed': 'Выполнение правил возобновлено',
  'popup.header.rulesPaused': 'Выполнение правил приостановлено',
  'popup.header.resumeRules': 'Возобновить выполнение правил',
  'popup.header.pauseRules': 'Приостановить все правила (настройки отдельных правил сохраняются)',
  'popup.header.openSettings': 'Открыть настройки',
  'popup.header.notifications': 'Уведомления',
  'popup.header.openNotifications': 'Открыть уведомления',
  'popup.header.activeWorkspace': 'Активное рабочее пространство: {name}',

  // ── Shared status vocabulary ───────────────────────────────────────
  'popup.status.active': 'Активно',
  'popup.status.paused': 'Приостановлено',

  // ── Home ───────────────────────────────────────────────────────────
  'popup.home.openWorkspace': 'Открыть рабочее пространство',
  'popup.home.openWorkspaceHint': 'Переключает на его вкладку, если оно уже открыто',
  'popup.home.open': 'Открыть',
  'popup.home.noRules': 'Правил пока нет',
  'popup.home.rulesOnTab': ({ rules, applying }, locale) =>
    `${plural(locale, Number(rules), { one: '{count} правило', few: '{count} правила', many: '{count} правил', other: '{count} правил' })} · ${plural(locale, Number(applying), { one: '{count} действует для этой вкладки', few: '{count} действуют для этой вкладки', many: '{count} действуют для этой вкладки', other: '{count} действуют для этой вкладки' })}`,
  'popup.home.requestsFact': ({ requests, collections }, locale) =>
    `${plural(locale, Number(requests), { one: '{count} запрос', few: '{count} запроса', many: '{count} запросов', other: '{count} запросов' })} · ${plural(locale, Number(collections), { one: '{count} коллекция', few: '{count} коллекции', many: '{count} коллекций', other: '{count} коллекций' })}`,
  'popup.home.workflowsFact': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} рабочий процесс',
      few: '{count} рабочих процесса',
      many: '{count} рабочих процессов',
      other: '{count} рабочих процессов',
    }),
  'popup.home.noWorkflows': 'Рабочих процессов пока нет',
  'popup.home.devtoolsFact': 'Каждый запрос этой вкладки, в реальном времени',
  'popup.home.inspect': 'Изучить эту вкладку',
  'popup.home.inspectShort': 'Изучить',

  // ── Footer ─────────────────────────────────────────────────────────
  'popup.footer.tagline': 'Как и должно быть',
  'popup.footer.keyboardShortcuts': 'Сочетания клавиш',
  'popup.footer.systemStatus': 'Система',

  // ── Desktop watch privacy indicator ────────────────────────────────
  'popup.desktopWatch.label': 'Просмотр с компьютера',
  'popup.desktopWatch.tooltip':
    'Настольное приложение Open Headers сейчас наблюдает за этим браузером в своей панели «Трафик». Нажмите, чтобы открыть настройки — выключатель называется «Разрешить настольному приложению видеть этот браузер».',
  'popup.desktopWatch.aria': 'Настольное приложение наблюдает за этим браузером — открыть настройки',

  // ── Condition vocabulary (rule condition field labels) ─────────────
  'popup.conditions.short.urlFilter': 'URL',
  'popup.conditions.short.urlRegex': 'Regex',
  'popup.conditions.short.requestDomains': 'Домен',
  'popup.conditions.short.excludeRequestDomains': 'Кроме домена',
  'popup.conditions.short.initiatorDomains': 'Откуда',
  'popup.conditions.short.excludeInitiatorDomains': 'Кроме откуда',
  'popup.conditions.short.requestMethods': 'Метод',
  'popup.conditions.short.excludeRequestMethods': 'Кроме метода',
  'popup.conditions.short.resourceTypes': 'Ресурс',
  'popup.conditions.short.excludeResourceTypes': 'Кроме ресурса',
  'popup.conditions.short.domainType': 'Тип домена',
  'popup.conditions.short.responseHeader': 'Загол. ответа',
  'popup.conditions.short.excludeResponseHeader': 'Кроме загол. ответа',

  // ── Add Rule palette ───────────────────────────────────────────────
  'popup.palette.blankRule': 'Пустое правило',
  'popup.palette.searchPlaceholder': 'Поиск по типам правил и шаблонам…',
  'popup.palette.noMatches': 'Нет совпадений для «{query}»',

  // ── Keyboard shortcuts overlay + registry descriptions ─────────────
  'popup.shortcuts.title': 'Сочетания клавиш',
  'popup.shortcuts.press': 'для закрытия нажмите',
  'popup.shortcuts.or': 'или',
  'popup.shortcuts.toClose': '',
  'popup.shortcuts.groupNavigation': 'Навигация',
  'popup.shortcuts.groupActions': 'Действия',
  'popup.shortcuts.groupBrowser': 'Браузер',
  'popup.shortcuts.groupTour': 'Экскурсия',
  'popup.shortcuts.openExtension': 'Открыть расширение',
  'popup.shortcuts.customize': 'Настроить сочетание для расширения ↗',
  'popup.shortcuts.toggleDebugMode': 'Переключить режим отладки',
  'popup.shortcuts.addRule': 'Добавить новое правило',
  'popup.shortcuts.openWorkspace': 'Открыть рабочее пространство',
  'popup.shortcuts.openSettings': 'Открыть настройки',
  'popup.shortcuts.toggleSurface': 'Переключить всплывающее окно / боковую панель',
  'popup.shortcuts.toggleRulesPause': 'Приостановить / возобновить все правила',
  'popup.shortcuts.cycleTheme': 'Сменить тему',
  'popup.shortcuts.toggleCompactMode': 'Компактный режим',
  'popup.shortcuts.toggleShortcutsHelp': 'Эта панель',
  'popup.shortcuts.openTourGuide': 'Открыть экскурсию',

  // ── Onboarding tour ────────────────────────────────────────────────
  'popup.tour.stepIndicator': 'Шаг {current} из {total}',
  'popup.tour.previous': 'Назад',
  'popup.tour.next': 'Далее',
  'popup.tour.finish': 'Готово',
  'popup.tour.welcomeTitle': 'Добро пожаловать в Open Headers',
  'popup.tour.welcomeSubtitle': 'Перехватывайте и изменяйте HTTP-трафик в реальном времени.',
  'popup.tour.modify': 'Изменяйте',
  'popup.tour.modifyDesc': 'Заголовки, файлы cookie, токены авторизации, CORS, полезные нагрузки',
  'popup.tour.route': 'Направляйте',
  'popup.tour.routeDesc': 'Перенаправляйте запросы, блокируйте трекеры, переписывайте URL-адреса',
  'popup.tour.debug': 'Отлаживайте',
  'popup.tour.debugDesc': 'Изучайте живые запросы, внедряйте скрипты, переопределяйте ответы',
  'popup.tour.migrateSwitching': 'Переходите с',
  'popup.tour.migrateOr': 'или',
  'popup.tour.migrateButton': 'Перенести из другого инструмента',
  'popup.tour.workspaceTitle': 'Ваше рабочее пространство',
  'popup.tour.workspaceSubtitle': 'Полный редактор — открывается в отдельной вкладке.',
  'popup.tour.workspaceRequests': 'API-клиент',
  'popup.tour.workspaceRequestsHint': '— создавайте, отправляйте и сохраняйте API-запросы',
  'popup.tour.workspaceWorkflows': 'Рабочие процессы',
  'popup.tour.workspaceWorkflowsHint': '— объединяйте запросы в автоматические прогоны',
  'popup.tour.workspaceEnvs': 'Окружения и переменные',
  'popup.tour.workspaceEnvsHint': '— а также импорт, правила и командная синхронизация',
  'popup.tour.devtoolsTitle': 'Отладка сети в DevTools',
  'popup.tour.devtoolsTitleSafari': 'Отладка сети в веб-инспекторе',
  'popup.tour.findThePrefixSafari': 'Найдите вкладку',
  'popup.tour.findTheSuffixSafari': 'в веб-инспекторе:',
  'popup.tour.findThePrefix': 'Найдите вкладку',
  'popup.tour.findTheSuffix': 'в DevTools:',
  'popup.tour.devtoolsHint': 'Нажимайте эту кнопку в любой момент, чтобы увидеть инструкцию.',
  'popup.tour.shortcutsTitle': 'Все сочетания клавиш',
  'popup.tour.shortcutsSubtitle': 'Всплывающим окном можно полностью управлять с клавиатуры.',
  'popup.tour.pressLabel': 'Нажмите',
  'popup.tour.shortcutsHint': 'в любой момент, чтобы увидеть все сочетания',
  'popup.tour.debugModeTitle': 'Режим отладки',
  'popup.tour.debugModeSubtitle': 'Полный контроль над живым трафиком браузера.',
  'popup.tour.debugModeReqRes': 'Запросы и ответы',
  'popup.tour.debugModeReqResHint': '— переписывайте заголовки, тела и коды статуса на лету',
  'popup.tour.debugModeStreams': 'WebSocket и SSE',
  'popup.tour.debugModeStreamsHint': '— изучайте и редактируйте потоковые сообщения',
  'popup.tour.debugModeScripts': 'Скрипты и хранилище',
  'popup.tour.debugModeScriptsHint': '— внедряйте скрипты, изучайте файлы cookie и хранилище',
  'popup.tour.statusTitle': 'Состояние системы',
  'popup.tour.statusSubtitle':
    'Нажмите на точку, чтобы увидеть состояние подсистем: Sync, Rules, Requests, Permissions, Secrets и Live.',
  'popup.tour.statusGreen': 'Зелёный',
  'popup.tour.statusGreenDesc': '— всё в порядке',
  'popup.tour.statusYellow': 'Жёлтый',
  'popup.tour.statusYellowDesc': '— одна из подсистем сообщает о предупреждении',
  'popup.tour.statusRed': 'Красный',
  'popup.tour.statusRedDesc': '— одна из подсистем отказала',
  'popup.tour.growTitle': 'Помогите нам расти',
  'popup.tour.growSubtitle': 'Помогите нам расти и находить новых разработчиков.',
  'popup.tour.starGithub': 'Поставьте нам звезду на GitHub',
  'popup.tour.recommend': 'Порекомендуйте нас друзьям и коллегам',
  'popup.tour.growHint': 'Всё это всегда доступно под колокольчиком.',

  // ── DevTools feature bullets (tour step 4 + Debug Network panel) ───
  'popup.devtools.featureModify': 'Изменение заголовков, запросов и ответов',
  'popup.devtools.featureTabs': 'Многовкладочные панели метаданных запроса',
  'popup.devtools.featureSearch': 'Расширенный поиск и фильтрация',
  'popup.devtools.featureDock': 'Перетаскиваемые боковые панели',
  'popup.devtools.addOverride': '+ Добавить/Переопределить',

  // ── Debug Network panel ────────────────────────────────────────────
  'popup.debug.title': 'Отладка сети',
  'popup.debug.step1': 'Откройте DevTools браузера',
  'popup.debug.step1Safari': 'Откройте веб-инспектор',
  'popup.debug.notSafari': 'Не на начальной странице и не в пустой вкладке (расширения там заблокированы).',
  'popup.debug.menuGlyphAriaSafari': 'Откройте меню Разработка → Показать веб-инспектор',
  'popup.debug.tabGlyphAriaSafari':
    'Веб-инспектор закреплён с выбранной вкладкой Open Headers — боковые панели, список сети и разделённые многовкладочные панели',
  'popup.debug.menuGlyphDevelop': 'Разработка',
  'popup.debug.menuGlyphShowWebInspector': 'Показать веб-инспектор',
  'popup.devtools.featureModifySafari': 'Изменение заголовков запроса',
  'popup.debug.step1a': 'На обычной странице, например',
  'popup.debug.notPrefix': 'Не на',
  'popup.debug.notSuffix': 'и не в новой вкладке (расширения там заблокированы).',
  'popup.debug.onPlatform': 'в {platform}',
  'popup.debug.menuHintSafari':
    'Сначала включите меню «Разработка» — Safari → Настройки → Дополнения → «Показывать функции для веб-разработчиков».',
  'popup.debug.clickThePrefix': 'Нажмите вкладку',
  'popup.debug.clickTheSuffix': '',
  'popup.debug.overflowPrefix': 'Последняя вкладка — может прятаться за кнопкой',
  'popup.debug.overflowSuffix': 'в меню переполнения.',
  'popup.debug.step3': 'Прокачайте свою отладку',
  'popup.debug.menuGlyphAria': 'Откройте меню Вид → Разработчикам → Инструменты разработчика',
  'popup.debug.tabGlyphAria':
    'DevTools закреплены с выбранной вкладкой Open Headers — боковые панели, список сети и разделённые многовкладочные панели',
  // Menu-glyph mock labels — the browser's own menu rows, which the
  // browser localizes, so the mock localizes with them.
  'popup.debug.menuGlyphDeveloper': 'Разработчикам',
  'popup.debug.menuGlyphDeveloperTools': 'Инструменты разработчика',
} as const satisfies Catalog;
