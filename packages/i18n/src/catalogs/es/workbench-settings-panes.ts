/**
 * Workbench settings — custom pane components — Spanish. Extends the
 * es register contract (`es/shared.ts`). Mirrors
 * `catalogs/en/workbench-settings-panes.ts` key for key. Raw by
 * design: `back-end` / `daemon` / `vault` / `workflow` / `seed` /
 * `Org` (f.) as dev loanwords, networking vocabulary (loopback, LAN,
 * WAN, RFC1918, mDNS, CGNAT, ULA, APIPA, TLS, `ws://` / `wss://`),
 * IANA port constants (1024 / 49152 / 65535), IP literals and range
 * notes' technical tokens (fd00::/8, 100.64/10, Docker, Tailscale,
 * Bonjour / Avahi), `MCP` / `SSO` / `RBAC` / `CLI` / `oh` /
 * `streamable HTTP`, snippet filenames (claude_desktop_config.json),
 * the `oh-license.…` key prefix and the {chord} / {token} / {url}
 * holes. Settings paths quote the es shell mints (`Configuración →
 * Backend`); `Administración del daemon` matches the es
 * daemon-admin title; `nivel` / `plaza` / `directorio` reuse the
 * daemon-admin + settings mints; `Preajuste de atajos` and `atajo`
 * reuse es/workbench-settings-defs-keyboard. MINTS: pairing =
 * `emparejar` family (`código de emparejamiento`); token rotation =
 * `rotar` (token = raw m.; `renovar` stays the seat-renewal word).
 */

import { formatMessage, plural } from '../../runtime';
import type { Catalog } from '../../types';

