/**
 * Onboarding namespace — Russian. Mirrors `catalogs/en/onboarding.ts` key for
 * key; see that file for the namespace rules and what stays literal.
 * Addresses the reader as the ru catalog does (вы); tool names, Send,
 * Enabled and the workflow's verbs are quoted from their own namespaces.
 */

import type { Catalog } from '../../types';

export const onboarding = {
  // ── Page ───────────────────────────────────────────────────────────
  'onboarding.title': 'Начало работы с Open Headers',
  'onboarding.next': 'Далее',
  'onboarding.stepCount': 'Шаг {current} из {total}',

  // ── Rail ───────────────────────────────────────────────────────────
  'onboarding.rail.heading': 'Начало работы',
  'onboarding.rail.lead': 'Четыре коротких шага. Можно остановиться на любом.',
  'onboarding.rail.pin': 'Закрепите на панели инструментов',
  'onboarding.rail.allow': 'Разрешите на сайтах',
  'onboarding.rail.workspace': 'Рабочее пространство',
  'onboarding.rail.skip': 'Сразу в рабочее пространство',
  'onboarding.rail.migrateAsk': 'Переходите с Postman, Insomnia или Bruno?',

  // ── Step 1: pin ────────────────────────────────────────────────────
  'onboarding.pin.title': 'Open Headers в одном клике',
  'onboarding.pin.text':
    'Кнопка на панели инструментов открывает рабочее пространство и показывает, что работает на странице, где вы находитесь.',
  'onboarding.pin.step1': 'Откройте меню «Расширения» — значок пазла рядом с адресной строкой.',
  'onboarding.pin.step2': 'Нажмите на булавку рядом с Open Headers.',
  'onboarding.pin.pinned': 'Закреплено на панели инструментов',
  'onboarding.pin.notPinned': 'Пока не закреплено',
  'onboarding.pin.menuTitle': 'Расширения',
  'onboarding.pin.menuManage': 'Управление расширениями',
  'onboarding.pin.edge.menuManage': 'Управление расширениями',
  'onboarding.pin.firefox.step2': 'Нажмите на три точки рядом с Open Headers.',
  'onboarding.pin.firefox.step3': 'Выберите «Закрепить на панели инструментов».',
  'onboarding.pin.firefox.menuPin': 'Закрепить на панели инструментов',
  'onboarding.pin.firefox.menuManageOne': 'Управление расширением',

  // ── Step 1 in Safari: allow it on websites ─────────────────────────
  'onboarding.allow.title': 'Разрешите Open Headers работать на ваших сайтах',
  'onboarding.allow.text':
    'Safari спрашивает, прежде чем расширение сможет читать или изменять сайт. Пока вы не разрешите, правила там не работают.',
  'onboarding.allow.step1':
    'В строке меню выберите Safari, затем «Настройки», затем «Расширения» и выберите Open Headers.',
  'onboarding.allow.step2': 'Нажмите «Разрешать всегда на каждом сайте» и подтвердите.',
  'onboarding.allow.allowed': 'Разрешено на каждом сайте',
  'onboarding.allow.notAllowed': 'Пока не разрешено',
  'onboarding.allow.windowTitle': 'Расширения',
  'onboarding.allow.editWebsites': 'Изменить сайты…',
  'onboarding.allow.alwaysAllow': 'Разрешать всегда на каждом сайте…',

  // ── Step 2: Browser Interceptor ────────────────────────────────────
  'onboarding.rules.title': 'Правила меняют то, что страница отправляет и получает',
  'onboarding.rules.text': 'Панель DevTools показывает каждый запрос вкладки и отмечает те, что изменило правило.',
  'onboarding.rules.before': 'До',
  'onboarding.rules.turnOn': 'Включите правило',
  'onboarding.rules.turnOnFact': 'Каждый запрос этой страницы теперь несёт его',
  'onboarding.rules.after': 'После',
  'onboarding.rules.afterFact': 'Теперь доступно',
  'onboarding.rules.ruleName': 'Authorization для API',
  'onboarding.rules.addReplace': 'Добавить / Заменить',
  'onboarding.rules.urlPattern': 'URL-шаблон',
  'onboarding.rules.create': 'Создать первое правило',

  // ── Step 2, follow-up: Inspect this tab ────────────────────────────
  'onboarding.inspect.title': 'Каждый запрос вкладки, в реальном времени',
  'onboarding.inspect.text':
    '«Изучить эту вкладку» открывает панель DevTools Open Headers в отдельном окне. Та же панель — вкладка в DevTools браузера.',
  'onboarding.inspect.textInBrowser':
    'Панель DevTools Open Headers — вкладка в инструментах разработчика браузера. «Изучить эту вкладку» показывает, как её открыть.',
  'onboarding.inspect.where': 'Во всплывающем окне, на странице, которую хотите изучить',
  'onboarding.inspect.footprint': '1 правило | 1 заголовок изменён',

  // ── Step 3: API Requests ───────────────────────────────────────────
  'onboarding.requests.title': 'Создавайте и отправляйте собственные запросы',
  'onboarding.requests.text':
    'Запросы HTTP, SSE, GraphQL, gRPC, WebSocket, Socket.IO и MQTT, сохранённые в коллекциях.',
  'onboarding.requests.httpLabel': 'HTTP-запрос, отправлен',
  'onboarding.requests.mqttLabel': 'Сеанс MQTT, в реальном времени',
  'onboarding.requests.create': 'Создать первый запрос',

  // ── Step 3, follow-up: Workflows ───────────────────────────────────
  'onboarding.workflows.title': 'Свяжите запросы в рабочий процесс',
  'onboarding.workflows.text':
    'Рабочий процесс выполняет сохранённые запросы как свои шаги, HTTP и MQTT вместе, вручную или по расписанию. То, что он захватывает, может отправлять правило.',
  'onboarding.workflows.name': 'Держать токен актуальным',
  'onboarding.workflows.authorize': 'Авторизация',
  'onboarding.workflows.exchangeCode': 'Обмен кода',
  'onboarding.workflows.signInEvents': 'События входа',
  'onboarding.workflows.captures': 'захватывает',

  // ── Step 4: the workspace ──────────────────────────────────────────
  'onboarding.workspace.title': 'Всё находится в рабочем пространстве',
  'onboarding.workspace.text':
    'Отдельная вкладка, в которой есть всё. Кнопка на панели инструментов открывает её или переключает на неё, если она уже открыта.',

  // ── The sample the sketches draw ───────────────────────────────────
  'onboarding.sample.collection': 'Orders API',
  'onboarding.sample.login': 'Вход',
  'onboarding.sample.profile': 'Чтение профиля',
  'onboarding.sample.orders': 'Список заказов',
} as const satisfies Catalog;
