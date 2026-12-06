/**
 * Popup namespace — Simplified Chinese. Mirrors `catalogs/en/popup.ts`
 * key for key; see that file for the namespace rules and English
 * boundary. Extends the zh-CN register contract (`zh-CN/shared.ts`).
 * Mints: matched request = 匹配的请求; fire = 触发 (carried); evidence
 * chips 被遮蔽 = shadowed (遮蔽检测 = shadow detection) / 已确认 =
 * confirmed / 间接 = fallback / 静默 = silent / 已匹配 = matched;
 * delivery chips: live raw / 缓存 / raw sw; 交付 = delivery (column);
 * 证据 = evidence; 导览 = tour guide; 徽章 = badge; 裁决 =
 * arbitration; 相关域名 = related domain; 集合 carried; 桌面端 =
 * Desktop tag; 空白规则 = blank rule; 溢出菜单 = overflow menu;
 * exclude chip prefix = 排除. Rule-type option labels translate
 * (product vocabulary); resource-type parity labels stay literal in
 * the components. Browser-menu mocks quote the browsers' own zh UI
 * （Chrome 开发者/开发者工具，Safari 设置/显示网页开发者功能）; the
 * status-popover subsystem names (Sync, Rules, …) ride verbatim raw.
 */

import { plural } from '../../runtime';
import type { Catalog } from '../../types';