export const workbenchSettingsPanes = {
  // ── Backend pane body ──────────────────────────────────────────────
  'workbench.settings.backendPane.learnMore': 'Más información',
  'workbench.settings.backendPane.rowMenuAria': 'Acciones para {label}',
  'workbench.settings.backendPane.tierZero.title.extension': 'Este navegador',
  'workbench.settings.backendPane.tierZero.title.desktop': 'Este equipo',
  'workbench.settings.backendPane.tierZero.title.web': 'Este servidor',
  'workbench.settings.backendPane.tierZero.copy.extension':
    'Tus espacios de trabajo viven aquí. Solo se respaldan y sincronizan a través de los lugares de abajo.',
  'workbench.settings.backendPane.tierZero.copy.desktop':
    'Tus espacios de trabajo viven en la aplicación de escritorio de este equipo. Solo se respaldan y sincronizan ' +
    'a través de los lugares de abajo.',
  'workbench.settings.backendPane.tierZero.copy.web':
    'Tus espacios de trabajo viven en este servidor. Cada navegador y dispositivo que inicia sesión aquí trabaja ' +
    'sobre las mismas copias.',
  'workbench.settings.backendPane.tierZero.alwaysOn': 'Siempre activo',
  'workbench.settings.backendPane.tierZero.administer': 'Administrar…',

  // ── Backend pane: connections list ─────────────────────────────────
  'workbench.settings.backendPane.connections.title': 'Sincronizado con',
  'workbench.settings.backendPane.connections.connectDesktop': 'Conectar la aplicación de escritorio',
  'workbench.settings.backendPane.connections.signInServer': 'Iniciar sesión en un servidor…',
  'workbench.settings.backendPane.connections.emptyDesktopLine':
    'Sincronizar entre los navegadores de este equipo: conecta la aplicación de escritorio.',
  'workbench.settings.backendPane.connections.emptyServerLine':
    'Sincronizar entre tus dispositivos o con un equipo de trabajo: inicia sesión en un OpenHeaders Server.',
  'workbench.settings.backendPane.connections.menu.connect': 'Conectar',
  'workbench.settings.backendPane.connections.menu.disconnect': 'Desconectar',
  'workbench.settings.backendPane.connections.menu.rename': 'Renombrar',
  'workbench.settings.backendPane.connections.menu.changeAddress': 'Cambiar dirección…',
  'workbench.settings.backendPane.connections.menu.remove': 'Eliminar…',
  'workbench.settings.backendPane.connections.rename.label': 'Nombre de la conexión',
  'workbench.settings.backendPane.connections.place.desktopApp': 'Aplicación de escritorio en este equipo',
  'workbench.settings.backendPane.placement.section': 'Nuevos espacios de trabajo',
  'workbench.settings.backendPane.placement.label': 'Adónde van',
  'workbench.settings.backendPane.placement.description':
    'Cámbialo cuando quieras. Los espacios de trabajo existentes se quedan donde están.',
  'workbench.settings.backendPane.connections.writeFailed': 'No se pudo guardar la conexión',
  'workbench.settings.backendPane.connections.status.connected': 'Conectado',
  'workbench.settings.backendPane.connections.status.connecting': 'Conectando…',
  'workbench.settings.backendPane.connections.status.authRequired': 'Hace falta reemparejar',
  'workbench.settings.backendPane.connections.status.error': 'Conexión caída',
  'workbench.settings.backendPane.connections.status.off': 'Apagado',
  'workbench.settings.backendPane.connections.autoConnect': 'Conexión automática',
  'workbench.settings.backendPane.connections.orgConflict':
    'La Org «{org}» ya la proporciona {provider} — no se ha unido',
  'workbench.settings.backendPane.connections.removedBackend': 'una conexión eliminada',
  'workbench.settings.backendPane.connections.identityChanged.pending':
    'En esta dirección responde otro servidor — ahora «{next}», antes «{previous}». No se une hasta que lo aceptes.',
  'workbench.settings.backendPane.connections.identityChanged.accept': 'Aceptar la nueva identidad',
  'workbench.settings.backendPane.connections.identityChanged.replaced':
    '{place} es una instalación distinta a la anterior — sus espacios de trabajo anteriores se conservan como copias locales.',
  'workbench.settings.backendPane.connections.identityChanged.dismiss': 'Descartar',

  // ── Backend pane: the row in progress ──────────────────────────────
  'workbench.settings.backendPane.signInRow.address.label': 'Dirección del servidor',
  'workbench.settings.backendPane.signInRow.address.placeholder': 'Dirección del servidor — oh.example.com',
  'workbench.settings.backendPane.signInRow.signIn': 'Iniciar sesión',
  'workbench.settings.backendPane.signInRow.tryAgain': 'Reintentar',
  'workbench.settings.backendPane.signInRow.connectAgain': 'Conectar de nuevo',
  'workbench.settings.backendPane.signInRow.pair': 'Emparejar',
  'workbench.settings.backendPane.signInRow.openPlace': 'Abrir {place}',
  'workbench.settings.backendPane.signInRow.check.hint':
    'La dirección que te dio tu administrador: un nombre, nombre:puerto o el enlace a la página del servidor.',
  'workbench.settings.backendPane.signInRow.check.invalid.title': 'Eso no se lee como una dirección.',
  'workbench.settings.backendPane.signInRow.check.invalid.detail':
    'Un nombre, nombre:puerto o el enlace a la página del servidor.',
  'workbench.settings.backendPane.signInRow.check.looking': 'Buscando un servidor en {host}…',
  'workbench.settings.backendPane.signInRow.check.lookingQueued': 'El inicio de sesión se abre en cuanto responda.',
  'workbench.settings.backendPane.signInRow.check.server': 'OpenHeaders Server',
  'workbench.settings.backendPane.signInRow.check.method.password':
    'Inicias sesión en su página, con tu propia cuenta.',
  'workbench.settings.backendPane.signInRow.check.method.sso': 'Inicias sesión en su página, con {provider}.',
  'workbench.settings.backendPane.signInRow.check.method.code':
    'Acepta un código de emparejamiento o un token de su administrador.',
  'workbench.settings.backendPane.signInRow.check.insecure':
    'Sin cifrar. El inicio de sesión y tus datos cruzan la red sin protección.',
  'workbench.settings.backendPane.signInRow.check.connected.title': 'Ya conectado — {place}.',
  'workbench.settings.backendPane.signInRow.check.connected.detail.extension':
    'Este navegador ya se sincroniza con ese servidor.',
  'workbench.settings.backendPane.signInRow.check.connected.detail.desktop':
    'Este equipo ya se sincroniza con ese servidor.',
  'workbench.settings.backendPane.signInRow.check.showInList': 'Mostrarlo en la lista',
  'workbench.settings.backendPane.signInRow.check.desktopApp.title':
    'Esa es la aplicación de escritorio de este equipo.',
  'workbench.settings.backendPane.signInRow.check.desktopApp.listed': 'Ya está en la lista.',
  'workbench.settings.backendPane.signInRow.check.desktopApp.offer': 'Se conecta con un clic, sin iniciar sesión.',
  'workbench.settings.backendPane.signInRow.check.other.title': '{host} responde, pero no es un OpenHeaders Server.',
  'workbench.settings.backendPane.signInRow.check.other.detail': 'Usa la dirección de la página del servidor.',
  'workbench.settings.backendPane.signInRow.check.unclaimed.title': 'Este servidor aún no tiene administrador.',
  'workbench.settings.backendPane.signInRow.check.unclaimed.detail':
    'Crea uno en su página. Esto vuelve a comprobarlo cuando regreses.',
  'workbench.settings.backendPane.signInRow.check.refused.title': '{host} responde, pero no acepta ese nombre.',
  'workbench.settings.backendPane.signInRow.check.refused.detail':
    'Su administrador añade el nombre a los hosts permitidos del servidor. Su dirección IP funciona sin eso.',
  'workbench.settings.backendPane.signInRow.waiting.window': 'Esperándote en el navegador…',
  'workbench.settings.backendPane.signInRow.waiting.code': 'Aprueba el código en el navegador…',
  'workbench.settings.backendPane.signInRow.waiting.openAgain': 'Abrir la página de nuevo',
  'workbench.settings.backendPane.signInRow.waiting.codeLabel': 'Código de inicio de sesión',
  'workbench.settings.backendPane.signInRow.waiting.linkHint': '¿No se abrió el navegador?',
  'workbench.settings.backendPane.signInRow.syncing': 'Sincronizando espacios de trabajo…',
  'workbench.settings.backendPane.signInRow.syncingAs':
    'Sesión iniciada como {person}. Sincronizando espacios de trabajo…',
  'workbench.settings.backendPane.signInRow.credential.offer': '¿Tienes un código de emparejamiento o un token?',
  'workbench.settings.backendPane.signInRow.credential.codeLabel': 'Código de emparejamiento',
  'workbench.settings.backendPane.signInRow.credential.tokenLabel': 'Token',
  'workbench.settings.backendPane.signInRow.credential.tokenPlaceholder': 'Pega un token',
  'workbench.settings.backendPane.signInRow.credential.useToken': 'Usar un token en su lugar',
  'workbench.settings.backendPane.signInRow.credential.useCode': 'Usar un código de emparejamiento en su lugar',
  'workbench.settings.backendPane.signInRow.credential.usePage': 'Iniciar sesión en la página del servidor en su lugar',
  'workbench.settings.backendPane.signInRow.credential.codeRefused': 'Ese código no se aceptó.',
  'workbench.settings.backendPane.signInRow.credential.tokenRefused': 'Ese token no se aceptó.',
  'workbench.settings.backendPane.signInRow.credential.refusedDetail': 'Consigue uno nuevo y vuelve a intentarlo.',
  'workbench.settings.backendPane.signInRow.landed.synced': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} espacio de trabajo sincronizado.',
      many: '{count} espacios de trabajo sincronizados.',
      other: '{count} espacios de trabajo sincronizados.',
    }),
  'workbench.settings.backendPane.signInRow.landed.open': '{name} está abierto.',
  'workbench.settings.backendPane.signInRow.landed.none.title':
    'Aún no se ha compartido contigo ningún espacio de trabajo.',
  'workbench.settings.backendPane.signInRow.landed.none.detail': 'Un administrador los concede.',
  'workbench.settings.backendPane.signInRow.landed.signedInAs': 'Sesión iniciada como {person}.',
  'workbench.settings.backendPane.signInRow.landed.signedInAgainAs': 'Sesión iniciada de nuevo como {person}.',
  'workbench.settings.backendPane.signInRow.landed.notYou': '¿No eres tú?',
  'workbench.settings.backendPane.signInRow.landed.dismiss': 'Descartar',
  'workbench.settings.backendPane.signInRow.check.silent.title': 'Nada respondió en {host}.',
  'workbench.settings.backendPane.signInRow.check.silent.detail':
    'Comprueba la dirección y que este dispositivo esté en la red o la VPN del servidor.',
  'workbench.settings.backendPane.signInRow.check.throttled.title':
    '{host} rechaza por ahora las solicitudes de este dispositivo.',
  'workbench.settings.backendPane.signInRow.check.throttled.detail': 'Inténtalo más tarde.',
  'workbench.settings.backendPane.signInRow.ending.declined':
    'El inicio de sesión se denegó en la página del servidor.',
  'workbench.settings.backendPane.signInRow.ending.closed': 'El inicio de sesión no se completó en el navegador.',
  'workbench.settings.backendPane.signInRow.ending.expired':
    'La solicitud de inicio de sesión caducó antes de aprobarse.',
  'workbench.settings.backendPane.signInRow.ending.lost':
    'El servidor ya no conserva esta solicitud de inicio de sesión.',
  'workbench.settings.backendPane.signInRow.ending.tooManyPending.title':
    '{host} tiene demasiados inicios de sesión en espera.',
  'workbench.settings.backendPane.signInRow.ending.tooManyPending.detail': 'Inténtalo de nuevo en unos minutos.',
  'workbench.settings.backendPane.signInRow.ending.forbidden':
    '{host} rechazó la solicitud de inicio de sesión de este dispositivo.',
  'workbench.settings.backendPane.signInRow.ending.error': 'No se pudo iniciar la sesión.',
  'workbench.settings.backendPane.signInRow.ending.blocked.title':
    'Sesión iniciada, pero la conexión en directo está bloqueada.',
  'workbench.settings.backendPane.signInRow.ending.blocked.detail':
    'Un proxy delante del servidor debe dejar pasar las conexiones WebSocket.',
  'workbench.settings.backendPane.signInRow.ending.credentialRefused': 'El servidor no aceptó este inicio de sesión.',
  'workbench.settings.backendPane.signInRow.ending.serverNewer.title.extension':
    'Este servidor es más reciente que esta extensión.',
  'workbench.settings.backendPane.signInRow.ending.serverNewer.title.desktop':
    'Este servidor es más reciente que esta aplicación.',
  'workbench.settings.backendPane.signInRow.ending.serverNewer.detail.extension':
    'Actualiza la extensión y luego inicia sesión.',
  'workbench.settings.backendPane.signInRow.ending.serverNewer.detail.desktop':
    'Actualiza la aplicación y luego inicia sesión.',
  'workbench.settings.backendPane.signInRow.ending.serverOlder.title.extension':
    'Este servidor es más antiguo que esta extensión.',
  'workbench.settings.backendPane.signInRow.ending.serverOlder.title.desktop':
    'Este servidor es más antiguo que esta aplicación.',
  'workbench.settings.backendPane.signInRow.ending.serverOlder.detail':
    'Su administrador lo actualiza y luego inicias sesión.',
  'workbench.settings.backendPane.signInRow.desktop.pairing': 'Emparejando…',
  'workbench.settings.backendPane.signInRow.desktop.notPaired': 'Sin emparejar',
  'workbench.settings.backendPane.signInRow.desktop.unanswered.title':
    'La aplicación de escritorio no respondió, o no pudo verificar este navegador.',
  'workbench.settings.backendPane.signInRow.desktop.unanswered.detail': 'Ábrela en este equipo y vuelve a intentarlo.',
  'workbench.settings.backendPane.signInRow.desktop.verifiedOnly':
    'Aquí no se puede usar un código de emparejamiento: «Exigir un emparejamiento verificado» está activado.',
  'workbench.settings.backendPane.signInRow.desktop.useCode': 'Emparejar con un código en su lugar',
  'workbench.settings.backendPane.signInRow.desktop.useHandOff': 'Probar el emparejamiento automático en su lugar',
  'workbench.settings.backendPane.signInRow.desktop.codeLabel':
    'Código de emparejamiento — desde la aplicación de escritorio: Copia de seguridad y sincronización › Tus dispositivos › Emparejar un dispositivo',
  'workbench.settings.backendPane.signInRow.desktop.toast.connected': 'Conectado a la aplicación de escritorio.',
  'workbench.settings.backendPane.signInRow.repair.signInNeeded': 'Hace falta iniciar sesión',
  'workbench.settings.backendPane.signInRow.repair.pairingNeeded': 'Hace falta emparejar',
  'workbench.settings.backendPane.signInRow.repair.signInAgain': 'Iniciar sesión de nuevo',
  'workbench.settings.backendPane.signInRow.repair.pairAgain': 'Emparejar de nuevo',
  'workbench.settings.backendPane.signInRow.repair.checking': 'Comprobando…',
  'workbench.settings.backendPane.signInRow.change.placeholder': 'Nueva dirección',
  'workbench.settings.backendPane.signInRow.change.staysConnected':
    '{place} sigue conectado en su dirección actual hasta que guardes.',
  'workbench.settings.backendPane.signInRow.change.answers': '{place} responde en esta dirección.',
  'workbench.settings.backendPane.signInRow.change.current': 'Es su dirección actual.',
  'workbench.settings.backendPane.signInRow.change.different.title': 'En esta dirección responde otro servidor.',
  'workbench.settings.backendPane.signInRow.change.different.detail': 'Inicia sesión en él como una conexión propia.',
  'workbench.settings.backendPane.signInRow.change.blocked': 'La conexión en directo está bloqueada en esta dirección.',
  'workbench.settings.backendPane.signInRow.change.saved': 'Conectado en la nueva dirección.',
  'workbench.settings.backendPane.signInRow.toast.connected': ({ place, count }, locale) =>
    plural(locale, Number(count), {
      one: `Conectado a ${String(place)}. {count} espacio de trabajo sincronizado.`,
      many: `Conectado a ${String(place)}. {count} espacios de trabajo sincronizados.`,
      other: `Conectado a ${String(place)}. {count} espacios de trabajo sincronizados.`,
    }),
  'workbench.settings.backendPane.signInRow.toast.connectedNone':
    'Conectado a {place}. Aún no se ha compartido contigo ningún espacio de trabajo.',
  'workbench.settings.backendPane.signInRow.toast.signedInAgain': 'Sesión iniciada de nuevo en {place}.',

  // ── Backend pane: probe-gated enable ───────────────────────────────
  'workbench.settings.backendPane.enable.orgNotJoined':
    '{label} se conectó, pero su Org no se unió — mira la fila de la conexión.',

  // ── Backend pane: remove flow ──────────────────────────────────────
  'workbench.settings.backendPane.remove.confirmTitle': '¿Eliminar {label}?',
  'workbench.settings.backendPane.remove.confirmBody':
    'Su dirección y su emparejamiento se olvidan. Aún no se había sincronizado nada desde él.',
  'workbench.settings.backendPane.remove.aria': 'Eliminar {label}',
  'workbench.settings.backendPane.remove.removed': 'Se eliminó {label}.',
  'workbench.settings.backendPane.remove.workspaceCount': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} espacio de trabajo',
      many: '{count} espacios de trabajo',
      other: '{count} espacios de trabajo',
    }),
  'workbench.settings.backendPane.remove.body.prefix': 'Esta conexión proporciona',
  'workbench.settings.backendPane.remove.body.suffix':
    'con {workspaces} sincronizados en este dispositivo. Sus propios datos nunca se tocan — elige qué pasa ' +
    'con las copias locales.',
  'workbench.settings.backendPane.remove.outcomeAria': 'Resultado de la eliminación',
  'workbench.settings.backendPane.remove.recommendedBadge': 'Recomendado',
  'workbench.settings.backendPane.remove.keep.title': 'Conservar las copias locales',
  'workbench.settings.backendPane.remove.keep.description':
    '{orgs} dejan de sincronizarse. Los {workspaces} se quedan en este dispositivo como datos locales sin ' +
    'conexión.',
  'workbench.settings.backendPane.remove.discard.title': 'Descartar las copias locales',
  'workbench.settings.backendPane.remove.discard.description':
    'Cada espacio de trabajo se respalda primero en un archivo descargado y luego se elimina de este dispositivo. ' +
    'Volver a conectar más adelante los sincroniza de nuevo.',
  'workbench.settings.backendPane.remove.discard.includeSecrets':
    'Incluir los secretos del vault en los archivos de respaldo (en claro — guarda los archivos a salvo)',
  'workbench.settings.backendPane.remove.removeBackend': 'Eliminar la conexión',
  'workbench.settings.backendPane.remove.backupThenRemove': 'Respaldar y luego eliminar',
  'workbench.settings.backendPane.remove.progress.removing': 'Eliminando la conexión…',
  'workbench.settings.backendPane.remove.progress.preparing': 'Preparando los respaldos…',
  'workbench.settings.backendPane.remove.progress.backingUp': 'Respaldando «{name}»…',
  'workbench.settings.backendPane.remove.progress.deleting': 'Eliminando «{name}»…',
  'workbench.settings.backendPane.remove.keepDone':
    'Se eliminó {label}. {orgs} dejaron de sincronizarse; {workspaces} se quedan en este dispositivo.',
  'workbench.settings.backendPane.remove.discardDone':
    'Se eliminó {label}. Se respaldaron y eliminaron {workspaces}; {orgs} desvinculadas.',
  'workbench.settings.backendPane.remove.discardStayedTitle': ({ label, count }, locale) =>
    plural(locale, Number(count), {
      one: `Se eliminó ${String(label)}, pero {count} espacio de trabajo se quedó`,
      many: `Se eliminó ${String(label)}, pero {count} espacios de trabajo se quedaron`,
      other: `Se eliminó ${String(label)}, pero {count} espacios de trabajo se quedaron`,
    }),
  'workbench.settings.backendPane.remove.discardStayedBody':
    'No se pudieron eliminar: {names}. Permanecen como datos locales.',
  'workbench.settings.backendPane.remove.backupFailedTitle': 'El respaldo de «{name}» falló',
  'workbench.settings.backendPane.remove.backupFailedBody': 'La exportación no se completó. No se eliminó nada.',

  // ── Backend pane: pair with a code ─────────────────────────────────
  'workbench.settings.backendPane.pair.pairWithCode': 'Emparejar con un código',
  'workbench.settings.backendPane.pair.fail.generic': 'El emparejamiento falló. Vuelve a intentarlo.',

  // ── Backend pane: port validation hints ────────────────────────────
  // The IANA boundary numbers (1024 / 49152 / 65535) are protocol
  // constants, embedded literally rather than interpolated.
  'workbench.settings.backendPane.port.missing': 'Introduce un puerto.',
  'workbench.settings.backendPane.port.notInteger': 'El puerto debe ser un número entero.',
  'workbench.settings.backendPane.port.privileged':
    'Los puertos por debajo de 1024 son privilegiados y necesitan permisos elevados — elige 1024 o superior.',
  'workbench.settings.backendPane.port.aboveMax': 'El puerto debe ser 65535 o inferior.',
  'workbench.settings.backendPane.port.ephemeral':
    'Los puertos 49152–65535 son el rango que el SO reparte para las conexiones salientes; un listener ahí ' +
    'puede fallar al vincularse de forma intermitente. Un puerto de 1024–49151 es más fiable.',

  // ── Backend pane: LAN-peers confirm ────────────────────────────────
  'workbench.settings.backendPane.lan.confirmTitle': '¿Permitir pares de la LAN?',
  'workbench.settings.backendPane.lan.confirmOk': 'Permitir pares de la LAN',
  'workbench.settings.backendPane.lan.confirmCancel': 'Mantener solo loopback',
  'workbench.settings.backendPane.lan.confirmBody':
    'La aplicación de escritorio escuchará en todas las interfaces de red locales para que otros dispositivos de ' +
    'tu red puedan conectarse. Toda conexión, desde tu red o desde este equipo, debe presentar un token ' +
    'emparejado; no existe ningún camino sin token. Los dispositivos se emparejan con el código que muestra la ' +
    'aplicación (o pega un token en Copia de seguridad y sincronización › Sincronización).',

  // ── Backend pane: offline fallback order ───────────────────────────
  'workbench.settings.backendPane.fallback.empty':
    'Aún no se ha alistado ningún host. Un navegador se une a esta lista en cuanto posee el seed de un ' +
    'workflow Live exclusivo en este espacio de trabajo.',
  'workbench.settings.backendPane.fallback.saveFailed': 'No se pudo guardar el nuevo orden',
  'workbench.settings.backendPane.fallback.removeFailed': 'No se pudo quitar el host',
  'workbench.settings.backendPane.fallback.dragAria': 'Arrastra para reordenar',
  'workbench.settings.backendPane.fallback.selfTag': 'Este navegador',
  'workbench.settings.backendPane.fallback.pruneTitle': '¿Quitar este host?',
  'workbench.settings.backendPane.fallback.pruneBody':
    'Se vuelve a alistar automáticamente si aún posee el seed de un workflow exclusivo.',

  // ── Keymap pane body ───────────────────────────────────────────────
  'workbench.settings.keymapPane.searchPlaceholder': 'Buscar atajos',
  'workbench.settings.keymapPane.noMatches': 'Ningún atajo coincide con tu búsqueda.',
  'workbench.settings.keymapPane.recording': 'Pulsa las teclas…',
  'workbench.settings.keymapPane.unbound': 'Sin asignar',
  'workbench.settings.keymapPane.recordTip': 'Haz clic para capturar un atajo nuevo',
  'workbench.settings.keymapPane.recordAria': 'Cambiar el atajo de {label}',
  'workbench.settings.keymapPane.unbind': 'Quitar el atajo',
  'workbench.settings.keymapPane.unbindAria': 'Quitar el atajo de {label}',
  'workbench.settings.keymapPane.resetAria': 'Restablecer el atajo de {label}',
  'workbench.settings.keymapPane.conflictSummary': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} atajo tiene una asignación en conflicto',
      many: '{count} atajos tienen asignaciones en conflicto',
      other: '{count} atajos tienen asignaciones en conflicto',
    }),
  'workbench.settings.keymapPane.conflictShowOnly': 'Mostrar los conflictos',
  'workbench.settings.keymapPane.conflictShowAll': 'Mostrar todos los atajos',
  'workbench.settings.keymapPane.conflictBadgeAria': 'Conflicto de atajo',
  'workbench.settings.keymapPane.conflictTooltip': 'También asignado a: {labels}',
  'workbench.settings.keymapPane.reservedBadgeAria': 'Atajo reservado',
  'workbench.settings.keymapPane.reservedBrowser':
    'El navegador reserva este atajo — puede actuar sobre él antes de que llegue a la aplicación.',
  'workbench.settings.keymapPane.reservedSystem':
    'El sistema operativo reserva este atajo — puede actuar sobre él antes de que llegue a la aplicación.',
  'workbench.settings.keymapPane.editorKeyBadgeAria': 'Tecla del editor de código',
  'workbench.settings.keymapPane.editorKeyTaken':
    'En un editor de código, este atajo se ejecuta en lugar de la tecla propia del editor: {action}.',
  'workbench.settings.keymapPane.editorKeyOwn':
    'En un editor de código, este atajo es la tecla propia del editor: {action}.',
  'workbench.settings.keymapPane.editorAction.twoKeyShortcuts': 'Atajos de dos teclas',
  'workbench.settings.keymapPane.editorAction.outdentLine': 'Reducir sangría de línea',
  'workbench.settings.keymapPane.editorAction.indentLine': 'Aumentar sangría de línea',
  'workbench.settings.keymapPane.editorAction.blockComment': 'Alternar comentario de bloque',
  'workbench.settings.keymapPane.menuKeyBadgeAria': 'Tecla del menú',
  'workbench.settings.keymapPane.menuKeyTaken':
    'Este atajo se ejecuta en lugar de la tecla propia del menú de la aplicación: {item}.',
  'workbench.settings.keymapPane.menuKeyOwn': 'Este atajo es la tecla propia del menú de la aplicación: {item}.',
  'workbench.settings.keymapPane.menuItem.closeWindow': 'Cerrar ventana',
  'workbench.settings.keymapPane.textViewKeyBadgeAria': 'Tecla de texto o de vista',
  'workbench.settings.keymapPane.textViewKeyTaken': 'Este atajo se ejecuta en lugar de: {item}.',
  'workbench.settings.keymapPane.textViewKeyOwn': 'Este atajo es la tecla de: {item}.',
  'workbench.settings.keymapPane.textViewKey.cut': 'Cortar',
  'workbench.settings.keymapPane.textViewKey.paste': 'Pegar',
  'workbench.settings.keymapPane.textViewKey.selectAll': 'Seleccionar todo',
  'workbench.settings.keymapPane.textViewKey.undo': 'Deshacer',
  'workbench.settings.keymapPane.textViewKey.redo': 'Rehacer',
  'workbench.settings.keymapPane.textViewKey.zoomIn': 'Acercar',
  'workbench.settings.keymapPane.textViewKey.zoomOut': 'Alejar',
  'workbench.settings.keymapPane.alwaysAnswers':
    'También responde en el terminal y en el cuadro de búsqueda de un editor de código.',
  'workbench.settings.keymapPane.alwaysAnswersFindBox':
    'También responde en el cuadro de búsqueda de un editor de código.',
  'workbench.settings.keymapPane.lookupTip': 'Encuentra acciones pulsando su atajo',
  'workbench.settings.keymapPane.lookupAria': 'Encontrar una acción por su atajo',
  'workbench.settings.keymapPane.lookupEmpty': 'Ninguna acción está asignada a {chord}.',
  'workbench.settings.keymapPane.conflictPrompt': '{chord} ya está asignado a: {labels}',
  'workbench.settings.keymapPane.conflictReassign': 'Reasignar',
  'workbench.settings.keymapPane.conflictKeepBoth': 'Mantener ambos',
  'workbench.settings.keymapPane.presetAria': 'Preajuste de atajos',
  'workbench.settings.keymapPane.presetSection': 'Atajos',
  'workbench.settings.keymapPane.presetRestore': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: 'Restaurar el preajuste ({count} personalización)',
      many: 'Restaurar el preajuste ({count} personalizaciones)',
      other: 'Restaurar el preajuste ({count} personalizaciones)',
    }),
  'workbench.settings.keymapPane.presetRestoreTip': 'Restablecer cada atajo personalizado al preajuste activo.',

  // ── Daemon token ledger (shared by Backend + MCP panes) ────────────
  'workbench.settings.backendTokens.sectionTitle': 'Dispositivos emparejados',
  'workbench.settings.backendTokens.sectionBlurb':
    'Cada dispositivo que se conecta a este back-end se autentica con un token de acceso. Los dispositivos ' +
    'conectados están resaltados; rota un token para emitir un secreto nuevo y retirar el antiguo.',
  'workbench.settings.backendTokens.labelPlaceholder': 'Etiqueta (opcional) — p. ej. «el teléfono de alice»',
  'workbench.settings.backendTokens.bindUserPlaceholder': 'Vincular a un usuario (opcional)',
  'workbench.settings.backendTokens.generate': 'Generar un token',
  'workbench.settings.backendTokens.pairDevice': 'Emparejar un dispositivo',
  'workbench.settings.backendTokens.explainer.intro': 'Ambos añaden un token abajo.',
  'workbench.settings.backendTokens.explainer.generateText':
    'te muestra el secreto para que lo copies y lo pegues tú mismo en el dispositivo.',
  'workbench.settings.backendTokens.explainer.pairText':
    'muestra un código corto que el dispositivo introduce en Copia de seguridad y sincronización › Sincronización › Emparejar ' +
    'con un código (o abre un enlace, como respaldo) — úsalo cuando otra persona configura el dispositivo.',
  'workbench.settings.backendTokens.empty':
    'Aún no hay dispositivos. Genera un token y pégalo en Copia de seguridad y sincronización › Sincronización del dispositivo, ' +
    'o empareja un dispositivo y que introduzca allí el código.',
  'workbench.settings.backendTokens.mintFailed': 'No se pudo acuñar el token: {message}',
  'workbench.settings.backendTokens.rotateFailed': 'No se pudo rotar: {message}',
  'workbench.settings.backendTokens.revokeFailed': 'No se pudo revocar: {message}',
  'workbench.settings.backendTokens.revokedDevice':
    'Token revocado. Cualquier dispositivo que lo usara quedó desconectado.',
  'workbench.settings.backendTokens.revokedSession': 'Sesión revocada. El usuario cerró sesión.',
  'workbench.settings.backendTokens.rotate': 'Rotar',
  'workbench.settings.backendTokens.revoke': 'Revocar',
  'workbench.settings.backendTokens.rotateConfirmTitle': '¿Rotar este token?',
  'workbench.settings.backendTokens.rotateConfirmBody':
    'Se acuña un secreto nuevo y el actual se revoca. Hay que dar el token nuevo al dispositivo antes de que ' +
    'pueda reconectarse.',
  'workbench.settings.backendTokens.revokeConfirmTitle': '¿Revocar este token?',
  'workbench.settings.backendTokens.revokeConfirmBody':
    'Cualquier dispositivo que lo esté usando se desconecta de inmediato y no puede reconectarse.',
  'workbench.settings.backendTokens.revokeSessionConfirmTitle': '¿Revocar esta sesión?',
  'workbench.settings.backendTokens.revokeSessionConfirmBody':
    'El usuario cierra sesión y se desconecta de inmediato. Debe iniciar sesión de nuevo a través del ' +
    'proveedor de identidad.',
  'workbench.settings.backendTokens.revokedTag': 'Revocado {when}',
  'workbench.settings.backendTokens.connectedTag': 'Conectado',
  'workbench.settings.backendTokens.expiredTag': 'Caducado',
  'workbench.settings.backendTokens.unlabeled': '(sin etiqueta)',
  'workbench.settings.backendTokens.unbound': '(sin vincular)',
  'workbench.settings.backendTokens.meta.device': 'id {id} · creado {created} · último uso {lastUsed}',
  'workbench.settings.backendTokens.meta.boundUser': 'usuario {user}',
  'workbench.settings.backendTokens.meta.session':
    'sesión iniciada {signedIn} · caduca {expires} · visto por última vez {lastSeen} · id {id}',
  'workbench.settings.backendTokens.ssoTitle': 'Sesiones SSO',
  'workbench.settings.backendTokens.ssoBlurb':
    'Cada inicio de sesión SSO acuña una sesión que caduca por sí sola. Revoca una para cerrar la sesión del ' +
    'usuario de inmediato — deberá iniciar sesión de nuevo a través del proveedor de identidad.',
  'workbench.settings.backendTokens.secretTitle': 'Copia este token ahora',
  'workbench.settings.backendTokens.secretTitleRotated': 'Copia el token rotado ahora',
  'workbench.settings.backendTokens.secretBody':
    'El back-end solo almacena un hash de este valor. Una vez cerrado este diálogo, el secreto no se puede ' +
    'recuperar — si lo pierdes, revoca el token y acuña uno nuevo.',
  'workbench.settings.backendTokens.secretBodyRotated':
    'El token anterior queda revocado — dale este secreto nuevo al dispositivo para que pueda reconectarse. ' +
    'El back-end solo almacena un hash de este valor. Una vez cerrado este diálogo, el secreto no se puede ' +
    'recuperar — si lo pierdes, revoca el token y acuña uno nuevo.',
  'workbench.settings.backendTokens.secretSaved': 'Lo he guardado',

  // ── Daemon pairing modal ────────────────────────────────────────────
  'workbench.settings.backendTokens.pairModal.done': 'Hecho',
  'workbench.settings.backendTokens.pairModal.allocating': 'Asignando el código…',
  'workbench.settings.backendTokens.pairModal.startFailed': 'No se pudo iniciar el emparejamiento',
  'workbench.settings.backendTokens.pairModal.expiredTitle': 'Emparejamiento caducado',
  'workbench.settings.backendTokens.pairModal.expiredBody':
    'La ventana de 5 minutos transcurrió sin confirmación. Cierra este diálogo y haz clic de nuevo en ' +
    'Emparejar un dispositivo para empezar de cero.',
  'workbench.settings.backendTokens.pairModal.pairedTitle': 'Emparejado',
  'workbench.settings.backendTokens.pairModal.pairedBody':
    'El dispositivo confirmó el código. Se emitió un token de acceso nuevo y se guardó en ese dispositivo; ' +
    'aparece en la lista de abajo. Si el dispositivo no puede conectarse, revoca la entrada y empareja de ' +
    'nuevo.',
  'workbench.settings.backendTokens.pairModal.intro.part1': 'En el otro dispositivo, abre',
  'workbench.settings.backendTokens.pairModal.intro.settingsPath':
    'Copia de seguridad y sincronización › Sincronización',
  'workbench.settings.backendTokens.pairModal.intro.part2': ', apunta su',
  'workbench.settings.backendTokens.pairModal.intro.address': 'Dirección del back-end',
  'workbench.settings.backendTokens.pairModal.intro.part3': 'a esta aplicación y haz clic en',
  'workbench.settings.backendTokens.pairModal.intro.part4': 'e introduce:',
  'workbench.settings.backendTokens.pairModal.codeLabel': 'Código de emparejamiento',
  'workbench.settings.backendTokens.pairModal.expiresIn': 'caduca en {remaining}',
  'workbench.settings.backendTokens.pairModal.addressListLabel': 'Dirección del back-end para esta aplicación',
  'workbench.settings.backendTokens.pairModal.fallback.prefix': '¿No hay opción',
  'workbench.settings.backendTokens.pairModal.fallback.suffix':
    'en ese dispositivo? Abre allí uno de estos enlaces en su lugar — sirve una página que entrega un token ' +
    'para pegarlo a mano.',

  // ── Command-line access card (MCP pane) ────────────────────────────
  'workbench.settings.cliAccess.sectionTitle': 'Acceso CLI',
  'workbench.settings.cliAccess.sectionBlurb':
    'Un clic conecta la herramienta de línea de comandos oh de esta máquina con la aplicación — se crea y ' +
    'guarda un token de acceso para ella, sin copiar nada.',
  'workbench.settings.cliAccess.statusUnconfigured': 'La CLI de esta máquina aún no está conectada.',
  'workbench.settings.cliAccess.statusConfigured': 'CLI conectada como {label}.',
  'workbench.settings.cliAccess.statusStale':
    'El token CLI guardado ya no es válido — configura el acceso de nuevo para reconectar.',
  'workbench.settings.cliAccess.statusExternal':
    'La CLI está conectada actualmente a otro back-end ({url}). Configurar el acceso aquí la apunta a esta ' +
    'aplicación en su lugar.',
  'workbench.settings.cliAccess.statusMalformed': 'El archivo de configuración de la CLI no se puede leer: {message}',
  'workbench.settings.cliAccess.pathNote': 'Guardado en {path}',
  'workbench.settings.cliAccess.setUp': 'Configurar acceso CLI',
  'workbench.settings.cliAccess.rotate': 'Rotar acceso CLI',
  'workbench.settings.cliAccess.connectHere': 'Conectar a esta aplicación',
  'workbench.settings.cliAccess.provisioned':
    'Acceso CLI configurado — oh ya funciona en cualquier terminal de esta máquina.',
  'workbench.settings.cliAccess.rotated': 'Token CLI rotado — el token anterior queda revocado.',
  'workbench.settings.cliAccess.provisionFailed': 'La configuración de la CLI falló: {message}',

  // ── MCP pane body ──────────────────────────────────────────────────
  'workbench.settings.mcpPane.connect.title': 'Conectar un cliente',
  'workbench.settings.mcpPane.connect.blurb':
    'Elige tu cliente, reemplaza el marcador del token por un token de acceso y ajusta la ruta de la aplicación ' +
    'si la instalaste en otro sitio. La aplicación debe estar en ejecución para que los clientes se conecten.',
  'workbench.settings.mcpPane.tokensHome': 'Los tokens de acceso se generan y revocan en',
  'workbench.settings.mcpPane.aliasOff': 'Este comando necesita el alias «{name}» activado en Windows.',
  'workbench.settings.mcpPane.snippet.claudeDesktopTitle':
    'claude_desktop_config.json — fusiónalo con el archivo existente',
  'workbench.settings.mcpPane.snippet.runOnceTitle': 'Ejecútalo una vez en un terminal',
  'workbench.settings.mcpPane.snippet.cliTitle':
    'Ejecútalo una vez en un terminal — las siguientes ejecuciones de oh no necesitan opciones',
  'workbench.settings.mcpPane.snippet.httpTitle': 'Para clientes que hablan streamable HTTP directamente',

  // ── MCP consent (Add-ons popover dialog + TUI-gate checkbox info) ──
  'workbench.settings.mcpConsent.title': 'Activar el servidor MCP',
  'workbench.settings.mcpConsent.body':
    'Los clientes de agentes y la TUI de oh se comunican con esta aplicación a través del servidor MCP, que ' +
    'ahora está desactivado.',
  'workbench.settings.mcpConsent.info.title': 'Servidor MCP',
  'workbench.settings.mcpConsent.info.summary':
    'Los clientes MCP se conectan a esta aplicación a través del endpoint /mcp del back-end (Model Context ' +
    'Protocol sobre HTTP en streaming). El ajuste mcp.enabled controla ese endpoint — mientras está ' +
    'desactivado devuelve 404. Los clientes se autentican con los mismos tokens de acceso que cualquier otra ' +
    'conexión.',
  'workbench.settings.mcpConsent.ok': 'Activar',

  // ── License pane body ──────────────────────────────────────────────
  'workbench.settings.licensePane.invalid.malformed': 'El archivo instalado no es una clave de licencia.',
  'workbench.settings.licensePane.invalid.schema-mismatch':
    'La licencia instalada no coincide con ningún esquema que esta versión admita.',
  'workbench.settings.licensePane.invalid.unknown-kid':
    'La licencia instalada está firmada con una clave en la que este build no confía.',
  'workbench.settings.licensePane.invalid.bad-signature':
    'La licencia instalada no superó la verificación de firma — el texto se alteró después de firmarse.',
  'workbench.settings.licensePane.installed': 'Licencia instalada',
  'workbench.settings.licensePane.removed': 'Licencia eliminada — de vuelta al nivel gratuito',
  'workbench.settings.licensePane.removeFailed': 'No se pudo eliminar la licencia: {message}',
  'workbench.settings.licensePane.freeTier.title': 'Nivel gratuito',
  'workbench.settings.licensePane.freeTier.body':
    'Todo lo que Open Headers ofrece hoy está incluido — las primeras {limit} plazas de un servidor son ' +
    'gratuitas. Instala una clave de licencia para elevar el límite de plazas.',
  'workbench.settings.licensePane.invalidAlert.title': 'La licencia instalada no es utilizable',
  'workbench.settings.licensePane.invalidAlert.body':
    'La aplicación sigue funcionando en el nivel gratuito (las primeras {limit} plazas). Pega una clave ' +
    'nueva abajo o contacta con el soporte.',
  'workbench.settings.licensePane.grace.title': 'Licencia caducada — periodo de gracia activo',
  'workbench.settings.licensePane.grace.body':
    'Esta licencia caducó el {expiredOn}. Renueva antes del {graceEndsOn} — a partir de ahí, crear o ' +
    'reactivar usuarios recae en el límite gratuito de {limit}. Los usuarios existentes siguen iniciando ' +
    'sesión y ningún dato se ve afectado jamás.',
  'workbench.settings.licensePane.expired.title': 'La licencia y el periodo de gracia han terminado',
  'workbench.settings.licensePane.expired.body':
    'Crear y reactivar usuarios sigue ahora el límite gratuito de {limit} plazas. Los usuarios ' +
    'existentes siguen iniciando sesión, los espacios de trabajo existentes siguen funcionando y ningún dato ' +
    'se ve afectado jamás. Instala una clave renovada para restaurar el número de plazas con licencia.',
  'workbench.settings.licensePane.getLicenseCta': 'Obtener una licencia',
  'workbench.settings.licensePane.renewLicenseCta': 'Renovar la licencia',
  'workbench.settings.licensePane.detailsSection': 'Licencia',
  'workbench.settings.licensePane.detail.licensedTo': 'Titular',
  'workbench.settings.licensePane.detail.contact': 'Contacto',
  'workbench.settings.licensePane.detail.paidSeats': 'Plazas de pago',
  'workbench.settings.licensePane.paidSeats.ended': '{seats}, terminadas con la licencia',
  'workbench.settings.licensePane.seatsSection': 'Plazas',
  'workbench.settings.licensePane.detail.admits': 'Admite',
  'workbench.settings.licensePane.detail.inUse': 'En uso',
  'workbench.settings.licensePane.detail.paidSeatsNeeded': 'Plazas de pago necesarias',
  'workbench.settings.licensePane.admits.withPaid': ({ count, free }, locale) =>
    plural(locale, Number(count), {
      one: `{count} plaza (las primeras ${String(free)} son gratuitas)`,
      many: `{count} plazas (las primeras ${String(free)} son gratuitas)`,
      other: `{count} plazas (las primeras ${String(free)} son gratuitas)`,
    }),
  'workbench.settings.licensePane.admits.freeOnly': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} plaza, gratuita',
      many: '{count} plazas, todas gratuitas',
      other: '{count} plazas, todas gratuitas',
    }),
  'workbench.settings.licensePane.inUse.count': '{used} de {limit}',
  'workbench.settings.licensePane.needed.cover': ({ count, needed }, locale) =>
    plural(locale, Number(count), {
      one: `${String(needed)}, para cubrir la {count} plaza en uso`,
      many: `${String(needed)}, para cubrir las {count} plazas en uso`,
      other: `${String(needed)}, para cubrir las {count} plazas en uso`,
    }),
  'workbench.settings.licensePane.needed.eachMore': '1 más por cada persona que añada',
  'workbench.settings.licensePane.needed.each': '1 por cada persona que añada',
  'workbench.settings.licensePane.needed.none': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: 'Ninguna: {count} plaza está libre',
      many: 'Ninguna: {count} plazas están libres',
      other: 'Ninguna: {count} plazas están libres',
    }),
  'workbench.settings.licensePane.detail.validUntil': 'Válida hasta',
  'workbench.settings.licensePane.detail.licenseId': 'Id de licencia',
  'workbench.settings.licensePane.tag.active': 'Activa',
  'workbench.settings.licensePane.tag.offline': 'Licencia sin conexión',
  'workbench.settings.licensePane.removeConfirm.title': '¿Eliminar esta licencia?',
  'workbench.settings.licensePane.removeConfirm.body':
    'La aplicación vuelve al nivel gratuito (las primeras {limit} plazas). Ningún dato se ve afectado.',
  'workbench.settings.licensePane.removeConfirm.ok': 'Eliminar',
  'workbench.settings.licensePane.removeButton': 'Eliminar la licencia',
  'workbench.settings.licensePane.replaceTitle': 'Reemplazar la licencia',
  'workbench.settings.licensePane.installTitle': 'Instalar una licencia',
  'workbench.settings.licensePane.pastePlaceholder': 'Pega tu clave de licencia (oh-license.…)',
  'workbench.settings.licensePane.installButton': 'Instalar',
  'workbench.settings.licensePane.loadFromFile': 'Cargar desde un archivo…',

  // ── System-plane proxy section (the request-engine proxy design P3) ─
  'workbench.settings.systemProxy.section': 'Proxy',
  'workbench.settings.systemProxy.previewSection': 'Vista previa de ruta',
  'workbench.settings.systemProxy.introNote':
    'Local al dispositivo y nunca sincronizado — todo lo sigue, salvo que una solicitud defina su propio modo de proxy.',
  'workbench.settings.systemProxy.mode.label': 'Modo',
  'workbench.settings.systemProxy.mode.infoTitle': 'Modos de proxy',
  'workbench.settings.systemProxy.mode.infoSummary':
    'Cómo este dispositivo decide la ruta que toma cada solicitud, sesión WebSocket y llamada gRPC.',
  'workbench.settings.systemProxy.mode.infoHeading': 'Modos',
  'workbench.settings.systemProxy.mode.system': 'Sistema',
  'workbench.settings.systemProxy.mode.systemDesc':
    'Sigue la configuración de proxy de esta máquina — ajustes del sistema, archivos PAC y descubrimiento ' +
    'automático — exactamente como el navegador. El modo por defecto; una máquina sin administrar ' +
    'simplemente conecta en directo.',
  'workbench.settings.systemProxy.system.valuesLabel': 'Valores del sistema',
  'workbench.settings.systemProxy.system.sourcedNote':
    'Leídos de esta máquina ({source}) — la resolución sigue respondiendo por URL.',
  'workbench.settings.systemProxy.system.unavailable': 'No se pudo leer la configuración del sistema: {message}',
  'workbench.settings.systemProxy.mode.manual': 'Manual',
  'workbench.settings.systemProxy.mode.manualDesc':
    'Un proxy para todo — HTTP, HTTPS o SOCKS5 según el esquema de la URL — con credenciales del vault y lista de exclusión.',
  'workbench.settings.systemProxy.mode.pac': 'PAC',
  'workbench.settings.systemProxy.mode.pacDesc':
    'Un archivo PAC por URL o ruta local decide por URL. El script se ejecuta solo dentro de la pila de ' +
    'red del navegador, en un entorno aislado, nunca en la aplicación.',
  'workbench.settings.systemProxy.mode.off': 'Desactivado',
  'workbench.settings.systemProxy.mode.offDesc': 'Conectar siempre en directo, diga lo que diga la máquina.',
  'workbench.settings.systemProxy.manual.url': 'Proxy',
  'workbench.settings.systemProxy.manual.urlPlaceholder': 'Sin proxy — conexión directa',
  'workbench.settings.systemProxy.manual.urlExample': 'p. ej. http://proxy.example:8080 o socks5://proxy.example:1080',
  'workbench.settings.systemProxy.manual.urlError':
    'Introduce host:puerto o una URL de proxy http://, https:// o socks5:// — SOCKS4 no es compatible.',
  'workbench.settings.systemProxy.manual.credentials': 'Credenciales',
  'workbench.settings.systemProxy.manual.credentialsPlaceholder': 'Sin autenticación',
  'workbench.settings.systemProxy.manual.credentialsEmpty':
    'Aún no hay entradas de cadena en el vault de este dispositivo.',
  'workbench.settings.systemProxy.manual.credentialsManage': 'Gestionar credenciales en el vault',
  'workbench.settings.systemProxy.manual.bypass': 'Lista de exclusión',
  'workbench.settings.systemProxy.manual.bypassPlaceholder': 'Sin exclusiones — todos los hosts usan el proxy',
  'workbench.settings.systemProxy.manual.bypassExample': 'p. ej. localhost, .internal.example, 10.0.0.0/8',
  'workbench.settings.systemProxy.manual.bypassError':
    'Entradas separadas por comas — sin espacios dentro de una entrada, sin esquema.',
  'workbench.settings.systemProxy.manual.supported': 'Compatibilidad',
  'workbench.settings.systemProxy.pac.source': 'PAC',
  'workbench.settings.systemProxy.pac.sourcePlaceholder': 'Sin URL PAC — conexión directa',
  'workbench.settings.systemProxy.pac.sourceExample': 'p. ej. https://proxy.example/proxy.pac',
  'workbench.settings.systemProxy.pac.sourceError': 'Debe ser una URL PAC http:// o https://.',
  'workbench.settings.systemProxy.pac.kindUrl': 'URL',
  'workbench.settings.systemProxy.pac.kindFile': 'Archivo',
  'workbench.settings.systemProxy.pac.filePlaceholder': 'Sin archivo PAC — conexión directa',
  'workbench.settings.systemProxy.pac.fileExample': 'p. ej. /ruta/al/proxy.pac',
  'workbench.settings.systemProxy.pac.fileError': 'Debe ser una ruta de archivo absoluta.',
  'workbench.settings.systemProxy.pac.browse': 'Examinar…',
  'workbench.settings.systemProxy.saveFailed': 'El ajuste no se pudo guardar: {message}',
  'workbench.settings.systemProxy.previewPlaceholder': 'Previsualiza una URL — ¿qué ruta tomaría?',
  'workbench.settings.systemProxy.previewButton': 'Resolver',

  // ── Proxy trust pane body (the proxy-security design §2.3 consent posture) ─
  'workbench.settings.proxyTrustPane.intro':
    'Descifrar el tráfico HTTPS necesita una autoridad de certificación creada en esta máquina. No se ' +
    'instala nada hasta que configures aquí la confianza, y todo lo instalado aquí puede eliminarse aquí.',
  'workbench.settings.proxyTrustPane.refresh': 'Volver a comprobar',
  'workbench.settings.proxyTrustPane.loadFailed': 'El estado de confianza no se pudo leer: {message}',
  'workbench.settings.proxyTrustPane.ca.title': 'Autoridad de certificación',
  'workbench.settings.proxyTrustPane.ca.none':
    'Aún no existe ninguna autoridad de certificación. Se crea en esta máquina la primera vez que configuras ' +
    'la confianza — nunca se distribuye con la aplicación y su clave privada nunca sale de este equipo.',
  'workbench.settings.proxyTrustPane.ca.subject': 'Subject',
  'workbench.settings.proxyTrustPane.ca.fingerprint': 'Huella SHA-256',
  'workbench.settings.proxyTrustPane.ca.validity': 'Válida',
  'workbench.settings.proxyTrustPane.ca.validityRange': 'De {from} hasta {until}',
  'workbench.settings.proxyTrustPane.ca.deleteButton': 'Eliminar la autoridad de certificación',
  'workbench.settings.proxyTrustPane.ca.deleteConfirm.title': '¿Eliminar la autoridad de certificación?',
  'workbench.settings.proxyTrustPane.ca.deleteConfirm.body':
    'El par de claves se elimina de esta máquina. Configurar la confianza de nuevo crea una autoridad ' + 'fresca.',
  'workbench.settings.proxyTrustPane.ca.deleteConfirm.ok': 'Eliminar',
  'workbench.settings.proxyTrustPane.ca.deleted': 'Autoridad de certificación eliminada',
  'workbench.settings.proxyTrustPane.ca.deleteFailed': 'No se pudo eliminar la autoridad de certificación: {message}',
  'workbench.settings.proxyTrustPane.stores.title': 'Almacenes de confianza',
  'workbench.settings.proxyTrustPane.stores.loginKeychain': 'Llavero de inicio de sesión',
  'workbench.settings.proxyTrustPane.stores.systemKeychain': 'Llavero del sistema',
  'workbench.settings.proxyTrustPane.stores.firefoxProfile': 'Perfil de Firefox',
  'workbench.settings.proxyTrustPane.stores.firefox': 'Firefox',
  'workbench.settings.proxyTrustPane.stores.state.trusted': 'De confianza',
  'workbench.settings.proxyTrustPane.stores.state.absent': 'No instalado',
  'workbench.settings.proxyTrustPane.stores.state.untrusted': 'Presente, sin confianza',
  'workbench.settings.proxyTrustPane.stores.state.mismatch': 'Certificado distinto',
  'workbench.settings.proxyTrustPane.stores.state.unavailable': 'Ilegible',
  'workbench.settings.proxyTrustPane.stores.state.covered': 'Cubierto vía almacén del sistema',
  'workbench.settings.proxyTrustPane.stores.empty': 'No hay almacenes de confianza visibles en esta máquina.',
  'workbench.settings.proxyTrustPane.mismatchAlert.title': 'Un almacén de confianza contiene un certificado distinto',
  'workbench.settings.proxyTrustPane.mismatchAlert.body':
    'Hay instalado un certificado con el nombre de nuestra autoridad, pero su huella no es la autoridad de ' +
    'esta máquina. Esta aplicación no lo instaló y nunca lo usa — revisa el almacén donde vive.',
  'workbench.settings.proxyTrustPane.recordedCount': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} instalación registrada',
      many: '{count} instalaciones registradas',
      other: '{count} instalaciones registradas',
    }),
  'workbench.settings.proxyTrustPane.installButton': 'Configurar la confianza…',
  'workbench.settings.proxyTrustPane.wizard.title': 'Instalar la autoridad de certificación del proxy',
  'workbench.settings.proxyTrustPane.wizard.explain.whatTitle': 'Qué se instala',
  'workbench.settings.proxyTrustPane.wizard.explain.whatBody':
    'Un certificado raíz creado en esta máquina, único para esta instalación. Su clave privada está cifrada ' +
    'en reposo y nunca se envía a ninguna parte.',
  'workbench.settings.proxyTrustPane.wizard.explain.enablesTitle': 'Qué permite',
  'workbench.settings.proxyTrustPane.wizard.explain.enablesBody':
    'Los almacenes de confianza que lo contienen aceptan los certificados del proxy de captura, así que ' +
    'puede descifrar HTTPS — solo para los hosts que delimites explícitamente. Todo lo demás pasa intacto.',
  'workbench.settings.proxyTrustPane.wizard.explain.removeTitle': 'Cómo se elimina',
  'workbench.settings.proxyTrustPane.wizard.explain.removeBody':
    'Cada cambio queda registrado, y un clic en esta página deshace exactamente esos cambios. Desinstalar ' +
    'la aplicación hace lo mismo.',
  'workbench.settings.proxyTrustPane.wizard.explain.next': 'Elegir almacenes de confianza',
  'workbench.settings.proxyTrustPane.wizard.choose.blurb': 'Elige dónde instalar. Nada cambia hasta que confirmes.',
  'workbench.settings.proxyTrustPane.wizard.choose.loginNote':
    'Aplicaciones que se ejecutan como tú — sin aprobación de administrador.',
  'workbench.settings.proxyTrustPane.wizard.choose.systemNote':
    'Todos los usuarios de esta máquina — pide aprobación de administrador.',
  'workbench.settings.proxyTrustPane.wizard.choose.systemUnavailable':
    'La confianza a nivel de sistema aún no está disponible en esta versión — requiere el asistente de ' +
    'OpenHeaders. Usa el llavero de inicio de sesión por ahora.',
  'workbench.settings.proxyTrustPane.wizard.choose.firefoxNote':
    'Firefox mantiene su propio almacén de confianza — se instala en cada perfil encontrado.',
  'workbench.settings.proxyTrustPane.wizard.choose.firefoxNone':
    'No se encontraron perfiles de Firefox en esta máquina.',
  'workbench.settings.proxyTrustPane.wizard.choose.firefoxUnavailable':
    'Se encontraron perfiles de Firefox, pero certutil (herramientas NSS) no está instalado — sus almacenes de confianza no se pueden gestionar desde esta máquina.',
  'workbench.settings.proxyTrustPane.wizard.choose.firefoxOsNote':
    'Firefox confía automáticamente en el almacén del sistema (Firefox 120+) — los llaveros de arriba lo cubren.',
  'workbench.settings.proxyTrustPane.wizard.choose.confirm': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: 'Instalar en {count} almacén',
      many: 'Instalar en {count} almacenes',
      other: 'Instalar en {count} almacenes',
    }),
  'workbench.settings.proxyTrustPane.wizard.results.allOk':
    'La confianza está instalada en todos los almacenes que elegiste.',
  'workbench.settings.proxyTrustPane.wizard.results.partial':
    'Algunos almacenes quedaron sin cambios. Nada se reintenta solo — corrige la causa y configura la ' +
    'confianza de nuevo, o elimina la confianza para revertir.',
  'workbench.settings.proxyTrustPane.wizard.results.ok': 'Instalado y de confianza',
  'workbench.settings.proxyTrustPane.wizard.results.elevation':
    'La aprobación de administrador fue rechazada — el almacén quedó sin cambios.',
  'workbench.settings.proxyTrustPane.wizard.results.residue':
    'El certificado se añadió pero no se pudo aprobar. Usa «Eliminar la confianza» para limpiarlo.',
  'workbench.settings.proxyTrustPane.wizard.results.failed': 'Falló: {message}',
  'workbench.settings.proxyTrustPane.wizard.installFailed': 'La configuración de la confianza falló: {message}',
  'workbench.settings.proxyTrustPane.wizard.done': 'Hecho',
  'workbench.settings.proxyTrustPane.removeButton': 'Eliminar la confianza',
  'workbench.settings.proxyTrustPane.removeConfirm.title':
    '¿Eliminar el certificado de todos los almacenes registrados?',
  'workbench.settings.proxyTrustPane.removeConfirm.body':
    'Cada instalación registrada se deshace y se verifica limpia antes de descartar su registro. La ' +
    'autoridad de certificación en sí se conserva para una reinstalación posterior.',
  'workbench.settings.proxyTrustPane.removeConfirm.ok': 'Eliminar',
  'workbench.settings.proxyTrustPane.removed':
    'Confianza eliminada — todos los almacenes registrados se verificaron limpios.',
  'workbench.settings.proxyTrustPane.removePartial':
    'Algunos almacenes no se pudieron verificar limpios. Sus registros se conservan — vuelve a ejecutar la ' +
    'eliminación cuando la causa esté corregida.',
  'workbench.settings.proxyTrustPane.removeFailed': 'La eliminación falló: {message}',
  'workbench.settings.proxyTrustPane.helper.title': 'Asistente privilegiado',
  'workbench.settings.proxyTrustPane.helper.blurb':
    'La confianza del llavero del Sistema pasa por un asistente firmado, registrado en macOS como elemento en segundo plano. Solo mueve los bytes del certificado — cada decisión de confianza sigue pasando por el diálogo de administración de macOS.',
  'workbench.settings.proxyTrustPane.helper.notPresent':
    'No incluido en esta compilación — solo compilaciones macOS empaquetadas.',
  'workbench.settings.proxyTrustPane.helper.registrationLabel': 'Registro',
  'workbench.settings.proxyTrustPane.helper.serverLabel': 'Servidor',
  'workbench.settings.proxyTrustPane.helper.state.enabled': 'Registrado',
  'workbench.settings.proxyTrustPane.helper.state.requiresApproval': 'Esperando aprobación',
  'workbench.settings.proxyTrustPane.helper.state.notRegistered': 'No registrado',
  'workbench.settings.proxyTrustPane.helper.state.notFound':
    'No encontrado — macOS no tiene registro de él; regístralo de nuevo',
  'workbench.settings.proxyTrustPane.helper.state.unknown': 'Desconocido',
  'workbench.settings.proxyTrustPane.helper.probe.ok': 'Responde',
  'workbench.settings.proxyTrustPane.helper.probe.down': 'No responde',
  'workbench.settings.proxyTrustPane.helper.approvalHint':
    'macOS espera una aprobación: activa OpenHeaders en Ítems de inicio › «Permitir en segundo plano» y vuelve a comprobar.',
  'workbench.settings.proxyTrustPane.helper.registerButton': 'Registrar',
  'workbench.settings.proxyTrustPane.helper.unregisterButton': 'Anular registro',
  'workbench.settings.proxyTrustPane.helper.loginItemsButton': 'Abrir ítems de inicio',
  'workbench.settings.proxyTrustPane.helper.actionFailed': 'La acción del asistente falló: {message}',

  // ── Git pane (workspace-tree binding card, the git-sync plan §9) ─────────
  'workbench.settings.gitPane.notBound.title': 'Ninguna carpeta vinculada',
  'workbench.settings.gitPane.notBound.body':
    'Vincula este espacio de trabajo a una carpeta para mantener un árbol YAML vivo de cada regla, solicitud y ' +
    'entorno — listo para copias de seguridad, diffs, ediciones a mano y (pronto) git.',
  'workbench.settings.gitPane.pathPlaceholder': 'Ruta absoluta de la carpeta',
  'workbench.settings.gitPane.chooseFolder': 'Elegir carpeta…',
  'workbench.settings.gitPane.bindButton': 'Vincular carpeta',
  'workbench.settings.gitPane.willCreateFolder': 'Se creará la carpeta: {path}',
  'workbench.settings.gitPane.bound': 'Carpeta vinculada.',
  'workbench.settings.gitPane.boundInitialized': 'Carpeta inicializada como un nuevo árbol de espacio de trabajo.',
  'workbench.settings.gitPane.boundBody':
    'Las ediciones se materializan continuamente en esta carpeta; los cambios hechos en los archivos vuelven a ' +
    'la aplicación.',
  'workbench.settings.gitPane.unbindButton': 'Desvincular',
  'workbench.settings.gitPane.unbindConfirm.title': '¿Desvincular esta carpeta?',
  'workbench.settings.gitPane.unbindConfirm.body':
    'La carpeta sigue siendo un árbol de espacio de trabajo válido en disco; la aplicación simplemente deja de ' +
    'leerla y escribirla.',
  'workbench.settings.gitPane.unbindConfirm.ok': 'Desvincular',
  'workbench.settings.gitPane.unbound': 'Carpeta desvinculada.',
  'workbench.settings.gitPane.issuesTitle': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} archivo no se incorporó y se deja intacto',
      many: '{count} archivos no se incorporaron y se dejan intactos',
      other: '{count} archivos no se incorporaron y se dejan intactos',
    }),
  'workbench.settings.gitPane.issuesInside': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: 'y {count} archivo dentro',
      many: 'y {count} archivos dentro',
      other: 'y {count} archivos dentro',
    }),
  'workbench.settings.gitPane.issuesUncontained': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} archivo que no está en ninguna colección ni carpeta',
      many: '{count} archivos que no están en ninguna colección ni carpeta',
      other: '{count} archivos que no están en ninguna colección ni carpeta',
    }),
  'workbench.settings.gitPane.refusal.locked':
    'Esta carpeta ya está vinculada a otro motor en ejecución (proceso {pid}).',
  'workbench.settings.gitPane.refusal.uuidCollision':
    'Esta carpeta contiene un espacio de trabajo que ya existe en este host a través de otra fuente.',
  'workbench.settings.gitPane.refusal.identityMismatch': 'Esta carpeta pertenece a otro espacio de trabajo ({uid}).',
  'workbench.settings.gitPane.refusal.invalidManifest': 'No se pudo leer el workspace.yaml de la carpeta: {message}',
  'workbench.settings.gitPane.refusal.alreadyBound': 'Este espacio de trabajo ya está vinculado a una carpeta.',
  'workbench.settings.gitPane.refusal.unknownWorkspace': 'No hay ningún espacio de trabajo que vincular.',
  'workbench.settings.gitPane.refusal.folderOutsideRoot':
    'En este servidor, las carpetas de los espacios de trabajo están en {root}.',
  'workbench.settings.gitPane.refusal.folderNoRoot': 'La carpeta se vincula en la aplicación del equipo donde está.',
  'workbench.settings.gitPane.refusal.folderOverlapsBinding':
    'Esta carpeta está dentro de la carpeta de otro espacio de trabajo, o contiene una.',
  'workbench.settings.gitPane.refusal.folderReservedName':
    'La carpeta de un espacio de trabajo no puede estar dentro de .git ni de .oh.',
  'workbench.settings.gitPane.adoptHint':
    'Ábrelo aquí como su propio espacio de trabajo: la carpeta conserva su identidad, así que sigue siendo el espacio de trabajo al que tu equipo hace push. Para una copia privada de un espacio de trabajo que ya usas desde un servidor, duplica ese espacio de trabajo.',
  'workbench.settings.gitPane.adoptButton': 'Abrir como espacio de trabajo «{name}»',
  'workbench.settings.gitPane.adopted': '«{name}» se abrió desde su carpeta como un espacio de trabajo nuevo.',
  'workbench.settings.gitPane.refusal.notAWorkspace': 'Esta carpeta no contiene ningún workspace.yaml.',
  'workbench.settings.gitPane.refusal.adoptFailed': 'La carpeta no se pudo abrir como espacio de trabajo: {detail}',
  'workbench.settings.gitPane.git.available': 'Git {version} encontrado',
  'workbench.settings.gitPane.needsRepo': 'Esta página necesita una carpeta vinculada con repositorio — vincula una en',
  'workbench.settings.gitPane.section.workingTree': 'Árbol de trabajo',
  'workbench.settings.gitPane.section.branches': 'Ramas',
  'workbench.settings.gitPane.section.commit': 'Commit',
  'workbench.settings.gitPane.section.history': 'Historial',
  'workbench.settings.gitPane.git.missing.title': 'Git no está instalado',
  'workbench.settings.gitPane.git.missing.body':
    'Instala git para confirmar el historial de esta carpeta. Todo lo demás sigue funcionando sin él.',
  'workbench.settings.gitPane.git.belowFloor.body':
    'La versión de git instalada ({version}) es demasiado antigua para esta función. Actualiza git para habilitar los commits.',
  'workbench.settings.gitPane.git.dirtyCount': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} cambio sin confirmar',
      many: '{count} cambios sin confirmar',
      other: '{count} cambios sin confirmar',
    }),
  'workbench.settings.gitPane.git.clean': 'Árbol de trabajo limpio',
  'workbench.settings.gitPane.git.indexBusy':
    'El auto-commit está en pausa mientras tu propio índice de git tenga cambios preparados.',
  'workbench.settings.gitPane.git.messagePlaceholder': 'Mensaje del commit',
  'workbench.settings.gitPane.git.commitButton': 'Commit',
  'workbench.settings.gitPane.git.committed': 'Commit {sha} creado.',
  'workbench.settings.gitPane.git.nothingToCommit': 'Nada que confirmar — el árbol coincide con el último commit.',
  'workbench.settings.gitPane.git.commitFailed': 'El commit falló: {detail}',
  'workbench.settings.gitPane.git.cadenceLabel': 'Auto-commit',
  'workbench.settings.gitPane.git.cadenceDescription':
    'Cuándo el motor registra tus ediciones como commits por su cuenta. Desactivado mantiene cada commit como un gesto explícito.',
  'workbench.settings.gitPane.git.cadenceOff': 'Desactivado — commit manual',
  'workbench.settings.gitPane.git.cadenceAuto': 'Tras una pausa de edición',
  'workbench.settings.gitPane.git.cadenceOnBlur': 'Cuando el foco sale de la aplicación',
  'workbench.settings.gitPane.git.cadenceEvery': 'Cada {minutes} minutos',
  'workbench.settings.gitPane.git.bypassHooksLabel': 'Omitir los hooks de git',
  'workbench.settings.gitPane.git.bypassHooksDescription':
    'Ejecutar los commits del motor con --no-verify, saltando tus hooks pre-commit y commit-msg.',
  'workbench.settings.gitPane.git.bypassHooksWarning':
    'Mientras esta opción esté activa, los commits del motor omiten tus hooks pre-commit y commit-msg.',
  'workbench.settings.gitPane.git.remoteInSync': '{upstream}: sincronizado',
  'workbench.settings.gitPane.git.remoteStatus': '{upstream}: {ahead} por delante, {behind} por detrás',
  'workbench.settings.gitPane.git.noUpstream':
    'No hay remoto configurado — añade uno con git remote add y git push -u para activar Pull.',
  'workbench.settings.gitPane.git.pullButton': 'Pull',
  'workbench.settings.gitPane.git.pulled': 'Fusión {sha} completada.',
  'workbench.settings.gitPane.git.upToDate': 'Ya está actualizado.',
  'workbench.settings.gitPane.git.pullFailed': 'Error en el pull: {detail}',
  'workbench.settings.gitPane.git.pushButton': 'Push',
  'workbench.settings.gitPane.git.pushed': 'Push de {sha} completado.',
  'workbench.settings.gitPane.git.nothingToPush': 'Nada que enviar — ya está sincronizado.',
  'workbench.settings.gitPane.git.pushFailed': 'Error en el push: {detail}',
  'workbench.settings.gitPane.git.pushRejected':
    'El remoto tiene commits nuevos — haz pull primero y vuelve a hacer push.',
  'workbench.settings.gitPane.git.pushNoPermission.title': 'Sin acceso de escritura',
  'workbench.settings.gitPane.git.pushNoPermission.body':
    'Este remoto es de solo lectura para ti. Tus commits se quedan en local; puedes publicarlos como una rama nueva y abrir una merge request desde tu servidor git.',
  'workbench.settings.gitPane.git.exportBranchPlaceholder': 'nombre-de-rama',
  'workbench.settings.gitPane.git.exportBranchButton': 'Enviar como rama nueva',
  'workbench.settings.gitPane.git.exportedBranch': 'Rama {branch} enviada.',
  'workbench.settings.gitPane.git.autoPushLabel': 'Hacer push tras cada commit',
  'workbench.settings.gitPane.git.autoPushDescription':
    'Hacer push de la rama actual a su upstream justo después de cada commit que registre el motor.',
  'workbench.settings.gitPane.log.compactReferencesLabel': 'Referencias compactas',
  'workbench.settings.gitPane.log.compactReferencesDescription':
    'Una etiqueta por fila con la lista completa al pasar el cursor; desactivado muestra cada rama y etiqueta en línea.',
  'workbench.settings.gitPane.log.referencesOnLeftLabel': 'Referencias a la izquierda',
  'workbench.settings.gitPane.log.referencesOnLeftDescription':
    'Colocar las etiquetas de rama y tag antes del asunto en lugar de después.',
  'workbench.settings.gitPane.log.tagNamesLabel': 'Nombres de etiquetas',
  'workbench.settings.gitPane.log.tagNamesDescription':
    'Nombrar las etiquetas en las filas de commit; desactivado, una etiqueta se muestra solo con su icono.',
  'workbench.settings.gitPane.log.commitTimestampLabel': 'Hora del commit',
  'workbench.settings.gitPane.log.commitTimestampDescription': 'Mostrar la hora junto a las fechas anteriores a ayer.',
  'workbench.settings.gitPane.log.mergeCommitsLabel': 'Resaltar commits de fusión',
  'workbench.settings.gitPane.log.mergeCommitsDescription':
    'Atenuar el asunto de los commits de fusión para que destaque el historial lineal.',
  'workbench.settings.gitPane.log.currentBranchLabel': 'Resaltar la rama actual',
  'workbench.settings.gitPane.log.currentBranchDescription':
    'Tintar las filas de los commits que están en la rama activa.',
  'workbench.settings.gitPane.log.authorColumnLabel': 'Columna de autor',
  'workbench.settings.gitPane.log.authorColumnDescription': 'Mostrar el nombre del autor en las filas de commits.',
  'workbench.settings.gitPane.log.hashColumnLabel': 'Columna de hash',
  'workbench.settings.gitPane.log.hashColumnDescription': 'Mostrar el hash corto del commit en las filas de commits.',
  'workbench.settings.gitPane.log.dateColumnLabel': 'Columna de fecha',
  'workbench.settings.gitPane.log.dateColumnDescription': 'Mostrar la fecha del commit en las filas de commits.',
  'workbench.settings.gitPane.log.signatureColumnLabel': 'Columna de firma',
  'workbench.settings.gitPane.log.signatureColumnDescription':
    'Marcar los commits firmados en las filas de commits y si Git pudo verificar cada firma.',
  'workbench.settings.gitPane.log.viewModeLabel': 'Modo de vista',
  'workbench.settings.gitPane.log.viewModeDescription':
    'Cómo se muestra cada lista de archivos cambiados: Espacio de trabajo — aquello a lo que pertenecen los archivos en el espacio de trabajo, por nombre — o Archivos, por ruta.',
  'workbench.settings.gitPane.log.groupByDirectoryLabel': 'Agrupar por directorio',
  'workbench.settings.gitPane.log.groupByDirectoryDescription':
    'Anidar los archivos cambiados de un commit bajo sus directorios; desactivado los lista en plano.',
  'workbench.settings.gitPane.log.showDetailsLabel': 'Mostrar detalles',
  'workbench.settings.gitPane.log.showDetailsDescription':
    'Mantener los detalles del commit debajo de los archivos cambiados.',
  'workbench.settings.gitPane.log.doubleClickLabel': 'El doble clic abre',
  'workbench.settings.gitPane.log.doubleClickDescription':
    'Qué abre un doble clic en un archivo cambiado: su diff o la entidad a la que pertenece en su editor.',
  'workbench.settings.gitPane.log.softWrapLabel': 'Ajuste de línea',
  'workbench.settings.gitPane.log.softWrapDescription':
    'Plegar las líneas de comando y la salida largas en el borde del panel.',
  'workbench.settings.gitPane.log.foldOptionsLabel': 'Plegar opciones',
  'workbench.settings.gitPane.log.foldOptionsDescription':
    'Contraer las opciones globales fijadas de cada comando en un chip; al pasar el cursor se leen, al hacer clic se despliegan.',
  'workbench.settings.gitPane.log.shortenPathsLabel': 'Acortar rutas',
  'workbench.settings.gitPane.log.shortenPathsDescription':
    'Omitir el centro de las rutas absolutas; al pasar el cursor se muestra la ruta completa.',
  'workbench.settings.gitPane.git.branch.current': 'En la rama {branch}',
  'workbench.settings.gitPane.git.branch.detached': 'HEAD separado — crea una rama para conservar este historial.',
  'workbench.settings.gitPane.git.branch.switchLabel': 'Cambiar a',
  'workbench.settings.gitPane.git.branch.switched': 'Cambiado a {branch}.',
  'workbench.settings.gitPane.git.branch.switchFailed': 'No se pudo cambiar de rama: {detail}',
  'workbench.settings.gitPane.git.branch.dirtyTitle': 'Tienes cambios sin commit',
  'workbench.settings.gitPane.git.branch.dirtyBody': ({ count, branch }, locale) =>
    formatMessage(
      plural(locale, Number(count), {
        one: 'Haz commit, guarda en stash o descarta {count} cambio sin commit antes de cambiar a {branch}.',
        many: 'Haz commit, guarda en stash o descarta {count} cambios sin commit antes de cambiar a {branch}.',
        other: 'Haz commit, guarda en stash o descarta {count} cambios sin commit antes de cambiar a {branch}.',
      }),
      { branch: String(branch) },
    ),
  'workbench.settings.gitPane.git.branch.dirtyCommit': 'Commit y cambiar',
  'workbench.settings.gitPane.git.branch.dirtyStash': 'Stash y cambiar',
  'workbench.settings.gitPane.git.branch.dirtyDiscard': 'Descartar cambios',
  'workbench.settings.gitPane.git.branch.dirtyDiscardConfirm.title': '¿Descartar los cambios sin commit?',
  'workbench.settings.gitPane.git.branch.dirtyDiscardConfirm.body':
    'Se eliminan todos los cambios sin commit, incluidos los archivos nuevos. Esta acción no se puede deshacer.',
  'workbench.settings.gitPane.git.branch.dirtyDiscardConfirm.ok': 'Descartar',
  'workbench.settings.gitPane.git.branch.createPlaceholder': 'nombre-de-rama',
  'workbench.settings.gitPane.git.branch.createButton': 'Crear y cambiar',
  'workbench.settings.gitPane.git.branch.created': 'Rama {branch} creada.',
  'workbench.settings.gitPane.git.branch.createFailed': 'No se pudo crear la rama: {detail}',
  'workbench.settings.gitPane.git.branch.mergeLabel': 'Fusionar en la rama actual',
  'workbench.settings.gitPane.git.branch.mergeButton': 'Fusionar',
  'workbench.settings.gitPane.git.branch.merged': 'Fusión {sha} completada.',
  'workbench.settings.gitPane.git.branch.mergeUpToDate': 'Ya está al día.',
  'workbench.settings.gitPane.git.branch.mergeFailed': 'La fusión falló: {detail}',
  'workbench.settings.gitPane.git.forcePush.title': 'El historial remoto fue reescrito',
  'workbench.settings.gitPane.git.forcePush.body':
    'La rama remota ya no contiene el historial sincronizado por última vez ({sha}). Elige cómo proceder — nada cambia hasta que decidas.',
  'workbench.settings.gitPane.git.forcePush.abandon': 'Abandonar los cambios locales',
  'workbench.settings.gitPane.git.forcePush.abandonConfirm.title': '¿Abandonar los cambios locales?',
  'workbench.settings.gitPane.git.forcePush.abandonConfirm.body':
    'Los commits locales desde la última sincronización se descartan y el historial remoto reescrito pasa a ser el estado del workspace.',
  'workbench.settings.gitPane.git.forcePush.abandonConfirm.ok': 'Abandonar',
  'workbench.settings.gitPane.git.forcePush.rescue': 'Preservar en una rama de rescate',
  'workbench.settings.gitPane.git.forcePush.reapply': 'Reaplicar encima',
  'workbench.settings.gitPane.git.forcePush.resolved': 'Historial reescrito aceptado ({sha}).',
  'workbench.settings.gitPane.git.forcePush.rescued': 'Historial local preservado en {branch}.',
  'workbench.settings.gitPane.git.forcePush.failed': 'No se pudo resolver: {detail}',
  'workbench.settings.gitPane.git.history.show': 'Mostrar historial',
  'workbench.settings.gitPane.git.history.hide': 'Ocultar',
  'workbench.settings.gitPane.git.history.empty': 'Aún no hay commits.',
  'workbench.settings.gitPane.git.history.loadFailed': 'No se pudo leer el historial: {detail}',
  'workbench.settings.gitPane.git.history.authorLine': '{author} · {date}',
  'workbench.settings.gitPane.git.history.coAuthors': 'Coautoría de {authors}',
  'workbench.settings.gitPane.git.history.fileTitle': 'Historial — {path}',
  'workbench.settings.gitPane.git.history.fileEmpty': 'Aún no hay commits que toquen este archivo.',

  // ── Roles and permissions pane (the Permissions plan, slice 11) ───────────
  'workbench.settings.rolesPane.workspaceThing.workspace': 'Espacio de trabajo',
  'workbench.settings.rolesPane.workspaceThing.rule': 'Reglas',
  'workbench.settings.rolesPane.workspaceThing.request': 'Solicitudes',
  'workbench.settings.rolesPane.workspaceThing.template': 'Plantillas',
  'workbench.settings.rolesPane.workspaceThing.environment': 'Entornos',
  'workbench.settings.rolesPane.workspaceThing.workflow': 'Workflows',
  'workbench.settings.rolesPane.workspaceThing.mock': 'Mocks',
  'workbench.settings.rolesPane.workspaceThing.spec': 'Especificaciones',
  'workbench.settings.rolesPane.workspaceThing.file': 'Archivos',
  'workbench.settings.rolesPane.workspaceThing.script': 'Scripts',
  'workbench.settings.rolesPane.workspaceThing.certificate': 'Certificados',
  'workbench.settings.rolesPane.workspaceThing.activity': 'Actividad',
  'workbench.settings.rolesPane.workspaceThing.cookie': 'Cookies',
  'workbench.settings.rolesPane.workspaceThing.member': 'Miembros',
  'workbench.settings.rolesPane.workspaceThing.git': 'Git',
  'workbench.settings.rolesPane.serverThing.user': 'Personas',
  'workbench.settings.rolesPane.serverThing.token': 'Tokens',
  'workbench.settings.rolesPane.serverThing.audit': 'Informes',
  'workbench.settings.rolesPane.serverThing.license': 'Licencia',
  'workbench.settings.rolesPane.serverThing.cli': 'Línea de comandos',
  'workbench.settings.rolesPane.serverThing.server': 'Servidor',
  'workbench.settings.rolesPane.serverThing.workspace': 'Espacios de trabajo',
  'workbench.settings.rolesPane.verb.seeEverything': 'ver todo su contenido',
  'workbench.settings.rolesPane.verb.rename': 'renombrar, cambiar el color, mover',
  'workbench.settings.rolesPane.verb.delete': 'eliminar',
  'workbench.settings.rolesPane.verb.changeVisibility': 'cambiar quién lo ve',
  'workbench.settings.rolesPane.verb.publishLink': 'publicar un enlace',
  'workbench.settings.rolesPane.verb.create': 'crear',
  'workbench.settings.rolesPane.verb.edit': 'editar',
  'workbench.settings.rolesPane.verb.pause': 'pausar',
  'workbench.settings.rolesPane.verb.send': 'enviar',
  'workbench.settings.rolesPane.verb.run': 'ejecutar',
  'workbench.settings.rolesPane.verb.stop': 'detener',
  'workbench.settings.rolesPane.verb.openCalls': 'abrir llamadas',
  'workbench.settings.rolesPane.verb.change': 'cambiar',
  'workbench.settings.rolesPane.verb.see': 'ver',
  'workbench.settings.rolesPane.verb.markRead': 'marcar como leído',
  'workbench.settings.rolesPane.verb.revert': 'revertir',
  'workbench.settings.rolesPane.verb.clear': 'borrar',
  'workbench.settings.rolesPane.verb.manageMembers': 'añadir, cambiar, quitar',
  'workbench.settings.rolesPane.verb.seeHistory': 'ver el historial',
  'workbench.settings.rolesPane.verb.commit': 'hacer commit',
  'workbench.settings.rolesPane.verb.sync': 'pull, push, ramas',
  'workbench.settings.rolesPane.verb.setUp': 'configurar',
  'workbench.settings.rolesPane.verb.add': 'añadir',
  'workbench.settings.rolesPane.verb.deactivate': 'desactivar',
  'workbench.settings.rolesPane.verb.revoke': 'revocar',
  'workbench.settings.rolesPane.verb.setUpAccess': 'configurar el acceso',
  'workbench.settings.rolesPane.verb.seeSettings': 'ver la configuración',
  'workbench.settings.rolesPane.verb.changeSettings': 'cambiar la configuración',
  'workbench.settings.rolesPane.verb.administer': 'administrar',
  'workbench.settings.rolesPane.yourRole': 'Tu rol en «{name}»:',
  'workbench.settings.rolesPane.you': 'Tú',
  'workbench.settings.rolesPane.inWorkspace': 'En este espacio de trabajo',
  'workbench.settings.rolesPane.onServer': 'En este servidor',
  'workbench.settings.rolesPane.anyoneWithLink': 'Cualquiera con el enlace',
  'workbench.settings.rolesPane.readsPublishedCopy': 'Lee la copia publicada',
  'workbench.settings.rolesPane.publicLinksOff': 'Los enlaces públicos están desactivados en este servidor',
  'workbench.settings.rolesPane.permission.seeWorkspace': 'Ver el espacio de trabajo y todo su contenido',
  'workbench.settings.rolesPane.permission.changeWorkspace': 'Cambiar su nombre, color, icono y lugar en la lista',
  'workbench.settings.rolesPane.permission.deleteIt': 'Eliminarlo',
  'workbench.settings.rolesPane.permission.changeWhoSees': 'Cambiar quién puede verlo',
  'workbench.settings.rolesPane.permission.publishLink': 'Publicar un enlace a una copia',
  'workbench.settings.rolesPane.permission.pauseAndResume': 'Pausar y reanudar',
  'workbench.settings.rolesPane.permission.openCall': 'Abrir una llamada recibida',
  'workbench.settings.rolesPane.permission.changeCertificates': 'Cambiar los certificados de confianza',
  'workbench.settings.rolesPane.permission.markActivity': 'Marcar como leído, silenciar',
  'workbench.settings.rolesPane.permission.revertChange': 'Revertir un cambio',
  'workbench.settings.rolesPane.permission.seeMembers': 'Ver quién forma parte',
  'workbench.settings.rolesPane.permission.manageMembers': 'Añadir, cambiar y quitar',
  'workbench.settings.rolesPane.permission.seeHistory': 'Ver el historial',
  'workbench.settings.rolesPane.permission.syncBranches': 'Hacer pull, push y cambiar de rama',
  'workbench.settings.rolesPane.permission.setUpRepository': 'Configurar el repositorio',
  'workbench.settings.rolesPane.permission.seeSettings': 'Ver su configuración',
  'workbench.settings.rolesPane.permission.changeSettings': 'Cambiar su configuración',
  'workbench.settings.rolesPane.buildsOn.viewer': 'Todo lo que puede un Lector, y además:',
  'workbench.settings.rolesPane.buildsOn.editor': 'Todo lo que puede un Editor, y además:',
  'workbench.settings.rolesPane.yourRoleTag': 'Tu rol',
  'workbench.settings.rolesPane.holds': 'Sí',
} as const satisfies Catalog;
