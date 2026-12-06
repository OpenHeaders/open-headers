/**
 * Workbench Docs panel — the Overview pages of API Requests and of
 * Workflows — Simplified Chinese. Mirrors
 * `catalogs/en/workbench-docs-overviews.ts` key for key. The names a
 * sentence quotes ({view}, {section}, {send} …) are handed in from the
 * keys the app itself draws them with; the other words are this
 * catalog's own (collection, step, capture, run, schedule).
 */

import type { Catalog } from '../../types';

export const workbenchDocsOverviews = {
  // ── Both Overview pages ─────────────────────────────────────────────
  'workbench.docs.body.overview.more': '此领域的更多页面即将推出。',

  // ── API Requests: Overview ──────────────────────────────────────────
  'workbench.docs.body.apiRequests.intro':
    '在“{view}”中，你自己构建请求并发送它。请求保存在工作区的集合和文件夹中。请求属于以下类型之一：',
  'workbench.docs.body.apiRequests.sidebarTitle': '侧边栏中的请求',
  'workbench.docs.body.apiRequests.sidebar1':
    '“{view}”视图在“{section}”下列出你的集合。集合包含文件夹和请求，每个请求在自己的标签页中打开。',
  'workbench.docs.body.apiRequests.sidebar2': '该部分的 + 提供“{newCollection}”“{newRequest}”和“{importDoor}”。',
  'workbench.docs.body.apiRequests.sidebar3': '同一视图中还有“{specs}”“{mocks}”和“{packages}”。',
  'workbench.docs.body.apiRequests.editor1':
    'HTTP 请求在其编辑器的各个标签页中设置。“{send}”发送它，响应显示在同一标签页中。',
  'workbench.docs.body.apiRequests.canTitle': '请求能做什么',
  'workbench.docs.body.apiRequests.canVariables': '——URL、参数、标头、授权字段和正文中的引用在发送请求时解析。',
  'workbench.docs.body.apiRequests.canScripts': '——一个脚本在请求发送前运行，另一个在收到响应后运行。',
  'workbench.docs.body.apiRequests.canWorkflow': '——HTTP 请求或 GraphQL 请求可以作为工作流的一个步骤。',

  // ── Workflows: Overview ─────────────────────────────────────────────
  'workbench.docs.body.workflows.intro':
    '工作流把已保存的请求串联成步骤。步骤可以从收到的响应中捕获一个值；后面的步骤可以读取该值，而公开为 Live ' +
    '变量的捕获可在任何接受变量的地方使用。',
  'workbench.docs.body.workflows.sidebarTitle': '侧边栏中的工作流',
  'workbench.docs.body.workflows.sidebar1':
    '“{view}”视图列出你的工作流，它的 + ' +
    '用来新建一个。在“{requests}”中，集合或文件夹上的“{createWorkflow}”会用你选中的请求创建工作流，每个请求一个步骤。',
  'workbench.docs.body.workflows.sidebar2':
    '工作流在标签页中打开：步骤绘制成图，面板显示你选中的步骤；未选中任何步骤时显示整个工作流。',
  'workbench.docs.body.workflows.steps1': '一个步骤发送一个已保存的请求（HTTP 或 GraphQL）。每个步骤都有自己的设置：',
  'workbench.docs.body.workflows.stepsSession':
    '步骤也可以在 MQTT ' +
    '连接上工作：“{listen}”步骤打开连接并保持到运行结束，“{send}”步骤发布一条已保存的消息，“{wait}”步骤等待一条消息。',
  'workbench.docs.body.workflows.stepsReads': '——后面的步骤如何读取捕获，以及捕获如何成为 Live 变量。',
  'workbench.docs.body.workflows.runs1':
    '工作流标签页顶部的“{run}”在活动环境中运行已保存的工作流。旁边的计划会自动再次运行它：“{interval}”，或在某个步骤' +
    '捕获的过期时间之前。“{manual}”则把每次运行都交给你。',
  'workbench.docs.body.workflows.runs2': '运行失败时不会发布任何内容，并保留最后一次有效的值。',
  'workbench.docs.body.workflows.runs3': '工作流的面板和“{status}”窗口说明一次运行的情况：',
} as const satisfies Catalog;