export const popup = {
  // ── Header ─────────────────────────────────────────────────────────
  'popup.header.switchFailed': '无法切换视图',
  'popup.header.switchToSidePanel': '切换到侧边栏（浏览时保持打开）',
  'popup.header.switchToPopup': '切换到弹窗模式（点击工具栏图标）',
  'popup.header.rulesResumed': '规则执行已恢复',
  'popup.header.rulesPaused': '规则执行已暂停',
  'popup.header.resumeRules': '恢复规则执行',
  'popup.header.pauseRules': '暂停所有规则（保留每条规则的单独设置）',
  'popup.header.openSettings': '打开设置',
  'popup.header.notifications': '通知',
  'popup.header.openNotifications': '打开通知',
  'popup.header.activeWorkspace': '活动工作区：{name}',

  // ── Shared status vocabulary ───────────────────────────────────────
  'popup.status.active': '活动',
  'popup.status.paused': '已暂停',

  // ── Home ───────────────────────────────────────────────────────────
  'popup.home.openWorkspace': '打开工作区',
  'popup.home.openWorkspaceHint': '已打开时切换到其标签页',
  'popup.home.open': '打开',
  'popup.home.noRules': '还没有规则',
  'popup.home.rulesOnTab': ({ rules, applying }, locale) =>
    `${plural(locale, Number(rules), { other: '{count} 条规则' })} · ${plural(locale, Number(applying), { other: '{count} 条应用于此标签页' })}`,
  'popup.home.requestsFact': ({ requests, collections }, locale) =>
    `${plural(locale, Number(requests), { other: '{count} 个请求' })} · ${plural(locale, Number(collections), { other: '{count} 个集合' })}`,
  'popup.home.workflowsFact': ({ count }, locale) => plural(locale, Number(count), { other: '{count} 个工作流' }),
  'popup.home.noWorkflows': '还没有工作流',
  'popup.home.devtoolsFact': '此标签页的每个请求，实时显示',
  'popup.home.inspect': '检查此标签页',
  'popup.home.inspectShort': '检查',

  // ── Footer ─────────────────────────────────────────────────────────
  'popup.footer.tagline': '本该如此',
  'popup.footer.keyboardShortcuts': '键盘快捷键',
  'popup.footer.systemStatus': '系统',

  // ── Desktop watch privacy indicator ────────────────────────────────
  'popup.desktopWatch.label': '桌面端查看中',
  'popup.desktopWatch.tooltip':
    'Open Headers 桌面应用正在其流量面板中查看此浏览器。点击打开设置——“允许桌面应用查看此浏览器”即为关闭开关。',
  'popup.desktopWatch.aria': '桌面应用正在查看此浏览器——打开设置',

  // ── Condition vocabulary (rule condition field labels) ─────────────
  'popup.conditions.short.urlFilter': 'URL',
  'popup.conditions.short.urlRegex': '正则',
  'popup.conditions.short.requestDomains': '域名',
  'popup.conditions.short.excludeRequestDomains': '排除域名',
  'popup.conditions.short.initiatorDomains': '来自',
  'popup.conditions.short.excludeInitiatorDomains': '排除来自',
  'popup.conditions.short.requestMethods': '方法',
  'popup.conditions.short.excludeRequestMethods': '排除方法',
  'popup.conditions.short.resourceTypes': '资源',
  'popup.conditions.short.excludeResourceTypes': '排除资源',
  'popup.conditions.short.domainType': '域类型',
  'popup.conditions.short.responseHeader': '响应标头',
  'popup.conditions.short.excludeResponseHeader': '排除响应标头',

  // ── Add Rule palette ───────────────────────────────────────────────
  'popup.palette.blankRule': '空白规则',
  'popup.palette.searchPlaceholder': '搜索规则类型和模板…',
  'popup.palette.noMatches': '没有与 “{query}” 匹配的结果',

  // ── Keyboard shortcuts overlay + registry descriptions ─────────────
  'popup.shortcuts.title': '键盘快捷键',
  'popup.shortcuts.press': '按',
  'popup.shortcuts.or': '或',
  'popup.shortcuts.toClose': '关闭',
  'popup.shortcuts.groupNavigation': '导航',
  'popup.shortcuts.groupActions': '操作',
  'popup.shortcuts.groupBrowser': '浏览器',
  'popup.shortcuts.groupTour': '导览',
  'popup.shortcuts.openExtension': '打开扩展',
  'popup.shortcuts.customize': '自定义扩展快捷键 ↗',
  'popup.shortcuts.toggleDebugMode': '切换调试模式',
  'popup.shortcuts.addRule': '添加新规则',
  'popup.shortcuts.openWorkspace': '打开工作区',
  'popup.shortcuts.openSettings': '打开设置',
  'popup.shortcuts.toggleSurface': '在弹窗 / 侧边栏之间切换',
  'popup.shortcuts.toggleRulesPause': '暂停 / 恢复所有规则',
  'popup.shortcuts.cycleTheme': '循环切换主题',
  'popup.shortcuts.toggleCompactMode': '紧凑模式',
  'popup.shortcuts.toggleShortcutsHelp': '本面板',
  'popup.shortcuts.openTourGuide': '打开导览',

  // ── Onboarding tour ────────────────────────────────────────────────
  'popup.tour.stepIndicator': '第 {current} / {total} 步',
  'popup.tour.previous': '上一步',
  'popup.tour.next': '下一步',
  'popup.tour.finish': '完成',
  'popup.tour.welcomeTitle': '欢迎使用 Open Headers',
  'popup.tour.welcomeSubtitle': '实时拦截并修改 HTTP 流量。',
  'popup.tour.modify': '修改',
  'popup.tour.modifyDesc': '标头、Cookie、身份验证 token、CORS、负载',
  'popup.tour.route': '路由',
  'popup.tour.routeDesc': '重定向请求、拦截跟踪器、改写 URL',
  'popup.tour.debug': '调试',
  'popup.tour.debugDesc': '检查实时请求、注入脚本、覆盖响应',
  'popup.tour.migrateSwitching': '正在从以下工具切换：',
  'popup.tour.migrateOr': '或',
  'popup.tour.migrateButton': '从其他工具迁移',
  'popup.tour.workspaceTitle': '你的工作区',
  'popup.tour.workspaceSubtitle': '完整编辑器——在独立标签页中打开。',
  'popup.tour.workspaceRequests': 'API 客户端',
  'popup.tour.workspaceRequestsHint': '——创建、发送并保存 API 请求',
  'popup.tour.workspaceWorkflows': '工作流',
  'popup.tour.workspaceWorkflowsHint': '——把请求串联成自动化运行',
  'popup.tour.workspaceEnvs': '环境与变量',
  'popup.tour.workspaceEnvsHint': '——还有导入、规则和团队同步',
  'popup.tour.devtoolsTitle': '在 DevTools 中调试网络',
  'popup.tour.devtoolsTitleSafari': '在网页检查器中调试网络',
  'popup.tour.findThePrefixSafari': '在网页检查器中找到',
  'popup.tour.findTheSuffixSafari': '标签页：',
  'popup.tour.findThePrefix': '在 DevTools 中找到',
  'popup.tour.findTheSuffix': '标签页：',
  'popup.tour.devtoolsHint': '随时点击此按钮查看设置步骤。',
  'popup.tour.shortcutsTitle': '所有键盘快捷键',
  'popup.tour.shortcutsSubtitle': '弹窗完全可用键盘操作。',
  'popup.tour.pressLabel': '按',
  'popup.tour.shortcutsHint': '随时查看所有快捷键',
  'popup.tour.debugModeTitle': '调试模式',
  'popup.tour.debugModeSubtitle': '完全掌控浏览器实时流量。',
  'popup.tour.debugModeReqRes': '请求与响应',
  'popup.tour.debugModeReqResHint': '——实时改写标头、正文和状态码',
  'popup.tour.debugModeStreams': 'WebSocket 与 SSE',
  'popup.tour.debugModeStreamsHint': '——检查并编辑流式消息',
  'popup.tour.debugModeScripts': '脚本与存储',
  'popup.tour.debugModeScriptsHint': '——注入脚本，检查 Cookie 与存储',
  'popup.tour.statusTitle': '系统状态',
  'popup.tour.statusSubtitle': '点击圆点查看 Sync、Rules、Requests、Permissions、Secrets 和 Live 各子系统的健康状况。',
  'popup.tour.statusGreen': '绿色',
  'popup.tour.statusGreenDesc': '——一切正常',
  'popup.tour.statusYellow': '黄色',
  'popup.tour.statusYellowDesc': '——某个子系统报告警告',
  'popup.tour.statusRed': '红色',
  'popup.tour.statusRedDesc': '——某个子系统已失败',
  'popup.tour.growTitle': '帮助我们成长',
  'popup.tour.growSubtitle': '帮助我们成长，触达更多开发者。',
  'popup.tour.starGithub': '在 GitHub 上给我们一颗星',
  'popup.tour.recommend': '把我们推荐给你的朋友和同事',
  'popup.tour.growHint': '这些随时可以在铃铛下找到。',

  // ── DevTools feature bullets (tour step 4 + Debug Network panel) ───
  'popup.devtools.featureModify': '修改标头、请求与响应',
  'popup.devtools.featureTabs': '多标签页的请求元数据面板',
  'popup.devtools.featureSearch': '高级搜索与筛选',
  'popup.devtools.featureDock': '拖放侧边栏面板',
  'popup.devtools.addOverride': '+ 添加/覆盖',

  // ── Debug Network panel ────────────────────────────────────────────
  'popup.debug.title': '调试网络',
  'popup.debug.step1': '打开浏览器 DevTools',
  'popup.debug.step1Safari': '打开网页检查器',
  'popup.debug.notSafari': '不要用起始页或空白标签页（扩展在那里被禁止）。',
  'popup.debug.menuGlyphAriaSafari': '打开“开发”菜单 → 显示网页检查器',
  'popup.debug.tabGlyphAriaSafari': '网页检查器已停靠并选中 Open Headers 标签页——侧边栏、网络列表和多标签拆分窗格',
  'popup.debug.menuGlyphDevelop': '开发',
  'popup.debug.menuGlyphShowWebInspector': '显示网页检查器',
  'popup.devtools.featureModifySafari': '修改请求标头',
  'popup.debug.step1a': '在常规页面上，例如',
  'popup.debug.notPrefix': '不要用',
  'popup.debug.notSuffix': '或新标签页（扩展在那里被禁止）。',
  'popup.debug.onPlatform': '在 {platform} 上',
  'popup.debug.menuHintSafari': '先启用“开发”菜单——Safari → 设置 → 高级 → “显示网页开发者功能”。',
  'popup.debug.clickThePrefix': '点击',
  'popup.debug.clickTheSuffix': '标签页',
  'popup.debug.overflowPrefix': '最后一个标签页——可能藏在',
  'popup.debug.overflowSuffix': '溢出菜单中。',
  'popup.debug.step3': '为你的调试加满马力',
  'popup.debug.menuGlyphAria': '打开“视图”菜单 → 开发者 → 开发者工具',
  'popup.debug.tabGlyphAria': 'DevTools 已停靠并选中 Open Headers 标签页——侧边栏、网络列表和多标签拆分窗格',
  // Menu-glyph mock labels — the browser's own menu rows, which the
  // browser localizes, so the mock localizes with them.
  'popup.debug.menuGlyphDeveloper': '开发者',
  'popup.debug.menuGlyphDeveloperTools': '开发者工具',
} as const satisfies Catalog;
