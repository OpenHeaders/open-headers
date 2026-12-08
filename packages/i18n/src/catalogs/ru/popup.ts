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
  'popup.home.devtoolsInBrowserFact': 'Правила и запросы — в DevTools браузера',
  'popup.home.inspect': 'Изучить эту вкладку',
  'popup.home.inspectUnavailable': 'Эту страницу нельзя изучить.',
  'popup.home.inspectAsk.body':
    'При включённом режиме отладки окно показывает также тела ответов и консоль, а браузер показывает этот баннер ' +
    'на каждой вкладке.',
  'popup.home.inspectAsk.turnOn': 'Включить и изучить',
  'popup.home.inspectAsk.without': 'Изучить без него',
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
  'popup.tour.migrateOr': 'или',
  'popup.tour.migrateButton': 'Перенести из другого инструмента',
  'popup.tour.lead': 'Две вещи, ради которых остаются.',
  'popup.tour.leadTime': 'Тридцать секунд на каждую.',
  'popup.tour.interceptorSays': 'Меняйте то, что браузер отправляет и получает.',
  'popup.tour.requestsSays': 'Создавайте и отправляйте собственные запросы.',
  'popup.tour.interceptorText':
    'Правила меняют то, что страница отправляет и получает. Панель DevTools показывает каждый запрос вкладки и отмечает те, что изменило правило.',
  'popup.tour.requestsText':
    'Создавайте и отправляйте собственные запросы, сохранённые в коллекциях. Рабочие процессы связывают их в шаги и запускают вручную или по расписанию.',
  'popup.tour.pageYouAreOn': 'страница, на которой вы находитесь',
  'popup.tour.ruleName': 'Добавить заголовок · Authorization',
  'popup.tour.ruleEffect': 'Каждый запрос этой страницы теперь несёт его',
  'popup.tour.panelLive': 'эта вкладка, онлайн',
  'popup.tour.everyHour': 'Каждый час',
  'popup.tour.stepLogin': 'Вход',
  'popup.tour.stepProfile': 'Получить профиль',
  'popup.tour.stepOrders': 'Проверить заказы',
  'popup.tour.tryRuleHere': 'Попробовать: новое правило для этого сайта',
  'popup.tour.tryRule': 'Попробовать: новое правило',
  'popup.tour.tryRequest': 'Попробовать: новый запрос',
  'popup.tour.workspaceTitle': 'Всё находится в рабочем пространстве',
  'popup.tour.workspaceText':
    'Отдельная вкладка, в которой есть всё. Эта кнопка открывает её — или переключает на неё, если она уже открыта.',
  'popup.tour.alsoThere': 'Там же',

  // ── DevTools feature bullets (Debug Network panel) ───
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
