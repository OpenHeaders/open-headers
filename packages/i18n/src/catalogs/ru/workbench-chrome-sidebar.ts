/**
 * Workbench chrome — the navigator plane — Russian. Mirrors
 * `catalogs/en/workbench-chrome-sidebar.ts` key for key. Entity names,
 * collection names, and counts ride raw inside keyed values; `VAULT` /
 * `Vault` / `delete-wins` / `cURL` / `fetch` / the Live prefix ride
 * raw. Section headers keep en's caps (ПРАВИЛА, ПЕРЕМЕННЫЕ LIVE — the
 * shared-workspace АКТИВНО precedent). Reuses mints: Набросок =
 * Scratch, Черновик = Draft, Блокировка = Block, переопределение =
 * override, коллекция / рабочий процесс / окружение / спецификация
 * carried; rule-type names align with the chrome registry (Заголовок /
 * Блокировка / Перенаправление / Параметр запроса / Внедрение /
 * Задержка / Тело API-запроса / API-ответ). File mints: Библиотека
 * пакетов carried; заместить = supersede (the superseded local edit);
 * покрытие = rule-match coverage (scope-widened — a third referent
 * beside область = variable scope and область действия = debug reach,
 * S19 law); переопределение паузы = pause override; возобновить =
 * resume / unpause; откатить = revert; заглушить = mute; без скрытия =
 * unredacted (скрыть = redact carried from panel-inspector); пир
 * carried; Инструменты › Трафик = the Tools › Traffic settings path
 * (the settings file quotes it). The confirm-delete sandwich keeps its
 * en edge spaces around the bold name. Plurals one / few / many /
 * other (элемент / элемента / элементов, папка / папки / папок).
 */

import { formatMessage, plural } from '../../runtime';
import type { Catalog } from '../../types';

