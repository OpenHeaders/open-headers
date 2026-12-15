/**
 * Daemon-admin family — Simplified Chinese. Mirrors
 * `catalogs/en/workbench-server-admin.ts` key for key. Raw by design
 * inside keyed sentences: capability ids (`daemon.admin`),
 * admission-status enum values and audit `reason` strings ({status} /
 * {reason} holes carry server data), license ids ({id}), the
 * `oh-license.` key prefix and `openheaders.com/pricing` URL, `IdP` /
 * `SSO` / `JSONL` vocabulary, and the ` · ` separator glyphs. 守护进程
 * = daemon; 席位 / 个人席位 + 个人席位密钥（oh-license.…） reused
 * verbatim from `zh-CN/web.ts`; 邮箱 = email; 授予 = grant (shipped
 * mints). MINTS: 池 = the seat pool; 单人档 / 团队档 = solo / team
 * tier (档 = tier); 准入 = admission; 目录用户 = directory user;
 * 吸收 = absorb (seat into pool).
 */

import type { Catalog } from '../../types';

export const workbenchServerAdmin = {
  // ── Console shell ──────────────────────────────────────────────────
  'workbench.serverAdmin.title': '服务器管理',
  'workbench.serverAdmin.intro':
    '目录用户用绑定的 token 或 SSO 登录，只能看到这里授予的工作区。停用会吊销该用户的 token 并立即断开其连接。',
  'workbench.serverAdmin.deniedDescription': '管理此服务器需要 daemon.admin 能力。',
  'workbench.serverAdmin.cancel': '取消',

  // ── Server admin panel (the administration nav — one row per
  //    domain, each opening its own slim tab) ─────────────────────────
  'workbench.serverAdmin.panel.users': '用户',
  'workbench.serverAdmin.panel.usersHint': '目录、角色与工作区访问',
  'workbench.serverAdmin.panel.devices': '配对设备',
  'workbench.serverAdmin.panel.devicesHint': '令牌、配对与已登录会话',
  'workbench.serverAdmin.panel.git': 'Git',
  'workbench.serverAdmin.panel.gitHint': '将工作区绑定到仓库',
  'workbench.serverAdmin.panel.audit': '审计',
  'workbench.serverAdmin.panel.auditHint': '查询审计日志',
  'workbench.serverAdmin.panel.server': '服务器',
  'workbench.serverAdmin.panel.serverHint': '来自设备的请求、构建、版本与更新日志',
  'workbench.serverAdmin.nav.workspaceGroup': '工作区',
  'workbench.serverAdmin.nav.organizationGroup': '组织',
  'workbench.serverAdmin.gate.unlockHeading': '你将解锁的功能',

  // ── Release-notes card ─────────────────────────────────────────────
  'workbench.serverAdmin.build.sectionTitle': '构建',
  'workbench.serverAdmin.build.sectionHint': '此控制台所管理的构建版本。',
  'workbench.serverAdmin.build.versionLabel': '版本',
  'workbench.serverAdmin.build.versionUnknown': '未知',
  'workbench.serverAdmin.notes.sectionTitle': '版本说明',
  'workbench.serverAdmin.notes.sectionHint': '此控制台所管理构建版本的更新内容。',
  'workbench.serverAdmin.notes.empty': '此构建版本未附带版本说明。',
  'workbench.serverAdmin.requests.sectionTitle': '来自设备的请求',
  'workbench.serverAdmin.requests.sectionHint': '已加入此服务器的设备能否在此服务器上运行其请求。',
  'workbench.serverAdmin.requests.allowLabel': '允许已连接设备在此服务器上运行请求',
  'workbench.serverAdmin.requests.allowDescription':
    '从已加入设备发送的请求先在该设备上填充，然后由此服务器以自身的网络访问和地址打开连接。默认开启；每次发送仍需要工作区的写入权限。关闭后，此类发送一律拒绝，直到再次开启。',
  'workbench.serverAdmin.requests.enabledDone': '已开启来自设备的请求。',
  'workbench.serverAdmin.requests.disabledDone': '已关闭来自设备的请求。',
  'workbench.serverAdmin.requests.updateFailed': '更改设置失败：{message}',

  // ── Users section ──────────────────────────────────────────────────
  'workbench.serverAdmin.users.sectionTitle': '用户',
  'workbench.serverAdmin.users.nameRequired': '名称是必填项',
  'workbench.serverAdmin.users.workspaceRequired': '至少授予一个工作区',
  'workbench.serverAdmin.users.emailPlaceholder': '邮箱',
  'workbench.serverAdmin.users.emailRequired': '邮箱是必填项。用户使用邮箱登录。',
  'workbench.serverAdmin.users.emailInvalid': '请输入有效的邮箱地址',
  'workbench.serverAdmin.users.initialPasswordPlaceholder': '初始密码（可选）',
  'workbench.serverAdmin.users.passwordTooShort': '密码至少需要 8 个字符',
  'workbench.serverAdmin.users.seatKeyPlaceholder': '个人席位密钥（oh-license.…）',
  'workbench.serverAdmin.users.addUser': '添加用户',
  'workbench.serverAdmin.users.kindUser': '用户',
  'workbench.serverAdmin.users.kindService': '服务账号',
  'workbench.serverAdmin.users.serviceExplainer':
    '服务账号持有工作区权限和绑定令牌，用于自动化 — 它永远无法登录，也不占用席位。请在“配对设备”页面生成其令牌。',
  'workbench.serverAdmin.users.serviceNamePlaceholder': '服务账号名称（例如 CI 部署）',
  'workbench.serverAdmin.users.addService': '添加服务账号',
  'workbench.serverAdmin.users.serviceTag': '服务',
  'workbench.serverAdmin.users.serviceLimit': '免费版最多允许 {limit} 个服务账号；任何付费许可证都会解除该上限。',
  'workbench.serverAdmin.users.licensesSoldAt': '许可证购买地址：',
  'workbench.serverAdmin.users.neverSeenService': '从未使用',
  'workbench.serverAdmin.users.seatLimit':
    '此服务器已达席位上限。为你的团队许可证增加席位，或在上方粘贴加入用户自己的个人席位密钥——这样准入不占用池中席位。',
  'workbench.serverAdmin.users.seatsSoldAt': '个人席位的购买地址：',
  'workbench.serverAdmin.users.emptyDirectory': '还没有目录用户——服务器运行在单人档。添加一个用户即可开启团队档。',
  'workbench.serverAdmin.users.deactivatedOn': '已于 {date} 停用',
  'workbench.serverAdmin.users.addedOn': '添加于 {date}',
  'workbench.serverAdmin.users.lastSeenOn': '最后活跃于 {date}',
  'workbench.serverAdmin.users.neverSeen': '从未登录',
  'workbench.serverAdmin.users.loadFailed': '加载用户目录失败：{message}',
  'workbench.serverAdmin.users.addFailed': '添加用户失败：{message}',
  'workbench.serverAdmin.users.description': '谁可以登录此组织，以及每个人可以打开什么。',
  'workbench.serverAdmin.users.searchPlaceholder': '按名称或邮箱搜索',
  'workbench.serverAdmin.users.shownEveryone': '全部',
  'workbench.serverAdmin.users.shownPeople': '人员',
  'workbench.serverAdmin.users.shownServices': '服务账号',
  'workbench.serverAdmin.users.shownDeactivated': '已停用',
  'workbench.serverAdmin.users.columnUser': '用户',
  'workbench.serverAdmin.users.columnAccess': '工作区访问权限',
  'workbench.serverAdmin.users.columnLastSeen': '最后活跃',
  'workbench.serverAdmin.users.deactivatedTag': '已停用',
  'workbench.serverAdmin.users.signsInWithToken': '使用令牌登录',
  'workbench.serverAdmin.users.noEmail': '无邮箱',
  'workbench.serverAdmin.users.noMatch': '没有匹配的用户。',
  'workbench.serverAdmin.users.nameLabel': '名称',
  'workbench.serverAdmin.users.emailHint': '对方使用它登录。',
  'workbench.serverAdmin.users.accessHint': '之后可以添加更多工作区。',
  'workbench.serverAdmin.users.signInTitle': '登录',
  'workbench.serverAdmin.users.none': '未设置',
  'workbench.serverAdmin.users.saved': '更改已保存。',
  'workbench.serverAdmin.users.saveFailed': '部分更改未保存：{message}',

  // ── Personal-seat admission tag ────────────────────────────────────
  'workbench.serverAdmin.seat.tag': '个人席位',
  'workbench.serverAdmin.seat.healthyTooltip': '由其本人的个人席位（{id}）准入——不计入此服务器的池。',
  'workbench.serverAdmin.seat.lapsedTooltip':
    '其个人席位（{id}）为 {status}。他们保持登录状态——失效绝不驱逐——但该席位不再续期。',
  'workbench.serverAdmin.seat.absorbTitle': '把此席位吸收进池？',
  'workbench.serverAdmin.seat.absorbDescription':
    '该用户变为普通的池中席位，其个人许可证在此不再续期。此操作无法撤销。',
  'workbench.serverAdmin.seat.absorbOk': '吸收',
  'workbench.serverAdmin.seat.absorbCta': '吸收进池',
  'workbench.serverAdmin.seat.absorbed': '席位已吸收进池。',
  'workbench.serverAdmin.seat.absorbFailed': '吸收席位失败：{message}',

  // ── Deactivation ───────────────────────────────────────────────────
  'workbench.serverAdmin.deactivate.title': '停用此用户？',
  'workbench.serverAdmin.deactivate.description':
    '其 token 会被吊销，实时连接会被关闭。之后重新添加同一邮箱即可再次准入。',
  'workbench.serverAdmin.deactivate.cta': '停用',
  'workbench.serverAdmin.deactivate.done': '用户已停用。其 token 已被吊销，实时连接已关闭。',
  'workbench.serverAdmin.deactivate.failed': '停用失败：{message}',

  // ── Grants editor ──────────────────────────────────────────────────
  'workbench.serverAdmin.grants.roleViewer': '查看者',
  'workbench.serverAdmin.grants.roleEditor': '编辑者',
  'workbench.serverAdmin.grants.roleOwner': '所有者',
  'workbench.serverAdmin.grants.none': '尚无工作区访问权限。',
  'workbench.serverAdmin.grants.idpTooltip': '由身份提供方映射授予。撤销只维持到其下一次 SSO 登录重新应用为止。',
  'workbench.serverAdmin.grants.workspacePlaceholder': '工作区',
  'workbench.serverAdmin.grants.everyWorkspace': '已在每个工作区上授予。',
  'workbench.serverAdmin.grants.grantFailed': '授予失败：{message}',
  'workbench.serverAdmin.grants.revokeFailed': '撤销授予失败：{message}',
  'workbench.serverAdmin.grants.remove': '移除',
  'workbench.serverAdmin.grants.undo': '撤销',
  'workbench.serverAdmin.grants.addPlaceholder': '添加到工作区',
  'workbench.serverAdmin.grants.add': '添加',

  // ── Password modal ─────────────────────────────────────────────────
  'workbench.serverAdmin.password.setTitle': '设置密码——{name}',
  'workbench.serverAdmin.password.resetTitle': '重置密码——{name}',
  'workbench.serverAdmin.password.explainer':
    '该用户在服务器的 Web 入口用邮箱和此密码登录。请直接把它交给对方——密码在服务器上以哈希存储，无法读回。',
  'workbench.serverAdmin.password.placeholder': '新密码（至少 8 个字符）',
  'workbench.serverAdmin.password.setCta': '设置密码',
  'workbench.serverAdmin.password.resetCta': '重置密码',
  'workbench.serverAdmin.password.removeCta': '移除密码',
  'workbench.serverAdmin.password.setDone': '密码已设置。',
  'workbench.serverAdmin.password.removedDone': '密码已移除。',
  'workbench.serverAdmin.password.updateFailed': '更新密码失败：{message}',
  'workbench.serverAdmin.password.needsEmail': '请先设置邮箱——用户使用邮箱登录。',
  'workbench.serverAdmin.password.label': '密码',
  'workbench.serverAdmin.password.isSet': '已设置',

  // ── Email modal (the client sign-in plan D5) ────────────────────────
  'workbench.serverAdmin.email.setTitle': '设置邮箱——{name}',
  'workbench.serverAdmin.email.explainer':
    '用户在服务器页面和每个客户端都使用邮箱登录。没有邮箱，该用户无法通过任何方式登录。',
  'workbench.serverAdmin.email.setCta': '设置邮箱',
  'workbench.serverAdmin.email.setDone': '邮箱已设置。',
  'workbench.serverAdmin.email.updateFailed': '设置邮箱失败：{message}',

  // ── Git email modal ────────────────────────────────────────────────
  'workbench.serverAdmin.gitEmail.setTitle': '设置 Git 邮箱——{name}',
  'workbench.serverAdmin.gitEmail.changeTitle': '更改 Git 邮箱——{name}',
  'workbench.serverAdmin.gitEmail.explainer':
    '携带该用户工作的提交会以此地址署名，从而关联到其 Git 托管平台的个人资料。未设置时使用目录邮箱，' +
    '再退回 noreply 地址。',
  'workbench.serverAdmin.gitEmail.placeholder': '提交作者邮箱',
  'workbench.serverAdmin.gitEmail.setCta': '设置 Git 邮箱',
  'workbench.serverAdmin.gitEmail.changeCta': '更改 Git 邮箱',
  'workbench.serverAdmin.gitEmail.removeCta': '移除覆盖',
  'workbench.serverAdmin.gitEmail.setDone': 'Git 邮箱已设置。',
  'workbench.serverAdmin.gitEmail.removedDone': 'Git 邮箱覆盖已移除。',
  'workbench.serverAdmin.gitEmail.updateFailed': '更新 Git 邮箱失败：{message}',
  'workbench.serverAdmin.gitEmail.label': 'Git 邮箱',
  'workbench.serverAdmin.gitEmail.sameAsEmail': '与邮箱相同',

  // ── 功能角色 ───────────────────────────────────────────────────────
  'workbench.serverAdmin.roles.daemonAdmin': '管理员',
  'workbench.serverAdmin.roles.createWorkspaces': '创建工作区',
  'workbench.serverAdmin.roles.daemonAdminGranted': '已成为管理员。',
  'workbench.serverAdmin.roles.daemonAdminRevoked': '已撤销管理员角色。',
  'workbench.serverAdmin.roles.createWorkspacesGranted': '现在可以创建工作区。',
  'workbench.serverAdmin.roles.createWorkspacesRevoked': '不再可以创建工作区。',
  'workbench.serverAdmin.roles.lastAdmin': '这是唯一的管理员——请先将其他人设为管理员',
  'workbench.serverAdmin.roles.updateFailed': '更改角色失败：{message}',
  'workbench.serverAdmin.roles.daemonAdminSays': '管理用户、设备和报告。仅凭此角色无法打开任何工作区。',
  'workbench.serverAdmin.roles.createWorkspacesSays': '可以在此组织中创建新的工作区。',

  // ── Git section ────────────────────────────────────────────────────
  'workbench.serverAdmin.git.sectionTitle': 'Git',
  'workbench.serverAdmin.git.sectionHint':
    '把服务器的工作区绑定到一个仓库，并远程驱动提交、拉取、推送和分支。路径位于服务器自己的文件系统上。',
  'workbench.serverAdmin.git.workspaceLabel': '工作区',

  // ── Audit reports ──────────────────────────────────────────────────
  'workbench.serverAdmin.audit.sectionTitle': '报告',
  'workbench.serverAdmin.audit.sectionHint':
    '此服务器做出的每个权限决定和每次设备准入，构成可筛选的审计记录。导出遵循当前生效的筛选条件。',
  'workbench.serverAdmin.audit.capAdmission': '准入（连接）',
  'workbench.serverAdmin.audit.capAdminPlane': '管理平面',
  'workbench.serverAdmin.audit.capOperatorPlane': '仅限操作员',
  'workbench.serverAdmin.audit.capSsoGrant': 'SSO 授予（映射）',
  'workbench.serverAdmin.audit.capSsoRevoke': 'SSO 撤销（映射）',
  'workbench.serverAdmin.audit.capSsoAdmin': 'SSO 管理员（声明）',
  'workbench.serverAdmin.audit.capDeviceLogin': '设备登录（已批准）',
  'workbench.serverAdmin.audit.capWorkspaceRead': '工作区读取',
  'workbench.serverAdmin.audit.capWorkspaceWrite': '工作区写入',
  'workbench.serverAdmin.audit.capWorkspaceList': '工作区列表',
  'workbench.serverAdmin.audit.rangeLastHour': '最近 1 小时',
  'workbench.serverAdmin.audit.rangeLast24Hours': '最近 24 小时',
  'workbench.serverAdmin.audit.rangeLast7Days': '最近 7 天',
  'workbench.serverAdmin.audit.rangeLast30Days': '最近 30 天',
  'workbench.serverAdmin.audit.colTime': '时间',
  'workbench.serverAdmin.audit.colEvent': '事件',
  'workbench.serverAdmin.audit.colCapability': '能力',
  'workbench.serverAdmin.audit.colWorkspace': '工作区',
  'workbench.serverAdmin.audit.colActor': '操作者',
  'workbench.serverAdmin.audit.eventAdmission': '准入',
  'workbench.serverAdmin.audit.eventAdmissionRefused': '准入被拒',
  'workbench.serverAdmin.audit.eventSsoGrant': 'SSO 授予',
  'workbench.serverAdmin.audit.eventSsoRevoke': 'SSO 撤销',
  'workbench.serverAdmin.audit.eventSsoAdmin': 'SSO 管理员',
  'workbench.serverAdmin.audit.eventDeviceLogin': '设备登录',
  'workbench.serverAdmin.audit.eventAllow': '允许',
  'workbench.serverAdmin.audit.eventDeny': '拒绝',
  'workbench.serverAdmin.audit.filterActor': '操作者',
  'workbench.serverAdmin.audit.filterCapability': '能力',
  'workbench.serverAdmin.audit.filterDecision': '决定',
  'workbench.serverAdmin.audit.filterWorkspace': '工作区',
  'workbench.serverAdmin.audit.filterAnyTime': '任意时间',
  'workbench.serverAdmin.audit.decisionAllow': '允许',
  'workbench.serverAdmin.audit.decisionDeny': '拒绝',
  'workbench.serverAdmin.audit.refresh': '刷新',
  'workbench.serverAdmin.audit.exportJsonl': '导出 JSONL',
  'workbench.serverAdmin.audit.emptyText': '没有匹配的审计行。',
  'workbench.serverAdmin.audit.loadMore': '加载更多',

  // ── Paired devices page ────────────────────────────────────────────
  'workbench.serverAdmin.devices.description': '可以连接的设备，以及当前打开的登录会话。',
  'workbench.serverAdmin.devices.searchPlaceholder': '按标签或用户搜索',
  'workbench.serverAdmin.devices.countConnected': '当前已连接',
  'workbench.serverAdmin.devices.groupDevices': '设备',
  'workbench.serverAdmin.devices.groupSessions': '登录会话',
  'workbench.serverAdmin.devices.countEnded': '已吊销或已过期',
  'workbench.serverAdmin.devices.devicesHint': '每台设备都使用自己的访问令牌连接。',
  'workbench.serverAdmin.devices.sessionsHint': '登录即开始一个会话；会话会自行结束，或在被吊销时结束。',
  'workbench.serverAdmin.devices.columnDevice': '设备',
  'workbench.serverAdmin.devices.columnStatus': '状态',
  'workbench.serverAdmin.devices.columnLastUsed': '最近使用',
  'workbench.serverAdmin.devices.stateConnected': '已连接',
  'workbench.serverAdmin.devices.stateNotConnected': '未连接',
  'workbench.serverAdmin.devices.stateRevoked': '已吊销',
  'workbench.serverAdmin.devices.stateExpired': '已过期',
  'workbench.serverAdmin.devices.neverUsed': '从未使用',
  'workbench.serverAdmin.devices.neverSeen': '从未活跃',
  'workbench.serverAdmin.devices.noUser': '无用户',
  'workbench.serverAdmin.devices.noLabel': '无标签',
  'workbench.serverAdmin.devices.kind.extension': '浏览器扩展',
  'workbench.serverAdmin.devices.kind.desktop': '桌面应用',
  'workbench.serverAdmin.devices.kind.web': '浏览器标签页',
  'workbench.serverAdmin.devices.kind.cli': '命令行',
  'workbench.serverAdmin.devices.kind.daemon': '服务器',
  'workbench.serverAdmin.devices.kind.agent': '代理',
  'workbench.serverAdmin.devices.runsOn': '{os} 上的 {what}',
  'workbench.serverAdmin.devices.factLabel': '标签',
  'workbench.serverAdmin.devices.factId': 'ID',
  'workbench.serverAdmin.devices.empty': '还没有设备。生成一个令牌并粘贴到设备中，或配对一台设备并让它输入配对码。',
  'workbench.serverAdmin.devices.noMatch': '没有匹配的设备或会话。',
  'workbench.serverAdmin.devices.generateSays': '令牌只显示一次，请复制并粘贴到设备中。',
  'workbench.serverAdmin.devices.revokeSessionBody': '该用户会被立即登出并断开连接。需要重新登录才能回来。',
  'workbench.serverAdmin.devices.openClient': '客户端',
  'workbench.serverAdmin.devices.openToken': '令牌',
  'workbench.serverAdmin.devices.openSession': '会话',
  'workbench.serverAdmin.devices.factKind': '类型',
  'workbench.serverAdmin.devices.factBrowser': '浏览器',
  'workbench.serverAdmin.devices.factSystem': '操作系统',
  'workbench.serverAdmin.devices.factMachine': '计算机名称',
  'workbench.serverAdmin.devices.factAdded': '添加时间',
  'workbench.serverAdmin.devices.factSignedIn': '登录时间',
  'workbench.serverAdmin.devices.factExpires': '过期时间',
  'workbench.serverAdmin.devices.nothingSaid': '其客户端尚未说明自己是什么。',
} as const satisfies Catalog;
