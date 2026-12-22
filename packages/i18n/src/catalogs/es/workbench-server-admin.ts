/**
 * Daemon-admin family — Spanish. Mirrors
 * `catalogs/en/workbench-server-admin.ts` key for key. Raw by design
 * inside keyed sentences: capability ids (`daemon.admin`),
 * admission-status enum values and audit `reason` strings ({status} /
 * {reason} holes carry server data), license ids ({id}), the
 * `oh-license.` key prefix and `openheaders.com/pricing` URL, `IdP` /
 * `SSO` / `JSONL` vocabulary, and `daemon` as the product loanword
 * (m., web.ts precedent). Seat vocabulary (`plaza individual`, the
 * `oh-license.…` placeholder) reuses `web.ts` verbatim. Mints: pool =
 * reserva; solo/team tier = nivel solo / nivel de equipo.
 */

import type { Catalog } from '../../types';

export const workbenchServerAdmin = {
  // ── Console shell ──────────────────────────────────────────────────
  'workbench.serverAdmin.title': 'Administración del servidor',
  'workbench.serverAdmin.intro':
    'Los usuarios del directorio inician sesión con un token vinculado o por SSO y ven exactamente los ' +
    'espacios de trabajo concedidos aquí. La desactivación revoca los tokens del usuario y lo desconecta de ' +
    'inmediato.',
  'workbench.serverAdmin.deniedDescription': 'Administrar este servidor requiere la capacidad daemon.admin.',
  'workbench.serverAdmin.cancel': 'Cancelar',

  // ── Server admin panel (the administration nav — one row per
  //    domain, each opening its own slim tab) ─────────────────────────
  'workbench.serverAdmin.panel.users': 'Usuarios',
  'workbench.serverAdmin.panel.usersHint': 'Directorio, roles y acceso a espacios de trabajo',
  'workbench.serverAdmin.panel.devices': 'Dispositivos emparejados',
  'workbench.serverAdmin.panel.devicesHint': 'Tokens, emparejamiento y sesiones iniciadas',
  'workbench.serverAdmin.panel.git': 'Git',
  'workbench.serverAdmin.panel.gitHint': 'Vincular espacios de trabajo a repositorios',
  'workbench.serverAdmin.panel.audit': 'Auditoría',
  'workbench.serverAdmin.panel.auditHint': 'Consultar el registro de auditoría',
  'workbench.serverAdmin.panel.server': 'Servidor',
  'workbench.serverAdmin.panel.serverHint': 'Solicitudes de dispositivos, build, versión y notas de la versión',
  'workbench.serverAdmin.nav.workspaceGroup': 'Espacio de trabajo',
  'workbench.serverAdmin.nav.organizationGroup': 'Organización',
  'workbench.serverAdmin.gate.unlockHeading': 'Lo que desbloquearás',

  // ── Release-notes card ─────────────────────────────────────────────
  'workbench.serverAdmin.build.sectionTitle': 'Build',
  'workbench.serverAdmin.build.sectionHint': 'El build que administra esta consola.',
  'workbench.serverAdmin.build.versionLabel': 'Versión',
  'workbench.serverAdmin.build.versionUnknown': 'Desconocida',
  'workbench.serverAdmin.notes.sectionTitle': 'Notas de la versión',
  'workbench.serverAdmin.notes.sectionHint': 'Lo que incluye el build que administra esta consola.',
  'workbench.serverAdmin.notes.empty': 'Este build no incluye notas de la versión.',
  'workbench.serverAdmin.requests.sectionTitle': 'Solicitudes de dispositivos',
  'workbench.serverAdmin.requests.sectionHint':
    'Si los dispositivos unidos a este servidor pueden ejecutar sus solicitudes en él.',
  'workbench.serverAdmin.requests.allowLabel':
    'Permitir que los dispositivos conectados ejecuten solicitudes en este servidor',
  'workbench.serverAdmin.requests.allowDescription':
    'Una solicitud enviada desde un dispositivo unido se prepara primero allí y luego este servidor abre la conexión con su propio acceso de red y su propia dirección. Activado de forma predeterminada; cada envío sigue necesitando acceso de escritura al espacio de trabajo. Desactivado, cada envío de este tipo se rechaza hasta volver a activarlo.',
  'workbench.serverAdmin.requests.enabledDone': 'Solicitudes de dispositivos activadas.',
  'workbench.serverAdmin.requests.disabledDone': 'Solicitudes de dispositivos desactivadas.',
  'workbench.serverAdmin.requests.updateFailed': 'No se pudo cambiar el ajuste: {message}',

  // ── Users section ──────────────────────────────────────────────────
  'workbench.serverAdmin.users.sectionTitle': 'Usuarios',
  'workbench.serverAdmin.users.nameRequired': 'El nombre es obligatorio',
  'workbench.serverAdmin.users.workspaceRequired': 'Concede al menos un espacio de trabajo',
  'workbench.serverAdmin.users.emailPlaceholder': 'Email',
  'workbench.serverAdmin.users.emailRequired': 'El email es obligatorio. Los usuarios inician sesión con él.',
  'workbench.serverAdmin.users.emailInvalid': 'Introduce un email válido',
  'workbench.serverAdmin.users.initialPasswordPlaceholder': 'Contraseña inicial (opcional)',
  'workbench.serverAdmin.users.passwordTooShort': 'La contraseña debe tener al menos 8 caracteres',
  'workbench.serverAdmin.users.seatKeyPlaceholder': 'Clave de plaza individual (oh-license.…)',
  'workbench.serverAdmin.users.addUser': 'Añadir usuario',
  'workbench.serverAdmin.users.kindUser': 'Usuario',
  'workbench.serverAdmin.users.kindService': 'Cuenta de servicio',
  'workbench.serverAdmin.users.serviceExplainer':
    'Una cuenta de servicio posee permisos de espacios de trabajo y tokens vinculados para automatización — ' +
    'nunca puede iniciar sesión y no ocupa ningún asiento. Genera su token en la página Dispositivos emparejados.',
  'workbench.serverAdmin.users.serviceNamePlaceholder': 'Nombre de la cuenta de servicio (p. ej. CI deploy)',
  'workbench.serverAdmin.users.addService': 'Añadir cuenta de servicio',
  'workbench.serverAdmin.users.serviceTag': 'Servicio',
  'workbench.serverAdmin.users.serviceLimit':
    'El plan gratuito permite {limit} cuentas de servicio; cualquier licencia de pago elimina el límite.',
  'workbench.serverAdmin.users.licensesSoldAt': 'Las licencias se venden en',
  'workbench.serverAdmin.users.neverSeenService': 'nunca usada',
  'workbench.serverAdmin.users.seatLimit':
    'Este servidor está en su límite de plazas. Añade plazas a tu licencia de equipo, o pega arriba la clave de ' +
    'plaza individual del usuario que se incorpora — lo admite sin consumir una plaza de la reserva.',
  'workbench.serverAdmin.users.seatsSoldAt': 'Las plazas individuales se venden en',
  'workbench.serverAdmin.users.emptyDirectory': 'Aún no hay usuarios en el directorio',
  'workbench.serverAdmin.users.emptyDirectoryHint':
    'El servidor funciona en su nivel solo. Añade un usuario para abrir el nivel de equipo.',
  'workbench.serverAdmin.users.deactivatedOn': 'Desactivado el {date}',
  'workbench.serverAdmin.users.addedOn': 'añadido el {date}',
  'workbench.serverAdmin.users.lastSeenOn': 'visto por última vez el {date}',
  'workbench.serverAdmin.users.neverSeen': 'nunca ha iniciado sesión',
  'workbench.serverAdmin.users.loadFailed': 'No se pudo cargar el directorio de usuarios: {message}',
  'workbench.serverAdmin.users.addFailed': 'No se pudo añadir el usuario: {message}',
  'workbench.serverAdmin.users.description':
    'Quién puede iniciar sesión en esta organización y qué puede abrir cada uno.',
  'workbench.serverAdmin.users.searchPlaceholder': 'Buscar por nombre o email',
  'workbench.serverAdmin.users.shownPeople': 'Personas',
  'workbench.serverAdmin.users.shownServices': 'Cuentas de servicio',
  'workbench.serverAdmin.users.shownDeactivated': 'Desactivados',
  'workbench.serverAdmin.users.columnUser': 'Usuario',
  'workbench.serverAdmin.users.youMark': 'Tú',
  'workbench.serverAdmin.users.columnAccess': 'Acceso a espacios de trabajo',
  'workbench.serverAdmin.users.columnLastSeen': 'Última actividad',
  'workbench.serverAdmin.users.deactivatedTag': 'Desactivado',
  'workbench.serverAdmin.users.signsInWithToken': 'Inicia sesión con un token',
  'workbench.serverAdmin.users.noEmail': 'Sin email',
  'workbench.serverAdmin.users.noMatch': 'Ningún usuario coincide.',
  'workbench.serverAdmin.users.nameLabel': 'Nombre',
  'workbench.serverAdmin.users.emailHint': 'Inicia sesión con él.',
  'workbench.serverAdmin.users.accessHint': 'Después se pueden añadir más espacios de trabajo.',
  'workbench.serverAdmin.users.signInTitle': 'Inicio de sesión',
  'workbench.serverAdmin.users.none': 'Sin definir',
  'workbench.serverAdmin.users.saved': 'Cambios guardados.',
  'workbench.serverAdmin.users.saveFailed': 'Algunos cambios no se guardaron: {message}',

  // ── Personal-seat admission tag ────────────────────────────────────
  'workbench.serverAdmin.seat.tag': 'Plaza individual',
  'workbench.serverAdmin.seat.healthyTooltip':
    'Admitido por su propia plaza individual ({id}) — no cuenta contra la reserva de este servidor.',
  'workbench.serverAdmin.seat.lapsedTooltip':
    'Su plaza individual ({id}) está {status}. Sigue con la sesión iniciada — un vencimiento nunca expulsa — ' +
    'pero la plaza ya no se renueva.',
  'workbench.serverAdmin.seat.absorbTitle': '¿Absorber esta plaza en la reserva?',
  'workbench.serverAdmin.seat.absorbDescription':
    'El usuario pasa a ser una plaza normal de la reserva y su licencia individual deja de renovarse aquí. ' +
    'Esto no se puede deshacer.',
  'workbench.serverAdmin.seat.absorbOk': 'Absorber',
  'workbench.serverAdmin.seat.absorbCta': 'Absorber en la reserva',
  'workbench.serverAdmin.seat.absorbed': 'Plaza absorbida en la reserva.',
  'workbench.serverAdmin.seat.absorbFailed': 'No se pudo absorber la plaza: {message}',

  // ── Deactivation ───────────────────────────────────────────────────
  'workbench.serverAdmin.deactivate.title': '¿Desactivar este usuario?',
  'workbench.serverAdmin.deactivate.description':
    'Sus tokens quedan revocados y sus conexiones activas cerradas. Readmítelo más tarde añadiendo de nuevo ' +
    'el mismo email.',
  'workbench.serverAdmin.deactivate.cta': 'Desactivar',
  'workbench.serverAdmin.deactivate.done':
    'Usuario desactivado. Sus tokens fueron revocados y sus conexiones activas cerradas.',
  'workbench.serverAdmin.deactivate.failed': 'No se pudo desactivar: {message}',

  // ── Grants editor ──────────────────────────────────────────────────
  'workbench.serverAdmin.grants.roleViewer': 'Lector',
  'workbench.serverAdmin.grants.roleEditor': 'Editor',
  'workbench.serverAdmin.grants.roleOwner': 'Propietario',
  'workbench.serverAdmin.grants.none': 'Aún sin acceso a ningún espacio de trabajo.',
  'workbench.serverAdmin.grants.idpTooltip':
    'Concedido por el mapeo del proveedor de identidad. La revocación solo se mantiene hasta su siguiente ' +
    'inicio de sesión SSO, que lo vuelve a aplicar.',
  'workbench.serverAdmin.grants.workspacePlaceholder': 'Espacio de trabajo',
  'workbench.serverAdmin.grants.everyWorkspace': 'Concedido en todos los espacios de trabajo.',
  'workbench.serverAdmin.grants.grantFailed': 'No se pudo conceder: {message}',
  'workbench.serverAdmin.grants.revokeFailed': 'No se pudo revocar la concesión: {message}',
  'workbench.serverAdmin.grants.remove': 'Quitar',
  'workbench.serverAdmin.grants.undo': 'Deshacer',
  'workbench.serverAdmin.grants.addPlaceholder': 'Añadir a un espacio de trabajo',
  'workbench.serverAdmin.grants.add': 'Añadir',

  // ── Password modal ─────────────────────────────────────────────────
  'workbench.serverAdmin.password.setTitle': 'Definir contraseña — {name}',
  'workbench.serverAdmin.password.resetTitle': 'Restablecer contraseña — {name}',
  'workbench.serverAdmin.password.explainer':
    'El usuario inicia sesión con su email y esta contraseña en el portal web del servidor. Compártela ' +
    'directamente con esa persona — está guardada con hash en el servidor y no se puede volver a leer.',
  'workbench.serverAdmin.password.placeholder': 'Nueva contraseña (mínimo 8 caracteres)',
  'workbench.serverAdmin.password.setCta': 'Definir contraseña',
  'workbench.serverAdmin.password.resetCta': 'Restablecer contraseña',
  'workbench.serverAdmin.password.removeCta': 'Quitar contraseña',
  'workbench.serverAdmin.password.setDone': 'Contraseña definida.',
  'workbench.serverAdmin.password.removedDone': 'Contraseña eliminada.',
  'workbench.serverAdmin.password.updateFailed': 'No se pudo actualizar la contraseña: {message}',
  'workbench.serverAdmin.password.needsEmail': 'Define primero un email — los usuarios inician sesión con él.',
  'workbench.serverAdmin.password.label': 'Contraseña',
  'workbench.serverAdmin.password.isSet': 'Definida',

  // ── Email modal (the client sign-in plan D5) ────────────────────────
  'workbench.serverAdmin.email.setTitle': 'Definir el email — {name}',
  'workbench.serverAdmin.email.explainer':
    'Los usuarios inician sesión con su email — en la página del servidor y desde cualquier cliente. Sin email, este usuario no puede iniciar sesión por ninguna vía.',
  'workbench.serverAdmin.email.setCta': 'Definir el email',
  'workbench.serverAdmin.email.setDone': 'Email definido.',
  'workbench.serverAdmin.email.updateFailed': 'No se pudo definir el email: {message}',

  // ── Git email modal ────────────────────────────────────────────────
  'workbench.serverAdmin.gitEmail.setTitle': 'Definir el email de Git — {name}',
  'workbench.serverAdmin.gitEmail.changeTitle': 'Cambiar el email de Git — {name}',
  'workbench.serverAdmin.gitEmail.explainer':
    'Los commits que llevan el trabajo de este usuario se firman con esta dirección, así que enlazan con su ' +
    'perfil del alojamiento Git. Sin una, se usa el email del directorio y luego una dirección noreply.',
  'workbench.serverAdmin.gitEmail.placeholder': 'email del autor de los commits',
  'workbench.serverAdmin.gitEmail.setCta': 'Definir el email de Git',
  'workbench.serverAdmin.gitEmail.changeCta': 'Cambiar el email de Git',
  'workbench.serverAdmin.gitEmail.removeCta': 'Quitar la invalidación',
  'workbench.serverAdmin.gitEmail.setDone': 'Email de Git definido.',
  'workbench.serverAdmin.gitEmail.removedDone': 'Invalidación del email de Git eliminada.',
  'workbench.serverAdmin.gitEmail.updateFailed': 'No se pudo actualizar el email de Git: {message}',
  'workbench.serverAdmin.gitEmail.label': 'Email de Git',
  'workbench.serverAdmin.gitEmail.sameAsEmail': 'El mismo que el email',

  // ── Roles funcionales ──────────────────────────────────────────────
  'workbench.serverAdmin.roles.daemonAdmin': 'Administrador',
  'workbench.serverAdmin.roles.createWorkspaces': 'Crear espacios de trabajo',
  'workbench.serverAdmin.roles.daemonAdminGranted': 'Ahora es administrador.',
  'workbench.serverAdmin.roles.daemonAdminRevoked': 'Rol de administrador revocado.',
  'workbench.serverAdmin.roles.createWorkspacesGranted': 'Ya puede crear espacios de trabajo.',
  'workbench.serverAdmin.roles.createWorkspacesRevoked': 'Ya no puede crear espacios de trabajo.',
  'workbench.serverAdmin.roles.lastAdmin':
    'este es el único administrador: nombra administrador a otra persona primero',
  'workbench.serverAdmin.roles.updateFailed': 'No se pudo cambiar el rol: {message}',
  'workbench.serverAdmin.roles.daemonAdminSays':
    'Gestiona usuarios, dispositivos e informes. Por sí solo no abre ningún espacio de trabajo.',
  'workbench.serverAdmin.roles.createWorkspacesSays': 'Puede crear nuevos espacios de trabajo en esta organización.',

  // ── Git section ────────────────────────────────────────────────────
  'workbench.serverAdmin.git.sectionTitle': 'Git',
  'workbench.serverAdmin.git.workspaceLabel': 'Espacio de trabajo',
  'workbench.serverAdmin.git.description':
    'Cada espacio de trabajo de este servidor y la carpeta en la que se confirma su trabajo. Las rutas están en el disco del servidor.',
  'workbench.serverAdmin.git.searchPlaceholder': 'Buscar espacios de trabajo',
  'workbench.serverAdmin.git.noMatch': 'Ningún espacio de trabajo coincide.',
  'workbench.serverAdmin.git.empty': 'Este servidor aún no tiene ningún espacio de trabajo',
  'workbench.serverAdmin.git.columnBranch': 'Rama',
  'workbench.serverAdmin.git.columnChanges': 'Cambios',
  'workbench.serverAdmin.git.columnRemote': 'Remoto',
  'workbench.serverAdmin.git.columnLastCommit': 'Último commit',
  'workbench.serverAdmin.git.noFolder': 'Sin carpeta',
  'workbench.serverAdmin.git.withFolder': 'Con carpeta',
  'workbench.serverAdmin.git.detached': 'Separado',
  'workbench.serverAdmin.git.clean': 'Limpio',
  'workbench.serverAdmin.git.uncommitted': '{count} sin confirmar',
  'workbench.serverAdmin.git.uncommittedChanges': 'Cambios sin confirmar',
  'workbench.serverAdmin.git.inSync': 'Sincronizado',
  'workbench.serverAdmin.git.ahead': '{count} por delante',
  'workbench.serverAdmin.git.behind': '{count} por detrás',
  'workbench.serverAdmin.git.filterAhead': 'Por delante',
  'workbench.serverAdmin.git.filterBehind': 'Por detrás',
  'workbench.serverAdmin.git.noRemote': 'Sin remoto',
  'workbench.serverAdmin.git.noCommits': 'Aún no hay commits',
  'workbench.serverAdmin.git.recentCommits': 'Commits recientes',
  'workbench.serverAdmin.git.onBranch': 'En la rama',
  'workbench.serverAdmin.git.pickBranch': 'Elige una rama',
  'workbench.serverAdmin.git.showMore': 'Mostrar más',
  'workbench.serverAdmin.git.showFewer': 'Mostrar menos',

  // ── Audit reports ──────────────────────────────────────────────────
  'workbench.serverAdmin.audit.sectionTitle': 'Informes',
  'workbench.serverAdmin.audit.sectionHint':
    'Cada decisión de permisos que toma este servidor, y cada admisión de dispositivo, como un registro de ' +
    'auditoría filtrable. La exportación respeta los filtros activos.',
  'workbench.serverAdmin.audit.capAdmission': 'Admisión (conexión)',
  'workbench.serverAdmin.audit.capAdminPlane': 'Plano de administración',
  'workbench.serverAdmin.audit.capOperatorPlane': 'Solo operador',
  'workbench.serverAdmin.audit.capSsoGrant': 'Concesión SSO (mapeo)',
  'workbench.serverAdmin.audit.capSsoRevoke': 'Revocación SSO (mapeo)',
  'workbench.serverAdmin.audit.capSsoAdmin': 'Admin SSO (declarado)',
  'workbench.serverAdmin.audit.capDeviceLogin': 'Inicio de sesión de dispositivo (aprobado)',
  'workbench.serverAdmin.audit.capWorkspaceRead': 'Lectura de espacio de trabajo',
  'workbench.serverAdmin.audit.capWorkspaceWrite': 'Escritura de espacio de trabajo',
  'workbench.serverAdmin.audit.capWorkspaceList': 'Lista de espacios de trabajo',
  'workbench.serverAdmin.audit.rangeLastHour': 'Última hora',
  'workbench.serverAdmin.audit.rangeLast24Hours': 'Últimas 24 horas',
  'workbench.serverAdmin.audit.rangeLast7Days': 'Últimos 7 días',
  'workbench.serverAdmin.audit.rangeLast30Days': 'Últimos 30 días',
  'workbench.serverAdmin.audit.colTime': 'Hora',
  'workbench.serverAdmin.audit.colEvent': 'Evento',
  'workbench.serverAdmin.audit.colCapability': 'Capacidad',
  'workbench.serverAdmin.audit.colWorkspace': 'Espacio de trabajo',
  'workbench.serverAdmin.audit.colActor': 'Actor',
  'workbench.serverAdmin.audit.eventAdmission': 'Admisión',
  'workbench.serverAdmin.audit.eventAdmissionRefused': 'Admisión rechazada',
  'workbench.serverAdmin.audit.eventSsoGrant': 'Concesión SSO',
  'workbench.serverAdmin.audit.eventSsoRevoke': 'Revocación SSO',
  'workbench.serverAdmin.audit.eventSsoAdmin': 'Admin SSO',
  'workbench.serverAdmin.audit.eventDeviceLogin': 'Inicio de sesión de dispositivo',
  'workbench.serverAdmin.audit.eventAllow': 'Permitido',
  'workbench.serverAdmin.audit.eventDeny': 'Denegado',
  'workbench.serverAdmin.audit.filterActor': 'Actor',
  'workbench.serverAdmin.audit.filterCapability': 'Capacidad',
  'workbench.serverAdmin.audit.filterDecision': 'Decisión',
  'workbench.serverAdmin.audit.filterWorkspace': 'Espacio de trabajo',
  'workbench.serverAdmin.audit.filterAnyTime': 'Cualquier momento',
  'workbench.serverAdmin.audit.decisionAllow': 'Permitido',
  'workbench.serverAdmin.audit.decisionDeny': 'Denegado',
  'workbench.serverAdmin.audit.refresh': 'Actualizar',
  'workbench.serverAdmin.audit.exportJsonl': 'Exportar JSONL',
  'workbench.serverAdmin.audit.emptyText': 'Ninguna fila de auditoría coincide.',
  'workbench.serverAdmin.audit.loadMore': 'Cargar más',

  // ── What narrows a list, on every Administration page that is one ──
  'workbench.serverAdmin.list.countShown': '{shown} de {total}',
  'workbench.serverAdmin.list.filterBy': 'Filtro: {column}',
  'workbench.serverAdmin.list.clear': 'Borrar',
  'workbench.serverAdmin.list.clearFilters': 'Borrar filtros',
  'workbench.serverAdmin.list.last24Hours': 'Últimas 24 horas',
  'workbench.serverAdmin.list.last7Days': 'Últimos 7 días',
  'workbench.serverAdmin.list.over30Days': 'Hace más de 30 días',
  'workbench.serverAdmin.list.never': 'Nunca',
  'workbench.serverAdmin.list.unknownType': 'Desconocido',
  'workbench.serverAdmin.list.noAccess': 'Sin acceso',

  // ── Paired devices page ────────────────────────────────────────────
  'workbench.serverAdmin.devices.searchPlaceholder': 'Buscar por etiqueta o usuario',
  'workbench.serverAdmin.devices.groupDevices': 'Dispositivos',
  'workbench.serverAdmin.devices.groupSessions': 'Sesiones iniciadas',
  'workbench.serverAdmin.devices.countEnded': 'Revocados o caducados',
  'workbench.serverAdmin.devices.devicesHint': 'Cada uno se conecta con un token de acceso propio.',
  'workbench.serverAdmin.devices.sessionsHint': 'Un inicio de sesión abre una; termina sola o cuando se revoca.',
  'workbench.serverAdmin.devices.endedHint': 'Ya no pueden conectarse; se conservan como registro.',
  'workbench.serverAdmin.devices.columnDevice': 'Dispositivo',
  'workbench.serverAdmin.devices.columnStatus': 'Estado',
  'workbench.serverAdmin.devices.columnLastUsed': 'Último uso',
  'workbench.serverAdmin.devices.stateConnected': 'Conectado',
  'workbench.serverAdmin.devices.stateNotConnected': 'No conectado',
  'workbench.serverAdmin.devices.stateRevoked': 'Revocado',
  'workbench.serverAdmin.devices.stateExpired': 'Caducado',
  'workbench.serverAdmin.devices.neverUsed': 'Nunca usado',
  'workbench.serverAdmin.devices.neverSeen': 'Nunca vista',
  'workbench.serverAdmin.devices.noUser': 'Sin usuario',
  'workbench.serverAdmin.devices.noLabel': 'Sin etiqueta',
  'workbench.serverAdmin.devices.kind.extension': 'Extensión del navegador',
  'workbench.serverAdmin.devices.kind.desktop': 'Aplicación de escritorio',
  'workbench.serverAdmin.devices.kind.web': 'Pestaña del navegador',
  'workbench.serverAdmin.devices.kind.cli': 'Línea de comandos',
  'workbench.serverAdmin.devices.kind.daemon': 'Servidor',
  'workbench.serverAdmin.devices.kind.agent': 'Agente',
  'workbench.serverAdmin.devices.runsOn': '{what} en {os}',
  'workbench.serverAdmin.devices.factLabel': 'Etiqueta',
  'workbench.serverAdmin.devices.factId': 'ID',
  'workbench.serverAdmin.devices.empty': 'Aún no hay dispositivos',
  'workbench.serverAdmin.devices.emptyHint':
    'Genera un token y pégalo en un dispositivo, o empareja un dispositivo y haz que introduzca el código.',
  'workbench.serverAdmin.devices.emptySessions': 'No hay ninguna sesión iniciada',
  'workbench.serverAdmin.devices.emptyEnded': 'Nada se ha revocado ni ha caducado',
  'workbench.serverAdmin.devices.noMatch': 'Ningún dispositivo ni sesión coincide.',
  'workbench.serverAdmin.devices.generateSays':
    'Un token es un secreto que pegas tú mismo en un dispositivo o das a un script. Se muestra una sola vez.',
  'workbench.serverAdmin.devices.generateNamePlaceholder': 'p. ej. CI deploy',
  'workbench.serverAdmin.devices.advanced': 'Avanzado',
  'workbench.serverAdmin.devices.new.ownerLabel': '¿Para quién es?',
  'workbench.serverAdmin.devices.new.ownerRequired': 'Elige para quién es.',
  'workbench.serverAdmin.devices.new.ownerPeople': 'Personas',
  'workbench.serverAdmin.devices.new.ownerServices': 'Cuentas de servicio',
  'workbench.serverAdmin.devices.new.ownerNobodyGroup': 'Nadie',
  'workbench.serverAdmin.devices.new.ownerNobody': 'Nadie — el propio servidor',
  'workbench.serverAdmin.devices.new.ownerSaysUser': 'Se conecta como {name} y puede hacer lo que {name} puede.',
  'workbench.serverAdmin.devices.new.ownerSaysNobody':
    'Se conecta como el propio servidor y puede hacer todo lo que puede un administrador.',
  'workbench.serverAdmin.devices.new.nameLabel': 'Nombre',
  'workbench.serverAdmin.devices.new.nameRequired': 'Ponle un nombre.',
  'workbench.serverAdmin.devices.new.nameHint': 'La lista lo muestra con este nombre.',
  'workbench.serverAdmin.devices.new.kindLabel': '¿Qué vas a conectar?',
  'workbench.serverAdmin.devices.new.kindRequired': 'Elige qué vas a conectar.',
  'workbench.serverAdmin.devices.new.kindCli': 'Línea de comandos o script',
  'workbench.serverAdmin.devices.new.kindSays.browsers': 'Chrome, Edge, Firefox o Safari',
  'workbench.serverAdmin.devices.new.kindSays.systems': 'macOS, Windows o Linux',
  'workbench.serverAdmin.devices.new.kindSays.desktop': 'Una aplicación en un ordenador',
  'workbench.serverAdmin.devices.new.kindSays.extension': 'Una aplicación en un navegador',
  'workbench.serverAdmin.devices.new.kindSays.cli': 'Un script, una tarea o un terminal',
  'workbench.serverAdmin.devices.new.ownerSearch': 'Buscar personas y cuentas de servicio',
  'workbench.serverAdmin.devices.new.ownerNoMatch': 'No hay coincidencias.',
  'workbench.serverAdmin.devices.new.ownerNobodyUnder': 'Sin usuario: todo lo que puede un administrador',
  'workbench.serverAdmin.devices.new.ownerChange': 'Cambiar',
  'workbench.serverAdmin.devices.pair.says':
    'El dispositivo recibe un código de 6 dígitos para escribir. Ningún token pasa por tus manos.',
  'workbench.serverAdmin.devices.pair.namePlaceholder': 'p. ej. Portátil de Jane',
  'workbench.serverAdmin.devices.pair.start': 'Obtener un código',
  'workbench.serverAdmin.devices.pair.waiting': 'Esperando a que el dispositivo use el código…',
  'workbench.serverAdmin.devices.pair.otherAddresses': 'Otras direcciones de este servidor',
  'workbench.serverAdmin.devices.pair.thisComputer': 'este ordenador',
  'workbench.serverAdmin.devices.pair.linkSays':
    '¿El dispositivo no tiene campo para un código? Abre este enlace en él. Su página da un token para pegar.',
  'workbench.serverAdmin.devices.pair.pairedTitle': '{name} está emparejado',
  'workbench.serverAdmin.devices.pair.pairedSays': 'Ya está en la lista y se conecta por sí solo.',
  'workbench.serverAdmin.devices.pair.expiredTitle': 'El código caducó',
  'workbench.serverAdmin.devices.pair.expiredSays': 'No se emparejó nada. Un código nuevo vale 5 minutos.',
  'workbench.serverAdmin.devices.pair.again': 'Obtener un código nuevo',
  'workbench.serverAdmin.devices.steps.settings': 'Ajustes',
  'workbench.serverAdmin.devices.steps.address.lead': 'En',
  'workbench.serverAdmin.devices.steps.address.tail': 'escribe esta dirección:',
  'workbench.serverAdmin.devices.steps.code.lead': 'Elige',
  'workbench.serverAdmin.devices.steps.code.tail': 'y escribe este código:',
  'workbench.serverAdmin.devices.steps.token.lead': 'Elige',
  'workbench.serverAdmin.devices.steps.token.tail': 'y pega el token.',
  'workbench.serverAdmin.devices.steps.command': 'En la máquina donde se ejecuta el script, ejecuta esto una vez:',
  'workbench.serverAdmin.devices.steps.commandOr': 'O guarda el token en OH_TOKEN donde se ejecuta el script.',
  'workbench.serverAdmin.devices.summary.forUser': '{kind} · para {name}',
  'workbench.serverAdmin.devices.summary.forNobody': '{kind} · para el propio servidor',
  'workbench.serverAdmin.devices.cards.open.title': 'Abre {page}',
  'workbench.serverAdmin.devices.cards.open.lead': 'En el dispositivo, en los',
  'workbench.serverAdmin.devices.cards.open.tail': 'de OpenHeaders, ve a:',
  'workbench.serverAdmin.devices.cards.address.title': 'Escribe la dirección',
  'workbench.serverAdmin.devices.cards.address.unknown': 'La dirección de este servidor',
  'workbench.serverAdmin.devices.cards.code.title': 'Escribe el código',
  'workbench.serverAdmin.devices.cards.paste.title': 'Pega el token',
  'workbench.serverAdmin.devices.token.title': 'El token',
  'workbench.serverAdmin.devices.token.once': 'se muestra una vez',
  'workbench.serverAdmin.devices.revokeSessionBody':
    'El usuario cierra sesión y se desconecta de inmediato. Vuelve a iniciar sesión para regresar.',
  'workbench.serverAdmin.devices.openClient': 'Cliente',
  'workbench.serverAdmin.devices.openToken': 'Token',
  'workbench.serverAdmin.devices.openSession': 'Sesión',
  'workbench.serverAdmin.devices.factKind': 'Tipo',
  'workbench.serverAdmin.devices.factBrowser': 'Navegador',
  'workbench.serverAdmin.devices.factSystem': 'Sistema operativo',
  'workbench.serverAdmin.devices.factMachine': 'Nombre del equipo',
  'workbench.serverAdmin.devices.factAdded': 'Añadido',
  'workbench.serverAdmin.devices.factSignedIn': 'Sesión iniciada',
  'workbench.serverAdmin.devices.factExpires': 'Caduca',
  'workbench.serverAdmin.devices.nothingSaid': 'Su cliente no ha dicho qué es.',
} as const satisfies Catalog;
