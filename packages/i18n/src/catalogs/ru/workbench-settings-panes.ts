/**
 * Workbench settings — custom pane components — Russian. Extends the
 * ru register contract (`ru/shared.ts`). Mirrors
 * `catalogs/en/workbench-settings-panes.ts` key for key. Raw by
 * design: бэкенд keeps the back-end mint, демон = daemon, vault /
 * workflow-seed `seed` / `Org` as dev loanwords, networking
 * vocabulary (loopback, LAN, WAN, TLS, `ws://` / `wss://`), IANA port
 * constants (1024 / 49152 / 65535), IP literals, `MCP` / `SSO` /
 * `CLI` / `oh` / streamable HTTP, snippet filenames
 * (claude_desktop_config.json), the `oh-license.…` key prefix, git
 * command vocabulary (`git remote add`, `--no-verify`, HEAD), and the
 * {chord} / {token} / {url} holes. Settings paths quote the ru shell
 * mints («Резервное копирование и синхронизация › Синхронизация»);
 * место = seat, уровень = tier (бесплатный уровень); отозвать =
 * revoke; выпустить = mint (a token) reuses the chrome mint;
 * предустановка and сочетание reuse workbench-settings-defs-keyboard;
 * сопряжение = pair carries the shared mint (код сопряжения = pairing
 * code, Сопряжение по коду = the Pair-with-a-code button, повторное
 * сопряжение = re-pair); спрятать / коммит carried from the chrome.
 * MINTS: перевыпустить = rotate (a token); хранилище доверия = trust
 * store (carried); центр сертификации = certificate authority (CA raw
 * in chip contexts); спасательная ветка = rescue branch;
 * привилегированный помощник = privileged helper; предпросмотр
 * маршрута = route preview; связка ключей входа / системная связка
 * ключей = login / system keychain; незафиксированные изменения =
 * uncommitted changes (JetBrains ru); Сделать коммит = the commit
 * verb. Sandwich fragments: the pairing intro joins its chips with
 * its own spaces except between the settings-path chip and part2
 * (`,` in en), so part2 opens with the comma (`, укажите в поле`) and
 * the address chip reads as the field name; the remove-body /
 * fallback fragments open with a head noun (Это соединение
 * предоставляет / Нет варианта … на том устройстве?). Holes take a
 * head noun or a colon frame (Удалено: {label}; Синхронизация для
 * {orgs} прекращена; ветка {branch}; хост {host}; процесс {pid}).
 */

import { formatMessage, plural } from '../../runtime';
import type { Catalog } from '../../types';

