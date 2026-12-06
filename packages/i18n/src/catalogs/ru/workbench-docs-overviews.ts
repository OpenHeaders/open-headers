/**
 * Workbench Docs panel — the Overview pages of API Requests and of
 * Workflows — Russian. Mirrors
 * `catalogs/en/workbench-docs-overviews.ts` key for key. The names a
 * sentence quotes ({view}, {section}, {send} …) are handed in from the
 * keys the app itself draws them with; the other words are this
 * catalog's own (collection, step, capture, run, schedule).
 */

import type { Catalog } from '../../types';

export const workbenchDocsOverviews = {
  // ── Both Overview pages ─────────────────────────────────────────────
  'workbench.docs.body.overview.more': 'Другие страницы этого раздела скоро появятся.',

  // ── API Requests: Overview ──────────────────────────────────────────
  'workbench.docs.body.apiRequests.intro':
    'В разделе «{view}» вы сами составляете запрос и отправляете его. Запросы сохраняются в рабочем пространстве, в ' +
    'коллекциях и папках. Запрос бывает одного из этих видов:',
  'workbench.docs.body.apiRequests.sidebarTitle': 'Запросы в боковой панели',
  'workbench.docs.body.apiRequests.sidebar1':
    'Вид «{view}» показывает ваши коллекции под заголовком {section}. Коллекция содержит папки и запросы, а запрос ' +
    'открывается в собственной вкладке.',
  'workbench.docs.body.apiRequests.sidebar2':
    'Кнопка + раздела предлагает «{newCollection}», «{newRequest}» и «{importDoor}».',
  'workbench.docs.body.apiRequests.sidebar3': 'В том же виде есть ещё {specs}, {mocks} и {packages}.',
  'workbench.docs.body.apiRequests.editor1':
    'HTTP-запрос настраивается на вкладках своего редактора. Кнопка «{send}» отправляет его, и ответ показывается в ' +
    'той же вкладке.',
  'workbench.docs.body.apiRequests.canTitle': 'Что умеет запрос',
  'workbench.docs.body.apiRequests.canVariables':
    '— ссылки в URL-адресе, параметрах, заголовках, полях авторизации и теле разрешаются при отправке запроса.',
  'workbench.docs.body.apiRequests.canScripts':
    '— один скрипт выполняется перед отправкой запроса, другой — после ответа.',
  'workbench.docs.body.apiRequests.canWorkflow': '— HTTP-запрос или GraphQL-запрос может быть шагом рабочего процесса.',

  // ── Workflows: Overview ─────────────────────────────────────────────
  'workbench.docs.body.workflows.intro':
    'Рабочий процесс связывает сохранённые запросы в шаги. Шаг может захватить значение из полученного ответа; ' +
    'следующий шаг может прочитать это значение, а захват, раскрытый как переменная Live, можно использовать везде, ' +
    'где принимается переменная.',
  'workbench.docs.body.workflows.sidebarTitle': 'Рабочие процессы в боковой панели',
  'workbench.docs.body.workflows.sidebar1':
    'Вид «{view}» показывает ваши рабочие процессы, а его кнопка + начинает новый. В виде «{requests}» пункт ' +
    '«{createWorkflow}» на коллекции или папке создаёт рабочий процесс из выбранных вами запросов, по шагу на каждый.',
  'workbench.docs.body.workflows.sidebar2':
    'Рабочий процесс открывается во вкладке: его шаги нарисованы в виде графа, а панель показывает выбранный шаг или ' +
    'весь рабочий процесс, пока ни один не выбран.',
  'workbench.docs.body.workflows.steps1':
    'Шаг отправляет один сохранённый запрос, HTTP или GraphQL. У каждого шага свои настройки:',
  'workbench.docs.body.workflows.stepsSession':
    'Шаг может работать и с MQTT-соединением: шаг «{listen}» открывает его и держит открытым до конца запуска, шаг ' +
    '«{send}» публикует сохранённое сообщение, а шаг «{wait}» ждёт сообщения.',
  'workbench.docs.body.workflows.stepsReads':
    '— как следующий шаг читает захват и как захват становится переменной Live.',
  'workbench.docs.body.workflows.runs1':
    'Кнопка «{run}» вверху вкладки рабочего процесса запускает сохранённый рабочий процесс в активном окружении. ' +
    'Расписание рядом запускает его снова без вас: «{interval}» или до истечения срока, захваченного шагом. ' +
    '«{manual}» оставляет каждый запуск вам.',
  'workbench.docs.body.workflows.runs2':
    'Когда запуск завершается сбоем, ничего не публикуется, и последние исправные значения сохраняются.',
  'workbench.docs.body.workflows.runs3': 'Панель рабочего процесса и окно «{status}» показывают, как прошёл запуск:',
} as const satisfies Catalog;
