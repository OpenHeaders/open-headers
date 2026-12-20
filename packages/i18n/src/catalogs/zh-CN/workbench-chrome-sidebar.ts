/**
 * Workbench chrome — the navigator plane — Simplified Chinese. Mirrors
 * `catalogs/en/workbench-chrome-sidebar.ts` key for key. Entity names,
 * collection names, and counts ride raw inside keyed values; `vars` /
 * `VAULT` / `Vault` / `delete-wins` / the Live prefix ride raw. zh has
 * no capitalization — section headers render the plain nouns. Reuses
 * mints: 暂存 = Scratch, 草稿 = Draft, 拦截 = Block, 覆盖 = override,
 * 集合 / 工作流 / 环境 / 规范 carried; rule-type names align with the
 * shared rule-type registry (标头/拦截/重定向/查询参数/注入/延迟).
 * File mints: 包库 = Package Library; 取代 = supersede (superseded
 * local edit); 覆盖范围 = rule-match coverage (scope-widened — third
 * referent beside 作用域 and 范围, S19 law); 暂停覆盖 = pause
 * override; 恢复 = resume/unpause; 撤销此更改 = revert (活动流 =
 * activity feed carried from shared mints).
 */

import { formatMessage, plural } from '../../runtime';
import type { Catalog } from '../../types';

