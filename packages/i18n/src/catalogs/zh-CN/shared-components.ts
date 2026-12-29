/**
 * Shared component families — Simplified Chinese. Mirrors
 * `catalogs/en/shared-components.ts` key for key; see that file for the
 * family rules and the raw-by-design technical plane (`{{ns.*}}` refs,
 * generator/claim names, algorithm names, key caps, embedded code in
 * template descriptions). Mints: 陈旧 = stale; 覆盖 rides the ops mint
 * for override; 模拟 = mock (verb); 停靠栏 = dock; 工具窗口 = tool
 * window; 生成器 = generator; 签名密钥 = signing secret (distinct from
 * the vault 机密); 质询 = auth challenge; 跨源 = cross-origin
 * (distinct from the minted 跨站 = cross-site); 拦截 = block (rule
 * verb); 跟踪器 = tracker; JWT Header/Payload/Claims/Signature ride
 * raw (RFC 7519 structure vocabulary, fr/es/de precedent); Docs title
 * raw; Workbench surface label = 工作区编辑器 (awareness mint).
 */

import { formatMessage, plural } from '../../runtime';
import type { Catalog } from '../../types';

export const sharedComponents = {
  // ── TemplateInput field chrome ─────────────────────────────────────
  'shared.templateInput.editValue': '编辑值',
  'shared.templateInput.showValue': '显示值',
  'shared.templateInput.hideValue': '隐藏值',
  'shared.templateInput.clearValue': '清除值',
  'shared.templateInput.unresolvedDot': '包含未解析的变量',

  // ── Suggestion popover ─────────────────────────────────────────────
  'shared.templateInput.createNamed': '创建变量“{name}”',
  'shared.templateInput.createNamedInScope': '在 {scope} 中创建变量“{name}”',
  'shared.templateInput.noMatches': '无匹配项',
  'shared.templateInput.footerNavigate': '↑↓ 导航',
  'shared.templateInput.footerSelect': '↵ 选择',
  'shared.templateInput.footerClose': 'esc 关闭',

  // ── Suggestion rows (previews + badges) ────────────────────────────
  'shared.templateInput.capturedAtRuntime': '在运行时捕获',
  'shared.templateInput.totpPreview': 'TOTP {digits} 位 · {period}s',
  'shared.templateInput.totpPreviewIssuer': 'TOTP {digits} 位 · {period}s · {issuer}',
  'shared.templateInput.emptyValue': '（空）',
  'shared.templateInput.staleBadge': '陈旧',
  'shared.templateInput.needsRerunBadge': '需要重新运行',
  'shared.templateInput.disabledBadge': '已禁用',
  // Namespace-scaffold / reserved rows: core mints the English subtitle
  // for its own (locale-free) plane; the UI resolves these keys from the
  // row's kind + scope instead of rendering core's copy.
  'shared.templateInput.scaffold.vault': '添加机密',
  'shared.templateInput.scaffold.env': '添加环境变量',
  'shared.templateInput.scaffold.collection': '添加集合变量',
  'shared.templateInput.scaffold.workspace': '添加工作区变量',
  'shared.templateInput.scaffold.dynamic': '内置生成器——uuid、timestamp、…',
  'shared.templateInput.scaffold.call': '调用的值——method、path、headers、…',
  'shared.templateInput.reservedFile': '文件引用即将推出',

  // ── Variable hover / create popover ────────────────────────────────
  'shared.templateInput.enterValue': '输入值',

  // ── Path parameter hover popover (the URL bar's `:name` token) ───
  'shared.templateInput.pathParam.blank': '没有值，该段将按原样发送',
  'shared.templateInput.pathParam.unresolved': '其中的引用没有值，将按原样发送',
  'shared.templateInput.pathParam.resolved': '发送时替换 :name 段',
  'shared.templateInput.foundIn': '出现于：',
  'shared.templateInput.scopeFixedTooltip': '作用域由 {prefix} 前缀固定——编辑引用以更改。',
  'shared.templateInput.addToScope': '添加到：{scope}',
  'shared.templateInput.addToPickScope': '添加到：选择作用域',
  'shared.templateInput.resolvedDefault': '解析结果：默认',
  'shared.templateInput.resolvedDefaultNoEnv': '解析结果：默认（无活动环境）',
  'shared.templateInput.noActiveEnvHint': '未选择环境——在环境切换器中选择一个，以添加环境变量。',
  'shared.templateInput.noCollectionHint': '没有活动集合——打开一个集合以添加集合变量。',

  // Resolved-scope labels (badge line in the hover popover).
  'shared.templateInput.scope.vault': 'Vault',
  'shared.templateInput.scope.vaultTotp': 'Vault · TOTP',
  'shared.templateInput.scope.environmentNamed': '环境 · {name}',
  'shared.templateInput.scope.collectionNamed': '集合 · {name}',
  'shared.templateInput.scope.workspace': '工作区',
  'shared.templateInput.scope.stepNamed': '步骤 · {capture}',
  'shared.templateInput.scope.fileNamed': '文件 · {name}',
  'shared.templateInput.scope.dynamic': '动态',
  'shared.templateInput.scope.unresolved': '未解析',

  // Create-flow destination scopes ("Add to" picker).
  'shared.templateInput.createScope.environment': '环境',
  'shared.templateInput.createScope.collection': '集合',
  'shared.templateInput.createScope.workspace': '工作区',
  'shared.templateInput.createScope.vault': 'Vault',
  'shared.templateInput.createScope.noActiveEnvHint': '无活动环境',

  // Why a reference is unresolved.
  'shared.templateInput.unresolved.emptyReference': '空引用',
  'shared.templateInput.unresolved.unknownNamespace': '未知命名空间',
  'shared.templateInput.unresolved.dynamic': '没有该名称的内置生成器。从 {{dynamic.…}} 建议列表中选择一个。',
  'shared.templateInput.unresolved.step': '仅在 Live 工作流链运行时解析。',
  'shared.templateInput.unresolved.envNotSet': '未在环境“{name}”中设置。',
  'shared.templateInput.unresolved.noActiveEnv': '未选择活动环境。',
  'shared.templateInput.unresolved.notDefined': '未在任何作用域中定义。',
  'shared.templateInput.live.filledBy': '填充来源：',
  'shared.templateInput.live.step': '步骤 {id}',
  'shared.templateInput.live.noVariable': '尚无工作流填充此值。',
  'shared.templateInput.live.notRun': '尚未运行。',
  'shared.templateInput.live.notRunInEnvironment': '尚未在 {name} 中运行。',
  'shared.templateInput.live.notRunNoEnvironment': '尚未在无环境的情况下运行。',
  'shared.templateInput.live.running': '正在运行。',
  'shared.templateInput.live.failed': '上次运行失败。',
  'shared.templateInput.live.noValue': '上次运行未找到此捕获的值。',
  'shared.templateInput.live.variableOff': '变量已关闭。',
  'shared.templateInput.live.workflowOff': '工作流已关闭。',
  'shared.templateInput.live.workflowUnfinished': '工作流暂时无法运行。',
  'shared.templateInput.live.workflowMissing': '填充此值的工作流已不存在。',
  'shared.templateInput.live.overridden': '已手动覆盖。不使用工作流的值。',
  'shared.templateInput.live.override': '覆盖…',
  'shared.templateInput.live.clearOverride': '清除覆盖',
  'shared.templateInput.live.runAgain': '再次运行',
  'shared.templateInput.call.filledByCall': 'Mock 响应的每次调用都会填入该值。',
  'shared.templateInput.call.noMember': '未指明调用的任何值，因此按原样保留。',

  // Save dispatch results (update + create + toast surface).
  'shared.templateInput.save.pickScope': '请从“添加到”中选择作用域',
  'shared.templateInput.save.totpInVaultEditor': 'TOTP 机密必须在 Vault 编辑器中编辑',
  'shared.templateInput.save.vaultKindChanged': 'Vault 条目种类已被外部更改',
  'shared.templateInput.save.notEditable': '不可编辑',
  'shared.templateInput.save.noActiveEnv': '无活动环境',
  'shared.templateInput.save.noCollection': '上下文中没有集合',
  'shared.templateInput.save.saved': '已保存',
  'shared.templateInput.save.duplicateName': '此作用域中已存在同名变量。',
  'shared.templateInput.save.notFound': '未找到变量——可能已被删除。',
  'shared.templateInput.save.failed': '保存失败',

  // ── Set-as-variable popover + selection context menu ───────────────
  'shared.templateInput.setAsVariable': '设为变量',
  'shared.templateInput.setAsNewVariable': '设为新变量',
  'shared.templateInput.variableName': '变量名称',
  'shared.templateInput.variableValue': '变量值',
  'shared.templateInput.valuePlaceholder': '值',
  'shared.templateInput.menu.cut': '剪切',
  'shared.templateInput.menu.paste': '粘贴',

  // ── Value editors: shared chrome ───────────────────────────────────
  'shared.valueEditors.decoded': '已解码',
  'shared.valueEditors.encodedPreview': '编码预览',
  'shared.valueEditors.cannotEncode': '无法编码——编辑后的值对此类型无效',
  'shared.valueEditors.encodedCopied': '编码值已复制到剪贴板',
  'shared.valueEditors.copyFailed': '复制到剪贴板失败',
  'shared.valueEditors.openAsDocument': '作为文档打开',
  'shared.valueEditors.decode': '解码',
  'shared.valueEditors.decodeChipView': '查看解码结果——{title}',
  'shared.valueEditors.decodeChipEdit': '解码并编辑——{title}',
  'shared.valueEditors.editJwt': '编辑 JWT',
  'shared.valueEditors.viewJwt': '查看 JWT',

  // ── Value editors: glance popover ──────────────────────────────────
  'shared.valueEditors.glance.title': '解码后的值',
  'shared.valueEditors.glance.openTab': '在新标签页中打开',
  'shared.valueEditors.glance.openModal': '以模态框打开',
  'shared.valueEditors.glance.moreClaims': '+{count} 项',
  'shared.valueEditors.glance.signatureElided': '未显示 Signature——打开文档或模态框查看完整 token。',

  // ── Value editors: pair grid ───────────────────────────────────────
  'shared.valueEditors.grid.name': '名称',
  'shared.valueEditors.grid.key': '键',
  'shared.valueEditors.grid.value': '值',
  'shared.valueEditors.grid.flag': '标志',
  'shared.valueEditors.grid.ariaNamePairs': '名称/值对',
  'shared.valueEditors.grid.ariaKeyPairs': '键/值对',
  'shared.valueEditors.grid.ariaRowName': '第 {row} 行名称',
  'shared.valueEditors.grid.ariaRowKey': '第 {row} 行键',
  'shared.valueEditors.grid.ariaRowValue': '第 {row} 行值',
  'shared.valueEditors.grid.moveRowUp': '将第 {row} 行上移',
  'shared.valueEditors.grid.moveRowDown': '将第 {row} 行下移',
  'shared.valueEditors.grid.deleteRow': '删除第 {row} 行',
  'shared.valueEditors.grid.addRow': '添加行',

  // ── Value editors: JWT modal ───────────────────────────────────────
  'shared.valueEditors.jwt.title': 'JWT 编辑器',
  'shared.valueEditors.jwt.titleViewer': 'JWT',
  'shared.valueEditors.jwt.modified': '已修改',
  'shared.valueEditors.jwt.decodeErrorTitle': '无法解码 token',
  'shared.valueEditors.jwt.decoded': '已解码',
  'shared.valueEditors.jwt.encoded': '已编码',
  'shared.valueEditors.jwt.header': 'Header',
  'shared.valueEditors.jwt.payload': 'Payload',
  'shared.valueEditors.jwt.claims': 'Claims：',
  'shared.valueEditors.jwt.rawToken': '原始 token',
  'shared.valueEditors.jwt.pasteOrEdit': '粘贴或编辑原始 token',
  'shared.valueEditors.jwt.notDecodable': '不是可解码的 JWT',
  'shared.valueEditors.jwt.structure': '结构：',
  'shared.valueEditors.jwt.resignWithSecret': '用密钥重新签名',
  'shared.valueEditors.jwt.algFromHeader': '来自 Header 的 {algorithm}',
  'shared.valueEditors.jwt.signingSecret': '签名密钥',
  'shared.valueEditors.jwt.secretMemoryNote': '仅保存在内存中，编辑器关闭后即丢弃。',
  'shared.valueEditors.jwt.tokenExpired': 'token 已过期',
  'shared.valueEditors.jwt.tokenNotExpired': 'token 未过期',
  'shared.valueEditors.jwt.expiredOn': '已于 {date} 过期',
  'shared.valueEditors.jwt.expiresOn': '将于 {date} 过期',
  'shared.valueEditors.jwt.resigned': '已用 {algorithm} 重新签名 token',
  'shared.valueEditors.jwt.resignedDescription': '保存会写入用你的密钥签名的 token——上方预览与保存内容完全一致。',
  'shared.valueEditors.jwt.cannotResign': '无法重新签名此算法',
  'shared.valueEditors.jwt.cannotResignDescription':
    '只有 HMAC 算法（HS256、HS384、HS512）可以在这里重新签名。原始签名将被原样保留。',
  'shared.valueEditors.jwt.signError': '无法签名 token',
  'shared.valueEditors.jwt.signatureInvalid': '签名不再有效',
  'shared.valueEditors.jwt.signatureInvalidDescription':
    '原始签名被原样保留，因此验证签名的服务器会拒绝编辑后的 token。输入签名密钥以重新签名。',
  'shared.valueEditors.jwt.copied': 'JWT 已复制到剪贴板',

  // ── Value editors: detected-value titles ───────────────────────────
  'shared.valueEditors.valueTitle.jwt': 'JWT payload',
  'shared.valueEditors.valueTitle.urlEncoded': 'URL 编码值',
  'shared.valueEditors.valueTitle.base64': 'Base64 值',
  'shared.valueEditors.valueTitle.hex': '十六进制编码值',
  'shared.valueEditors.valueTitle.timestamp': 'Unix 时间戳',
  'shared.valueEditors.valueTitle.json': 'JSON 值',
  'shared.valueEditors.valueTitle.jsonString': '带引号的字符串',
  'shared.valueEditors.valueTitle.dataUri': 'Data URI',
  'shared.valueEditors.valueTitle.cookie': 'Cookie 值',
  'shared.valueEditors.valueTitle.csp': 'Content Security Policy',
  'shared.valueEditors.valueTitle.httpDate': 'HTTP 日期',
  'shared.valueEditors.valueTitle.queryString': '查询字符串',
  'shared.valueEditors.valueTitle.cacheControl': 'Cache-Control',
  'shared.valueEditors.valueTitle.hsts': 'Strict-Transport-Security',
  'shared.valueEditors.valueTitle.contentDisposition': 'Content-Disposition',
  'shared.valueEditors.valueTitle.link': 'Link 标头',
  'shared.valueEditors.valueTitle.authParams': '授权参数',
  'shared.valueEditors.valueTitle.acceptList': 'Accept 列表',

  // ── Scope-colors registry (canonical scope labels — badges, rows) ──
  'shared.scopeColors.vault': 'Vault 机密',
  'shared.scopeColors.environment': '环境变量',
  'shared.scopeColors.collection': '集合变量',
  'shared.scopeColors.workspace': '工作区变量',
  'shared.scopeColors.live': 'Live 变量（基于工作流）',
  'shared.scopeColors.step': '工作流步骤捕获',
  'shared.scopeColors.file': '文件引用',
  'shared.scopeColors.dynamic': '动态生成器',
  'shared.scopeColors.call': '调用的值',

  // ── Value editors: in-field edit tooltips ──────────────────────────
  'shared.valueEditors.editTooltip.jwt': '以 JWT 编辑',
  'shared.valueEditors.editTooltip.urlEncoded': '编辑 URL 编码值',
  'shared.valueEditors.editTooltip.base64': '编辑 Base64 值',
  'shared.valueEditors.editTooltip.hex': '编辑十六进制编码值',
  'shared.valueEditors.editTooltip.timestamp': '编辑时间戳',
  'shared.valueEditors.editTooltip.json': '以 JSON 编辑',
  'shared.valueEditors.editTooltip.jsonString': '编辑带引号的字符串',
  'shared.valueEditors.editTooltip.dataUri': '编辑 data URI 内容',
  'shared.valueEditors.editTooltip.cookie': '编辑 Cookie 对',
  'shared.valueEditors.editTooltip.csp': '编辑 CSP 指令',
  'shared.valueEditors.editTooltip.httpDate': '编辑 HTTP 日期',
  'shared.valueEditors.editTooltip.queryString': '编辑查询对',
  'shared.valueEditors.editTooltip.cacheControl': '编辑缓存指令',
  'shared.valueEditors.editTooltip.hsts': '编辑 HSTS 指令',
  'shared.valueEditors.editTooltip.contentDisposition': '编辑 disposition 参数',
  'shared.valueEditors.editTooltip.link': '编辑链接',
  'shared.valueEditors.editTooltip.authParams': '编辑授权参数',
  'shared.valueEditors.editTooltip.acceptList': '编辑 Accept 列表',

  // ── Default entity names (multi-surface: sidebar create actions +
  //    save-modal prefilled collection create). 'User Templates' is NOT
  //    here — it identity-compares against the background seed and
  //    stays raw everywhere. ───────────────────────────────────────────
  'shared.defaults.newRulesCollection': '新建规则集合',
  'shared.defaults.newRequestsCollection': '新建请求集合',
  'shared.defaults.newEnvironment': '新建环境',
  'shared.defaults.newSpec': '新建规范',
  'shared.defaults.newMock': '新建 Mock',

  // ── Rule-type registry (multi-surface: workbench create menus +
  //    overviews + command palette + tool-window info, popup
  //    AddRulePalette). Labels and descriptions single-source every
  //    create/picker menu; type ids and code badges (HDR…) stay raw. ──
  'shared.ruleTypes.header.label': '修改标头',
  'shared.ruleTypes.header.description': '添加、覆盖或移除 HTTP 标头',
  'shared.ruleTypes.requestBody.label': '修改 API 请求体',
  'shared.ruleTypes.requestBody.description': '覆盖或转换 API 请求体（仅 fetch/XHR）',
  'shared.ruleTypes.response.label': '修改 API 响应',
  'shared.ruleTypes.response.description': '模拟或修改 API 响应的状态、响应体和标头（仅 fetch/XHR）',
  'shared.ruleTypes.queryParam.label': '修改查询参数',
  'shared.ruleTypes.queryParam.description': '添加、覆盖或移除 URL 参数',
  'shared.ruleTypes.inject.label': '注入脚本/样式表',
  'shared.ruleTypes.inject.description': '向页面注入 JavaScript 或 CSS',
  'shared.ruleTypes.ws.label': '修改 WebSocket 消息',
  'shared.ruleTypes.ws.description': '替换、注入或丢弃 WebSocket 帧（仅页面套接字）',
  'shared.ruleTypes.sse.label': '修改服务器发送事件',
  'shared.ruleTypes.sse.description': '替换、注入或丢弃 SSE 事件（仅页面流）',
  'shared.ruleTypes.block.label': '拦截请求',
  'shared.ruleTypes.block.description': '阻止请求完成',
  'shared.ruleTypes.redirect.label': '重定向请求',
  'shared.ruleTypes.redirect.description': '重定向到不同的 URL',
  'shared.ruleTypes.delay.label': '延迟请求',
  'shared.ruleTypes.delay.description': '为网络请求增加延迟（仅 fetch/XHR）',
  'shared.ruleTypes.auth.label': '应答身份验证质询',
  'shared.ruleTypes.auth.description': '为 HTTP/代理身份验证质询提供凭据（需要调试模式）',

  // ── Request-kind registry ──────────────────────────────────────────
  'shared.requestKinds.http.label': 'HTTP',
  'shared.requestKinds.grpc.label': 'gRPC',
  'shared.requestKinds.websocket.label': 'WebSocket',
  'shared.requestKinds.socketio.label': 'Socket.IO',
  'shared.requestKinds.mqtt.label': 'MQTT',
  'shared.requestKinds.graphql.label': 'GraphQL',

  // ── System rule-template registry (same surfaces as the rule types).
  //    Template keys, icons, conditions, and form values stay raw data;
  //    embedded code/URLs inside descriptions travel inside the value. ──
  'shared.ruleTemplates.blankRule': '空白规则',

  'shared.ruleTemplates.folder.authentication': '身份验证',
  'shared.ruleTemplates.folder.classics': '经典',
  'shared.ruleTemplates.folder.development': '开发',
  'shared.ruleTemplates.folder.mocks': '虚构响应',
  'shared.ruleTemplates.folder.errors': '错误',
  'shared.ruleTemplates.folder.realResponses': '真实响应',

  'shared.ruleTemplates.liveBearer.name': '由工作流保持最新的 Bearer token',
  'shared.ruleTemplates.liveBearer.description':
    '把 Live 变量 accessToken 作为 bearer token 发送——创建它，并让工作流保持它最新。',
  'shared.ruleTemplates.apiAuth.name': '来自 vault 的 API 密钥',
  'shared.ruleTemplates.apiAuth.description': '从 vault 发送 X-API-Key——创建一个名为 API_KEY 的 vault 机密。',
  'shared.ruleTemplates.corsBypass.name': '允许跨源调用（CORS）',
  'shared.ruleTemplates.corsBypass.description': '添加响应标头，让其他源的页面可以调用此主机。',
  'shared.ruleTemplates.removeCsp.name': '移除 Content-Security-Policy',
  'shared.ruleTemplates.removeCsp.description': '移除两个 Content-Security-Policy 响应标头，让注入的脚本可以运行。',
  'shared.ruleTemplates.envHeader.name': '随环境变化的标头',
  'shared.ruleTemplates.envHeader.description': '从当前环境发送 X-Tenant——创建一个名为 TENANT 的环境变量。',
  'shared.ruleTemplates.noCache.name': '开发时不使用缓存',
  'shared.ruleTemplates.noCache.description': '每次请求都要求新的副本，并告诉浏览器不要保留任何副本。',
  'shared.ruleTemplates.customUa.name': '移动端 User-Agent',
  'shared.ruleTemplates.customUa.description': '发送手机浏览器的 User-Agent，让网站提供它的移动版页面。',
  'shared.ruleTemplates.restBodyOverride.name': '替换 JSON 请求体',
  'shared.ruleTemplates.restBodyOverride.description': '用一条固定的 JSON 笔记替换请求体。',
  'shared.ruleTemplates.graphqlOverride.name': '固定一个 GraphQL 操作的变量',
  'shared.ruleTemplates.graphqlOverride.description': '替换 CreateNote 操作的请求体；其他操作照常通过。',
  'shared.ruleTemplates.bodyAddField.name': '为每个 POST 添加一个字段',
  'shared.ruleTemplates.bodyAddField.description': '一个简短的函数，为每个 POST 的 JSON 请求体添加一个字段。',
  'shared.ruleTemplates.mock200.name': '模拟一个尚不存在的端点',
  'shared.ruleTemplates.mock200.description': '用一个笔记列表应答 /api/notes；请求不会离开浏览器。',
  'shared.ruleTemplates.mockEmpty.name': '空列表',
  'shared.ruleTemplates.mockEmpty.description': '用空列表应答 /api/notes，以查看空状态。',
  'shared.ruleTemplates.mockGraphql.name': '模拟一个 GraphQL 操作',
  'shared.ruleTemplates.mockGraphql.description': '在这里应答 ViewerNotes 操作；其他操作仍到达服务器。',
  'shared.ruleTemplates.mock401.name': '已退出登录（401）',
  'shared.ruleTemplates.mock401.description': '用 401 应答 /api/notes，以查看会话结束时页面的表现。',
  'shared.ruleTemplates.mock429.name': '已被限流（429）',
  'shared.ruleTemplates.mock429.description': '用 429 和 30 秒的 Retry-After 标头应答 /api/notes。',
  'shared.ruleTemplates.mock500.name': '按需制造服务器错误',
  'shared.ruleTemplates.mock500.description': '用 500 应答 /api/notes，以查看错误界面。',
  'shared.ruleTemplates.mockDynamic.name': '编辑真实响应',
  'shared.ruleTemplates.mockDynamic.description': '一个简短的函数，修改真实 JSON 响应中的一个字段。',
  'shared.ruleTemplates.mockDynamicGraphql.name': '有一个字段出错的 GraphQL 应答',
  'shared.ruleTemplates.mockDynamicGraphql.description': '一个简短的函数，保留真实数据并向 errors 添加一个条目。',
  'shared.ruleTemplates.addDebug.name': 'API 调用上的调试标志',
  'shared.ruleTemplates.addDebug.description': '为 /api 下的每个调用添加 debug=true。',
  'shared.ruleTemplates.featureFlag.name': '打开一个功能标志',
  'shared.ruleTemplates.featureFlag.description': '为网站每个页面的地址添加 feature=new-editor。',
  'shared.ruleTemplates.envRibbon.name': '环境色带',
  'shared.ruleTemplates.envRibbon.description': '在页面顶部画一条写着 STAGING 的彩色条。',
  'shared.ruleTemplates.seedFlags.name': '在应用启动前写入功能标志',
  'shared.ruleTemplates.seedFlags.description': '在页面自己的脚本读取之前，把标志写入 localStorage。',
  'shared.ruleTemplates.consoleLogger.name': '记录每次 fetch',
  'shared.ruleTemplates.consoleLogger.description': '把页面发出的每次 fetch 调用记录到控制台。',
  'shared.ruleTemplates.wsInjectOpen.name': '套接字打开时的一条服务器消息',
  'shared.ruleTemplates.wsInjectOpen.description': '套接字打开时向页面送达一条消息，就像服务器发来的一样。',
  'shared.ruleTemplates.wsRewrite.name': '改写匹配的消息',
  'shared.ruleTemplates.wsRewrite.description': '替换每条包含 "change":"updated" 的传入消息。',
  'shared.ruleTemplates.wsDrop.name': '丢弃匹配的消息',
  'shared.ruleTemplates.wsDrop.description': '丢弃每条包含 heartbeat 的传入消息。',
  'shared.ruleTemplates.sseInjectOpen.name': '流打开时的一个事件',
  'shared.ruleTemplates.sseInjectOpen.description': '流打开时送达一个名为 notification 的事件。',
  'shared.ruleTemplates.sseRewrite.name': '替换事件的数据',
  'shared.ruleTemplates.sseRewrite.description': '替换每个名为 update 的事件的数据。',
  'shared.ruleTemplates.blockTrackers.name': '测试时关闭分析',
  'shared.ruleTemplates.blockTrackers.description': '拦截发往两个分析主机的脚本和调用，让测试会话不计入统计数字。',
  'shared.ruleTemplates.blockDependency.name': '让一个依赖失效',
  'shared.ruleTemplates.blockDependency.description': '拦截来自一个主机的脚本，以查看页面在没有它时如何应对。',
  'shared.ruleTemplates.redirectDomain.name': '生产页面，本地构建',
  'shared.ruleTemplates.redirectDomain.description':
    '从 localhost:5173 上的服务器加载网站的 /assets 文件——在页面访问你的设备之前，浏览器会询问一次。',
  'shared.ruleTemplates.redirectEnv.name': '把 API 调用发往环境的服务器',
  'shared.ruleTemplates.redirectEnv.description': '把 /api 调用发送到环境的服务器——创建一个名为 API_URL 的环境变量。',
  'shared.ruleTemplates.slowApi.name': '慢速 API（2 秒）',
  'shared.ruleTemplates.slowApi.description': '为 /api 下的每个调用增加两秒，以查看加载状态。',
  'shared.ruleTemplates.authStaging.name': '用 vault 登录预发布环境',
  'shared.ruleTemplates.authStaging.description':
    '在处于调试模式的标签页上应答浏览器的密码提示——在环境中创建 STAGING_USER，在 vault 中创建 STAGING_PW。',

  // ── The sample request collection — API Requests' starting content.
  //    Identifiers (baseUrl, accessToken) stay as written in every locale.
  'shared.sampleCollection.name': '笔记示例',
  'shared.sampleCollection.folder.http': '通过 HTTP 的笔记',
  'shared.sampleCollection.folder.graphql': '通过 GraphQL 的笔记',
  'shared.sampleCollection.signIn.name': '登录',
  'shared.sampleCollection.signIn.description':
    '用 vault 中的 API 密钥换取 token。工作流“{workflow}”发送此请求并填入 Live 变量 accessToken，其他请求会发送它。随此集合添加的 Mock 启动后会应答其中的 HTTP 请求和第一个 GraphQL 查询。其他请求需要你自己的服务器，请将其设为集合中的 baseUrl。',
  'shared.sampleCollection.listNotes.name': '列出笔记',
  'shared.sampleCollection.readNote.name': '读取一条笔记',
  'shared.sampleCollection.createNote.name': '创建一条笔记',
  'shared.sampleCollection.viewerNotes.name': '已登录用户及其笔记',
  'shared.sampleCollection.noteCreated.name': '有笔记被创建',
  'shared.sampleCollection.noteEvents.name': '笔记事件',
  'shared.sampleCollection.subscribe.name': '关注一个标签',
  'shared.sampleCollection.joinRoom.name': '加入房间',
  'shared.sampleCollection.noteTopics.name': '按主题的笔记事件',
  'shared.sampleCollection.noteUpdated.name': '有笔记被更新',
  'shared.sampleCollection.folder.workflow': '工作流中的笔记',
  'shared.sampleCollection.createNoteStep.name': '创建待回读的笔记',
  'shared.sampleCollection.readCreatedNote.name': '读取已创建的笔记',
  'shared.sampleCollection.inWorkflow.description':
    '读取前面步骤捕获的值，因此作为工作流的一个步骤发送，而不是单独发送。',
  'shared.sampleCollection.example.name': '创建笔记，然后读回',
  'shared.sampleCollection.workflow.name': '保持 token 最新',
  'shared.sampleCollection.mock.answer.token': 'Token',
  'shared.sampleCollection.mock.answer.noApiKey': '无 API 密钥',
  'shared.sampleCollection.mock.answer.viewerNotes': '用户及其笔记',
  'shared.sampleCollection.mock.answer.otherOperation': '其他任何操作',
  'shared.sampleCollection.add': '添加示例集合',
  'shared.sampleCollection.menu': '示例集合',
  'shared.sampleCollection.added': '已添加“{name}”及其 Protobuf 规范和 Mock——发送前请启动 Mock。',
  'shared.sampleCollection.addedWithKey':
    '已添加“{name}”及其 Protobuf 规范、Mock 和 vault 中的示例 API_KEY——发送前请启动 Mock。',
  'shared.sampleCollection.addedWithWorkflow':
    '已添加“{name}”及其 Protobuf 规范、Mock、工作流“{workflow}”和 Live 变量 accessToken——发送前请启动 Mock。',
  'shared.sampleCollection.addedWithWorkflowAndKey':
    '已添加“{name}”及其 Protobuf 规范、Mock、工作流“{workflow}”、Live 变量 accessToken 和 vault 中的示例 API_KEY——发送前请启动 Mock。',
  'shared.sampleCollection.partial': '已添加“{name}”，但有缺口——{created} 个已创建，{failed} 个失败。',
  'shared.sampleCollection.failed': '无法添加示例集合。',

  // ── Dock-layout chrome (shared shell: workbench + devtools panel).
  //    Slot labels feed the Move-to submenu, drop-zone overlays, and
  //    the restore rows on both surfaces. ────────────────────────────
  'shared.dock.slot.leftTop': '左上',
  'shared.dock.slot.leftBottom': '左下',
  'shared.dock.slot.rightTop': '右上',
  'shared.dock.slot.rightBottom': '右下',
  'shared.dock.slot.bottomLeft': '底部左侧',
  'shared.dock.slot.bottomRight': '底部右侧',
  'shared.dock.slot.bottomTop': '底部上方',
  'shared.dock.slot.bottomBottom': '底部下方',
  'shared.dock.hide': '隐藏',
  'shared.dock.moveTo': '移动到',
  'shared.dock.currentSlot': '当前槽位',
  'shared.dock.showToolWindowNames': '显示工具窗口名称',
  'shared.dock.hideThisDock': '隐藏此停靠栏',
  'shared.dock.closeDock': '关闭停靠栏',
  'shared.dock.panelOptions': '面板选项',
  'shared.dock.hidePanel': '隐藏面板',

  // ── Docs panel chrome (shared reader: workbench + devtools panel).
  //    Registry titles/summaries resolve per-surface via the
  //    raw-or-key DocSection idiom; these are the reader's own
  //    labels. Key caps / chords (↑↓ ↵ esc ← →) stay raw. ─────────────
  'shared.docs.title': 'Docs',
  'shared.docs.back': '返回',
  'shared.docs.searchPlaceholder': '搜索 Docs',
  'shared.docs.noAnswers': '没有与“{term}”匹配的内容。',
  'shared.docs.insideAPage': '页面内',
  'shared.docs.partIn': '位于 {page}',
  'shared.docs.pageCount': ({ count }, locale) => plural(locale, Number(count), { other: '{count} 个页面' }),
  'shared.docs.newArea': '新',
  'shared.docs.previous': '上一篇',
  'shared.docs.next': '下一篇',
  'shared.docs.previousPage': '上一篇：{title}',
  'shared.docs.nextPage': '下一篇：{title}',

  // ── Docs section primitives (shared: workbench + devtools panel).
  //    Callout kind labels, the Example block's structural labels, the
  //    surface-context banner, and the in-section TOC header. The DNR
  //    engine tag, BrowserTag versions, and every SVG-internal label
  //    (incl. the surface-glyph <title>s) stay raw. ────────────────────
  'shared.docs.callout.note': '说明',
  'shared.docs.callout.warning': '警告',
  'shared.docs.callout.tip': '提示',
  'shared.docs.callout.limitation': '限制',
  'shared.docs.example.rule': '规则：',
  'shared.docs.example.before': '之前：',
  'shared.docs.example.after': '之后：',
  'shared.docs.example.appliesTo': '适用于：',
  'shared.docs.example.wontApply': '不适用：',
  'shared.docs.example.suggestion': '建议：',
  'shared.docs.onThisPage': '本页内容',
  'shared.docs.copyCode': '复制代码',
  'shared.docs.surfaces.header': '你会在哪里看到它',
  'shared.docs.surfaces.popup': '弹窗',
  'shared.docs.surfaces.sidePanel': '侧边栏',
  'shared.docs.surfaces.workbench': '工作区编辑器',
  'shared.docs.surfaces.devtools': 'DevTools',
  'shared.docs.engineScript': '基于脚本',

  // ── Split-layout orientation (shared/split-layout) — overflow-menu
  //    entries for the two-pane split direction. ─────────────────────
  'shared.splitLayout.horizontal': '水平布局——并排',
  'shared.splitLayout.vertical': '垂直布局——堆叠',

  // Grouped-timeline row window — the per-group escape hatch when the
  // rows-per-group limit hides a group's older messages (gRPC + WS
  // message timelines share these).
  'shared.timelineGroup.showOlder': '显示 {count} 条更早的',
  'shared.timelineGroup.showNewestOnly': '仅显示最新 {count} 条',
  // Compose-editor toolbar wrap toggle + the "Editor" dropdown.
  'shared.codeEditor.wrap': '自动换行',
  'shared.codeEditor.find': '查找',
  'shared.codeEditor.replace': '替换',
  'shared.codeEditor.format': '格式化',
  'shared.codeEditor.formatUnavailableTitle': '此格式没有格式化工具',
  'shared.codeEditor.formatUnavailableHint': '请选择结构化格式（例如 JSON），然后重新格式化。',
  'shared.codeEditor.formatNotDetectedHint': '消息不是 JSON。请选择结构化格式（例如 JSON）以进行格式化。',
  'shared.codeEditor.formatError': '无法格式化 — 解析错误',
  'shared.editorMenu.label': '编辑器',
  'shared.editorMenu.viewerLabel': '查看器',
  'shared.editorMenu.tooltip': '显示选项',
  'shared.editorMenu.settings': '设置',
  'shared.editorMenu.thisEditor': '此编辑器',
  'shared.editorMenu.thisViewer': '此查看器',
  'shared.editorMenu.allEditors': '所有编辑器',
  'shared.editorMenu.lineNumbers': '行号',
  'shared.editorMenu.whitespace': '空白字符',
  'shared.editorMenu.lineEnds': '行尾符',
  'shared.editorMenu.stickyScroll': '粘性滚动',
  // Peer-execute refusal notice (the quoted phrases are the settings
  // rows' own labels, verbatim).
  'shared.peerExecute.localDisabled':
    '从此设备的浏览器发送请求已在桌面应用中关闭。请在 备份与同步 › 你的设备 中启用“允许此设备的浏览器发送请求”。',
  'shared.peerExecute.remoteDisabled':
    '从其他设备发送请求已在所连接的主机上关闭。请在那台机器的 备份与同步 › 你的设备 中启用“允许其他已连接设备发送请求”。',
  'shared.peerExecute.enableCta': '在桌面应用中启用',
  'shared.peerExecute.serverDisabled': '为已连接设备运行请求已在 {place} 上关闭。管理员可在 管理 › 服务器 中开启。',
  'shared.peerExecute.openServerAdmin': '打开管理',
  'shared.peerExecute.openPlace': '打开 {place}',

  // ── Desktop teaser ─────────────────────────────────────────────────
  // ── Execution place (the place button after Save) ───────────────────
  'shared.executionPlace.info': '此请求的运行位置',
  'shared.executionPlace.tip.localBrowser': '本地运行：在此浏览器扩展中',
  'shared.executionPlace.tip.localDesktop': '本地运行：在桌面应用中',
  'shared.executionPlace.tip.remoteServer': '远程运行：在 {place} 上',
  'shared.executionPlace.tip.needsPlace': '无法在此运行：需要桌面应用或服务器',
  'shared.executionPlace.tip.notForwarded': '在 {place} 上尚不可用',
  'shared.executionPlace.tip.unavailable': '此处不可用',
  'shared.executionPlace.tip.cannotRunOn': '尚无法在 {place} 上运行',
  'shared.executionPlace.tip.serverOff': '不在服务器上运行：已在设置中关闭',
  'shared.executionPlace.role.here': '此设备',
  'shared.executionPlace.role.desktopApp': '桌面应用',
  'shared.executionPlace.role.server': '服务器',
  'shared.executionPlace.reason.runsHere': '在此应用中运行，位于这台电脑。',
  'shared.executionPlace.reason.runsHereBrowser': '在扩展中运行，位于这台电脑。',
  'shared.executionPlace.reason.runsHerePageRealm': '在扩展中通过浏览器 socket 运行，位于这台电脑。',
  'shared.executionPlace.reason.contextSend':
    '由 {place}（已连接的后端）发送并在那里解析。目标看到的是那台机器的地址和网络位置。',
  'shared.executionPlace.reason.companionRequired': '连接桌面应用以调用——编写和保存在这里可用。',
  'shared.executionPlace.reason.tcpScheme':
    'mqtt:// 和 mqtts:// 会打开浏览器无法打开的原始 TCP socket。请在桌面应用中打开此请求，或改用 ws:// 或 wss:// 在这里连接。',
  'shared.executionPlace.reason.sessionNotForwarded': '会话尚未转发到 {place}。',
  'shared.executionPlace.reason.noRuntime': '这类请求在桌面应用或服务器上运行。',
  'shared.executionPlace.reason.delegatedDesktopApp':
    '在桌面应用中运行。此浏览器先填充完整请求，再交给本机上的桌面应用，由其建立连接。',
  'shared.executionPlace.reason.delegatedServer':
    '在 {place} 上运行。请求先在此处填充完整（包括变量和密钥），再发送到 {place}，由其建立连接。',
  'shared.executionPlace.reason.delegatedServerSecrets': ({ place, count }, locale) =>
    formatMessage(
      plural(locale, Number(count), {
        other:
          '在 {place} 上运行。请求先在此处填充完整（包括变量和密钥，其中 {count} 个值来自密钥管理器），再发送到 {place}，由其建立连接。',
      }),
      { place },
    ),
  'shared.executionPlace.picker.title': '请求运行位置',
  'shared.executionPlace.roster.browser': '浏览器扩展',
  'shared.executionPlace.roster.desktopApp': '桌面应用',
  'shared.executionPlace.roster.server': '服务器',
  'shared.executionPlace.roster.reason.kindNotHere': '这类请求无法在浏览器中运行',
  'shared.executionPlace.roster.reason.desktopNotRunning': '未运行',
  'shared.executionPlace.roster.reason.desktopNotPaired': '未配对',
  'shared.executionPlace.roster.reason.desktopNotInstalled': '未安装',
  'shared.executionPlace.roster.reason.desktopConnecting': '连接中…',
  'shared.executionPlace.roster.reason.desktopUnavailable': '未连接',
  'shared.executionPlace.roster.reason.desktopNoMocks': '更新后可运行 Mock',
  'shared.executionPlace.roster.reason.noServer': '在服务器工作区中可用',
  'shared.executionPlace.roster.reason.serverNotConnected': '未连接',
  'shared.executionPlace.roster.reason.notForwarded': '此处尚不可用',
  'shared.executionPlace.roster.reason.inExtension': '在浏览器扩展中可用',
  'shared.executionPlace.roster.reason.inDesktopApp': '在桌面应用中可用',
  'shared.executionPlace.roster.install': '安装',
  'shared.executionPlace.roster.openSync': '打开备份与同步',
  'shared.executionPlace.roster.reset': '重置为自动',
  'shared.executionPlace.roster.seeDocs': '查看文档',
  'shared.executionPlace.roster.reason.serverOff': '已在设置中关闭',
  'shared.executionPlace.roster.openSettings': '打开设置',
  'shared.executionPlace.hint.cannotRunHere': '此请求无法在浏览器中运行。请在桌面应用或服务器上运行。',
  'shared.executionPlace.hint.choose': '选择运行位置',
  'shared.executionPlace.hint.setTo': '此请求已设置为在 {place} 上运行。',
  'shared.executionPlace.knob.cookieJar': 'Cookie 罐',
  'shared.executionPlace.knobsNotApplied': '在 {place} 上不适用：{knobs}。',
  'shared.executionPlace.reason.serverOff': '在服务器上运行请求已在此设备的设置中关闭。',
  'shared.executionPlace.reason.preferenceUnavailable': '此请求被设置为在 {place} 上运行，从这里尚无法做到。',
  'shared.executionPlace.mock.picker.title': 'Mock 运行位置',
  'shared.executionPlace.mock.tip.needsPlace': '无法在此运行：需要桌面应用',
  'shared.executionPlace.mock.reason.companionRequired': '连接桌面应用以启动此 Mock——编辑和保存在这里可用。',
  'shared.executionPlace.mock.reason.updateRequired': '更新桌面应用以启动此 Mock——编辑和保存在这里可用。',
  'shared.executionPlace.mock.reason.delegatedDesktopApp':
    '在桌面应用中运行。此浏览器把 Mock 及其引用的值交给本机上的桌面应用，由其应答调用。',
  'shared.executionPlace.mock.roster.reason.serverNoAddress': '没有 Mock 地址',
  'shared.executionPlace.mock.reason.delegatedServer':
    '在 {place} 上运行。此浏览器把 Mock 及其引用的值（包括密钥）交给它，由其应答调用。',
  'shared.executionPlace.mock.reason.delegatedServerFromDesktopApp':
    '在 {place} 上运行。桌面应用把 Mock 及其引用的值（包括密钥）交给它，由其应答调用。',
  'shared.executionPlace.mock.hint.setTo': '此 Mock 已设置为在 {place} 上运行。',
  'shared.executionPlace.mock.reason.preferenceUnavailable': '此 Mock 被设置为在 {place} 上运行，从这里尚无法做到。',
  'shared.executionPlace.mock.roster.reason.kindNotHere': 'Mock 无法在浏览器中运行',
  'shared.executionPlace.mock.hint.cannotRunHere': 'Mock 无法在浏览器中运行。请在桌面应用中运行。',
  'shared.executionPlace.workflow.picker.title': '工作流运行位置',
  'shared.executionPlace.workflow.roster.reason.kindNotHere': '此工作流中有步骤无法在浏览器中运行',
  'shared.executionPlace.workflow.hint.cannotRunHere':
    '此工作流中有步骤无法在浏览器中运行。请在桌面应用或服务器上运行。',
  'shared.executionPlace.workflow.hint.setTo': '此工作流已设置为在 {place} 上运行。',
  'shared.executionPlace.workflow.reason.preferenceUnavailable':
    '此工作流被设置为在 {place} 上运行，从这里尚无法做到。',
  'shared.executionPlace.workflow.reason.delegatedDesktopApp':
    '在桌面应用中运行。此浏览器先填充完整每个步骤，再交给本机上的桌面应用，由其建立连接。',
  'shared.executionPlace.workflow.reason.delegatedServer':
    '在 {place} 上运行。每个步骤先在此处填充完整（包括变量和密钥），再发送到 {place}，由其建立连接。',
  'shared.executionPlace.workflow.reason.delegatedServerSecrets': ({ place, count }, locale) =>
    formatMessage(
      plural(locale, Number(count), {
        other:
          '在 {place} 上运行。每个步骤先在此处填充完整（包括变量和密钥，其中 {count} 个值来自密钥管理器），再发送到 {place}，由其建立连接。',
      }),
      { place },
    ),
  'shared.executionPlace.workflow.reason.tcpScheme':
    '此工作流的监听步骤会打开浏览器无法打开的原始 TCP socket（mqtt:// 或 mqtts://）。请连接桌面应用或服务器来运行。',
  'shared.desktopTeaser.cta': '下载桌面应用',
  'shared.desktopTeaser.openApp': '在桌面应用中打开',
  'shared.desktopTeaser.launchApp': '打开桌面应用',
  'shared.desktopTeaser.otherPlatforms': '其他平台与通道',
  'shared.desktopTeaser.badge': '桌面应用',
  'shared.desktopTeaser.terminal.title': '集成终端',
  'shared.desktopTeaser.terminal.body': '在工作区中打开真正的终端——你自己的 shell 在本地运行，就在规则和请求旁边。',
  'shared.desktopTeaser.git.title': 'Git 历史',
  'shared.desktopTeaser.git.body': '浏览工作区的提交时间线，查看每个提交的详情和文件差异。',
  'shared.desktopTeaser.commit.title': '提交',
  'shared.desktopTeaser.commit.body': '审阅并提交工作区的更改——可勾选的文件树、逐文件差异和提交信息输入框。',
  'shared.desktopTeaser.proxy.title': '捕获代理',
  'shared.desktopTeaser.proxy.body': '使用内置代理实时捕获 HTTP(S) 流量，在请求发生的同时进行检查。',
  'shared.desktopTeaser.mcp.title': 'AI · MCP 服务器',
  'shared.desktopTeaser.mcp.body': '通过内置的 MCP 服务器，把 AI 助手连接到你的工作区。',
  'shared.desktopTeaser.liveNetwork.title': '实时网络',
  'shared.desktopTeaser.liveNetwork.body': '在桌面应用中实时查看浏览器标签页的流量，由扩展流式传输——无需 DevTools。',
  'shared.desktopTeaser.activityMonitor.title': '活动监视器',
  'shared.desktopTeaser.activityMonitor.body':
    '查看桌面应用正在运行什么，以及每个部分的开销——它的进程及其 CPU 和内存，实时呈现。',
  'shared.desktopTeaser.serverAdmin.title': '管理',
  'shared.desktopTeaser.serverAdmin.body': '在桌面应用自带的管理控制台中管理用户、配对设备和工作区访问权限。',
  'shared.desktopTeaser.license.title': '许可证',
  'shared.desktopTeaser.license.body':
    '服务器免费准入前 6 人，许可证为更大的团队增加席位。桌面应用运行你自己的服务器，并管理它的席位和许可证。',

  // ── Settings rows ──────────────────────────────────────────────────
  'shared.settingsRows.enabled': '已启用',
  'shared.desktopTeaser.secretManagers.title': '密钥管理器',
  'shared.desktopTeaser.secretManagers.body':
    '将凭据保存在密钥管理器中，并从 Vault 引用它们。桌面应用保存连接，并为这台电脑上的此浏览器解析它们。',
  'shared.settingsRows.disabled': '已禁用',
  'shared.settingsRows.reset': '将{label}重置为默认值',
} as const satisfies Catalog;
