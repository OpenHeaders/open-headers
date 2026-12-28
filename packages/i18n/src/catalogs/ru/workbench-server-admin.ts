/**
 * Daemon-admin family — Russian. Mirrors
 * `catalogs/en/workbench-server-admin.ts` key for key. Raw by design
 * inside keyed sentences: capability ids (`daemon.admin`), admission
 * status enum values and audit `reason` strings ({status} / {reason}
 * holes carry server data), license ids ({id}), the `oh-license.` key
 * prefix, `IdP` / `SSO` / `JSONL` / `Git` vocabulary with вход / формат
 * / репозиторий as head nouns (Сеансы SSO, вход через SSO, Экспорт в
 * JSONL, адрес для Git), and the ` · ` separator glyphs. Quotes the
 * shipped ru mints: Администрирование сервера / журнал аудита
 * (workbench-chrome), Администратор / Оператор сервера / Участник /
 * владелец рабочего пространства / выдать доступ = grant
 * (workbench-chrome-workspace), место = seat / уровень = tier /
 * бесплатный уровень / отозвать = revoke / выпустить = mint /
 * Сопряжённые устройства / Сеансы SSO / поставщик удостоверений
 * (settings panes), служебная учётная запись (the members
 * placeholder), примечания к выпуску, Войти = sign in, Обновить.
 * MINTS: допуск = admission (a device / user is admitted — допущен);
 * личное место = individual seat; пул мест = the seat pool (pull stays
 * the git verb, raw); поглотить = absorb; Наблюдатель / Редактор /
 * Владелец = the grant roles; пользователь каталога = directory user;
 * Субъект = actor (the audit column); Разрешено / Запрещено = allow /
 * deny (the audit events and the decision filter); только оператор =
 * operator only; плоскость администрирования = admin plane; веб-шлюз
 * = the web gate (web quotes it); деактивировать = deactivate;
 * функциональные роли. `{name}` holes ride the en aside dash (`Задать
 * пароль — {name}`); `{id}` takes a parenthesis; `{limit}` / `{date}`
 * take head nouns or a colon frame.
 */

import type { Catalog } from '../../types';

