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
  'popup.home.siteWorker.answered': ({ count }, locale) =>
    plural(locale, Number(count), {
      other: '{count} 个由 Service Worker 响应',
    }),
  'popup.home.siteWorker.cleared': ({ count }, locale) =>
    plural(locale, Number(count), {
      other: '已清除 {count} 个 Service Worker 副本',
    }),
  'popup.home.siteWorker.kept': ({ count }, locale) =>
    plural(locale, Number(count), {
      other: '已保留 {count} 个 Service Worker 副本',
    }),
  'popup.home.siteWorker.bypassed': '已绕过 Service Worker',
  'popup.home.requestsFact': ({ requests, collections }, locale) =>
    `${plural(locale, Number(requests), { other: '{count} 个请求' })} · ${plural(locale, Number(collections), { other: '{count} 个集合' })}`,
  'popup.home.workflowsFact': ({ count }, locale) => plural(locale, Number(count), { other: '{count} 个工作流' }),
  'popup.home.noWorkflows': '还没有工作流',
  'popup.home.devtoolsFact': '此标签页的每个请求，实时显示',
  'popup.home.devtoolsInBrowserFact': '规则和请求，位于浏览器 DevTools 中',
  'popup.home.inspect': '检查此标签页',
  'popup.home.inspectUnavailable': '此页面无法检查。',
  'popup.home.inspectAsk.body': '调试模式开启时，窗口还会显示响应体和控制台，浏览器会在每个标签页上显示此横幅。',
  'popup.home.inspectAsk.turnOn': '开启并检查',
  'popup.home.inspectAsk.without': '不开启直接检查',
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

  // ── DevTools feature bullets (Debug Network panel) ───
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
  'popup.debug.menuGlyphAriaFirefox': '打开“工具”菜单 → 浏览器工具 → Web 开发者工具',
  'popup.debug.menuGlyphBrowserTools': '浏览器工具',
  'popup.debug.menuGlyphWebDeveloperTools': 'Web 开发者工具',
} as const satisfies Catalog;