export const workbenchSettingsPanes = {
  // ── Backend pane body ──────────────────────────────────────────────
  'workbench.settings.backendPane.learnMore': 'Подробнее',
  'workbench.settings.backendPane.rowMenuAria': 'Действия: {label}',
  'workbench.settings.backendPane.tierZero.title.extension': 'Этот браузер',
  'workbench.settings.backendPane.tierZero.title.desktop': 'Этот компьютер',
  'workbench.settings.backendPane.tierZero.title.web': 'Этот сервер',
  'workbench.settings.backendPane.tierZero.copy.extension':
    'Ваши рабочие пространства живут здесь. Их резервное копирование и синхронизация идут только через места ниже.',
  'workbench.settings.backendPane.tierZero.copy.desktop':
    'Ваши рабочие пространства живут в настольном приложении на этом компьютере. Их резервное копирование и ' +
    'синхронизация идут только через места ниже.',
  'workbench.settings.backendPane.tierZero.copy.web':
    'Ваши рабочие пространства живут на этом сервере. Каждый браузер и устройство, выполнившие вход сюда, работают с теми же копиями.',
  'workbench.settings.backendPane.tierZero.alwaysOn': 'Всегда включено',
  'workbench.settings.backendPane.tierZero.administer': 'Администрировать…',

  // ── Backend pane: connections list ─────────────────────────────────
  'workbench.settings.backendPane.connections.title': 'Синхронизируется с',
  'workbench.settings.backendPane.connections.connectDesktop': 'Подключить настольное приложение',
  'workbench.settings.backendPane.connections.signInServer': 'Войти на сервер…',
  'workbench.settings.backendPane.connections.emptyDesktopLine':
    'Синхронизация между браузерами на этом компьютере: подключите настольное приложение.',
  'workbench.settings.backendPane.connections.emptyServerLine':
    'Синхронизация между вашими устройствами или с командой: войдите на OpenHeaders Server.',
  'workbench.settings.backendPane.connections.menu.connect': 'Подключить',
  'workbench.settings.backendPane.connections.menu.disconnect': 'Отключить',
  'workbench.settings.backendPane.connections.menu.rename': 'Переименовать',
  'workbench.settings.backendPane.connections.menu.changeAddress': 'Изменить адрес…',
  'workbench.settings.backendPane.connections.menu.remove': 'Удалить…',
  'workbench.settings.backendPane.connections.rename.label': 'Имя соединения',
  'workbench.settings.backendPane.connections.place.desktopApp': 'Настольное приложение на этом компьютере',
  'workbench.settings.backendPane.placement.section': 'Новые рабочие пространства',
  'workbench.settings.backendPane.placement.label': 'Куда попадают',
  'workbench.settings.backendPane.placement.description':
    'Можно изменить в любой момент. Существующие рабочие пространства остаются на месте.',
  'workbench.settings.backendPane.connections.writeFailed': 'Не удалось сохранить соединение',
  'workbench.settings.backendPane.connections.status.connected': 'Подключено',
  'workbench.settings.backendPane.connections.status.connecting': 'Подключение…',
  'workbench.settings.backendPane.connections.status.authRequired': 'Нужно повторное сопряжение',
  'workbench.settings.backendPane.connections.status.error': 'Соединение потеряно',
  'workbench.settings.backendPane.connections.status.off': 'Выключено',
  'workbench.settings.backendPane.connections.autoConnect': 'Автоподключение',
  'workbench.settings.backendPane.connections.orgConflict':
    'Org «{org}» уже предоставляется через {provider} — не присоединена',
  'workbench.settings.backendPane.connections.removedBackend': 'удалённое соединение',
  'workbench.settings.backendPane.connections.identityChanged.pending':
    'По этому адресу отвечает другой сервер — теперь «{next}», раньше «{previous}». Не присоединён, пока вы не примете это.',
  'workbench.settings.backendPane.connections.identityChanged.accept': 'Принять новую идентичность',
  'workbench.settings.backendPane.connections.identityChanged.replaced':
    'Место {place} — другая установка, чем раньше — его прежние рабочие пространства сохранены как локальные копии.',
  'workbench.settings.backendPane.connections.identityChanged.dismiss': 'Скрыть',

  // ── Backend pane: the row in progress ──────────────────────────────
  'workbench.settings.backendPane.signInRow.address.label': 'Адрес сервера',
  'workbench.settings.backendPane.signInRow.address.placeholder': 'Адрес сервера — oh.example.com',
  'workbench.settings.backendPane.signInRow.signIn': 'Войти',
  'workbench.settings.backendPane.signInRow.tryAgain': 'Повторить',
  'workbench.settings.backendPane.signInRow.connectAgain': 'Подключить снова',
  'workbench.settings.backendPane.signInRow.pair': 'Сопрячь',
  'workbench.settings.backendPane.signInRow.openPlace': 'Открыть {place}',
  'workbench.settings.backendPane.signInRow.check.hint':
    'Адрес, который дал вам администратор: имя, имя:порт или ссылка на страницу сервера.',
  'workbench.settings.backendPane.signInRow.check.invalid.title': 'Это не читается как адрес.',
  'workbench.settings.backendPane.signInRow.check.invalid.detail': 'Имя, имя:порт или ссылка на страницу сервера.',
  'workbench.settings.backendPane.signInRow.check.looking': 'Поиск сервера по адресу {host}…',
  'workbench.settings.backendPane.signInRow.check.lookingQueued': 'Вход откроется, как только он ответит.',
  'workbench.settings.backendPane.signInRow.check.server': 'OpenHeaders Server',
  'workbench.settings.backendPane.signInRow.check.method.password':
    'Вы входите на его странице под своей учётной записью.',
  'workbench.settings.backendPane.signInRow.check.method.sso':
    'Вы входите на его странице через провайдера {provider}.',
  'workbench.settings.backendPane.signInRow.check.method.code':
    'Он принимает код сопряжения или токен от своего администратора.',
  'workbench.settings.backendPane.signInRow.check.insecure':
    'Без шифрования. Вход и ваши данные идут по сети в открытом виде.',
  'workbench.settings.backendPane.signInRow.check.connected.title': 'Уже подключено — {place}.',
  'workbench.settings.backendPane.signInRow.check.connected.detail.extension':
    'Этот браузер уже синхронизируется с этим сервером.',
  'workbench.settings.backendPane.signInRow.check.connected.detail.desktop':
    'Этот компьютер уже синхронизируется с этим сервером.',
  'workbench.settings.backendPane.signInRow.check.showInList': 'Показать в списке',
  'workbench.settings.backendPane.signInRow.check.desktopApp.title': 'Это настольное приложение на этом компьютере.',
  'workbench.settings.backendPane.signInRow.check.desktopApp.listed': 'Оно уже есть в списке.',
  'workbench.settings.backendPane.signInRow.check.desktopApp.offer': 'Оно подключается одним нажатием, без входа.',
  'workbench.settings.backendPane.signInRow.check.other.title': 'Хост {host} отвечает, но это не OpenHeaders Server.',
  'workbench.settings.backendPane.signInRow.check.other.detail': 'Используйте адрес страницы сервера.',
  'workbench.settings.backendPane.signInRow.check.unclaimed.title': 'У этого сервера ещё нет администратора.',
  'workbench.settings.backendPane.signInRow.check.unclaimed.detail':
    'Создайте его на странице сервера. Проверка повторится, когда вы вернётесь.',
  'workbench.settings.backendPane.signInRow.check.refused.title': 'Хост {host} отвечает, но не принимает это имя.',
  'workbench.settings.backendPane.signInRow.check.refused.detail':
    'Администратор добавляет имя в список разрешённых хостов сервера. IP-адрес сервера работает и без этого.',
  'workbench.settings.backendPane.signInRow.waiting.window': 'Ожидание вас в браузере…',
  'workbench.settings.backendPane.signInRow.waiting.code': 'Подтвердите код в браузере…',
  'workbench.settings.backendPane.signInRow.waiting.openAgain': 'Открыть страницу снова',
  'workbench.settings.backendPane.signInRow.waiting.codeLabel': 'Код входа',
  'workbench.settings.backendPane.signInRow.waiting.linkHint': 'Браузер не открылся?',
  'workbench.settings.backendPane.signInRow.syncing': 'Синхронизация рабочих пространств…',
  'workbench.settings.backendPane.signInRow.syncingAs':
    'Выполнен вход как {person}. Синхронизация рабочих пространств…',
  'workbench.settings.backendPane.signInRow.credential.offer': 'Есть код сопряжения или токен?',
  'workbench.settings.backendPane.signInRow.credential.codeLabel': 'Код сопряжения',
  'workbench.settings.backendPane.signInRow.credential.tokenLabel': 'Токен',
  'workbench.settings.backendPane.signInRow.credential.tokenPlaceholder': 'Вставьте токен',
  'workbench.settings.backendPane.signInRow.credential.useToken': 'Использовать токен',
  'workbench.settings.backendPane.signInRow.credential.useCode': 'Использовать код сопряжения',
  'workbench.settings.backendPane.signInRow.credential.usePage': 'Войти на странице сервера',
  'workbench.settings.backendPane.signInRow.credential.codeRefused': 'Этот код не принят.',
  'workbench.settings.backendPane.signInRow.credential.tokenRefused': 'Этот токен не принят.',
  'workbench.settings.backendPane.signInRow.credential.refusedDetail': 'Получите новый и попробуйте снова.',
  'workbench.settings.backendPane.signInRow.landed.synced': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: 'Синхронизировано {count} рабочее пространство.',
      few: 'Синхронизировано {count} рабочих пространства.',
      many: 'Синхронизировано {count} рабочих пространств.',
      other: 'Синхронизировано {count} рабочих пространств.',
    }),
  'workbench.settings.backendPane.signInRow.landed.open': 'Открыто рабочее пространство {name}.',
  'workbench.settings.backendPane.signInRow.landed.none.title':
    'С вами пока не поделились ни одним рабочим пространством.',
  'workbench.settings.backendPane.signInRow.landed.none.detail': 'Доступ к ним выдаёт администратор.',
  'workbench.settings.backendPane.signInRow.landed.signedInAs': 'Выполнен вход как {person}.',
  'workbench.settings.backendPane.signInRow.landed.signedInAgainAs': 'Снова выполнен вход как {person}.',
  'workbench.settings.backendPane.signInRow.landed.notYou': 'Это не вы?',
  'workbench.settings.backendPane.signInRow.landed.dismiss': 'Скрыть',
  'workbench.settings.backendPane.signInRow.check.silent.title': 'По адресу {host} ничего не ответило.',
  'workbench.settings.backendPane.signInRow.check.silent.detail':
    'Проверьте адрес и то, что это устройство находится в сети сервера или в его сети VPN.',
  'workbench.settings.backendPane.signInRow.check.throttled.title':
    'Хост {host} пока отклоняет запросы с этого устройства.',
  'workbench.settings.backendPane.signInRow.check.throttled.detail': 'Повторите позже.',
  'workbench.settings.backendPane.signInRow.ending.declined': 'Вход отклонён на странице сервера.',
  'workbench.settings.backendPane.signInRow.ending.closed': 'Вход в браузере не был завершён.',
  'workbench.settings.backendPane.signInRow.ending.expired': 'Запрос на вход истёк до подтверждения.',
  'workbench.settings.backendPane.signInRow.ending.lost': 'Сервер больше не хранит этот запрос на вход.',
  'workbench.settings.backendPane.signInRow.ending.tooManyPending.title':
    'На хосте {host} слишком много ожидающих входов.',
  'workbench.settings.backendPane.signInRow.ending.tooManyPending.detail': 'Повторите через несколько минут.',
  'workbench.settings.backendPane.signInRow.ending.forbidden':
    'Хост {host} отклонил запрос на вход с этого устройства.',
  'workbench.settings.backendPane.signInRow.ending.error': 'Не удалось начать вход.',
  'workbench.settings.backendPane.signInRow.ending.blocked.title':
    'Вход выполнен, но постоянное соединение заблокировано.',
  'workbench.settings.backendPane.signInRow.ending.blocked.detail':
    'Прокси перед сервером должен пропускать соединения WebSocket.',
  'workbench.settings.backendPane.signInRow.ending.credentialRefused': 'Сервер не принял этот вход.',
  'workbench.settings.backendPane.signInRow.ending.serverNewer.title.extension': 'Этот сервер новее этого расширения.',
  'workbench.settings.backendPane.signInRow.ending.serverNewer.title.desktop': 'Этот сервер новее этого приложения.',
  'workbench.settings.backendPane.signInRow.ending.serverNewer.detail.extension': 'Обновите расширение, затем войдите.',
  'workbench.settings.backendPane.signInRow.ending.serverNewer.detail.desktop': 'Обновите приложение, затем войдите.',
  'workbench.settings.backendPane.signInRow.ending.serverOlder.title.extension': 'Этот сервер старее этого расширения.',
  'workbench.settings.backendPane.signInRow.ending.serverOlder.title.desktop': 'Этот сервер старее этого приложения.',
  'workbench.settings.backendPane.signInRow.ending.serverOlder.detail':
    'Администратор обновляет сервер, затем вы входите.',
  'workbench.settings.backendPane.signInRow.desktop.pairing': 'Сопряжение…',
  'workbench.settings.backendPane.signInRow.desktop.notPaired': 'Не сопряжено',
  'workbench.settings.backendPane.signInRow.desktop.unanswered.title':
    'Настольное приложение не ответило или не смогло проверить этот браузер.',
  'workbench.settings.backendPane.signInRow.desktop.unanswered.detail':
    'Откройте его на этом компьютере и повторите попытку.',
  'workbench.settings.backendPane.signInRow.desktop.verifiedOnly':
    'Код сопряжения здесь недоступен: включён параметр «Требовать проверенное сопряжение».',
  'workbench.settings.backendPane.signInRow.desktop.useCode': 'Выполнить сопряжение по коду',
  'workbench.settings.backendPane.signInRow.desktop.useHandOff': 'Попробовать автоматическое сопряжение',
  'workbench.settings.backendPane.signInRow.desktop.codeLabel':
    'Код сопряжения — из настольного приложения: Резервное копирование и синхронизация › Ваши устройства › Сопрячь устройство',
  'workbench.settings.backendPane.signInRow.desktop.toast.connected': 'Подключено к настольному приложению.',
  'workbench.settings.backendPane.signInRow.repair.signInNeeded': 'Нужен вход',
  'workbench.settings.backendPane.signInRow.repair.pairingNeeded': 'Нужно сопряжение',
  'workbench.settings.backendPane.signInRow.repair.signInAgain': 'Войти снова',
  'workbench.settings.backendPane.signInRow.repair.pairAgain': 'Сопрячь снова',
  'workbench.settings.backendPane.signInRow.repair.checking': 'Проверка…',
  'workbench.settings.backendPane.signInRow.change.placeholder': 'Новый адрес',
  'workbench.settings.backendPane.signInRow.change.staysConnected':
    'Место {place} остаётся подключённым по текущему адресу, пока вы не сохраните.',
  'workbench.settings.backendPane.signInRow.change.answers': 'Место {place} отвечает по этому адресу.',
  'workbench.settings.backendPane.signInRow.change.current': 'Это его текущий адрес.',
  'workbench.settings.backendPane.signInRow.change.different.title': 'По этому адресу отвечает другой сервер.',
  'workbench.settings.backendPane.signInRow.change.different.detail':
    'Подключите его как отдельное соединение, выполнив вход.',
  'workbench.settings.backendPane.signInRow.change.blocked': 'Постоянное соединение по этому адресу заблокировано.',
  'workbench.settings.backendPane.signInRow.change.saved': 'Подключено по новому адресу.',
  'workbench.settings.backendPane.signInRow.toast.connected': ({ place, count }, locale) =>
    plural(locale, Number(count), {
      one: `Подключено к ${String(place)}. Синхронизировано {count} рабочее пространство.`,
      few: `Подключено к ${String(place)}. Синхронизировано {count} рабочих пространства.`,
      many: `Подключено к ${String(place)}. Синхронизировано {count} рабочих пространств.`,
      other: `Подключено к ${String(place)}. Синхронизировано {count} рабочих пространств.`,
    }),
  'workbench.settings.backendPane.signInRow.toast.connectedNone':
    'Подключено к {place}. С вами пока не поделились ни одним рабочим пространством.',
  'workbench.settings.backendPane.signInRow.toast.signedInAgain': 'Снова выполнен вход: {place}.',

  // ── Backend pane: probe-gated enable ───────────────────────────────
  'workbench.settings.backendPane.enable.orgNotJoined':
    'Соединение с {label} установлено, но его Org не присоединена — см. строку соединения.',

  // ── Backend pane: remove flow ──────────────────────────────────────
  'workbench.settings.backendPane.remove.confirmTitle': 'Удалить {label}?',
  'workbench.settings.backendPane.remove.confirmBody':
    'Его адрес и сопряжение будут забыты. Из него ещё ничего не синхронизировалось.',
  'workbench.settings.backendPane.remove.aria': 'Удалить {label}',
  'workbench.settings.backendPane.remove.removed': 'Удалено: {label}.',
  'workbench.settings.backendPane.remove.workspaceCount': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} рабочее пространство',
      few: '{count} рабочих пространства',
      many: '{count} рабочих пространств',
      other: '{count} рабочих пространств',
    }),
  'workbench.settings.backendPane.remove.body.prefix': 'Это соединение предоставляет',
  'workbench.settings.backendPane.remove.body.suffix':
    'и на это устройство синхронизировано: {workspaces}. Его собственные данные никогда не затрагиваются — выберите, что делать с локальными копиями.',
  'workbench.settings.backendPane.remove.outcomeAria': 'Результат удаления',
  'workbench.settings.backendPane.remove.recommendedBadge': 'Рекомендуется',
  'workbench.settings.backendPane.remove.keep.title': 'Оставить локальные копии',
  'workbench.settings.backendPane.remove.keep.description':
    'Синхронизация для {orgs} прекращается. На этом устройстве остаются как автономные локальные данные: {workspaces}.',
  'workbench.settings.backendPane.remove.discard.title': 'Удалить локальные копии',
  'workbench.settings.backendPane.remove.discard.description':
    'Каждое рабочее пространство сначала сохраняется в скачиваемый файл резервной копии, затем удаляется с этого устройства. ' +
    'Повторное подключение позже снова синхронизирует их сюда.',
  'workbench.settings.backendPane.remove.discard.includeSecrets':
    'Включить секреты vault в файлы резервных копий (открытым текстом — храните файлы в безопасности)',
  'workbench.settings.backendPane.remove.removeBackend': 'Удалить соединение',
  'workbench.settings.backendPane.remove.backupThenRemove': 'Создать резервную копию и удалить',
  'workbench.settings.backendPane.remove.progress.removing': 'Удаление соединения…',
  'workbench.settings.backendPane.remove.progress.preparing': 'Подготовка резервных копий…',
  'workbench.settings.backendPane.remove.progress.backingUp': 'Резервное копирование «{name}»…',
  'workbench.settings.backendPane.remove.progress.deleting': 'Удаление «{name}»…',
  'workbench.settings.backendPane.remove.keepDone':
    'Удалено: {label}. Синхронизация для {orgs} прекращена; на этом устройстве остаётся: {workspaces}.',
  'workbench.settings.backendPane.remove.discardDone':
    'Удалено: {label}. Сохранено в резервную копию и удалено: {workspaces}; привязка к {orgs} снята.',
  'workbench.settings.backendPane.remove.discardStayedTitle': ({ label, count }, locale) =>
    plural(locale, Number(count), {
      one: `Удалено: ${String(label)}, но осталось {count} рабочее пространство`,
      few: `Удалено: ${String(label)}, но осталось {count} рабочих пространства`,
      many: `Удалено: ${String(label)}, но осталось {count} рабочих пространств`,
      other: `Удалено: ${String(label)}, но осталось {count} рабочих пространств`,
    }),
  'workbench.settings.backendPane.remove.discardStayedBody':
    'Не удалось удалить: {names}. Они остаются локальными данными.',
  'workbench.settings.backendPane.remove.backupFailedTitle': 'Не удалось создать резервную копию «{name}»',
  'workbench.settings.backendPane.remove.backupFailedBody': 'Экспорт не завершился. Ничего не удалено.',

  // ── Backend pane: pair with a code ─────────────────────────────────
  'workbench.settings.backendPane.pair.pairWithCode': 'Сопряжение по коду',
  'workbench.settings.backendPane.pair.fail.generic': 'Сопряжение не удалось. Попробуйте снова.',

  // ── Backend pane: port validation hints ────────────────────────────
  // The IANA boundary numbers (1024 / 49152 / 65535) are protocol
  // constants, embedded literally rather than interpolated.
  'workbench.settings.backendPane.port.missing': 'Введите порт.',
  'workbench.settings.backendPane.port.notInteger': 'Порт должен быть целым числом.',
  'workbench.settings.backendPane.port.privileged':
    'Порты ниже 1024 привилегированные и требуют повышенных прав — выберите 1024 или выше.',
  'workbench.settings.backendPane.port.aboveMax': 'Порт должен быть не больше 65535.',
  'workbench.settings.backendPane.port.ephemeral':
    'Порты 49152–65535 — диапазон, который ОС выдаёт для исходящих соединений; слушатель на них может периодически не привязываться. Порт из диапазона 1024–49151 надёжнее.',

  // ── Backend pane: LAN-peers confirm ────────────────────────────────
  'workbench.settings.backendPane.lan.confirmTitle': 'Разрешить пиров из LAN?',
  'workbench.settings.backendPane.lan.confirmOk': 'Разрешить пиров из LAN',
  'workbench.settings.backendPane.lan.confirmCancel': 'Оставить только loopback',
  'workbench.settings.backendPane.lan.confirmBody':
    'Настольное приложение будет слушать на каждом интерфейсе локальной сети, чтобы другие устройства в вашей сети могли подключаться. ' +
    'Каждое соединение, из вашей сети или с этого компьютера, должно предъявить сопряжённый токен; пути без ' +
    'токена нет. Устройства сопрягаются по коду, который показывает приложение (или вставляют токен в разделе «Резервное копирование и синхронизация › Синхронизация»).',

  // ── Backend pane: offline fallback order ───────────────────────────
  'workbench.settings.backendPane.fallback.empty':
    'Хосты ещё не добавились. Браузер попадает в этот список, когда держит seed эксклюзивного рабочего процесса Live в этом рабочем пространстве.',
  'workbench.settings.backendPane.fallback.saveFailed': 'Не удалось сохранить новый порядок',
  'workbench.settings.backendPane.fallback.removeFailed': 'Не удалось удалить хост',
  'workbench.settings.backendPane.fallback.dragAria': 'Перетащите, чтобы изменить порядок',
  'workbench.settings.backendPane.fallback.selfTag': 'Этот браузер',
  'workbench.settings.backendPane.fallback.pruneTitle': 'Удалить этот хост?',
  'workbench.settings.backendPane.fallback.pruneBody':
    'Он добавится снова автоматически, если всё ещё держит seed эксклюзивного рабочего процесса.',

  // ── Keymap pane body ───────────────────────────────────────────────
  'workbench.settings.keymapPane.searchPlaceholder': 'Поиск сочетаний',
  'workbench.settings.keymapPane.noMatches': 'Нет сочетаний по вашему запросу.',
  'workbench.settings.keymapPane.recording': 'Нажмите клавиши…',
  'workbench.settings.keymapPane.unbound': 'Не назначено',
  'workbench.settings.keymapPane.recordTip': 'Нажмите, чтобы записать новое сочетание',
  'workbench.settings.keymapPane.recordAria': 'Изменить сочетание для {label}',
  'workbench.settings.keymapPane.unbind': 'Удалить сочетание',
  'workbench.settings.keymapPane.unbindAria': 'Удалить сочетание для {label}',
  'workbench.settings.keymapPane.resetAria': 'Сбросить сочетание для {label}',
  'workbench.settings.keymapPane.conflictSummary': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} сочетание имеет конфликтующее назначение',
      few: '{count} сочетания имеют конфликтующие назначения',
      many: '{count} сочетаний имеют конфликтующие назначения',
      other: '{count} сочетаний имеют конфликтующие назначения',
    }),
  'workbench.settings.keymapPane.conflictShowOnly': 'Показать конфликты',
  'workbench.settings.keymapPane.conflictShowAll': 'Показать все сочетания',
  'workbench.settings.keymapPane.conflictBadgeAria': 'Конфликт сочетаний',
  'workbench.settings.keymapPane.conflictTooltip': 'Также назначено: {labels}',
  'workbench.settings.keymapPane.reservedBadgeAria': 'Зарезервированное сочетание',
  'workbench.settings.keymapPane.reservedBrowser':
    'Браузер резервирует это сочетание — он может обработать его раньше, чем оно дойдёт до приложения.',
  'workbench.settings.keymapPane.reservedSystem':
    'Операционная система резервирует это сочетание — она может обработать его раньше, чем оно дойдёт до приложения.',
  'workbench.settings.keymapPane.editorKeyBadgeAria': 'Клавиша редактора кода',
  'workbench.settings.keymapPane.editorKeyTaken':
    'В редакторе кода это сочетание срабатывает вместо собственной клавиши редактора: {action}.',
  'workbench.settings.keymapPane.editorKeyOwn':
    'В редакторе кода это сочетание — собственная клавиша редактора: {action}.',
  'workbench.settings.keymapPane.editorAction.twoKeyShortcuts': 'Двухклавишные сочетания',
  'workbench.settings.keymapPane.editorAction.outdentLine': 'Уменьшить отступ строки',
  'workbench.settings.keymapPane.editorAction.indentLine': 'Увеличить отступ строки',
  'workbench.settings.keymapPane.editorAction.blockComment': 'Переключить блочный комментарий',
  'workbench.settings.keymapPane.menuKeyBadgeAria': 'Клавиша меню',
  'workbench.settings.keymapPane.menuKeyTaken':
    'Это сочетание срабатывает вместо собственной клавиши меню приложения: {item}.',
  'workbench.settings.keymapPane.menuKeyOwn': 'Это сочетание — собственная клавиша меню приложения: {item}.',
  'workbench.settings.keymapPane.menuItem.closeWindow': 'Закрыть окно',
  'workbench.settings.keymapPane.textViewKeyBadgeAria': 'Клавиша текста или вида',
  'workbench.settings.keymapPane.textViewKeyTaken': 'Это сочетание срабатывает вместо команды: {item}.',
  'workbench.settings.keymapPane.textViewKeyOwn': 'Это сочетание — клавиша команды: {item}.',
  'workbench.settings.keymapPane.textViewKey.cut': 'Вырезать',
  'workbench.settings.keymapPane.textViewKey.paste': 'Вставить',
  'workbench.settings.keymapPane.textViewKey.selectAll': 'Выбрать все',
  'workbench.settings.keymapPane.textViewKey.undo': 'Отменить',
  'workbench.settings.keymapPane.textViewKey.redo': 'Повторить',
  'workbench.settings.keymapPane.textViewKey.zoomIn': 'Увеличить',
  'workbench.settings.keymapPane.textViewKey.zoomOut': 'Уменьшить',
  'workbench.settings.keymapPane.alwaysAnswers': 'Также срабатывает в терминале и в поле поиска редактора кода.',
  'workbench.settings.keymapPane.alwaysAnswersFindBox': 'Также срабатывает в поле поиска редактора кода.',
  'workbench.settings.keymapPane.lookupTip': 'Найти действие, нажав его сочетание',
  'workbench.settings.keymapPane.lookupAria': 'Найти действие по сочетанию',
  'workbench.settings.keymapPane.lookupEmpty': 'На {chord} не назначено ни одно действие.',
  'workbench.settings.keymapPane.conflictPrompt': 'Сочетание {chord} уже назначено: {labels}',
  'workbench.settings.keymapPane.conflictReassign': 'Переназначить',
  'workbench.settings.keymapPane.conflictKeepBoth': 'Оставить оба',
  'workbench.settings.keymapPane.presetAria': 'Предустановка раскладки',
  'workbench.settings.keymapPane.presetSection': 'Раскладка',
  'workbench.settings.keymapPane.presetRestore': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: 'Восстановить предустановку ({count} изменение)',
      few: 'Восстановить предустановку ({count} изменения)',
      many: 'Восстановить предустановку ({count} изменений)',
      other: 'Восстановить предустановку ({count} изменений)',
    }),
  'workbench.settings.keymapPane.presetRestoreTip': 'Сбросить каждое настроенное сочетание к активной предустановке.',

  // ── Daemon token ledger (shared by Backend + MCP panes) ────────────
  'workbench.settings.backendTokens.sectionTitle': 'Сопряжённые устройства',
  'workbench.settings.backendTokens.sectionBlurb':
    'Каждое устройство, подключающееся к этому бэкенду, проходит аутентификацию по токену доступа. Подключённые устройства выделены; перевыпустите токен, чтобы выдать новый секрет и отозвать старый.',
  'workbench.settings.backendTokens.labelPlaceholder': 'Метка (необязательно) — например, «телефон Алисы»',
  'workbench.settings.backendTokens.bindUserPlaceholder': 'Привязать к пользователю (необязательно)',
  'workbench.settings.backendTokens.generate': 'Создать токен',
  'workbench.settings.backendTokens.pairDevice': 'Сопрячь устройство',
  'workbench.settings.backendTokens.explainer.intro': 'Оба действия добавляют токен ниже.',
  'workbench.settings.backendTokens.explainer.generateText':
    'показывает секрет, который вы сами копируете и вставляете на устройстве.',
  'workbench.settings.backendTokens.explainer.pairText':
    'показывает короткий код, который устройство вводит в разделе «Резервное копирование и синхронизация › Синхронизация › Сопряжение по коду» (или открывает ссылку как запасной вариант) — используйте, когда устройство настраивает кто-то другой.',
  'workbench.settings.backendTokens.empty':
    'Устройств пока нет. Создайте токен и вставьте его в разделе «Резервное копирование и синхронизация › Синхронизация» на устройстве или сопрягите устройство и введите там код.',
  'workbench.settings.backendTokens.mintFailed': 'Не удалось выпустить токен: {message}',
  'workbench.settings.backendTokens.rotateFailed': 'Не удалось перевыпустить: {message}',
  'workbench.settings.backendTokens.revokeFailed': 'Не удалось отозвать: {message}',
  'workbench.settings.backendTokens.revokedDevice': 'Токен отозван. Все устройства, использовавшие его, отключены.',
  'workbench.settings.backendTokens.revokedSession': 'Сеанс отозван. Пользователь вышел из учётной записи.',
  'workbench.settings.backendTokens.rotate': 'Перевыпустить',
  'workbench.settings.backendTokens.revoke': 'Отозвать',
  'workbench.settings.backendTokens.rotateConfirmTitle': 'Перевыпустить этот токен?',
  'workbench.settings.backendTokens.rotateConfirmBody':
    'Выпускается новый секрет, а текущий отзывается. Устройству нужно передать новый токен, прежде чем оно сможет переподключиться.',
  'workbench.settings.backendTokens.revokeConfirmTitle': 'Отозвать этот токен?',
  'workbench.settings.backendTokens.revokeConfirmBody':
    'Любое устройство, использующее его сейчас, немедленно отключается и не сможет переподключиться.',
  'workbench.settings.backendTokens.revokeSessionConfirmTitle': 'Отозвать этот сеанс?',
  'workbench.settings.backendTokens.revokeSessionConfirmBody':
    'Пользователь немедленно выходит из учётной записи и отключается. Ему придётся снова войти через поставщика удостоверений.',
  'workbench.settings.backendTokens.revokedTag': 'Отозван: {when}',
  'workbench.settings.backendTokens.connectedTag': 'Подключено',
  'workbench.settings.backendTokens.expiredTag': 'Истёк',
  'workbench.settings.backendTokens.unlabeled': '(без метки)',
  'workbench.settings.backendTokens.unbound': '(не привязан)',
  'workbench.settings.backendTokens.meta.device': 'id {id} · создан: {created} · последнее использование: {lastUsed}',
  'workbench.settings.backendTokens.meta.boundUser': 'пользователь {user}',
  'workbench.settings.backendTokens.meta.session':
    'вход: {signedIn} · истекает: {expires} · последняя активность: {lastSeen} · id {id}',
  'workbench.settings.backendTokens.ssoTitle': 'Сеансы SSO',
  'workbench.settings.backendTokens.ssoBlurb':
    'Каждый вход через SSO выпускает сеанс, который истекает сам. Отзовите сеанс, чтобы немедленно выйти из учётной записи пользователя — ему придётся снова войти через поставщика удостоверений.',
  'workbench.settings.backendTokens.secretTitle': 'Скопируйте этот токен сейчас',
  'workbench.settings.backendTokens.secretTitleRotated': 'Скопируйте перевыпущенный токен сейчас',
  'workbench.settings.backendTokens.secretBody':
    'Бэкенд хранит только хеш этого значения. После закрытия этого диалога секрет восстановить нельзя — если потеряете его, отзовите токен и выпустите новый.',
  'workbench.settings.backendTokens.secretBodyRotated':
    'Предыдущий токен теперь отозван — передайте этот новый секрет устройству, чтобы оно могло переподключиться. Бэкенд хранит только хеш этого значения. После закрытия этого диалога секрет восстановить нельзя — если потеряете его, отзовите токен и выпустите новый.',
  'workbench.settings.backendTokens.secretSaved': 'Я сохранил',

  // ── Daemon pairing modal ────────────────────────────────────────────
  'workbench.settings.backendTokens.pairModal.done': 'Готово',
  'workbench.settings.backendTokens.pairModal.allocating': 'Выделение кода…',
  'workbench.settings.backendTokens.pairModal.startFailed': 'Не удалось начать сопряжение',
  'workbench.settings.backendTokens.pairModal.expiredTitle': 'Срок сопряжения истёк',
  'workbench.settings.backendTokens.pairModal.expiredBody':
    '5-минутное окно прошло без подтверждения. Закройте этот диалог и снова нажмите «Сопрячь устройство», чтобы начать заново.',
  'workbench.settings.backendTokens.pairModal.pairedTitle': 'Сопряжено',
  'workbench.settings.backendTokens.pairModal.pairedBody':
    'Устройство подтвердило код. Новый токен доступа выдан и сохранён на этом устройстве; оно появится в списке ниже. Если устройство не может подключиться, отзовите запись и выполните сопряжение снова.',
  'workbench.settings.backendTokens.pairModal.intro.part1': 'На другом устройстве откройте',
  'workbench.settings.backendTokens.pairModal.intro.settingsPath':
    'Резервное копирование и синхронизация › Синхронизация',
  'workbench.settings.backendTokens.pairModal.intro.part2': ', укажите в поле',
  'workbench.settings.backendTokens.pairModal.intro.address': 'Адрес бэкенда',
  'workbench.settings.backendTokens.pairModal.intro.part3': 'это приложение, затем нажмите',
  'workbench.settings.backendTokens.pairModal.intro.part4': 'и введите:',
  'workbench.settings.backendTokens.pairModal.codeLabel': 'Код сопряжения',
  'workbench.settings.backendTokens.pairModal.expiresIn': 'истекает через {remaining}',
  'workbench.settings.backendTokens.pairModal.addressListLabel': 'Адрес бэкенда этого приложения',
  'workbench.settings.backendTokens.pairModal.fallback.prefix': 'Нет варианта',
  'workbench.settings.backendTokens.pairModal.fallback.suffix':
    'на том устройстве? Откройте там одну из этих ссылок — она отдаёт страницу, которая передаёт токен для ручной вставки.',

  // ── Command-line access card (MCP pane) ────────────────────────────
  'workbench.settings.cliAccess.sectionTitle': 'Доступ из CLI',
  'workbench.settings.cliAccess.sectionBlurb':
    'Одно нажатие подключает инструмент командной строки oh на этой машине к приложению — для него создаётся и сохраняется токен доступа, ничего копировать не нужно.',
  'workbench.settings.cliAccess.statusUnconfigured': 'CLI на этой машине ещё не подключён.',
  'workbench.settings.cliAccess.statusConfigured': 'CLI подключён как {label}.',
  'workbench.settings.cliAccess.statusStale':
    'Сохранённый токен CLI больше недействителен — настройте доступ снова, чтобы переподключиться.',
  'workbench.settings.cliAccess.statusExternal':
    'CLI сейчас подключён к другому бэкенду ({url}). Настройка доступа здесь направит его на это приложение.',
  'workbench.settings.cliAccess.statusMalformed': 'Не удалось прочитать файл конфигурации CLI: {message}',
  'workbench.settings.cliAccess.pathNote': 'Сохранено в {path}',
  'workbench.settings.cliAccess.setUp': 'Настроить доступ из CLI',
  'workbench.settings.cliAccess.rotate': 'Перевыпустить доступ CLI',
  'workbench.settings.cliAccess.connectHere': 'Подключить к этому приложению',
  'workbench.settings.cliAccess.provisioned':
    'Доступ из CLI настроен — oh теперь работает в любом терминале на этой машине.',
  'workbench.settings.cliAccess.rotated': 'Токен CLI перевыпущен — предыдущий токен отозван.',
  'workbench.settings.cliAccess.provisionFailed': 'Не удалось настроить CLI: {message}',

  // ── MCP pane body ──────────────────────────────────────────────────
  'workbench.settings.mcpPane.connect.title': 'Подключить клиент',
  'workbench.settings.mcpPane.connect.blurb':
    'Выберите клиент, замените заглушку токена токеном доступа и поправьте путь к приложению, если ' +
    'установили его в другое место. Для подключения клиентов приложение должно быть запущено.',
  'workbench.settings.mcpPane.tokensHome': 'Токены доступа выпускаются и отзываются в разделе',
  'workbench.settings.mcpPane.aliasOff': 'Этой команде нужен включённый в Windows псевдоним «{name}».',
  'workbench.settings.mcpPane.snippet.claudeDesktopTitle':
    'claude_desktop_config.json — объедините с существующим файлом',
  'workbench.settings.mcpPane.snippet.runOnceTitle': 'Выполните один раз в терминале',
  'workbench.settings.mcpPane.snippet.cliTitle':
    'Выполните один раз в терминале — дальнейшие запуски oh не требуют флагов',
  'workbench.settings.mcpPane.snippet.httpTitle': 'Для клиентов, которые напрямую говорят по streamable HTTP',

  // ── MCP consent (Add-ons popover dialog + TUI-gate checkbox info) ──
  'workbench.settings.mcpConsent.title': 'Включить MCP-сервер',
  'workbench.settings.mcpConsent.body':
    'Клиенты-агенты и oh TUI общаются с этим приложением через MCP-сервер, который сейчас выключен.',
  'workbench.settings.mcpConsent.info.title': 'MCP-сервер',
  'workbench.settings.mcpConsent.info.summary':
    'MCP-клиенты обращаются к этому приложению через конечную точку /mcp бэкенда (Model Context Protocol поверх streamable ' +
    'HTTP). Параметр mcp.enabled управляет этой конечной точкой — пока он выключен, она возвращает 404. Клиенты ' +
    'проходят аутентификацию теми же токенами доступа, что и любое другое соединение.',
  'workbench.settings.mcpConsent.ok': 'Включить',

  // ── License pane body ──────────────────────────────────────────────
  'workbench.settings.licensePane.invalid.malformed': 'Установленный файл — не лицензионный ключ.',
  'workbench.settings.licensePane.invalid.schema-mismatch':
    'Установленная лицензия не соответствует ни одной схеме, которую поддерживает эта версия.',
  'workbench.settings.licensePane.invalid.unknown-kid':
    'Установленная лицензия подписана ключом, которому эта сборка не доверяет.',
  'workbench.settings.licensePane.invalid.bad-signature':
    'Установленная лицензия не прошла проверку подписи — текст был изменён после подписания.',
  'workbench.settings.licensePane.installed': 'Лицензия установлена',
  'workbench.settings.licensePane.removed': 'Лицензия удалена — снова бесплатный уровень',
  'workbench.settings.licensePane.removeFailed': 'Не удалось удалить лицензию: {message}',
  'workbench.settings.licensePane.freeTier.title': 'Бесплатный уровень',
  'workbench.settings.licensePane.freeTier.body':
    'Всё, что есть в Open Headers сегодня, включено — первые {limit} мест на сервере бесплатны. Установите лицензионный ключ, чтобы повысить предел мест.',
  'workbench.settings.licensePane.invalidAlert.title': 'Установленная лицензия непригодна',
  'workbench.settings.licensePane.invalidAlert.body':
    'Приложение продолжает работать на бесплатном уровне (первые {limit} мест). Вставьте новый ключ ниже или обратитесь в поддержку.',
  'workbench.settings.licensePane.grace.title': 'Лицензия истекла — действует льготный период',
  'workbench.settings.licensePane.grace.body':
    'Срок этой лицензии истёк {expiredOn}. Продлите её до {graceEndsOn} — после этого создание и повторная активация пользователей вернутся к бесплатному пределу {limit}. Существующие пользователи продолжают входить, и данные никогда не затрагиваются.',
  'workbench.settings.licensePane.expired.title': 'Лицензия и льготный период закончились',
  'workbench.settings.licensePane.expired.body':
    'Создание и повторная активация пользователей теперь подчиняются бесплатному пределу в {limit} мест. Существующие пользователи продолжают входить, существующие рабочие пространства продолжают работать, и данные никогда не затрагиваются. Установите продлённый ключ, чтобы вернуть лицензированное число мест.',
  'workbench.settings.licensePane.getLicenseCta': 'Получить лицензию',
  'workbench.settings.licensePane.renewLicenseCta': 'Продлить лицензию',
  'workbench.settings.licensePane.detailsSection': 'Лицензия',
  'workbench.settings.licensePane.detail.licensedTo': 'Лицензия выдана',
  'workbench.settings.licensePane.detail.contact': 'Контакт',
  'workbench.settings.licensePane.detail.paidSeats': 'Платные места',
  'workbench.settings.licensePane.paidSeats.ended': '{seats}, закончились вместе с лицензией',
  'workbench.settings.licensePane.seatsSection': 'Места',
  'workbench.settings.licensePane.detail.admits': 'Допускает',
  'workbench.settings.licensePane.detail.inUse': 'Занято',
  'workbench.settings.licensePane.detail.paidSeatsNeeded': 'Нужно платных мест',
  'workbench.settings.licensePane.admits.withPaid': ({ count, free }, locale) =>
    plural(locale, Number(count), {
      one: `{count} место (первые ${String(free)} бесплатно)`,
      few: `{count} места (первые ${String(free)} бесплатно)`,
      many: `{count} мест (первые ${String(free)} бесплатно)`,
      other: `{count} мест (первые ${String(free)} бесплатно)`,
    }),
  'workbench.settings.licensePane.admits.freeOnly': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} место, бесплатное',
      few: '{count} места, все бесплатные',
      many: '{count} мест, все бесплатные',
      other: '{count} мест, все бесплатные',
    }),
  'workbench.settings.licensePane.inUse.count': '{used} из {limit}',
  'workbench.settings.licensePane.needed.cover': ({ count, needed }, locale) =>
    plural(locale, Number(count), {
      one: `${String(needed)}, чтобы покрыть {count} занятое место`,
      few: `${String(needed)}, чтобы покрыть {count} занятых места`,
      many: `${String(needed)}, чтобы покрыть {count} занятых мест`,
      other: `${String(needed)}, чтобы покрыть {count} занятых мест`,
    }),
  'workbench.settings.licensePane.needed.eachMore': 'ещё 1 на каждого добавляемого человека',
  'workbench.settings.licensePane.needed.each': '1 на каждого добавляемого человека',
  'workbench.settings.licensePane.needed.none': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: 'Нет: свободно {count} место',
      few: 'Нет: свободно {count} места',
      many: 'Нет: свободно {count} мест',
      other: 'Нет: свободно {count} мест',
    }),
  'workbench.settings.licensePane.detail.validUntil': 'Действует до',
  'workbench.settings.licensePane.detail.licenseId': 'Идентификатор лицензии',
  'workbench.settings.licensePane.tag.active': 'Активна',
  'workbench.settings.licensePane.tag.offline': 'Офлайн-лицензия',
  'workbench.settings.licensePane.removeConfirm.title': 'Удалить эту лицензию?',
  'workbench.settings.licensePane.removeConfirm.body':
    'Приложение вернётся на бесплатный уровень (первые {limit} мест). Данные не затрагиваются.',
  'workbench.settings.licensePane.removeConfirm.ok': 'Удалить',
  'workbench.settings.licensePane.removeButton': 'Удалить лицензию',
  'workbench.settings.licensePane.replaceTitle': 'Заменить лицензию',
  'workbench.settings.licensePane.installTitle': 'Установить лицензию',
  'workbench.settings.licensePane.pastePlaceholder': 'Вставьте лицензионный ключ (oh-license.…)',
  'workbench.settings.licensePane.installButton': 'Установить',
  'workbench.settings.licensePane.loadFromFile': 'Загрузить из файла…',

  // ── System-plane proxy section (the request-engine proxy design P3) ─
  'workbench.settings.systemProxy.section': 'Прокси',
  'workbench.settings.systemProxy.previewSection': 'Предпросмотр маршрута',
  'workbench.settings.systemProxy.introNote':
    'Локально для устройства и никогда не синхронизируется — всё следует этому, если запрос не задаёт собственный режим прокси.',
  'workbench.settings.systemProxy.mode.label': 'Режим',
  'workbench.settings.systemProxy.mode.infoTitle': 'Режимы прокси',
  'workbench.settings.systemProxy.mode.infoSummary':
    'Как это устройство решает, каким маршрутом пойдёт каждый запрос, сеанс WebSocket и вызов gRPC.',
  'workbench.settings.systemProxy.mode.infoHeading': 'Режимы',
  'workbench.settings.systemProxy.mode.system': 'Системный',
  'workbench.settings.systemProxy.mode.systemDesc':
    'Следовать собственной конфигурации прокси этой машины — системным настройкам, PAC-файлам и автообнаружению — ровно как браузер. Значение по умолчанию; неуправляемая машина просто подключается напрямую.',
  'workbench.settings.systemProxy.system.valuesLabel': 'Системные значения',
  'workbench.settings.systemProxy.system.sourcedNote':
    'Прочитано с этой машины ({source}) — разрешение по-прежнему выполняется для каждого URL-адреса.',
  'workbench.settings.systemProxy.system.unavailable': 'Не удалось прочитать системную конфигурацию: {message}',
  'workbench.settings.systemProxy.mode.manual': 'Вручную',
  'workbench.settings.systemProxy.mode.manualDesc':
    'Один прокси для всего — HTTP, HTTPS или SOCKS5 по схеме URL — с учётными данными из vault и списком исключений.',
  'workbench.settings.systemProxy.mode.pac': 'PAC',
  'workbench.settings.systemProxy.mode.pacDesc':
    'PAC-файл по URL-адресу или локальному пути решает для каждого URL-адреса. Скрипт выполняется только внутри изолированного сетевого стека браузера, никогда в приложении.',
  'workbench.settings.systemProxy.mode.off': 'Выключен',
  'workbench.settings.systemProxy.mode.offDesc': 'Всегда подключаться напрямую, что бы ни говорила машина.',
  'workbench.settings.systemProxy.manual.url': 'Прокси',
  'workbench.settings.systemProxy.manual.urlPlaceholder': 'Без прокси — прямое соединение',
  'workbench.settings.systemProxy.manual.urlExample':
    'например, http://proxy.example:8080 или socks5://proxy.example:1080',
  'workbench.settings.systemProxy.manual.urlError':
    'Введите host:port или URL-адрес прокси http://, https:// или socks5:// — SOCKS4 не поддерживается.',
  'workbench.settings.systemProxy.manual.credentials': 'Учётные данные',
  'workbench.settings.systemProxy.manual.credentialsPlaceholder': 'Без аутентификации',
  'workbench.settings.systemProxy.manual.credentialsEmpty': 'В vault этого устройства пока нет строковых записей.',
  'workbench.settings.systemProxy.manual.credentialsManage': 'Управлять учётными данными в vault',
  'workbench.settings.systemProxy.manual.bypass': 'Список исключений',
  'workbench.settings.systemProxy.manual.bypassPlaceholder': 'Без исключений — каждый хост идёт через прокси',
  'workbench.settings.systemProxy.manual.bypassExample': 'например, localhost, .internal.example, 10.0.0.0/8',
  'workbench.settings.systemProxy.manual.bypassError':
    'Только записи через запятую — без пробелов внутри записи, без схемы.',
  'workbench.settings.systemProxy.manual.supported': 'Поддерживается',
  'workbench.settings.systemProxy.pac.source': 'PAC',
  'workbench.settings.systemProxy.pac.sourcePlaceholder': 'Без PAC URL — прямое соединение',
  'workbench.settings.systemProxy.pac.sourceExample': 'например, https://proxy.example/proxy.pac',
  'workbench.settings.systemProxy.pac.sourceError': 'Нужен PAC URL вида http:// или https://.',
  'workbench.settings.systemProxy.pac.kindUrl': 'URL',
  'workbench.settings.systemProxy.pac.kindFile': 'Файл',
  'workbench.settings.systemProxy.pac.filePlaceholder': 'Без PAC-файла — прямое соединение',
  'workbench.settings.systemProxy.pac.fileExample': 'например, /path/to/proxy.pac',
  'workbench.settings.systemProxy.pac.fileError': 'Нужен абсолютный путь к файлу.',
  'workbench.settings.systemProxy.pac.browse': 'Обзор…',
  'workbench.settings.systemProxy.saveFailed': 'Не удалось сохранить параметр: {message}',
  'workbench.settings.systemProxy.previewPlaceholder': 'Проверьте URL-адрес — каким маршрутом он пойдёт?',
  'workbench.settings.systemProxy.previewButton': 'Разрешить',

  // ── Proxy trust pane body (the proxy-security design §2.3 consent posture) ─
  'workbench.settings.proxyTrustPane.intro':
    'Для расшифровки HTTPS-трафика нужен центр сертификации, созданный на этой машине. Ничего не устанавливается, пока вы не настроите доверие здесь, и всё установленное здесь можно здесь же удалить.',
  'workbench.settings.proxyTrustPane.refresh': 'Проверить снова',
  'workbench.settings.proxyTrustPane.loadFailed': 'Не удалось прочитать состояние доверия: {message}',
  'workbench.settings.proxyTrustPane.ca.title': 'Центр сертификации',
  'workbench.settings.proxyTrustPane.ca.none':
    'Центра сертификации пока нет. Он создаётся на этой машине при первой настройке доверия — он никогда не поставляется с приложением, а его закрытый ключ никогда не покидает этот компьютер.',
  'workbench.settings.proxyTrustPane.ca.subject': 'Субъект',
  'workbench.settings.proxyTrustPane.ca.fingerprint': 'Отпечаток SHA-256',
  'workbench.settings.proxyTrustPane.ca.validity': 'Действует',
  'workbench.settings.proxyTrustPane.ca.validityRange': 'с {from} до {until}',
  'workbench.settings.proxyTrustPane.ca.deleteButton': 'Удалить центр сертификации',
  'workbench.settings.proxyTrustPane.ca.deleteConfirm.title': 'Удалить центр сертификации?',
  'workbench.settings.proxyTrustPane.ca.deleteConfirm.body':
    'Пара ключей удаляется с этой машины. Повторная настройка доверия создаст новый центр.',
  'workbench.settings.proxyTrustPane.ca.deleteConfirm.ok': 'Удалить',
  'workbench.settings.proxyTrustPane.ca.deleted': 'Центр сертификации удалён',
  'workbench.settings.proxyTrustPane.ca.deleteFailed': 'Не удалось удалить центр сертификации: {message}',
  'workbench.settings.proxyTrustPane.stores.title': 'Хранилища доверия',
  'workbench.settings.proxyTrustPane.stores.loginKeychain': 'Связка ключей входа',
  'workbench.settings.proxyTrustPane.stores.systemKeychain': 'Системная связка ключей',
  'workbench.settings.proxyTrustPane.stores.firefoxProfile': 'Профиль Firefox',
  'workbench.settings.proxyTrustPane.stores.firefox': 'Firefox',
  'workbench.settings.proxyTrustPane.stores.state.trusted': 'Доверенный',
  'workbench.settings.proxyTrustPane.stores.state.absent': 'Не установлен',
  'workbench.settings.proxyTrustPane.stores.state.untrusted': 'Есть, но не доверенный',
  'workbench.settings.proxyTrustPane.stores.state.mismatch': 'Другой сертификат',
  'workbench.settings.proxyTrustPane.stores.state.unavailable': 'Не читается',
  'workbench.settings.proxyTrustPane.stores.state.covered': 'Покрыто хранилищем ОС',
  'workbench.settings.proxyTrustPane.stores.empty': 'На этой машине не видно ни одного хранилища доверия.',
  'workbench.settings.proxyTrustPane.mismatchAlert.title': 'В хранилище доверия другой сертификат',
  'workbench.settings.proxyTrustPane.mismatchAlert.body':
    'Установлен сертификат с именем нашего центра, но его отпечаток — не центр этой машины. Это приложение его не устанавливало и никогда не использует — проверьте хранилище, в котором он лежит.',
  'workbench.settings.proxyTrustPane.recordedCount': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} записанная установка',
      few: '{count} записанные установки',
      many: '{count} записанных установок',
      other: '{count} записанных установок',
    }),
  'workbench.settings.proxyTrustPane.installButton': 'Настроить доверие…',
  'workbench.settings.proxyTrustPane.wizard.title': 'Установить центр сертификации прокси',
  'workbench.settings.proxyTrustPane.wizard.explain.whatTitle': 'Что устанавливается',
  'workbench.settings.proxyTrustPane.wizard.explain.whatBody':
    'Корневой сертификат, созданный на этой машине и уникальный для этой установки. Его закрытый ключ зашифрован при хранении и никуда не отправляется.',
  'workbench.settings.proxyTrustPane.wizard.explain.enablesTitle': 'Что это даёт',
  'workbench.settings.proxyTrustPane.wizard.explain.enablesBody':
    'Хранилища доверия, где он лежит, принимают сертификаты прокси захвата, поэтому он может расшифровывать HTTPS — только для хостов, которые вы явно включили в область. Всё остальное проходит нетронутым.',
  'workbench.settings.proxyTrustPane.wizard.explain.removeTitle': 'Как это удаляется',
  'workbench.settings.proxyTrustPane.wizard.explain.removeBody':
    'Каждое изменение записывается, и одно нажатие на этой странице отменяет ровно эти изменения. Удаление приложения делает то же самое.',
  'workbench.settings.proxyTrustPane.wizard.explain.next': 'Выбрать хранилища доверия',
  'workbench.settings.proxyTrustPane.wizard.choose.blurb':
    'Выберите, куда установить. Ничего не меняется, пока вы не подтвердите.',
  'workbench.settings.proxyTrustPane.wizard.choose.loginNote':
    'Приложения, запущенные от вашего имени — одобрение администратора не нужно.',
  'workbench.settings.proxyTrustPane.wizard.choose.systemNote':
    'Каждый пользователь этой машины — запрашивает одобрение администратора.',
  'workbench.settings.proxyTrustPane.wizard.choose.systemUnavailable':
    'Общесистемное доверие в этой сборке пока недоступно — для него нужен помощник OpenHeaders. Пока используйте связку ключей входа.',
  'workbench.settings.proxyTrustPane.wizard.choose.firefoxNote':
    'Firefox ведёт собственное хранилище доверия — установка идёт в каждый найденный профиль.',
  'workbench.settings.proxyTrustPane.wizard.choose.firefoxNone': 'На этой машине не найдено профилей Firefox.',
  'workbench.settings.proxyTrustPane.wizard.choose.firefoxUnavailable':
    'Профили Firefox найдены, но certutil (инструменты NSS) не установлен — их хранилищами доверия нельзя управлять с этой машины.',
  'workbench.settings.proxyTrustPane.wizard.choose.firefoxOsNote':
    'Firefox автоматически доверяет хранилищу ОС (Firefox 120 и новее) — связки ключей выше его покрывают.',
  'workbench.settings.proxyTrustPane.wizard.choose.confirm': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: 'Установить в {count} хранилище',
      few: 'Установить в {count} хранилища',
      many: 'Установить в {count} хранилищ',
      other: 'Установить в {count} хранилищ',
    }),
  'workbench.settings.proxyTrustPane.wizard.results.allOk': 'Доверие установлено во все выбранные хранилища.',
  'workbench.settings.proxyTrustPane.wizard.results.partial':
    'Некоторые хранилища остались без изменений. Ничего не повторяется само — устраните причину и настройте доверие снова или удалите доверие для отката.',
  'workbench.settings.proxyTrustPane.wizard.results.ok': 'Установлен и доверенный',
  'workbench.settings.proxyTrustPane.wizard.results.elevation':
    'Одобрение администратора отклонено — хранилище осталось без изменений.',
  'workbench.settings.proxyTrustPane.wizard.results.residue':
    'Сертификат добавлен, но доверие установить не удалось. Используйте «Удалить доверие», чтобы навести порядок.',
  'workbench.settings.proxyTrustPane.wizard.results.failed': 'Сбой: {message}',
  'workbench.settings.proxyTrustPane.wizard.installFailed': 'Не удалось настроить доверие: {message}',
  'workbench.settings.proxyTrustPane.wizard.done': 'Готово',
  'workbench.settings.proxyTrustPane.removeButton': 'Удалить доверие',
  'workbench.settings.proxyTrustPane.removeConfirm.title': 'Удалить сертификат из всех записанных хранилищ?',
  'workbench.settings.proxyTrustPane.removeConfirm.body':
    'Каждая записанная установка отменяется и проверяется на чистоту, прежде чем её запись удаляется. Сам центр сертификации сохраняется для последующей повторной установки.',
  'workbench.settings.proxyTrustPane.removeConfirm.ok': 'Удалить',
  'workbench.settings.proxyTrustPane.removed': 'Доверие удалено — все записанные хранилища проверены и чисты.',
  'workbench.settings.proxyTrustPane.removePartial':
    'Некоторые хранилища не удалось проверить на чистоту. Их записи сохранены — повторите удаление, когда причина будет устранена.',
  'workbench.settings.proxyTrustPane.removeFailed': 'Не удалось удалить: {message}',
  'workbench.settings.proxyTrustPane.helper.title': 'Привилегированный помощник',
  'workbench.settings.proxyTrustPane.helper.blurb':
    'Доверие в системной связке ключей работает через подписанного помощника, зарегистрированного в macOS как фоновый объект. Он только переносит байты сертификата — каждое решение о доверии по-прежнему проходит через диалог администратора macOS.',
  'workbench.settings.proxyTrustPane.helper.notPresent':
    'Не входит в эту сборку — только упакованные сборки для macOS.',
  'workbench.settings.proxyTrustPane.helper.registrationLabel': 'Регистрация',
  'workbench.settings.proxyTrustPane.helper.serverLabel': 'Сервер',
  'workbench.settings.proxyTrustPane.helper.state.enabled': 'Зарегистрирован',
  'workbench.settings.proxyTrustPane.helper.state.requiresApproval': 'Ожидает одобрения',
  'workbench.settings.proxyTrustPane.helper.state.notRegistered': 'Не зарегистрирован',
  'workbench.settings.proxyTrustPane.helper.state.notFound':
    'Не найден — у macOS нет записи о нём; зарегистрируйте заново',
  'workbench.settings.proxyTrustPane.helper.state.unknown': 'Неизвестно',
  'workbench.settings.proxyTrustPane.helper.probe.ok': 'Отвечает',
  'workbench.settings.proxyTrustPane.helper.probe.down': 'Не отвечает',
  'workbench.settings.proxyTrustPane.helper.approvalHint':
    'macOS ожидает одобрения: включите OpenHeaders в разделе «Объекты входа › Разрешить в фоновом режиме», затем проверьте снова.',
  'workbench.settings.proxyTrustPane.helper.registerButton': 'Зарегистрировать',
  'workbench.settings.proxyTrustPane.helper.unregisterButton': 'Отменить регистрацию',
  'workbench.settings.proxyTrustPane.helper.loginItemsButton': 'Открыть «Объекты входа»',
  'workbench.settings.proxyTrustPane.helper.actionFailed': 'Действие помощника не удалось: {message}',

  // ── Git pane (workspace-tree binding card, the git-sync plan §9) ─────────
  'workbench.settings.gitPane.notBound.title': 'Папка не привязана',
  'workbench.settings.gitPane.notBound.body':
    'Привяжите это рабочее пространство к папке, чтобы держать живое YAML-дерево каждого правила, запроса и окружения — готовое к резервным копиям, сравнениям, ручным правкам и (скоро) git.',
  'workbench.settings.gitPane.pathPlaceholder': 'Абсолютный путь к папке',
  'workbench.settings.gitPane.chooseFolder': 'Выбрать папку…',
  'workbench.settings.gitPane.bindButton': 'Привязать папку',
  'workbench.settings.gitPane.willCreateFolder': 'Папка будет создана: {path}',
  'workbench.settings.gitPane.bound': 'Папка привязана.',
  'workbench.settings.gitPane.boundInitialized': 'Папка инициализирована как новое дерево рабочего пространства.',
  'workbench.settings.gitPane.boundBody':
    'Правки непрерывно материализуются в эту папку; изменения в файлах возвращаются в приложение.',
  'workbench.settings.gitPane.unbindButton': 'Отвязать',
  'workbench.settings.gitPane.unbindConfirm.title': 'Отвязать эту папку?',
  'workbench.settings.gitPane.unbindConfirm.body':
    'Папка остаётся корректным деревом рабочего пространства на диске; приложение просто перестаёт её читать и записывать.',
  'workbench.settings.gitPane.unbindConfirm.ok': 'Отвязать',
  'workbench.settings.gitPane.unbound': 'Папка отвязана.',
  'workbench.settings.gitPane.issuesTitle': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} файл не принят, он оставлен без изменений',
      few: '{count} файла не приняты, они оставлены без изменений',
      many: '{count} файлов не принято, они оставлены без изменений',
      other: '{count} файлов не принято, они оставлены без изменений',
    }),
  'workbench.settings.gitPane.issuesInside': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: 'и {count} файл внутри',
      few: 'и {count} файла внутри',
      many: 'и {count} файлов внутри',
      other: 'и {count} файлов внутри',
    }),
  'workbench.settings.gitPane.issuesUncontained': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} файл вне коллекций и папок',
      few: '{count} файла вне коллекций и папок',
      many: '{count} файлов вне коллекций и папок',
      other: '{count} файлов вне коллекций и папок',
    }),
  'workbench.settings.gitPane.refusal.locked': 'Эта папка уже привязана к другому запущенному движку (процесс {pid}).',
  'workbench.settings.gitPane.refusal.uuidCollision':
    'В этой папке лежит рабочее пространство, которое уже существует на этом хосте из другого источника.',
  'workbench.settings.gitPane.refusal.identityMismatch': 'Эта папка принадлежит другому рабочему пространству ({uid}).',
  'workbench.settings.gitPane.refusal.invalidManifest': 'Не удалось прочитать workspace.yaml в папке: {message}',
  'workbench.settings.gitPane.refusal.alreadyBound': 'Это рабочее пространство уже привязано к папке.',
  'workbench.settings.gitPane.refusal.unknownWorkspace': 'Нет рабочего пространства для привязки.',
  'workbench.settings.gitPane.refusal.folderOutsideRoot':
    'На этом сервере папки рабочих пространств находятся в {root}.',
  'workbench.settings.gitPane.refusal.folderNoRoot':
    'Папка привязывается в приложении на том компьютере, где она находится.',
  'workbench.settings.gitPane.refusal.folderOverlapsBinding':
    'Эта папка находится внутри папки другого рабочего пространства или содержит такую.',
  'workbench.settings.gitPane.refusal.folderReservedName':
    'Папка рабочего пространства не может находиться внутри .git или .oh.',
  'workbench.settings.gitPane.adoptHint':
    'Откройте её здесь как отдельное рабочее пространство: папка сохраняет свой идентификатор и остаётся тем рабочим пространством, в которое пушит ваша команда. Для личной копии рабочего пространства, которым вы уже пользуетесь с сервера, продублируйте это рабочее пространство.',
  'workbench.settings.gitPane.adoptButton': 'Открыть как рабочее пространство «{name}»',
  'workbench.settings.gitPane.adopted': '«{name}» открыто из своей папки как новое рабочее пространство.',
  'workbench.settings.gitPane.refusal.notAWorkspace': 'В этой папке нет workspace.yaml.',
  'workbench.settings.gitPane.refusal.adoptFailed': 'Не удалось открыть папку как рабочее пространство: {detail}',
  'workbench.settings.gitPane.git.available': 'Найден Git {version}',
  'workbench.settings.gitPane.needsRepo':
    'Этой странице нужна привязанная папка с репозиторием — привяжите её в разделе',
  'workbench.settings.gitPane.section.workingTree': 'Рабочее дерево',
  'workbench.settings.gitPane.section.branches': 'Ветки',
  'workbench.settings.gitPane.section.commit': 'Коммит',
  'workbench.settings.gitPane.section.history': 'История',
  'workbench.settings.gitPane.git.missing.title': 'Git не установлен',
  'workbench.settings.gitPane.git.missing.body':
    'Установите git, чтобы вести историю коммитов этой папки. Всё остальное работает и без него.',
  'workbench.settings.gitPane.git.belowFloor.body':
    'Установленный git ({version}) слишком старый для этой функции. Обновите git, чтобы включить коммиты.',
  'workbench.settings.gitPane.git.dirtyCount': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} незафиксированное изменение',
      few: '{count} незафиксированных изменения',
      many: '{count} незафиксированных изменений',
      other: '{count} незафиксированных изменений',
    }),
  'workbench.settings.gitPane.git.clean': 'Рабочее дерево чистое',
  'workbench.settings.gitPane.git.indexBusy':
    'Автокоммит приостановлен, пока в вашем собственном индексе git есть подготовленные изменения.',
  'workbench.settings.gitPane.git.messagePlaceholder': 'Сообщение коммита',
  'workbench.settings.gitPane.git.commitButton': 'Сделать коммит',
  'workbench.settings.gitPane.git.committed': 'Создан коммит {sha}.',
  'workbench.settings.gitPane.git.nothingToCommit': 'Нечего коммитить — дерево совпадает с последним коммитом.',
  'workbench.settings.gitPane.git.commitFailed': 'Коммит не удался: {detail}',
  'workbench.settings.gitPane.git.cadenceLabel': 'Автокоммит',
  'workbench.settings.gitPane.git.cadenceDescription':
    'Когда движок сам записывает ваши правки как коммиты. Выключено — каждый коммит остаётся явным действием.',
  'workbench.settings.gitPane.git.cadenceOff': 'Выключено — коммитить вручную',
  'workbench.settings.gitPane.git.cadenceAuto': 'После затишья в правках',
  'workbench.settings.gitPane.git.cadenceOnBlur': 'Когда фокус покидает приложение',
  'workbench.settings.gitPane.git.cadenceEvery': 'Раз в {minutes} мин',
  'workbench.settings.gitPane.git.bypassHooksLabel': 'Обходить хуки git',
  'workbench.settings.gitPane.git.bypassHooksDescription':
    'Выполнять коммиты движка с --no-verify, пропуская ваши хуки pre-commit и commit-msg.',
  'workbench.settings.gitPane.git.bypassHooksWarning':
    'Пока это включено, коммиты движка пропускают ваши хуки pre-commit и commit-msg.',
  'workbench.settings.gitPane.git.remoteInSync': '{upstream}: синхронизировано',
  'workbench.settings.gitPane.git.remoteStatus': '{upstream}: впереди на {ahead}, позади на {behind}',
  'workbench.settings.gitPane.git.noUpstream':
    'Удалённый репозиторий не настроен — добавьте его командами git remote add и git push -u, чтобы включить Pull.',
  'workbench.settings.gitPane.git.pullButton': 'Pull',
  'workbench.settings.gitPane.git.pulled': 'Слито: {sha}.',
  'workbench.settings.gitPane.git.upToDate': 'Уже актуально.',
  'workbench.settings.gitPane.git.pullFailed': 'Pull не удался: {detail}',
  'workbench.settings.gitPane.git.pushButton': 'Push',
  'workbench.settings.gitPane.git.pushed': 'Отправлено: {sha}.',
  'workbench.settings.gitPane.git.nothingToPush': 'Нечего отправлять — уже синхронизировано.',
  'workbench.settings.gitPane.git.pushFailed': 'Push не удался: {detail}',
  'workbench.settings.gitPane.git.pushRejected':
    'В удалённом репозитории есть новые коммиты — сначала выполните Pull, затем снова Push.',
  'workbench.settings.gitPane.git.pushNoPermission.title': 'Нет доступа на Push',
  'workbench.settings.gitPane.git.pushNoPermission.body':
    'Этот удалённый репозиторий для вас доступен только для чтения. Ваши коммиты остаются локальными; вы можете опубликовать их новой веткой и открыть запрос на слияние на своём git-хостинге.',
  'workbench.settings.gitPane.git.exportBranchPlaceholder': 'new-branch-name',
  'workbench.settings.gitPane.git.exportBranchButton': 'Push новой веткой',
  'workbench.settings.gitPane.git.exportedBranch': 'Ветка {branch} отправлена.',
  'workbench.settings.gitPane.git.autoPushLabel': 'Push после каждого коммита',
  'workbench.settings.gitPane.git.autoPushDescription':
    'Отправлять текущую ветку в её вышестоящую ветку сразу после каждого коммита, который записывает движок.',
  'workbench.settings.gitPane.log.compactReferencesLabel': 'Компактные ссылки',
  'workbench.settings.gitPane.log.compactReferencesDescription':
    'Одна метка в строке, полный список при наведении; выключено — каждая ветка и тег в строке.',
  'workbench.settings.gitPane.log.referencesOnLeftLabel': 'Ссылки слева',
  'workbench.settings.gitPane.log.referencesOnLeftDescription':
    'Показывать метки веток и тегов перед темой коммита, а не после неё.',
  'workbench.settings.gitPane.log.tagNamesLabel': 'Имена тегов',
  'workbench.settings.gitPane.log.tagNamesDescription':
    'Показывать имена тегов в строках коммитов; если выключено, тег отображается только значком.',
  'workbench.settings.gitPane.log.commitTimestampLabel': 'Время коммита',
  'workbench.settings.gitPane.log.commitTimestampDescription': 'Показывать время рядом с датами старше вчерашней.',
  'workbench.settings.gitPane.log.mergeCommitsLabel': 'Выделять коммиты слияния',
  'workbench.settings.gitPane.log.mergeCommitsDescription':
    'Приглушать тему коммитов слияния, чтобы выделялась линейная история.',
  'workbench.settings.gitPane.log.currentBranchLabel': 'Выделять текущую ветку',
  'workbench.settings.gitPane.log.currentBranchDescription':
    'Подкрашивать строки коммитов, входящих в извлечённую ветку.',
  'workbench.settings.gitPane.log.authorColumnLabel': 'Колонка «Автор»',
  'workbench.settings.gitPane.log.authorColumnDescription': 'Показывать имя автора в строках коммитов.',
  'workbench.settings.gitPane.log.hashColumnLabel': 'Колонка «Хеш»',
  'workbench.settings.gitPane.log.hashColumnDescription': 'Показывать короткий хеш коммита в строках коммитов.',
  'workbench.settings.gitPane.log.dateColumnLabel': 'Колонка «Дата»',
  'workbench.settings.gitPane.log.dateColumnDescription': 'Показывать дату коммита в строках коммитов.',
  'workbench.settings.gitPane.log.signatureColumnLabel': 'Колонка «Подпись»',
  'workbench.settings.gitPane.log.signatureColumnDescription':
    'Отмечать подписанные коммиты в строках коммитов и удалось ли Git проверить каждую подпись.',
  'workbench.settings.gitPane.log.viewModeLabel': 'Режим просмотра',
  'workbench.settings.gitPane.log.viewModeDescription':
    'Как выглядит каждый список изменённых файлов: Рабочее пространство — то, чему файлы принадлежат в рабочем пространстве, по именам — или Файлы, по путям.',
  'workbench.settings.gitPane.log.groupByDirectoryLabel': 'Группировать по каталогам',
  'workbench.settings.gitPane.log.groupByDirectoryDescription':
    'Вкладывать изменённые файлы коммита в их каталоги; выключено — плоский список.',
  'workbench.settings.gitPane.log.showDetailsLabel': 'Показывать подробности',
  'workbench.settings.gitPane.log.showDetailsDescription': 'Держать подробности коммита под изменёнными файлами.',
  'workbench.settings.gitPane.log.doubleClickLabel': 'Двойной щелчок открывает',
  'workbench.settings.gitPane.log.doubleClickDescription':
    'Что открывает двойной щелчок по изменённому файлу: его diff или сущность, к которой он относится, в её редакторе.',
  'workbench.settings.gitPane.log.softWrapLabel': 'Перенос строк',
  'workbench.settings.gitPane.log.softWrapDescription': 'Переносить длинные командные строки и вывод у края панели.',
  'workbench.settings.gitPane.log.foldOptionsLabel': 'Сворачивать параметры',
  'workbench.settings.gitPane.log.foldOptionsDescription':
    'Сворачивать закреплённые глобальные параметры каждой команды в одну метку; наведение показывает их, щелчок раскрывает.',
  'workbench.settings.gitPane.log.shortenPathsLabel': 'Сокращать пути',
  'workbench.settings.gitPane.log.shortenPathsDescription':
    'Опускать середину абсолютных путей; наведение показывает путь целиком.',
  'workbench.settings.gitPane.git.branch.current': 'На ветке {branch}',
  'workbench.settings.gitPane.git.branch.detached': 'Отсоединённый HEAD — создайте ветку, чтобы сохранить эту историю.',
  'workbench.settings.gitPane.git.branch.switchLabel': 'Переключиться на',
  'workbench.settings.gitPane.git.branch.switched': 'Переключено на {branch}.',
  'workbench.settings.gitPane.git.branch.switchFailed': 'Не удалось переключиться: {detail}',
  'workbench.settings.gitPane.git.branch.dirtyTitle': 'У вас есть незафиксированные изменения',
  'workbench.settings.gitPane.git.branch.dirtyBody': ({ count, branch }, locale) =>
    formatMessage(
      plural(locale, Number(count), {
        one: 'Сделайте коммит, спрячьте или отмените {count} незафиксированное изменение, прежде чем переключиться на {branch}.',
        few: 'Сделайте коммит, спрячьте или отмените {count} незафиксированных изменения, прежде чем переключиться на {branch}.',
        many: 'Сделайте коммит, спрячьте или отмените {count} незафиксированных изменений, прежде чем переключиться на {branch}.',
        other:
          'Сделайте коммит, спрячьте или отмените {count} незафиксированных изменений, прежде чем переключиться на {branch}.',
      }),
      { branch: String(branch) },
    ),
  'workbench.settings.gitPane.git.branch.dirtyCommit': 'Коммит и переключение',
  'workbench.settings.gitPane.git.branch.dirtyStash': 'Спрятать и переключиться',
  'workbench.settings.gitPane.git.branch.dirtyDiscard': 'Отменить изменения',
  'workbench.settings.gitPane.git.branch.dirtyDiscardConfirm.title': 'Отменить незафиксированные изменения?',
  'workbench.settings.gitPane.git.branch.dirtyDiscardConfirm.body':
    'Все незафиксированные изменения удаляются, включая новые файлы. Это действие нельзя отменить.',
  'workbench.settings.gitPane.git.branch.dirtyDiscardConfirm.ok': 'Отменить изменения',
  'workbench.settings.gitPane.git.branch.createPlaceholder': 'new-branch-name',
  'workbench.settings.gitPane.git.branch.createButton': 'Создать и переключиться',
  'workbench.settings.gitPane.git.branch.created': 'Создана ветка {branch}.',
  'workbench.settings.gitPane.git.branch.createFailed': 'Не удалось создать ветку: {detail}',
  'workbench.settings.gitPane.git.branch.mergeLabel': 'Слить в текущую',
  'workbench.settings.gitPane.git.branch.mergeButton': 'Слить',
  'workbench.settings.gitPane.git.branch.merged': 'Слито: {sha}.',
  'workbench.settings.gitPane.git.branch.mergeUpToDate': 'Уже актуально.',
  'workbench.settings.gitPane.git.branch.mergeFailed': 'Слияние не удалось: {detail}',
  'workbench.settings.gitPane.git.forcePush.title': 'История удалённого репозитория переписана',
  'workbench.settings.gitPane.git.forcePush.body':
    'Удалённая ветка больше не содержит историю, которую вы синхронизировали последней ({sha}). Выберите, как поступить — ничего не изменится, пока вы не решите.',
  'workbench.settings.gitPane.git.forcePush.abandon': 'Отказаться от локальных изменений',
  'workbench.settings.gitPane.git.forcePush.abandonConfirm.title': 'Отказаться от локальных изменений?',
  'workbench.settings.gitPane.git.forcePush.abandonConfirm.body':
    'Локальные коммиты после последней синхронизации отбрасываются, и переписанная удалённая история становится состоянием рабочего пространства.',
  'workbench.settings.gitPane.git.forcePush.abandonConfirm.ok': 'Отказаться',
  'workbench.settings.gitPane.git.forcePush.rescue': 'Сохранить в спасательной ветке',
  'workbench.settings.gitPane.git.forcePush.reapply': 'Применить заново поверх',
  'workbench.settings.gitPane.git.forcePush.resolved': 'Переписанная история принята ({sha}).',
  'workbench.settings.gitPane.git.forcePush.rescued': 'Локальная история сохранена в ветке {branch}.',
  'workbench.settings.gitPane.git.forcePush.failed': 'Не удалось разрешить: {detail}',
  'workbench.settings.gitPane.git.history.show': 'Показать историю',
  'workbench.settings.gitPane.git.history.hide': 'Скрыть',
  'workbench.settings.gitPane.git.history.empty': 'Коммитов пока нет.',
  'workbench.settings.gitPane.git.history.loadFailed': 'Не удалось прочитать историю: {detail}',
  'workbench.settings.gitPane.git.history.authorLine': '{author} · {date}',
  'workbench.settings.gitPane.git.history.coAuthors': 'Соавторы: {authors}',
  'workbench.settings.gitPane.git.history.fileTitle': 'История — {path}',
  'workbench.settings.gitPane.git.history.fileEmpty': 'Этот файл пока не затронут ни одним коммитом.',

  // ── Roles and permissions pane (the Permissions plan, slice 11) ───────────
  'workbench.settings.rolesPane.workspaceThing.workspace': 'Рабочее пространство',
  'workbench.settings.rolesPane.workspaceThing.rule': 'Правила',
  'workbench.settings.rolesPane.workspaceThing.request': 'Запросы',
  'workbench.settings.rolesPane.workspaceThing.template': 'Шаблоны',
  'workbench.settings.rolesPane.workspaceThing.environment': 'Окружения',
  'workbench.settings.rolesPane.workspaceThing.workflow': 'Рабочие процессы',
  'workbench.settings.rolesPane.workspaceThing.mock': 'Моки',
  'workbench.settings.rolesPane.workspaceThing.spec': 'Спецификации',
  'workbench.settings.rolesPane.workspaceThing.file': 'Файлы',
  'workbench.settings.rolesPane.workspaceThing.script': 'Скрипты',
  'workbench.settings.rolesPane.workspaceThing.certificate': 'Сертификаты',
  'workbench.settings.rolesPane.workspaceThing.activity': 'Активность',
  'workbench.settings.rolesPane.workspaceThing.cookie': 'Файлы cookie',
  'workbench.settings.rolesPane.workspaceThing.member': 'Участники',
  'workbench.settings.rolesPane.workspaceThing.git': 'Git',
  'workbench.settings.rolesPane.serverThing.user': 'Люди',
  'workbench.settings.rolesPane.serverThing.token': 'Токены',
  'workbench.settings.rolesPane.serverThing.audit': 'Отчёты',
  'workbench.settings.rolesPane.serverThing.license': 'Лицензия',
  'workbench.settings.rolesPane.serverThing.cli': 'Командная строка',
  'workbench.settings.rolesPane.serverThing.server': 'Сервер',
  'workbench.settings.rolesPane.serverThing.workspace': 'Рабочие пространства',
  'workbench.settings.rolesPane.verb.seeEverything': 'видеть всё содержимое',
  'workbench.settings.rolesPane.verb.rename': 'переименовывать, менять цвет, перемещать',
  'workbench.settings.rolesPane.verb.delete': 'удалять',
  'workbench.settings.rolesPane.verb.changeVisibility': 'менять, кто его видит',
  'workbench.settings.rolesPane.verb.publishLink': 'публиковать ссылку',
  'workbench.settings.rolesPane.verb.create': 'создавать',
  'workbench.settings.rolesPane.verb.edit': 'редактировать',
  'workbench.settings.rolesPane.verb.pause': 'приостанавливать',
  'workbench.settings.rolesPane.verb.send': 'отправлять',
  'workbench.settings.rolesPane.verb.run': 'запускать',
  'workbench.settings.rolesPane.verb.stop': 'останавливать',
  'workbench.settings.rolesPane.verb.openCalls': 'открывать вызовы',
  'workbench.settings.rolesPane.verb.change': 'изменять',
  'workbench.settings.rolesPane.verb.see': 'видеть',
  'workbench.settings.rolesPane.verb.markRead': 'отмечать прочитанным',
  'workbench.settings.rolesPane.verb.revert': 'откатывать',
  'workbench.settings.rolesPane.verb.clear': 'очищать',
  'workbench.settings.rolesPane.verb.manageMembers': 'добавлять, изменять, удалять',
  'workbench.settings.rolesPane.verb.seeHistory': 'видеть историю',
  'workbench.settings.rolesPane.verb.commit': 'коммитить',
  'workbench.settings.rolesPane.verb.sync': 'pull, push, ветки',
  'workbench.settings.rolesPane.verb.setUp': 'настраивать',
  'workbench.settings.rolesPane.verb.add': 'добавлять',
  'workbench.settings.rolesPane.verb.deactivate': 'деактивировать',
  'workbench.settings.rolesPane.verb.revoke': 'отзывать',
  'workbench.settings.rolesPane.verb.setUpAccess': 'настраивать доступ',
  'workbench.settings.rolesPane.verb.seeSettings': 'видеть настройки',
  'workbench.settings.rolesPane.verb.changeSettings': 'изменять настройки',
  'workbench.settings.rolesPane.verb.administer': 'администрировать',
  'workbench.settings.rolesPane.yourRole': 'Ваша роль в «{name}»:',
  'workbench.settings.rolesPane.you': 'Вы',
  'workbench.settings.rolesPane.inWorkspace': 'В этом рабочем пространстве',
  'workbench.settings.rolesPane.onServer': 'На этом сервере',
  'workbench.settings.rolesPane.anyoneWithLink': 'Все, у кого есть ссылка',
  'workbench.settings.rolesPane.readsPublishedCopy': 'Читает опубликованную копию',
  'workbench.settings.rolesPane.publicLinksOff': 'Публичные ссылки на этом сервере выключены',
  'workbench.settings.rolesPane.permission.seeWorkspace': 'Видеть рабочее пространство и всё его содержимое',
  'workbench.settings.rolesPane.permission.changeWorkspace': 'Менять его имя, цвет, значок и место в списке',
  'workbench.settings.rolesPane.permission.deleteIt': 'Удалять его',
  'workbench.settings.rolesPane.permission.changeWhoSees': 'Менять, кто может его видеть',
  'workbench.settings.rolesPane.permission.publishLink': 'Публиковать ссылку на его копию',
  'workbench.settings.rolesPane.permission.pauseAndResume': 'Приостанавливать и возобновлять',
  'workbench.settings.rolesPane.permission.openCall': 'Открывать полученный вызов',
  'workbench.settings.rolesPane.permission.changeCertificates': 'Изменять доверенные сертификаты',
  'workbench.settings.rolesPane.permission.markActivity': 'Отмечать прочитанным, отключать уведомления',
  'workbench.settings.rolesPane.permission.revertChange': 'Откатывать изменение',
  'workbench.settings.rolesPane.permission.seeMembers': 'Видеть, кто в нём состоит',
  'workbench.settings.rolesPane.permission.manageMembers': 'Добавлять, изменять и удалять',
  'workbench.settings.rolesPane.permission.seeHistory': 'Видеть историю',
  'workbench.settings.rolesPane.permission.syncBranches': 'Pull, push и переключение веток',
  'workbench.settings.rolesPane.permission.setUpRepository': 'Настраивать репозиторий',
  'workbench.settings.rolesPane.permission.seeSettings': 'Видеть его настройки',
  'workbench.settings.rolesPane.permission.changeSettings': 'Изменять его настройки',
  'workbench.settings.rolesPane.buildsOn.viewer': 'Всё, что может Наблюдатель, и ещё:',
  'workbench.settings.rolesPane.buildsOn.editor': 'Всё, что может Редактор, и ещё:',
  'workbench.settings.rolesPane.yourRoleTag': 'Ваша роль',
  'workbench.settings.rolesPane.holds': 'Да',
} as const satisfies Catalog;