export const workbenchChromeSidebar = {
  // ── Sidebar: section headers (caps in the value) ────────────────────
  'workbench.sidebar.section.rules': 'ПРАВИЛА',
  'workbench.sidebar.section.templates': 'ШАБЛОНЫ',
  'workbench.sidebar.section.requests': 'ЗАПРОСЫ',
  'workbench.sidebar.section.workflows': 'РАБОЧИЕ ПРОЦЕССЫ',
  'workbench.sidebar.section.environments': 'ОКРУЖЕНИЯ',
  'workbench.sidebar.section.vault': 'VAULT',
  'workbench.sidebar.section.workspaceVariables': 'ПЕРЕМЕННЫЕ РАБОЧЕГО ПРОСТРАНСТВА',
  'workbench.sidebar.section.liveVariables': 'ПЕРЕМЕННЫЕ LIVE',
  'workbench.sidebar.section.packageLibrary': 'БИБЛИОТЕКА ПАКЕТОВ',
  'workbench.sidebar.section.specs': 'СПЕЦИФИКАЦИИ',
  'workbench.sidebar.section.mocks': 'МОКИ',

  // ── Sidebar: per-view header title ──────────────────────────────────
  'workbench.sidebar.view.httpRules': 'Браузерный перехватчик',
  'workbench.sidebar.view.apiRequests': 'API-запросы',
  'workbench.sidebar.view.workflows': 'Рабочие процессы',
  'workbench.sidebar.view.variables': 'Переменные',

  // ── Sidebar: header action cluster ──────────────────────────────────
  'workbench.sidebar.header.newRule': 'Новое правило',
  'workbench.sidebar.header.addRequest': 'Добавить запрос',
  'workbench.sidebar.header.createNewEnvironment': 'Создать новое окружение',
  'workbench.sidebar.header.createNewSpec': 'Создать новую спецификацию',
  'workbench.sidebar.header.createNewMock': 'Создать новый мок',
  'workbench.sidebar.header.newWorkflow': 'Новый рабочий процесс',
  'workbench.sidebar.header.newTemplateCollection': 'Новая коллекция шаблонов',
  'workbench.sidebar.header.exportSelected': 'Экспортировать выбранное ({count})…',
  'workbench.sidebar.header.exportSelectedAria': 'Экспортировать выбранные элементы ({count})',
  'workbench.sidebar.header.clearSelection': 'Снять выделение',
  'workbench.sidebar.header.clearSelectionAria': 'Снять выделение для экспорта',
  'workbench.sidebar.header.selectOpenedTab': 'Выбрать открытую вкладку',
  'workbench.sidebar.header.selectOpenedTabAria': 'Выбрать открытую вкладку',
  'workbench.sidebar.header.expandAll': 'Развернуть всё',
  'workbench.sidebar.header.expandAllAria': 'Развернуть всё',
  'workbench.sidebar.header.collapseAll': 'Свернуть всё',
  'workbench.sidebar.header.collapseAllAria': 'Свернуть всё',
  'workbench.sidebar.behavior.title': 'Поведение',
  'workbench.sidebar.behavior.openEntriesSingleClick': 'Открывать записи одиночным щелчком',
  'workbench.sidebar.behavior.openCollectionsSingleClick': 'Открывать коллекции одиночным щелчком',
  'workbench.sidebar.behavior.openFoldersSingleClick': 'Открывать папки одиночным щелчком',
  'workbench.sidebar.behavior.alwaysSelectOpened': 'Всегда выбирать открытую вкладку',
  'workbench.sidebar.appearance.title': 'Оформление',
  'workbench.sidebar.appearance.showIndentGuides': 'Показывать направляющие отступов',
  'workbench.sidebar.dnd.itemsCount': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} элемент',
      few: '{count} элемента',
      many: '{count} элементов',
      other: '{count} элементов',
    }),
  'workbench.sidebar.toast.itemsMoved': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: 'Перемещён {count} элемент',
      few: 'Перемещено {count} элемента',
      many: 'Перемещено {count} элементов',
      other: 'Перемещено {count} элементов',
    }),
  'workbench.sidebar.toast.moveFailed': 'Не удалось переместить',
  'workbench.sidebar.filterPlaceholder': 'Фильтр',

  // ── Sidebar: speed-search bar (on-demand, dual filter/search mode) ──
  'workbench.sidebar.menu.search': 'Поиск',
  'workbench.sidebar.search.searchPlaceholder': 'Поиск',
  'workbench.sidebar.search.modeSearch': 'Поиск: подсвечивать совпадающие строки',
  'workbench.sidebar.search.modeFilter': 'Фильтр: скрывать несовпадающие строки',
  'workbench.sidebar.search.noMatches': 'Нет совпадений',
  'workbench.sidebar.search.close': 'Закрыть поиск',

  // ── Sidebar: container + row menus ──────────────────────────────────
  'workbench.sidebar.menu.newCollection': 'Новая коллекция',
  'workbench.sidebar.menu.newRequest': 'Новый запрос',
  'workbench.sidebar.menu.import': 'Импорт…',
  'workbench.sidebar.menu.addRule': 'Добавить правило',
  'workbench.sidebar.menu.addRequest': 'Добавить запрос',
  'workbench.sidebar.menu.addFolder': 'Добавить папку',
  'workbench.sidebar.menu.rename': 'Переименовать',
  'workbench.sidebar.menu.editVariables': 'Изменить переменные',
  'workbench.sidebar.menu.createWorkflow': 'Создать рабочий процесс…',
  'workbench.sidebar.menu.export': 'Экспорт…',
  'workbench.sidebar.menu.stopTrusting': 'Больше не доверять на этом устройстве',
  'workbench.sidebar.menu.delete': 'Удалить',
  'workbench.sidebar.menu.duplicate': 'Дублировать',
  'workbench.sidebar.menu.copyAs': 'Копировать как',
  'workbench.sidebar.menu.copyAsCurl': 'cURL',
  'workbench.sidebar.menu.copyAsFetch': 'fetch',
  'workbench.sidebar.menu.convertToGraphql': 'Преобразовать в запрос GraphQL',
  'workbench.sidebar.menu.pauseCollection': 'Приостановить коллекцию',
  'workbench.sidebar.menu.unpauseCollection': 'Возобновить коллекцию',
  'workbench.sidebar.menu.pauseFolder': 'Приостановить папку',
  'workbench.sidebar.menu.unpauseFolder': 'Возобновить папку',
  'workbench.sidebar.menu.resetCollectionPauseOverride': 'Сбросить переопределение паузы коллекции',
  'workbench.sidebar.menu.resetFolderPauseOverride': 'Сбросить переопределение паузы папки',
  'workbench.sidebar.menu.clearNestedPauseOverrides': 'Очистить вложенные переопределения паузы',

  // ── Sidebar: row badges + hover actions ─────────────────────────────
  'workbench.sidebar.badge.paused': 'на паузе',
  'workbench.sidebar.badge.draft': 'черновик',
  'workbench.sidebar.badge.unresolved': 'не разрешено',
  'workbench.sidebar.badge.off': 'выключено',
  'workbench.sidebar.badge.incomplete': 'не завершено',
  'workbench.sidebar.badge.needsUpdate': 'нужно обновление',
  'workbench.sidebar.badge.duplicateKey': 'дубликат ключа',
  'workbench.sidebar.badge.scratch': 'набросок',
  'workbench.sidebar.badge.notTrusted': 'не доверено',
  'workbench.sidebar.badge.specDrift': 'изменено',
  'workbench.sidebar.badge.dirtyAria': 'несохранённые изменения',
  'workbench.sidebar.rule.enable': 'Включить правило',
  'workbench.sidebar.rule.disable': 'Выключить правило',
  'workbench.sidebar.env.setActive': 'Сделать активным',
  'workbench.sidebar.env.setInactive': 'Сделать неактивным',
  'workbench.sidebar.env.setDefault': 'Сделать окружением по умолчанию',
  'workbench.sidebar.env.unsetDefault': 'Снять статус «по умолчанию»',
  'workbench.sidebar.workflow.bindingsCount': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} перем.',
      few: '{count} перем.',
      many: '{count} перем.',
      other: '{count} перем.',
    }),
  'workbench.sidebar.workflow.bindingsTooltip': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: 'К этому рабочему процессу привязана {count} переменная Live',
      few: 'К этому рабочему процессу привязаны {count} переменные Live',
      many: 'К этому рабочему процессу привязано {count} переменных Live',
      other: 'К этому рабочему процессу привязано {count} переменных Live',
    }),

  // ── Sidebar: empty placeholders ─────────────────────────────────────
  'workbench.sidebar.placeholder.folderEmptyTitle': 'Папка пуста',
  'workbench.sidebar.placeholder.collectionEmptyTitle': 'Коллекция пуста',
  'workbench.sidebar.placeholder.requestsEmptyTitle': 'Запросов пока нет',
  'workbench.sidebar.placeholder.templatesEmptyTitle': 'Шаблонов пока нет',
  'workbench.sidebar.placeholder.addRuleOrFolder': 'Добавьте правило или папку, чтобы начать.',
  'workbench.sidebar.placeholder.addRequestOrFolder': 'Добавьте запрос или папку, чтобы начать.',
  'workbench.sidebar.placeholder.templateFolderEmptyMessage': 'Сохраните правило как шаблон, чтобы заполнить папку.',
  'workbench.sidebar.placeholder.templatesEmptyMessage': 'Сохраните правило как шаблон из редактора.',
  'workbench.sidebar.placeholder.addRule': 'Добавить правило',
  'workbench.sidebar.placeholder.addFolder': 'Добавить папку',
  'workbench.sidebar.placeholder.addRequest': 'Добавить запрос',
  'workbench.sidebar.empty.rules': 'Правил пока нет',
  'workbench.sidebar.empty.rulesHint': 'Создайте коллекцию для своих правил.',
  'workbench.sidebar.empty.requestsHint': 'Создайте коллекцию для своих запросов.',
  'workbench.sidebar.empty.requestsHintSample': 'Создайте коллекцию или начните с примера.',
  'workbench.sidebar.empty.environments': 'Окружений пока нет',
  'workbench.sidebar.empty.environmentsHint': 'Один набор значений для ваших переменных.',
  'workbench.sidebar.empty.mocks': 'Моков пока нет',
  'workbench.sidebar.empty.mocksHint': 'Мок отвечает вместо сервера.',
  'workbench.sidebar.empty.workflows': 'Рабочих процессов пока нет',
  'workbench.sidebar.empty.workflowsHint': 'Рабочий процесс связывает сохранённые запросы в цепочку.',
  'workbench.sidebar.empty.specs': 'Спецификаций пока нет',
  'workbench.sidebar.empty.specsHint': 'Спецификация описывает API.',
  'workbench.sidebar.empty.newCollection': 'Новая коллекция',
  'workbench.sidebar.empty.newEnvironment': 'Новое окружение',
  'workbench.sidebar.empty.newMock': 'Новый мок',
  'workbench.sidebar.empty.newSpec': 'Новая спецификация',
  'workbench.sidebar.empty.sampleCollection': 'Пример коллекции',

  // ── Sidebar: templates view ─────────────────────────────────────────
  'workbench.sidebar.templates.systemGroup': 'Системные шаблоны',
  'workbench.sidebar.ruleType.header': 'Заголовок',
  'workbench.sidebar.ruleType.block': 'Блокировка',
  'workbench.sidebar.ruleType.redirect': 'Перенаправление',
  'workbench.sidebar.ruleType.queryParam': 'Параметр запроса',
  'workbench.sidebar.ruleType.inject': 'Внедрение',
  'workbench.sidebar.ruleType.delay': 'Задержка',
  'workbench.sidebar.ruleType.requestBody': 'Тело API-запроса',
  'workbench.sidebar.ruleType.response': 'API-ответ',
  'workbench.sidebar.ruleType.ws': 'WebSocket',
  'workbench.sidebar.ruleType.sse': 'SSE',
  'workbench.sidebar.ruleType.auth': 'Аутентификация',

  // ── Sidebar: variables-view singleton rows ──────────────────────────
  'workbench.sidebar.singleton.vault': 'Vault',
  'workbench.sidebar.singleton.workspaceVariables': 'Переменные рабочего пространства',
  'workbench.sidebar.singleton.liveVariables': 'Переменные Live',
  'workbench.sidebar.singleton.packageLibrary': 'Библиотека пакетов',
  'workbench.sidebar.singleton.rulesFile': 'Правила спецификаций',

  // ── Sidebar: default entity names ───────────────────────────────────
  // (New Rules/Requests Collection promoted to `shared.defaults.*` when
  // the save modals became their second converted consumer; New
  // Environment followed when App's env-selector create flow converted.)
  'workbench.sidebar.defaults.newFolder': 'Новая папка',

  // ── Sidebar: confirm-delete modal + toasts ──────────────────────────
  'workbench.sidebar.confirmDelete.title': 'Удалить элемент?',
  'workbench.sidebar.confirmDelete.bodyPrefix': 'Вы действительно хотите удалить ',
  'workbench.sidebar.confirmDelete.bodySuffix': '? Это действие нельзя отменить.',
  'workbench.sidebar.confirmDelete.ok': 'Удалить',
  'workbench.sidebar.toast.toggleRuleFailed': 'Не удалось переключить правило',
  'workbench.sidebar.toast.renameExampleFailed': 'Не удалось переименовать пример',
  'workbench.sidebar.toast.duplicateExampleFailed': 'Не удалось дублировать пример',
  'workbench.sidebar.toast.deleteExampleFailed': 'Не удалось удалить пример',
  'workbench.sidebar.toast.createRequestCollectionFailed': 'Не удалось создать коллекцию запросов',
  'workbench.sidebar.toast.createEnvironmentFailed': 'Не удалось создать окружение',
  'workbench.sidebar.toast.createSpecFailed': 'Не удалось создать спецификацию',
  'workbench.sidebar.toast.renameSpecFailed': 'Не удалось переименовать спецификацию',
  'workbench.sidebar.toast.deleteSpecFailed': 'Не удалось удалить спецификацию',
  'workbench.sidebar.toast.deleteRulesFileFailed': 'Не удалось удалить правила спецификаций',
  'workbench.sidebar.toast.createMockFailed': 'Не удалось создать мок',
  'workbench.sidebar.toast.renameMockFailed': 'Не удалось переименовать мок',
  'workbench.sidebar.toast.duplicateMockFailed': 'Не удалось дублировать мок',
  'workbench.sidebar.toast.deleteMockFailed': 'Не удалось удалить мок',

  // ── Sidebar: folder drag-and-drop ───────────────────────────────────

  // ── Activity feed panel + cards ─────────────────────────────────────
  'workbench.activityFeed.reverted': 'Изменение откачено',
  'workbench.activityFeed.revertFailed': 'Не удалось откатить: {reason}',
  'workbench.activityFeed.emptyTitle': 'Активности пока нет',
  'workbench.activityFeed.emptyHint': 'Здесь будут появляться входящие изменения от пиров.',
  'workbench.activityFeed.view': 'Просмотр',
  'workbench.activityFeed.mute': 'Заглушить',
  'workbench.activityFeed.unmute': 'Снять заглушение',
  'workbench.activityFeed.muteTip':
    'Не показывать дальнейшие строки входящей активности для этого элемента. Прошлые строки сохраняются.',
  'workbench.activityFeed.unmuteTip': 'Снова показывать входящую активность для этого элемента.',
  'workbench.activityFeed.revert': 'Откатить',
  'workbench.activityFeed.revertTip':
    'Применить обратное этому изменению. Создаёт новую мутацию, которая возвращает элемент к состоянию до входящего изменения.',
  'workbench.activityFeed.revertUnavailableDelete': 'Удаления необратимы, их нельзя откатить (§7.2 delete-wins).',
  'workbench.activityFeed.revertUnavailable': 'Это изменение нельзя откатить.',
  'workbench.activityFeed.revertUnavailableParentGone': 'Папки, из которой пришёл этот элемент, больше нет.',
  'workbench.activityFeed.kind.created': 'Создано',
  'workbench.activityFeed.kind.createdTip': 'Новый элемент пришёл от пира.',
  'workbench.activityFeed.kind.edited': 'Изменено',
  'workbench.activityFeed.kind.editedTip': 'Пир изменил поля этого элемента.',
  'workbench.activityFeed.kind.deleted': 'Удалено',
  'workbench.activityFeed.kind.deletedTip': 'Пир удалил этот элемент.',
  'workbench.activityFeed.kind.superseded': 'Замещена локальная правка',
  'workbench.activityFeed.kind.supersededTip': 'Входящая мутация заместила вашу незавершённую локальную правку.',
  'workbench.activityFeed.kind.sensitiveRotation': 'Ротация чувствительного поля',
  'workbench.activityFeed.kind.sensitiveRotationTip':
    'Заменено чувствительное поле (секрет / токен / чувствительный заголовок).',
  'workbench.activityFeed.kind.scopeWidened': 'Покрытие расширено',
  'workbench.activityFeed.kind.scopeWidenedTip':
    'Условие правила ослаблено — теперь правило совпадает с более широким набором URL-адресов и методов.',
  'workbench.activityFeed.kind.agentObserved': 'Чтение агентом',
  'workbench.activityFeed.kind.agentObservedTip':
    'Агент прочитал живой трафик через уровень наблюдения MCP — проекции со скрытыми значениями из активированного источника.',
  'workbench.activityFeed.kind.rehomed': 'Перемещено в корень коллекции',
  'workbench.activityFeed.kind.rehomedTip':
    'Его папку удалил или переместил внутрь самой себя другой пир, поэтому этот элемент заново прикреплён к корню коллекции.',
  'workbench.activityFeed.rawRead': 'Без скрытия',
  'workbench.activityFeed.rawReadTip':
    'Это чтение вернуло исходные значения — было включено разрешение на чтение сеансов без скрытия в разделе «Инструменты › Трафик».',
  'workbench.activityFeed.source.fromOthers': 'От других',
  'workbench.activityFeed.source.notAccepted': 'Не принято',
  'workbench.activityFeed.notAccepted.kept': 'Хранится на этом устройстве 30 дней.',
  'workbench.activityFeed.notAccepted.readOnly': 'Это рабочее пространство доступно вам только для чтения.',
  'workbench.activityFeed.notAccepted.canEditAgain': 'Вы снова можете изменять это рабочее пространство.',
  'workbench.activityFeed.notAccepted.open': 'Открыть',
  'workbench.activityFeed.notAccepted.openDeletedSince': 'Не открыто: элемент с тех пор удалён на сервере.',
  'workbench.activityFeed.notAccepted.openNothingToShow':
    'Открыто в сохранённом виде: редактор не показывает ничего из этого изменения.',
  'workbench.activityFeed.notAccepted.openTypingKept':
    'Не показано: на этой вкладке есть несохранённые правки, они оставлены как есть.',
  'workbench.activityFeed.notAccepted.openFailed': 'Не удалось открыть это изменение.',
  'workbench.activityFeed.notAccepted.copied': 'Скопировано как JSON',
  'workbench.activityFeed.notAccepted.copyFailed': 'Не удалось скопировать это изменение.',
  'workbench.activityFeed.notAccepted.applyAgain': 'Применить снова',
  'workbench.activityFeed.notAccepted.applyAll': 'Применить все',
  'workbench.activityFeed.notAccepted.deletedSince': 'Не применено: элемент с тех пор удалён на сервере.',
  'workbench.activityFeed.notAccepted.notApplied': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} изменение не применено и остаётся здесь.',
      few: '{count} изменения не применены и остаются здесь.',
      many: '{count} изменений не применены и остаются здесь.',
      other: '{count} изменений не применены и остаются здесь.',
    }),
  'workbench.activityFeed.notAccepted.discard': 'Отбросить',
  'workbench.activityFeed.notAccepted.discardAll': 'Отбросить все',
  'workbench.activityFeed.notAccepted.discardAllConfirm': 'Отбросить все изменения, сохранённые здесь?',
  'workbench.activityFeed.notAccepted.discardFailed': 'Отбросить не удалось: ничего не удалено.',
  'workbench.activityFeed.notAccepted.emptyTitle': 'Ничего не сохранено',
  'workbench.activityFeed.notAccepted.emptyHint': 'Изменение, которое сервер не принял, хранится здесь 30 дней.',
  'workbench.activityFeed.notAccepted.told.title': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} изменение не принято',
      few: '{count} изменения не приняты',
      many: '{count} изменений не принято',
      other: '{count} изменений не принято',
    }),
  'workbench.activityFeed.notAccepted.told.copyTitle': 'Рабочее пространство сохранено как ваша копия',
  'workbench.activityFeed.notAccepted.told.show': 'Показать',
  'workbench.activityFeed.notAccepted.told.notifTitle': ({ count, name }, locale) =>
    formatMessage(
      plural(locale, Number(count), {
        one: '{count} изменение не принято в {name}',
        few: '{count} изменения не приняты в {name}',
        many: '{count} изменений не принято в {name}',
        other: '{count} изменений не принято в {name}',
      }),
      { name: String(name) },
    ),
  'workbench.activityFeed.notAccepted.told.notifBody': 'Отменено здесь и хранится на этом устройстве 30 дней.',
  'workbench.activityFeed.notAccepted.told.copyNotifTitle': 'Рабочее пространство {name} сохранено как ваша копия',
  'workbench.activityFeed.notAccepted.told.copyNotifBody':
    'Сервер не принял это рабочее пространство, поэтому теперь это ваша копия.',

  // ── Overview tabs (collection / folder, all three families). The
  // folder-suffix chunks carry their leading '· ' — the JSX supplies
  // only the separating space. ────────────────────────────────────────
  'workbench.overview.stats.rules': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} правило',
      few: '{count} правила',
      many: '{count} правил',
      other: '{count} правил',
    }),
  'workbench.overview.stats.requests': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} запрос',
      few: '{count} запроса',
      many: '{count} запросов',
      other: '{count} запросов',
    }),
  'workbench.overview.stats.templates': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} шаблон',
      few: '{count} шаблона',
      many: '{count} шаблонов',
      other: '{count} шаблонов',
    }),
  'workbench.overview.stats.foldersSuffix': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '· {count} папка',
      few: '· {count} папки',
      many: '· {count} папок',
      other: '· {count} папок',
    }),
  'workbench.overview.stats.subfoldersSuffix': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '· {count} подпапка',
      few: '· {count} подпапки',
      many: '· {count} подпапок',
      other: '· {count} подпапок',
    }),
  'workbench.overview.action.addRule': 'Добавить правило',
  'workbench.overview.action.addRequest': 'Добавить запрос',
  'workbench.overview.action.pause': 'Приостановить',
  'workbench.overview.action.resume': 'Возобновить',
  'workbench.overview.action.pauseCollectionTooltip': 'Приостановить все правила в этой коллекции',
  'workbench.overview.action.resumeCollectionTooltip': 'Возобновить все правила в этой коллекции',
  'workbench.overview.action.pauseFolderTooltip': 'Приостановить все правила в этой папке',
  'workbench.overview.action.resumeFolderTooltip': 'Возобновить все правила в этой папке',
  'workbench.overview.action.variables': 'Переменные',
  'workbench.overview.caption.contents': 'Содержимое',
  'workbench.overview.empty.collectionNotFound': 'Коллекция не найдена',
  'workbench.overview.empty.folderNotFound': 'Папка не найдена',
  'workbench.overview.empty.requestCollectionNotFound': 'Коллекция запросов не найдена',
  'workbench.overview.empty.templateCollectionNotFound': 'Коллекция шаблонов не найдена',
  'workbench.overview.start.ruleFolderInCollection': 'Группируйте правила внутри этой коллекции',
  'workbench.overview.start.ruleFolderInFolder': 'Группируйте правила внутри этой папки',
  'workbench.overview.start.requestFolderInCollection': 'Группируйте запросы внутри этой коллекции',
  'workbench.overview.start.requestFolderInFolder': 'Группируйте запросы внутри этой папки',
  'workbench.overview.empty.noRequests': 'Запросов пока нет',
  'workbench.overview.empty.noMatch': 'Здесь ничего не подходит',
  'workbench.overview.empty.noMatchHint': 'Сбросьте поиск или фильтр, чтобы увидеть всё.',
  'workbench.overview.search.placeholder': 'Поиск запросов',
  'workbench.overview.filter.readingSuffix': '· чтение содержимого…',
  'workbench.overview.filter.all': 'Все',
  'workbench.overview.filter.kinds': 'Фильтр по типу',
  'workbench.overview.filter.clear': 'Сбросить',
  'workbench.overview.filter.shownOf': ({ shown, count }, locale) =>
    `${shown} из ${plural(locale, Number(count), {
      one: '{count} запроса',
      few: '{count} запросов',
      many: '{count} запросов',
      other: '{count} запросов',
    })}`,
  'workbench.overview.filter.shownOfRules': ({ shown, count }, locale) =>
    `${shown} из ${plural(locale, Number(count), {
      one: '{count} правила',
      few: '{count} правил',
      many: '{count} правил',
      other: '{count} правил',
    })}`,
  'workbench.overview.filter.states': 'Фильтр по состоянию',
  'workbench.overview.filter.types': 'Фильтр по типу',
  'workbench.overview.search.placeholderRules': 'Поиск правил',
  'workbench.overview.filter.shownOfTemplates': ({ shown, count }, locale) =>
    `${shown} из ${plural(locale, Number(count), {
      one: '{count} шаблона',
      few: '{count} шаблонов',
      many: '{count} шаблонов',
      other: '{count} шаблонов',
    })}`,
  'workbench.overview.search.placeholderTemplates': 'Поиск шаблонов',
  'workbench.overview.state.active': 'активно',

  // ── Collection picker panel (import flows) ──────────────────────────
  'workbench.collectionPicker.searchPlaceholder': 'Поиск коллекции',
  'workbench.collectionPicker.empty': 'Коллекций пока нет — одна будет создана при импорте.',
  'workbench.collectionPicker.noMatch': 'Нет подходящих коллекций.',
  'workbench.collectionPicker.newCollection': 'Новая коллекция',
} as const satisfies Catalog;