export const workbenchChromeSidebar = {
  // ── Sidebar: section headers (caps in the value) ────────────────────
  'workbench.sidebar.section.rules': '规则',
  'workbench.sidebar.section.templates': '模板',
  'workbench.sidebar.section.requests': '请求',
  'workbench.sidebar.section.workflows': '工作流',
  'workbench.sidebar.section.environments': '环境',
  'workbench.sidebar.section.vault': 'VAULT',
  'workbench.sidebar.section.workspaceVariables': '工作区变量',
  'workbench.sidebar.section.liveVariables': 'LIVE 变量',
  'workbench.sidebar.section.packageLibrary': '包库',
  'workbench.sidebar.section.specs': '规范',
  'workbench.sidebar.section.mocks': 'Mock',

  // ── Sidebar: per-view header title ──────────────────────────────────
  'workbench.sidebar.view.httpRules': '浏览器拦截器',
  'workbench.sidebar.view.apiRequests': 'API 请求',
  'workbench.sidebar.view.workflows': '工作流',
  'workbench.sidebar.view.variables': '变量',

  // ── Sidebar: header action cluster ──────────────────────────────────
  'workbench.sidebar.header.newRule': '新建规则',
  'workbench.sidebar.header.addRequest': '添加请求',
  'workbench.sidebar.header.createNewEnvironment': '新建环境',
  'workbench.sidebar.header.createNewSpec': '新建规范',
  'workbench.sidebar.header.createNewMock': '新建 Mock',
  'workbench.sidebar.header.newWorkflow': '新建工作流',
  'workbench.sidebar.header.newTemplateCollection': '新建模板集合',
  'workbench.sidebar.header.exportSelected': '导出所选的 {count} 项…',
  'workbench.sidebar.header.exportSelectedAria': '导出所选的 {count} 项',
  'workbench.sidebar.header.clearSelection': '清除选择',
  'workbench.sidebar.header.clearSelectionAria': '清除导出选择',
  'workbench.sidebar.header.selectOpenedTab': '选中已打开的标签页',
  'workbench.sidebar.header.selectOpenedTabAria': '选中已打开的标签页',
  'workbench.sidebar.header.expandAll': '全部展开',
  'workbench.sidebar.header.expandAllAria': '全部展开',
  'workbench.sidebar.header.collapseAll': '全部折叠',
  'workbench.sidebar.header.collapseAllAria': '全部折叠',
  'workbench.sidebar.behavior.title': '行为',
  'workbench.sidebar.behavior.openEntriesSingleClick': '单击打开条目',
  'workbench.sidebar.behavior.openCollectionsSingleClick': '单击打开集合',
  'workbench.sidebar.behavior.openFoldersSingleClick': '单击打开文件夹',
  'workbench.sidebar.behavior.alwaysSelectOpened': '始终选中已打开的标签页',
  'workbench.sidebar.appearance.title': '外观',
  'workbench.sidebar.appearance.showIndentGuides': '显示缩进参考线',
  'workbench.sidebar.dnd.itemsCount': ({ count }, locale) => plural(locale, Number(count), { other: '{count} 项' }),
  'workbench.sidebar.toast.itemsMoved': ({ count }, locale) =>
    plural(locale, Number(count), { other: '已移动 {count} 项' }),
  'workbench.sidebar.toast.moveFailed': '移动失败',
  'workbench.sidebar.filterPlaceholder': '筛选',

  // ── 侧边栏：快速搜索栏（按需打开，双模式） ──
  'workbench.sidebar.menu.search': '搜索',
  'workbench.sidebar.search.searchPlaceholder': '搜索',
  'workbench.sidebar.search.modeSearch': '搜索：高亮匹配的行',
  'workbench.sidebar.search.modeFilter': '筛选：隐藏不匹配的行',
  'workbench.sidebar.search.noMatches': '无匹配项',
  'workbench.sidebar.search.close': '关闭搜索',

  // ── Sidebar: container + row menus ──────────────────────────────────
  'workbench.sidebar.menu.newCollection': '新建集合',
  'workbench.sidebar.menu.newRequest': '新建请求',
  'workbench.sidebar.menu.import': '导入…',
  'workbench.sidebar.menu.addRule': '添加规则',
  'workbench.sidebar.menu.addRequest': '添加请求',
  'workbench.sidebar.menu.addFolder': '添加文件夹',
  'workbench.sidebar.menu.rename': '重命名',
  'workbench.sidebar.menu.editVariables': '编辑变量',
  'workbench.sidebar.menu.createWorkflow': '创建工作流…',
  'workbench.sidebar.menu.export': '导出…',
  'workbench.sidebar.menu.stopTrusting': '在这台设备上停止信任',
  'workbench.sidebar.menu.delete': '删除',
  'workbench.sidebar.menu.duplicate': '创建副本',
  'workbench.sidebar.menu.copyAs': '复制为',
  'workbench.sidebar.menu.copyAsCurl': 'cURL',
  'workbench.sidebar.menu.copyAsFetch': 'fetch',
  'workbench.sidebar.menu.convertToGraphql': '转换为 GraphQL 请求',
  'workbench.sidebar.menu.pauseCollection': '暂停集合',
  'workbench.sidebar.menu.unpauseCollection': '恢复集合',
  'workbench.sidebar.menu.pauseFolder': '暂停文件夹',
  'workbench.sidebar.menu.unpauseFolder': '恢复文件夹',
  'workbench.sidebar.menu.resetCollectionPauseOverride': '重置集合的暂停覆盖',
  'workbench.sidebar.menu.resetFolderPauseOverride': '重置文件夹的暂停覆盖',
  'workbench.sidebar.menu.clearNestedPauseOverrides': '清除嵌套的暂停覆盖',

  // ── Sidebar: row badges + hover actions ─────────────────────────────
  'workbench.sidebar.badge.paused': '已暂停',
  'workbench.sidebar.badge.draft': '草稿',
  'workbench.sidebar.badge.unresolved': '未解析',
  'workbench.sidebar.badge.off': '关',
  'workbench.sidebar.badge.incomplete': '不完整',
  'workbench.sidebar.badge.needsUpdate': '需要更新',
  'workbench.sidebar.badge.duplicateKey': '键重复',
  'workbench.sidebar.badge.scratch': '暂存',
  'workbench.sidebar.badge.notTrusted': '未受信任',
  'workbench.sidebar.badge.specDrift': '已更改',
  'workbench.sidebar.badge.dirtyAria': '未保存的更改',
  'workbench.sidebar.rule.enable': '启用规则',
  'workbench.sidebar.rule.disable': '禁用规则',
  'workbench.sidebar.env.setActive': '设为活动',
  'workbench.sidebar.env.setInactive': '设为非活动',
  'workbench.sidebar.env.setDefault': '设为默认',
  'workbench.sidebar.env.unsetDefault': '取消默认',
  'workbench.sidebar.workflow.bindingsCount': ({ count }, locale) =>
    plural(locale, Number(count), { other: '{count} vars' }),
  'workbench.sidebar.workflow.bindingsTooltip': ({ count }, locale) =>
    plural(locale, Number(count), { other: '{count} 个 Live 变量绑定到此工作流' }),

  // ── Sidebar: empty placeholders ─────────────────────────────────────
  'workbench.sidebar.placeholder.folderEmptyTitle': '文件夹为空',
  'workbench.sidebar.placeholder.collectionEmptyTitle': '集合为空',
  'workbench.sidebar.placeholder.requestsEmptyTitle': '还没有请求',
  'workbench.sidebar.placeholder.templatesEmptyTitle': '还没有模板',
  'workbench.sidebar.placeholder.addRuleOrFolder': '添加规则或文件夹即可开始。',
  'workbench.sidebar.placeholder.addRequestOrFolder': '添加请求或文件夹即可开始。',
  'workbench.sidebar.placeholder.templateFolderEmptyMessage': '将规则保存为模板即可填充。',
  'workbench.sidebar.placeholder.templatesEmptyMessage': '在编辑器中将规则保存为模板。',
  'workbench.sidebar.placeholder.addRule': '添加规则',
  'workbench.sidebar.placeholder.addFolder': '添加文件夹',
  'workbench.sidebar.placeholder.addRequest': '添加请求',
  'workbench.sidebar.empty.rules': '还没有规则',
  'workbench.sidebar.empty.rulesHint': '创建一个集合来存放规则。',
  'workbench.sidebar.empty.requestsHint': '创建一个集合来存放请求。',
  'workbench.sidebar.empty.requestsHintSample': '创建一个集合，或从示例开始。',
  'workbench.sidebar.empty.environments': '还没有环境',
  'workbench.sidebar.empty.environmentsHint': '为变量准备的一组值。',
  'workbench.sidebar.empty.mocks': '还没有 Mock',
  'workbench.sidebar.empty.mocksHint': 'Mock 会代替服务器作出响应。',
  'workbench.sidebar.empty.workflows': '还没有工作流',
  'workbench.sidebar.empty.workflowsHint': '工作流会把已保存的请求串联起来。',
  'workbench.sidebar.empty.specs': '还没有规范',
  'workbench.sidebar.empty.specsHint': '规范用于描述一个 API。',
  'workbench.sidebar.empty.newCollection': '新建集合',
  'workbench.sidebar.empty.newEnvironment': '新建环境',
  'workbench.sidebar.empty.newMock': '新建 Mock',
  'workbench.sidebar.empty.newSpec': '新建规范',
  'workbench.sidebar.empty.sampleCollection': '示例集合',

  // ── Sidebar: templates view ─────────────────────────────────────────
  'workbench.sidebar.templates.systemGroup': '系统模板',
  'workbench.sidebar.ruleType.header': '标头',
  'workbench.sidebar.ruleType.block': '拦截',
  'workbench.sidebar.ruleType.redirect': '重定向',
  'workbench.sidebar.ruleType.queryParam': '查询参数',
  'workbench.sidebar.ruleType.inject': '注入',
  'workbench.sidebar.ruleType.delay': '延迟',
  'workbench.sidebar.ruleType.requestBody': 'API 请求体',
  'workbench.sidebar.ruleType.response': 'API 响应',
  'workbench.sidebar.ruleType.ws': 'WebSocket',
  'workbench.sidebar.ruleType.sse': 'SSE',
  'workbench.sidebar.ruleType.auth': '身份验证',

  // ── Sidebar: variables-view singleton rows ──────────────────────────
  'workbench.sidebar.singleton.vault': 'Vault',
  'workbench.sidebar.singleton.workspaceVariables': '工作区变量',
  'workbench.sidebar.singleton.liveVariables': 'Live 变量',
  'workbench.sidebar.singleton.packageLibrary': '包库',
  'workbench.sidebar.singleton.rulesFile': '规则文件',

  // ── Sidebar: default entity names ───────────────────────────────────
  'workbench.sidebar.defaults.newFolder': '新建文件夹',

  // ── Sidebar: confirm-delete modal + toasts ──────────────────────────
  'workbench.sidebar.confirmDelete.title': '删除该项？',
  'workbench.sidebar.confirmDelete.bodyPrefix': '确定要删除 ',
  'workbench.sidebar.confirmDelete.bodySuffix': ' 吗？此操作无法撤销。',
  'workbench.sidebar.confirmDelete.ok': '删除',
  'workbench.sidebar.toast.toggleRuleFailed': '启停规则失败',
  'workbench.sidebar.toast.renameExampleFailed': '重命名示例失败',
  'workbench.sidebar.toast.duplicateExampleFailed': '创建示例副本失败',
  'workbench.sidebar.toast.deleteExampleFailed': '删除示例失败',
  'workbench.sidebar.toast.createRequestCollectionFailed': '创建请求集合失败',
  'workbench.sidebar.toast.createEnvironmentFailed': '创建环境失败',
  'workbench.sidebar.toast.createSpecFailed': '创建规范失败',
  'workbench.sidebar.toast.renameSpecFailed': '重命名规范失败',
  'workbench.sidebar.toast.deleteSpecFailed': '删除规范失败',
  'workbench.sidebar.toast.deleteRulesFileFailed': '删除规则文件失败',
  'workbench.sidebar.toast.createMockFailed': '创建 Mock 失败',
  'workbench.sidebar.toast.renameMockFailed': '重命名 Mock 失败',
  'workbench.sidebar.toast.duplicateMockFailed': '创建 Mock 副本失败',
  'workbench.sidebar.toast.deleteMockFailed': '删除 Mock 失败',

  // ── Sidebar: folder drag-and-drop ───────────────────────────────────

  // ── Activity feed panel + cards ─────────────────────────────────────
  'workbench.activityFeed.reverted': '更改已撤销',
  'workbench.activityFeed.revertFailed': '撤销失败：{reason}',
  'workbench.activityFeed.emptyTitle': '还没有活动',
  'workbench.activityFeed.emptyHint': '来自其他节点的传入更改会显示在这里。',
  'workbench.activityFeed.view': '查看',
  'workbench.activityFeed.mute': '静音',
  'workbench.activityFeed.unmute': '取消静音',
  'workbench.activityFeed.muteTip': '不再为此实体显示后续传入活动行。已有的行会保留。',
  'workbench.activityFeed.unmuteTip': '恢复显示此实体的传入活动。',
  'workbench.activityFeed.revert': '撤销',
  'workbench.activityFeed.revertTip': '应用此更改的逆操作。会发出一个新的变更，将实体恢复到传入之前的状态。',
  'workbench.activityFeed.revertUnavailableDelete': '删除是永久性的，无法撤销（§7.2 delete-wins）。',
  'workbench.activityFeed.revertUnavailable': '此更改无法撤销。',
  'workbench.activityFeed.revertUnavailableParentGone': '此项原来的文件夹已不存在。',
  'workbench.activityFeed.kind.created': '已创建',
  'workbench.activityFeed.kind.createdTip': '新实体从其他节点到达。',
  'workbench.activityFeed.kind.edited': '已编辑',
  'workbench.activityFeed.kind.editedTip': '其他节点编辑了此实体的字段。',
  'workbench.activityFeed.kind.deleted': '已删除',
  'workbench.activityFeed.kind.deletedTip': '其他节点删除了此实体。',
  'workbench.activityFeed.kind.superseded': '取代了本地编辑',
  'workbench.activityFeed.kind.supersededTip': '一个传入的变更取代了你正在进行的本地编辑。',
  'workbench.activityFeed.kind.sensitiveRotation': '敏感字段已轮换',
  'workbench.activityFeed.kind.sensitiveRotationTip': '一个敏感字段（机密 / token / 敏感标头）被替换。',
  'workbench.activityFeed.kind.scopeWidened': '覆盖范围已扩大',
  'workbench.activityFeed.kind.scopeWidenedTip': '一个规则条件被放宽——该规则现在匹配更广的 URL/方法集合。',
  'workbench.activityFeed.kind.agentObserved': '智能体读取',
  'workbench.activityFeed.kind.agentObservedTip':
    '一个智能体通过 MCP observe 层级读取了实时流量——来自已授权来源的脱敏投影。',
  'workbench.activityFeed.kind.rehomed': '已移至集合根',
  'workbench.activityFeed.kind.rehomedTip': '其文件夹被另一个节点删除或移入自身，此项已重新挂到集合根。',
  'workbench.activityFeed.rawRead': '未脱敏',
  'workbench.activityFeed.rawReadTip': '此次读取投影了原始值——工具 › 流量中的会话未脱敏读取授权处于开启状态。',
  'workbench.activityFeed.source.fromOthers': '来自他人',
  'workbench.activityFeed.source.notAccepted': '未被接受',
  'workbench.activityFeed.notAccepted.kept': '在此设备上保留 30 天。',
  'workbench.activityFeed.notAccepted.readOnly': '你只能查看此工作区。',
  'workbench.activityFeed.notAccepted.canEditAgain': '你可以再次编辑此工作区。',
  'workbench.activityFeed.notAccepted.open': '打开',
  'workbench.activityFeed.notAccepted.openDeletedSince': '未打开：该项目此后已在服务器上被删除。',
  'workbench.activityFeed.notAccepted.openNothingToShow': '已按保存的内容打开：编辑器中没有显示此更改的任何内容。',
  'workbench.activityFeed.notAccepted.openTypingKept': '未显示：此标签页有未保存的编辑，已予保留。',
  'workbench.activityFeed.notAccepted.openFailed': '无法打开此更改。',
  'workbench.activityFeed.notAccepted.copied': '已复制为 JSON',
  'workbench.activityFeed.notAccepted.copyFailed': '无法复制此更改。',
  'workbench.activityFeed.notAccepted.applyAgain': '重新应用',
  'workbench.activityFeed.notAccepted.applyAll': '全部应用',
  'workbench.activityFeed.notAccepted.deletedSince': '未应用：该项目此后已在服务器上被删除。',
  'workbench.activityFeed.notAccepted.notApplied': ({ count }, locale) =>
    plural(locale, Number(count), { other: '{count} 项更改未应用，仍保留在此处。' }),
  'workbench.activityFeed.notAccepted.discard': '丢弃',
  'workbench.activityFeed.notAccepted.discardAll': '全部丢弃',
  'workbench.activityFeed.notAccepted.discardAllConfirm': '要丢弃此处保留的所有更改吗？',
  'workbench.activityFeed.notAccepted.discardFailed': '无法丢弃，未移除任何内容。',
  'workbench.activityFeed.notAccepted.emptyTitle': '没有保留的更改',
  'workbench.activityFeed.notAccepted.emptyHint': '服务器不接受的更改会在此处保留 30 天。',
  'workbench.activityFeed.notAccepted.told.title': ({ count }, locale) =>
    plural(locale, Number(count), { other: '{count} 项更改未被接受' }),
  'workbench.activityFeed.notAccepted.told.copyTitle': '工作区已保留为你自己的副本',
  'workbench.activityFeed.notAccepted.told.show': '显示',
  'workbench.activityFeed.notAccepted.told.notifTitle': ({ count, name }, locale) =>
    formatMessage(plural(locale, Number(count), { other: '“{name}”中有 {count} 项更改未被接受' }), {
      name: String(name),
    }),
  'workbench.activityFeed.notAccepted.told.notifBody': '已在此处撤销，并在此设备上保留 30 天。',
  'workbench.activityFeed.notAccepted.told.copyNotifTitle': '“{name}”已保留为你自己的副本',
  'workbench.activityFeed.notAccepted.told.copyNotifBody': '服务器未接受此工作区，因此它现在是你自己的副本。',

  // ── Overview tabs (collection / folder, all three families). The
  // folder-suffix chunks carry their leading '· ' — the JSX supplies
  // only the separating space. ────────────────────────────────────────
  'workbench.overview.stats.rules': ({ count }, locale) => plural(locale, Number(count), { other: '{count} 条规则' }),
  'workbench.overview.stats.requests': ({ count }, locale) =>
    plural(locale, Number(count), { other: '{count} 个请求' }),
  'workbench.overview.stats.templates': ({ count }, locale) =>
    plural(locale, Number(count), { other: '{count} 个模板' }),
  'workbench.overview.stats.foldersSuffix': ({ count }, locale) =>
    plural(locale, Number(count), { other: '· {count} 个文件夹' }),
  'workbench.overview.stats.subfoldersSuffix': ({ count }, locale) =>
    plural(locale, Number(count), { other: '· {count} 个子文件夹' }),
  'workbench.overview.action.addRule': '添加规则',
  'workbench.overview.action.addRequest': '添加请求',
  'workbench.overview.action.pause': '暂停',
  'workbench.overview.action.resume': '恢复',
  'workbench.overview.action.pauseCollectionTooltip': '暂停此集合中的所有规则',
  'workbench.overview.action.resumeCollectionTooltip': '恢复此集合中的所有规则',
  'workbench.overview.action.pauseFolderTooltip': '暂停此文件夹中的所有规则',
  'workbench.overview.action.resumeFolderTooltip': '恢复此文件夹中的所有规则',
  'workbench.overview.action.variables': '变量',
  'workbench.overview.caption.contents': '内容',
  'workbench.overview.empty.collectionNotFound': '未找到集合',
  'workbench.overview.empty.folderNotFound': '未找到文件夹',
  'workbench.overview.empty.requestCollectionNotFound': '未找到请求集合',
  'workbench.overview.empty.templateCollectionNotFound': '未找到模板集合',
  'workbench.overview.start.ruleFolderInCollection': '在此集合内为规则分组',
  'workbench.overview.start.ruleFolderInFolder': '在此文件夹内为规则分组',
  'workbench.overview.start.requestFolderInCollection': '在此集合内为请求分组',
  'workbench.overview.start.requestFolderInFolder': '在此文件夹内为请求分组',
  'workbench.overview.empty.noRequests': '还没有请求',
  'workbench.overview.empty.noMatch': '没有匹配项',
  'workbench.overview.empty.noMatchHint': '清除搜索或筛选即可查看全部。',
  'workbench.overview.search.placeholder': '搜索请求',
  'workbench.overview.filter.readingSuffix': '· 正在读取内容…',
  'workbench.overview.filter.all': '全部',
  'workbench.overview.filter.kinds': '按类型筛选',
  'workbench.overview.filter.clear': '清除',
  'workbench.overview.filter.shownOf': ({ shown, count }, locale) =>
    `${plural(locale, Number(count), { other: '{count} 个请求' })}中的 ${shown} 个`,
  'workbench.overview.filter.shownOfRules': ({ shown, count }, locale) =>
    `${plural(locale, Number(count), { other: '{count} 条规则' })}中的 ${shown} 条`,
  'workbench.overview.filter.states': '按状态筛选',
  'workbench.overview.filter.types': '按类型筛选',
  'workbench.overview.search.placeholderRules': '搜索规则',
  'workbench.overview.filter.shownOfTemplates': ({ shown, count }, locale) =>
    `${plural(locale, Number(count), { other: '{count} 个模板' })}中的 ${shown} 个`,
  'workbench.overview.search.placeholderTemplates': '搜索模板',
  'workbench.overview.state.active': '活动',

  // ── Collection picker panel (import flows) ──────────────────────────
  'workbench.collectionPicker.searchPlaceholder': '搜索集合',
  'workbench.collectionPicker.empty': '还没有集合——导入时会为你创建一个。',
  'workbench.collectionPicker.noMatch': '没有匹配的集合。',
  'workbench.collectionPicker.newCollection': '新建集合',
} as const satisfies Catalog;