export const workbenchServerAdmin = {
  // ── Console shell ──────────────────────────────────────────────────
  'workbench.serverAdmin.title': 'Администрирование сервера',
  'workbench.serverAdmin.intro':
    'Пользователи каталога входят по привязанному токену или через SSO и видят ровно те рабочие пространства, доступ к которым выдан здесь. Деактивация отзывает токены пользователя и немедленно отключает его.',
  'workbench.serverAdmin.deniedDescription': 'Для администрирования этого сервера нужна возможность daemon.admin.',
  'workbench.serverAdmin.cancel': 'Отмена',

  // ── Server admin panel (the administration nav — one row per
  //    domain, each opening its own slim tab) ─────────────────────────
  'workbench.serverAdmin.panel.members': 'Участники',
  'workbench.serverAdmin.panel.access': 'Доступ',
  'workbench.serverAdmin.panel.roles': 'Роли и права',
  'workbench.serverAdmin.panel.users': 'Пользователи',
  'workbench.serverAdmin.panel.usersHint': 'Каталог, роли и доступ к рабочим пространствам',
  'workbench.serverAdmin.panel.devices': 'Сопряжённые устройства',
  'workbench.serverAdmin.panel.devicesHint': 'Токены, сопряжение и активные сеансы входа',
  'workbench.serverAdmin.panel.git': 'Git',
  'workbench.serverAdmin.panel.gitHint': 'Привязка рабочих пространств к репозиториям',
  'workbench.serverAdmin.panel.mocks': 'Моки',
  'workbench.serverAdmin.panel.mocksHint': 'Просмотр и остановка моков, работающих на этом сервере',
  'workbench.serverAdmin.panel.audit': 'Аудит',
  'workbench.serverAdmin.panel.auditHint': 'Запросы к журналу аудита',
  'workbench.serverAdmin.panel.server': 'Сервер',
  'workbench.serverAdmin.panel.serverHint': 'Запросы и моки с устройств, сборка, версия и примечания к выпуску',
  'workbench.serverAdmin.nav.workspaceGroup': 'Рабочее пространство',
  'workbench.serverAdmin.nav.organizationGroup': 'Организация',
  'workbench.serverAdmin.members.description': 'Кто состоит в этом рабочем пространстве и какая у каждого роль.',
  'workbench.serverAdmin.members.searchPlaceholder': 'Поиск участников',
  'workbench.serverAdmin.members.addMember': 'Добавить участника',
  'workbench.serverAdmin.members.columnMember': 'Участник',
  'workbench.serverAdmin.members.columnRole': 'Роль',
  'workbench.serverAdmin.members.noMatch': 'Нет подходящих участников.',
  'workbench.serverAdmin.members.personLabel': 'Человек или служебная учётная запись',
  'workbench.serverAdmin.members.personPlaceholder': 'Поиск среди людей на этом сервере…',
  'workbench.serverAdmin.members.editorSays':
    'Видит и изменяет содержимое рабочего пространства; не может менять участников и то, кто его видит.',
  'workbench.serverAdmin.members.viewerSays': 'Видит всё в рабочем пространстве и ничего не изменяет.',
  'workbench.serverAdmin.members.notOnServer':
    'Того, кого ещё нет на этом сервере, сначала добавляют в разделе «Организация › Пользователи».',
  'workbench.serverAdmin.access.description': 'Кто может видеть это рабочее пространство, кроме его участников.',
  'workbench.serverAdmin.roles.description': 'Что каждая роль может делать в рабочем пространстве и на его сервере.',
  'workbench.serverAdmin.access.readOnlyHint': 'Изменять, кто его видит, может только владелец рабочего пространства.',
  'workbench.serverAdmin.access.whoTitle': 'Кто может его видеть',
  'workbench.serverAdmin.access.publicLinksOff': 'Публичные ссылки на этом сервере выключены.',
  'workbench.serverAdmin.access.linkNone': 'Нет ссылки',
  'workbench.serverAdmin.access.linkNoneSays': 'У рабочего пространства, которое не является публичным, нет ссылки.',
  'workbench.serverAdmin.access.linkNotShared': 'Ещё не опубликовано',
  'workbench.serverAdmin.access.linkShared': 'Опубликовано',
  'workbench.serverAdmin.gate.unlockHeading': 'Что станет доступно',

  // ── Release-notes card ─────────────────────────────────────────────
  'workbench.serverAdmin.server.description':
    'Что присоединённые устройства могут делать на этом сервере, какая сборка на нём работает и что в неё вошло.',
  'workbench.serverAdmin.build.sectionTitle': 'Сборка',
  'workbench.serverAdmin.build.versionLabel': 'Версия',
  'workbench.serverAdmin.build.versionUnknown': 'Неизвестно',
  'workbench.serverAdmin.notes.sectionTitle': 'Примечания к выпуску',
  'workbench.serverAdmin.notes.empty': 'В этой сборке нет примечаний к выпуску.',
  'workbench.serverAdmin.requests.sectionTitle': 'Запросы и моки с устройств',
  'workbench.serverAdmin.requests.allowLabel':
    'Разрешить подключённым устройствам выполнять запросы и запускать моки на этом сервере',
  'workbench.serverAdmin.requests.allowDescription':
    'Запрос, отправленный с присоединённого устройства, сначала заполняется на нём, затем этот сервер открывает соединение со своим сетевым доступом и адресом; мок передаётся вместе со значениями, которые он называет, и на его вызовы отвечает этот сервер. Включено по умолчанию; и то и другое по-прежнему требует права записи в рабочее пространство. В выключенном состоянии отклоняется и то и другое, пока параметр не включат снова.',
  'workbench.serverAdmin.requests.pictureAllowed': 'На присоединённом устройстве запрос выбирает, где ему выполняться',
  'workbench.serverAdmin.requests.pictureRefused': 'На присоединённом устройстве отправка на этот сервер сообщает',
  'workbench.serverAdmin.requests.enabledDone': 'Запросы и моки с устройств включены.',
  'workbench.serverAdmin.requests.disabledDone': 'Запросы и моки с устройств выключены.',
  'workbench.serverAdmin.requests.updateFailed': 'Не удалось изменить параметр: {message}',
  // The server's address for mocks, read-only: the server's config states it.
  // `{setting}` and `{variable}` are its names there, written as they are.
  'workbench.serverAdmin.mocksAddress.sectionTitle': 'Адрес для моков',
  'workbench.serverAdmin.mocksAddress.none': 'Не указан',
  'workbench.serverAdmin.mocksAddress.statedSays':
    'Указан в конфигурации сервера как {setting}. Изменение там требует перезапуска.',
  'workbench.serverAdmin.mocksAddress.noneSays':
    'Этот сервер не принимает моки. Укажите адрес в его конфигурации как {setting} или как {variable}, затем перезапустите сервер.',
  'workbench.serverAdmin.mocksAddress.workedOutSays':
    'Адрес не указан: сервер, который отвечает только этому компьютеру, отвечает на вызовы моков на этом порту.',
  'workbench.serverAdmin.mocksAddress.picture': 'На присоединённом устройстве мок выбирает, где ему работать',
  'workbench.serverAdmin.mocks.description':
    'Моки, работающие на этом сервере, из какого бы рабочего пространства они ни были.',
  'workbench.serverAdmin.mocks.searchPlaceholder': 'Поиск моков по имени, рабочему пространству или адресу',
  'workbench.serverAdmin.mocks.columnMock': 'Мок',
  'workbench.serverAdmin.mocks.columnAddress': 'Адрес',
  'workbench.serverAdmin.mocks.columnValues': 'Чьи значения',
  'workbench.serverAdmin.mocks.columnStarted': 'Запущен',
  'workbench.serverAdmin.mocks.columnCalls': 'Вызовы',
  'workbench.serverAdmin.mocks.addressWithheld': 'Виден участникам {workspace}',
  'workbench.serverAdmin.mocks.empty': 'Ни один мок не запущен',
  'workbench.serverAdmin.mocks.emptyHint': 'Здесь появляется мок, который участник запускает на этом сервере.',
  'workbench.serverAdmin.mocks.noAddress': 'У этого сервера нет адреса для моков',
  'workbench.serverAdmin.mocks.noAddressHint':
    'Он не принимает моки, пока адрес не указан в его конфигурации. Как это сделать, сказано в разделе «Администрирование › Сервер».',
  'workbench.serverAdmin.mocks.noMatch': 'Нет подходящих моков.',
  'workbench.serverAdmin.mocks.stopConfirmTitle': 'Остановить этот мок?',
  'workbench.serverAdmin.mocks.stopConfirmBody':
    'Его адрес перестанет отвечать, пока участник {workspace} не запустит его снова.',
  'workbench.serverAdmin.mocks.stopped': '{name}: остановлен.',
  'workbench.serverAdmin.mocks.stopFailed': 'Не удалось остановить мок: {message}',

  // ── Users section ──────────────────────────────────────────────────
  'workbench.serverAdmin.users.sectionTitle': 'Пользователи',
  'workbench.serverAdmin.users.nameRequired': 'Имя обязательно',
  'workbench.serverAdmin.users.workspaceRequired': 'Выдайте доступ хотя бы к одному рабочему пространству',
  'workbench.serverAdmin.users.emailPlaceholder': 'Email',
  'workbench.serverAdmin.users.emailRequired': 'Email обязателен. Пользователи входят по нему.',
  'workbench.serverAdmin.users.emailInvalid': 'Введите корректный адрес email',
  'workbench.serverAdmin.users.initialPasswordPlaceholder': 'Начальный пароль (необязательно)',
  'workbench.serverAdmin.users.passwordTooShort': 'Пароль должен содержать не менее 8 символов',
  'workbench.serverAdmin.users.seatKeyPlaceholder': 'Ключ личного места (oh-license.…)',
  'workbench.serverAdmin.users.addUser': 'Добавить пользователя',
  'workbench.serverAdmin.users.kindUser': 'Пользователь',
  'workbench.serverAdmin.users.kindService': 'Служебная учётная запись',
  'workbench.serverAdmin.users.serviceExplainer':
    'Служебная учётная запись хранит доступ к рабочим пространствам и привязанные токены для автоматизации — она никогда не входит сама и не занимает место. Создайте её токен на странице «Сопряжённые устройства».',
  'workbench.serverAdmin.users.serviceNamePlaceholder': 'Имя служебной учётной записи (например, CI deploy)',
  'workbench.serverAdmin.users.addService': 'Добавить служебную учётную запись',
  'workbench.serverAdmin.users.serviceLimit':
    'Бесплатный тариф допускает служебных учётных записей: {limit}; любая платная лицензия снимает ограничение.',
  'workbench.serverAdmin.users.licensesSoldAt': 'Лицензии продаются на',
  'workbench.serverAdmin.users.neverSeenService': 'не использовалась',
  'workbench.serverAdmin.users.seatLimit':
    'Сервер достиг предела мест. Добавьте места в командную лицензию или вставьте выше ключ личного места нового пользователя — он допускает его без места из пула.',
  'workbench.serverAdmin.users.seatsSoldAt': 'Личные места продаются на',
  'workbench.serverAdmin.users.emptyDirectory': 'Пользователей каталога пока нет',
  'workbench.serverAdmin.users.emptyDirectoryHint':
    'Сервер работает на одиночном уровне. Добавьте пользователя, чтобы открыть командный уровень.',
  'workbench.serverAdmin.users.deactivatedOn': 'Деактивирован {date}',
  'workbench.serverAdmin.users.addedOn': 'добавлен {date}',
  'workbench.serverAdmin.users.lastSeenOn': 'последний вход {date}',
  'workbench.serverAdmin.users.neverSeen': 'ни разу не входил',
  'workbench.serverAdmin.users.loadFailed': 'Не удалось загрузить каталог пользователей: {message}',
  'workbench.serverAdmin.users.addFailed': 'Не удалось добавить пользователя: {message}',
  'workbench.serverAdmin.users.description': 'Кто может войти в эту организацию и что каждый может открыть.',
  'workbench.serverAdmin.users.searchPlaceholder': 'Поиск по имени или email',
  'workbench.serverAdmin.users.shownPeople': 'Люди',
  'workbench.serverAdmin.users.shownServices': 'Служебные учётные записи',
  'workbench.serverAdmin.users.shownDeactivated': 'Деактивированные',
  'workbench.serverAdmin.users.columnUser': 'Пользователь',
  'workbench.serverAdmin.users.youMark': 'Вы',
  'workbench.serverAdmin.users.columnAccess': 'Доступ к рабочим пространствам',
  'workbench.serverAdmin.users.columnLastSeen': 'Последний вход',
  'workbench.serverAdmin.users.deactivatedTag': 'Деактивирован',
  'workbench.serverAdmin.users.signsInWithToken': 'Входит по токену',
  'workbench.serverAdmin.users.noEmail': 'Нет email',
  'workbench.serverAdmin.users.noMatch': 'Нет подходящих пользователей.',
  'workbench.serverAdmin.users.nameLabel': 'Имя',
  'workbench.serverAdmin.users.emailHint': 'По нему выполняется вход.',
  'workbench.serverAdmin.users.accessHint': 'Другие рабочие пространства можно добавить позже.',
  'workbench.serverAdmin.users.signInTitle': 'Вход',
  'workbench.serverAdmin.users.none': 'Не задано',
  'workbench.serverAdmin.users.saved': 'Изменения сохранены.',
  'workbench.serverAdmin.users.saveFailed': 'Некоторые изменения не сохранены: {message}',

  // ── Personal-seat admission tag ────────────────────────────────────
  'workbench.serverAdmin.seat.tag': 'Личное место',
  'workbench.serverAdmin.seat.healthyTooltip':
    'Допущен по собственному личному месту ({id}) — не учитывается в пуле этого сервера.',
  'workbench.serverAdmin.seat.lapsedTooltip':
    'Его личное место ({id}) в состоянии {status}. Он остаётся в системе — просрочка никогда не выгоняет, — но место больше не продлевается.',
  'workbench.serverAdmin.seat.absorbTitle': 'Поглотить это место в пул?',
  'workbench.serverAdmin.seat.absorbDescription':
    'Пользователь становится обычным местом из пула, а его личная лицензия перестаёт продлеваться здесь. Это нельзя отменить.',
  'workbench.serverAdmin.seat.absorbOk': 'Поглотить',
  'workbench.serverAdmin.seat.absorbCta': 'Поглотить в пул',
  'workbench.serverAdmin.seat.absorbed': 'Место поглощено в пул.',
  'workbench.serverAdmin.seat.absorbFailed': 'Не удалось поглотить место: {message}',

  // ── Deactivation ───────────────────────────────────────────────────
  'workbench.serverAdmin.deactivate.title': 'Деактивировать этого пользователя?',
  'workbench.serverAdmin.deactivate.description':
    'Его токены будут отозваны, а живые соединения закрыты. Чтобы допустить снова, добавьте тот же email заново.',
  'workbench.serverAdmin.deactivate.cta': 'Деактивировать',
  'workbench.serverAdmin.deactivate.done': 'Пользователь деактивирован. Его токены отозваны, живые соединения закрыты.',
  'workbench.serverAdmin.deactivate.failed': 'Не удалось деактивировать: {message}',

  // ── Grants editor ──────────────────────────────────────────────────
  'workbench.serverAdmin.grants.roleViewer': 'Наблюдатель',
  'workbench.serverAdmin.grants.roleEditor': 'Редактор',
  'workbench.serverAdmin.grants.roleOwner': 'Владелец',
  'workbench.serverAdmin.grants.none': 'Доступа к рабочим пространствам пока нет.',
  'workbench.serverAdmin.grants.idpTooltip':
    'Выдано сопоставлением поставщика удостоверений. Отзыв действует только до следующего входа через SSO, который применит его заново.',
  'workbench.serverAdmin.grants.workspacePlaceholder': 'Рабочее пространство',
  'workbench.serverAdmin.grants.everyWorkspace': 'Доступ выдан ко всем рабочим пространствам.',
  'workbench.serverAdmin.grants.grantFailed': 'Не удалось выдать доступ: {message}',
  'workbench.serverAdmin.grants.revokeFailed': 'Не удалось отозвать доступ: {message}',
  'workbench.serverAdmin.grants.remove': 'Удалить',
  'workbench.serverAdmin.grants.undo': 'Отменить',
  'workbench.serverAdmin.grants.addPlaceholder': 'Добавить в рабочее пространство',
  'workbench.serverAdmin.grants.add': 'Добавить',

  // ── Password modal ─────────────────────────────────────────────────
  'workbench.serverAdmin.password.setTitle': 'Задать пароль — {name}',
  'workbench.serverAdmin.password.resetTitle': 'Сбросить пароль — {name}',
  'workbench.serverAdmin.password.explainer':
    'Пользователь входит по email и этому паролю на веб-шлюзе сервера. Передайте его напрямую — на сервере он хранится в виде хеша и не может быть прочитан обратно.',
  'workbench.serverAdmin.password.placeholder': 'Новый пароль (не менее 8 символов)',
  'workbench.serverAdmin.password.setCta': 'Задать пароль',
  'workbench.serverAdmin.password.resetCta': 'Сбросить пароль',
  'workbench.serverAdmin.password.removeCta': 'Удалить пароль',
  'workbench.serverAdmin.password.setDone': 'Пароль задан.',
  'workbench.serverAdmin.password.removedDone': 'Пароль удалён.',
  'workbench.serverAdmin.password.updateFailed': 'Не удалось обновить пароль: {message}',
  'workbench.serverAdmin.password.needsEmail': 'Сначала задайте email — пользователи входят по нему.',
  'workbench.serverAdmin.password.label': 'Пароль',
  'workbench.serverAdmin.password.isSet': 'Задан',

  // ── Email modal (the client sign-in plan D5) ────────────────────────
  'workbench.serverAdmin.email.setTitle': 'Задать email — {name}',
  'workbench.serverAdmin.email.explainer':
    'Пользователи входят по своему email — на странице сервера и из каждого клиента. Без email этот пользователь не сможет войти ни одним способом.',
  'workbench.serverAdmin.email.setCta': 'Задать email',
  'workbench.serverAdmin.email.setDone': 'Email задан.',
  'workbench.serverAdmin.email.updateFailed': 'Не удалось задать email: {message}',

  // ── Git email modal ────────────────────────────────────────────────
  'workbench.serverAdmin.gitEmail.setTitle': 'Задать email для Git — {name}',
  'workbench.serverAdmin.gitEmail.changeTitle': 'Изменить email для Git — {name}',
  'workbench.serverAdmin.gitEmail.explainer':
    'Коммиты с работой этого пользователя подписываются этим адресом, чтобы они связывались с его профилем на Git-хостинге. Без него используется email из каталога, затем адрес noreply.',
  'workbench.serverAdmin.gitEmail.placeholder': 'email автора коммитов',
  'workbench.serverAdmin.gitEmail.setCta': 'Задать email для Git',
  'workbench.serverAdmin.gitEmail.changeCta': 'Изменить email для Git',
  'workbench.serverAdmin.gitEmail.removeCta': 'Удалить переопределение',
  'workbench.serverAdmin.gitEmail.setDone': 'Email для Git задан.',
  'workbench.serverAdmin.gitEmail.removedDone': 'Переопределение email для Git удалено.',
  'workbench.serverAdmin.gitEmail.updateFailed': 'Не удалось обновить email для Git: {message}',
  'workbench.serverAdmin.gitEmail.label': 'Email для Git',
  'workbench.serverAdmin.gitEmail.sameAsEmail': 'Совпадает с email',

  // ── Functional roles ───────────────────────────────────────────────
  'workbench.serverAdmin.roles.daemonAdmin': 'Администратор',
  'workbench.serverAdmin.roles.createWorkspaces': 'Создание рабочих пространств',
  'workbench.serverAdmin.roles.daemonAdminGranted': 'Теперь администратор.',
  'workbench.serverAdmin.roles.daemonAdminRevoked': 'Роль администратора отозвана.',
  'workbench.serverAdmin.roles.createWorkspacesGranted': 'Теперь может создавать рабочие пространства.',
  'workbench.serverAdmin.roles.createWorkspacesRevoked': 'Больше не может создавать рабочие пространства.',
  'workbench.serverAdmin.roles.lastAdmin':
    'это единственный администратор — сначала назначьте администратором кого-то другого',
  'workbench.serverAdmin.roles.updateFailed': 'Не удалось изменить роль: {message}',
  'workbench.serverAdmin.roles.daemonAdminSays':
    'Управляет пользователями, устройствами и отчётами. Сама по себе не открывает ни одного рабочего пространства.',
  'workbench.serverAdmin.roles.createWorkspacesSays': 'Может создавать новые рабочие пространства в этой организации.',

  // ── Git section ────────────────────────────────────────────────────
  'workbench.serverAdmin.git.sectionTitle': 'Git',
  'workbench.serverAdmin.git.workspaceLabel': 'Рабочее пространство',
  'workbench.serverAdmin.git.description':
    'Каждое рабочее пространство этого сервера и папка, в которой фиксируется его работа. Пути находятся на диске сервера.',
  'workbench.serverAdmin.git.searchPlaceholder': 'Поиск рабочих пространств',
  'workbench.serverAdmin.git.noMatch': 'Нет подходящих рабочих пространств.',
  'workbench.serverAdmin.git.empty': 'На этом сервере пока нет рабочих пространств',
  'workbench.serverAdmin.git.columnBranch': 'Ветка',
  'workbench.serverAdmin.git.columnChanges': 'Изменения',
  'workbench.serverAdmin.git.columnRemote': 'Удалённая',
  'workbench.serverAdmin.git.columnLastCommit': 'Последний коммит',
  'workbench.serverAdmin.git.noFolder': 'Нет папки',
  'workbench.serverAdmin.git.withFolder': 'С папкой',
  'workbench.serverAdmin.git.detached': 'Отсоединено',
  'workbench.serverAdmin.git.clean': 'Чисто',
  'workbench.serverAdmin.git.uncommitted': 'Не зафиксировано: {count}',
  'workbench.serverAdmin.git.uncommittedChanges': 'Незафиксированные изменения',
  'workbench.serverAdmin.git.inSync': 'Синхронизировано',
  'workbench.serverAdmin.git.ahead': 'Впереди на {count}',
  'workbench.serverAdmin.git.behind': 'Позади на {count}',
  'workbench.serverAdmin.git.filterAhead': 'Впереди',
  'workbench.serverAdmin.git.filterBehind': 'Позади',
  'workbench.serverAdmin.git.noRemote': 'Нет удалённой ветки',
  'workbench.serverAdmin.git.noCommits': 'Коммитов пока нет',
  'workbench.serverAdmin.git.recentCommits': 'Последние коммиты',
  'workbench.serverAdmin.git.onBranch': 'На ветке',
  'workbench.serverAdmin.git.pickBranch': 'Выберите ветку',
  'workbench.serverAdmin.git.showMore': 'Показать больше',
  'workbench.serverAdmin.git.showFewer': 'Показать меньше',

  // ── Audit reports ──────────────────────────────────────────────────
  'workbench.serverAdmin.audit.description':
    'Каждое решение о правах, принятое этим сервером, и каждый допуск устройства — сначала новые.',
  'workbench.serverAdmin.audit.capAdmission': 'Допуск (подключение)',
  'workbench.serverAdmin.audit.capAdminPlane': 'Плоскость администрирования',
  'workbench.serverAdmin.audit.capOperatorPlane': 'Только оператор',
  'workbench.serverAdmin.audit.capSsoGrant': 'Выдача через SSO (сопоставление)',
  'workbench.serverAdmin.audit.capSsoRevoke': 'Отзыв через SSO (сопоставление)',
  'workbench.serverAdmin.audit.capSsoAdmin': 'Администратор через SSO (объявлено)',
  'workbench.serverAdmin.audit.capDeviceLogin': 'Вход с устройства (одобрен)',
  'workbench.serverAdmin.audit.capWorkspaceRead': 'Чтение рабочего пространства',
  'workbench.serverAdmin.audit.capWorkspaceWrite': 'Запись в рабочее пространство',
  'workbench.serverAdmin.audit.capWorkspaceList': 'Список рабочих пространств',
  'workbench.serverAdmin.audit.searchPlaceholder': 'Поиск по всему журналу',
  'workbench.serverAdmin.audit.rangeLastHour': 'Последний час',
  'workbench.serverAdmin.audit.rangeLast24Hours': 'Последние 24 часа',
  'workbench.serverAdmin.audit.rangeLast7Days': 'Последние 7 дней',
  'workbench.serverAdmin.audit.rangeLast30Days': 'Последние 30 дней',
  'workbench.serverAdmin.audit.colWhen': 'Когда',
  'workbench.serverAdmin.audit.colOutcome': 'Результат',
  'workbench.serverAdmin.audit.colEvent': 'Событие',
  'workbench.serverAdmin.audit.colCapability': 'Возможность',
  'workbench.serverAdmin.audit.colWorkspace': 'Рабочее пространство',
  'workbench.serverAdmin.audit.outcomeAllowed': 'Разрешено',
  'workbench.serverAdmin.audit.outcomeDenied': 'Отказано',
  'workbench.serverAdmin.audit.reasonNoCurrentUser': 'Никто не вошёл в систему',
  'workbench.serverAdmin.audit.reasonWorkspaceIdRequired': 'Рабочее пространство не указано',
  'workbench.serverAdmin.audit.reasonNoWorkspaceRole': 'Не участник рабочего пространства',
  'workbench.serverAdmin.audit.reasonInsufficientRole': 'Роль этого не позволяет',
  'workbench.serverAdmin.audit.reasonWorkspaceCreateNotGranted': 'Не может создавать рабочие пространства',
  'workbench.serverAdmin.audit.reasonNotAdmin': 'Не администратор сервера',
  'workbench.serverAdmin.audit.reasonNotOperator': 'Это может только оператор сервера',
  'workbench.serverAdmin.audit.reasonUnknownCapability': 'Сервер не знает такого права',
  'workbench.serverAdmin.audit.reasonAuthRequired': 'Вход не выполнен',
  'workbench.serverAdmin.audit.reasonSeatLimit': 'Сервер достиг предела мест',
  'workbench.serverAdmin.audit.reasonServiceLimit': 'Сервер достиг предела служебных учётных записей',
  'workbench.serverAdmin.audit.reasonPersonalSeatsDisabled': 'Личные места отключены',
  'workbench.serverAdmin.audit.reasonPersonalLicenseInvalid': 'Ключ личного места недействителен',
  'workbench.serverAdmin.audit.reasonPersonalLicenseMismatch': 'Ключ личного места принадлежит другому человеку',
  'workbench.serverAdmin.audit.reasonPersonalLicenseNoIdentity': 'В ключе личного места никто не указан',
  'workbench.serverAdmin.audit.openAsked': 'Что запрошено',
  'workbench.serverAdmin.audit.openWho': 'Кто, где и когда',
  'workbench.serverAdmin.audit.openLine': 'Строка в том виде, как её пишет экспорт',
  'workbench.serverAdmin.audit.factPermission': 'Право',
  'workbench.serverAdmin.audit.factReason': 'Причина',
  'workbench.serverAdmin.audit.factUserId': 'ID пользователя',
  'workbench.serverAdmin.audit.factWorkspaceId': 'ID рабочего пространства',
  'workbench.serverAdmin.audit.noSuchUser': 'Такого пользователя нет в каталоге',
  'workbench.serverAdmin.audit.refresh': 'Обновить',
  'workbench.serverAdmin.audit.exportJsonl': 'Экспорт в JSONL',
  'workbench.serverAdmin.audit.empty': 'Записей аудита пока нет',
  'workbench.serverAdmin.audit.noMatch': 'Ни одна запись аудита не совпадает.',
  'workbench.serverAdmin.audit.readingOlder': 'Чтение более ранних записей…',
  'workbench.serverAdmin.audit.endOfLog': 'Конец журнала',

  // ── What narrows a list, on every Administration page that is one ──
  'workbench.serverAdmin.list.countShown': '{shown} из {total}',
  'workbench.serverAdmin.list.countAndMore': '{count}+',
  'workbench.serverAdmin.list.filterBy': 'Фильтр: {column}',
  'workbench.serverAdmin.list.clear': 'Очистить',
  'workbench.serverAdmin.list.clearFilters': 'Очистить фильтры',
  'workbench.serverAdmin.list.last24Hours': 'Последние 24 часа',
  'workbench.serverAdmin.list.last7Days': 'Последние 7 дней',
  'workbench.serverAdmin.list.over30Days': 'Более 30 дней назад',
  'workbench.serverAdmin.list.never': 'Никогда',
  'workbench.serverAdmin.list.unknownType': 'Неизвестно',
  'workbench.serverAdmin.list.noAccess': 'Нет доступа',

  // ── Paired devices page ────────────────────────────────────────────
  'workbench.serverAdmin.devices.searchPlaceholder': 'Поиск по метке или пользователю',
  'workbench.serverAdmin.devices.groupDevices': 'Устройства',
  'workbench.serverAdmin.devices.groupSessions': 'Сеансы входа',
  'workbench.serverAdmin.devices.countEnded': 'Отозванные или истёкшие',
  'workbench.serverAdmin.devices.devicesHint': 'Каждое подключается со своим токеном доступа.',
  'workbench.serverAdmin.devices.sessionsHint': 'Сеанс начинается со входа и завершается сам или при отзыве.',
  'workbench.serverAdmin.devices.endedHint': 'Они больше не могут подключиться; хранятся для истории.',
  'workbench.serverAdmin.devices.columnDevice': 'Устройство',
  'workbench.serverAdmin.devices.columnStatus': 'Состояние',
  'workbench.serverAdmin.devices.columnLastUsed': 'Последнее использование',
  'workbench.serverAdmin.devices.stateConnected': 'Подключено',
  'workbench.serverAdmin.devices.stateNotConnected': 'Не подключено',
  'workbench.serverAdmin.devices.stateRevoked': 'Отозван',
  'workbench.serverAdmin.devices.stateExpired': 'Истёк',
  'workbench.serverAdmin.devices.neverUsed': 'Не использовался',
  'workbench.serverAdmin.devices.neverSeen': 'Не было активности',
  'workbench.serverAdmin.devices.noUser': 'Без пользователя',
  'workbench.serverAdmin.devices.noLabel': 'Без метки',
  'workbench.serverAdmin.devices.kind.extension': 'Расширение браузера',
  'workbench.serverAdmin.devices.kind.desktop': 'Настольное приложение',
  'workbench.serverAdmin.devices.kind.web': 'Вкладка браузера',
  'workbench.serverAdmin.devices.kind.cli': 'Командная строка',
  'workbench.serverAdmin.devices.kind.daemon': 'Сервер',
  'workbench.serverAdmin.devices.kind.agent': 'Агент',
  'workbench.serverAdmin.devices.runsOn': '{what} на {os}',
  'workbench.serverAdmin.devices.factLabel': 'Метка',
  'workbench.serverAdmin.devices.factId': 'ID',
  'workbench.serverAdmin.devices.empty': 'Устройств пока нет',
  'workbench.serverAdmin.devices.emptyHint':
    'Создайте токен и вставьте его на устройстве или сопрягите устройство и введите на нём код.',
  'workbench.serverAdmin.devices.emptySessions': 'Нет открытых сеансов входа',
  'workbench.serverAdmin.devices.emptyEnded': 'Ничего не отозвано и не истекло',
  'workbench.serverAdmin.devices.noMatch': 'Нет подходящих устройств и сеансов.',
  'workbench.serverAdmin.devices.generateSays':
    'Токен — это секрет, который вы сами вставляете на устройстве или передаёте скрипту. Он показывается один раз.',
  'workbench.serverAdmin.devices.generateNamePlaceholder': 'напр. CI deploy',
  'workbench.serverAdmin.devices.advanced': 'Дополнительно',
  'workbench.serverAdmin.devices.new.ownerLabel': 'Для кого это?',
  'workbench.serverAdmin.devices.new.ownerRequired': 'Выберите, для кого это.',
  'workbench.serverAdmin.devices.new.ownerPeople': 'Люди',
  'workbench.serverAdmin.devices.new.ownerServices': 'Служебные учётные записи',
  'workbench.serverAdmin.devices.new.ownerNobodyGroup': 'Никто',
  'workbench.serverAdmin.devices.new.ownerNobody': 'Никто — сам сервер',
  'workbench.serverAdmin.devices.new.ownerSaysUser': 'Подключается как {name} и может то же, что {name}.',
  'workbench.serverAdmin.devices.new.ownerSaysNobody':
    'Подключается как сам сервер и может всё, что может администратор.',
  'workbench.serverAdmin.devices.new.nameLabel': 'Имя',
  'workbench.serverAdmin.devices.new.nameRequired': 'Дайте ему имя.',
  'workbench.serverAdmin.devices.new.nameHint': 'Под этим именем оно показано в списке.',
  'workbench.serverAdmin.devices.new.kindLabel': 'Что вы подключаете?',
  'workbench.serverAdmin.devices.new.kindRequired': 'Выберите, что вы подключаете.',
  'workbench.serverAdmin.devices.new.kindCli': 'Командная строка или скрипт',
  'workbench.serverAdmin.devices.new.kindSays.browsers': 'Chrome, Edge, Firefox или Safari',
  'workbench.serverAdmin.devices.new.kindSays.systems': 'macOS, Windows или Linux',
  'workbench.serverAdmin.devices.new.kindSays.desktop': 'Приложение на компьютере',
  'workbench.serverAdmin.devices.new.kindSays.extension': 'Приложение в браузере',
  'workbench.serverAdmin.devices.new.kindSays.cli': 'Скрипт, задание или терминал',
  'workbench.serverAdmin.devices.new.ownerSearch': 'Поиск людей и служебных учётных записей',
  'workbench.serverAdmin.devices.new.ownerNoMatch': 'Ничего не найдено.',
  'workbench.serverAdmin.devices.new.ownerNobodyUnder': 'Без пользователя: всё, что может администратор',
  'workbench.serverAdmin.devices.new.ownerChange': 'Изменить',
  'workbench.serverAdmin.devices.pair.says':
    'Устройство получает 6-значный код для ввода. Токен не проходит через ваши руки.',
  'workbench.serverAdmin.devices.pair.namePlaceholder': 'напр. Ноутбук Джейн',
  'workbench.serverAdmin.devices.pair.start': 'Получить код',
  'workbench.serverAdmin.devices.pair.waiting': 'Ожидание, пока устройство введёт код…',
  'workbench.serverAdmin.devices.pair.otherAddresses': 'Другие адреса этого сервера',
  'workbench.serverAdmin.devices.pair.thisComputer': 'этот компьютер',
  'workbench.serverAdmin.devices.pair.linkSays':
    'На устройстве нет поля для кода? Откройте на нём эту ссылку. Её страница выдаст токен для вставки.',
  'workbench.serverAdmin.devices.pair.pairedTitle': '{name}: сопряжение выполнено',
  'workbench.serverAdmin.devices.pair.pairedSays': 'Оно уже в списке и подключается само.',
  'workbench.serverAdmin.devices.pair.expiredTitle': 'Срок действия кода истёк',
  'workbench.serverAdmin.devices.pair.expiredSays': 'Ничего не сопряжено. Новый код действует 5 минут.',
  'workbench.serverAdmin.devices.pair.again': 'Получить новый код',
  'workbench.serverAdmin.devices.steps.settings': 'Настройки',
  'workbench.serverAdmin.devices.steps.address.lead': 'В поле',
  'workbench.serverAdmin.devices.steps.address.tail': 'введите этот адрес:',
  'workbench.serverAdmin.devices.steps.code.lead': 'Выберите',
  'workbench.serverAdmin.devices.steps.code.tail': 'и введите этот код:',
  'workbench.serverAdmin.devices.steps.token.lead': 'Выберите',
  'workbench.serverAdmin.devices.steps.token.tail': 'и вставьте токен.',
  'workbench.serverAdmin.devices.steps.command': 'На машине, где работает скрипт, выполните один раз:',
  'workbench.serverAdmin.devices.steps.commandOr': 'Или держите токен в OH_TOKEN там, где работает скрипт.',
  'workbench.serverAdmin.devices.summary.forUser': '{kind} · для {name}',
  'workbench.serverAdmin.devices.summary.forNobody': '{kind} · для самого сервера',
  'workbench.serverAdmin.devices.cards.open.title': 'Откройте {page}',
  'workbench.serverAdmin.devices.cards.open.lead': 'На устройстве в OpenHeaders откройте',
  'workbench.serverAdmin.devices.cards.open.tail': 'и перейдите в:',
  'workbench.serverAdmin.devices.cards.address.title': 'Введите адрес',
  'workbench.serverAdmin.devices.cards.address.unknown': 'Адрес этого сервера',
  'workbench.serverAdmin.devices.cards.code.title': 'Введите код',
  'workbench.serverAdmin.devices.cards.paste.title': 'Вставьте токен',
  'workbench.serverAdmin.devices.token.title': 'Токен',
  'workbench.serverAdmin.devices.token.once': 'показывается один раз',
  'workbench.serverAdmin.devices.revokeSessionBody':
    'Пользователь немедленно выходит из учётной записи и отключается. Чтобы вернуться, он входит снова.',
  'workbench.serverAdmin.devices.openClient': 'Клиент',
  'workbench.serverAdmin.devices.openToken': 'Токен',
  'workbench.serverAdmin.devices.openSession': 'Сеанс',
  'workbench.serverAdmin.devices.factKind': 'Тип',
  'workbench.serverAdmin.devices.factBrowser': 'Браузер',
  'workbench.serverAdmin.devices.factSystem': 'Операционная система',
  'workbench.serverAdmin.devices.factMachine': 'Имя компьютера',
  'workbench.serverAdmin.devices.factAdded': 'Добавлен',
  'workbench.serverAdmin.devices.factSignedIn': 'Вход',
  'workbench.serverAdmin.devices.factExpires': 'Истекает',
  'workbench.serverAdmin.devices.nothingSaid': 'Клиент не сообщил, что он собой представляет.',
} as const satisfies Catalog;
