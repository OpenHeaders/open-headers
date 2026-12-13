/**
 * Onboarding namespace — Simplified Chinese. Mirrors `catalogs/en/onboarding.ts` key for
 * key; see that file for the namespace rules and what stays literal.
 * Addresses the reader as the zh-CN catalog does (你); tool names, Send,
 * Enabled and the workflow's verbs are quoted from their own namespaces.
 */

import type { Catalog } from '../../types';

export const onboarding = {
  // ── Page ───────────────────────────────────────────────────────────
  'onboarding.title': '开始使用 Open Headers',
  'onboarding.next': '下一步',
  'onboarding.stepCount': '第 {current} / {total} 步',

  // ── Rail ───────────────────────────────────────────────────────────
  'onboarding.rail.heading': '开始使用',
  'onboarding.rail.lead': '四个简短的步骤。随时可以离开。',
  'onboarding.rail.pin': '固定到工具栏',
  'onboarding.rail.allow': '允许在网站上使用',
  'onboarding.rail.workspace': '工作区',
  'onboarding.rail.skip': '直接前往工作区',
  'onboarding.rail.migrateAsk': '从 Postman、Insomnia 或 Bruno 迁移过来？',

  // ── Step 1: pin ────────────────────────────────────────────────────
  'onboarding.pin.title': '让 Open Headers 一键可达',
  'onboarding.pin.text': '工具栏按钮会打开工作区，并显示你所在页面上正在运行的内容。',
  'onboarding.pin.step1': '打开“扩展程序”菜单，即地址栏旁边的拼图图标。',
  'onboarding.pin.step2': '点击 Open Headers 旁边的图钉。',
  'onboarding.pin.pinned': '已固定到工具栏',
  'onboarding.pin.notPinned': '尚未固定',
  'onboarding.pin.menuTitle': '扩展程序',
  'onboarding.pin.menuManage': '管理扩展程序',
  'onboarding.pin.edge.menuManage': '管理扩展程序',
  'onboarding.pin.firefox.step2': '点击 Open Headers 旁边的三个点。',
  'onboarding.pin.firefox.step3': '选择“固定到工具栏”。',
  'onboarding.pin.firefox.menuPin': '固定到工具栏',
  'onboarding.pin.firefox.menuManageOne': '管理扩展程序',

  // ── Step 1 in Safari: allow it on websites ─────────────────────────
  'onboarding.allow.title': '让 Open Headers 在你的网站上工作',
  'onboarding.allow.text': 'Safari 会在扩展读取或更改网站之前询问。在你允许之前，规则不会在该网站上运行。',
  'onboarding.allow.step1': '在菜单栏中依次选择“Safari”“设置”“扩展”，然后选择 Open Headers。',
  'onboarding.allow.step2': '点击“在每个网站上始终允许”，然后确认。',
  'onboarding.allow.allowed': '已在每个网站上允许',
  'onboarding.allow.notAllowed': '尚未允许',
  'onboarding.allow.windowTitle': '扩展',
  'onboarding.allow.editWebsites': '编辑网站…',
  'onboarding.allow.alwaysAllow': '在每个网站上始终允许…',

  // ── Step 2: Browser Interceptor ────────────────────────────────────
  'onboarding.rules.title': '规则会更改页面发送和收到的内容',
  'onboarding.rules.text': 'DevTools 面板列出标签页的每个请求，并标记被规则更改的请求。',
  'onboarding.rules.before': '之前',
  'onboarding.rules.turnOn': '打开规则',
  'onboarding.rules.turnOnFact': '此页面发送的每个请求现在都带有它',
  'onboarding.rules.after': '之后',
  'onboarding.rules.afterFact': '现在可以访问',
  'onboarding.rules.ruleName': '用于 API 的 Authorization',
  'onboarding.rules.addReplace': '添加 / 覆盖',
  'onboarding.rules.urlPattern': 'URL 模式',
  'onboarding.rules.create': '创建我的第一条规则',

  // ── Step 2, follow-up: Inspect this tab ────────────────────────────
  'onboarding.inspect.title': '实时查看标签页的每个请求',
  'onboarding.inspect.text':
    '“检查此标签页”会在独立窗口中打开 Open Headers 的 DevTools 面板。同一个面板也是浏览器 DevTools 中的一个标签页。',
  'onboarding.inspect.textInBrowser':
    'Open Headers 的 DevTools 面板是浏览器开发者工具中的一个标签页。“检查此标签页”会说明如何打开它。',
  'onboarding.inspect.where': '在弹窗中，在你想查看的页面上',
  'onboarding.inspect.footprint': '1 条规则 | 修改了 1 个标头',

  // ── Step 3: API Requests ───────────────────────────────────────────
  'onboarding.requests.title': '构建并发送你自己的请求',
  'onboarding.requests.text': 'HTTP、SSE、GraphQL、gRPC、WebSocket、Socket.IO 和 MQTT 请求，保存在集合中。',
  'onboarding.requests.httpLabel': '一个已发送的 HTTP 请求',
  'onboarding.requests.mqttLabel': '一个实时的 MQTT 会话',
  'onboarding.requests.create': '创建我的第一个请求',

  // ── Step 3, follow-up: Workflows ───────────────────────────────────
  'onboarding.workflows.title': '把请求串成工作流',
  'onboarding.workflows.text':
    '工作流把保存的请求作为步骤运行，HTTP 与 MQTT 一起，手动或按计划。它捕获的值，规则可以发送。',
  'onboarding.workflows.name': '保持令牌最新',
  'onboarding.workflows.authorize': '授权',
  'onboarding.workflows.exchangeCode': '交换授权码',
  'onboarding.workflows.signInEvents': '登录事件',
  'onboarding.workflows.captures': '捕获',

  // ── Step 4: the workspace ──────────────────────────────────────────
  'onboarding.workspace.title': '一切都在工作区里',
  'onboarding.workspace.text': '一个独立的标签页，一切都在其中。工具栏按钮会打开它，如果已打开则切换过去。',

  // ── The sample the sketches draw ───────────────────────────────────
  'onboarding.sample.collection': 'Orders API',
  'onboarding.sample.login': '登录',
  'onboarding.sample.profile': '读取个人资料',
  'onboarding.sample.orders': '列出订单',
} as const satisfies Catalog;
