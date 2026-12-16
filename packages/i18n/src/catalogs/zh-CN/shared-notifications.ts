/**
 * Shared notifications family — Simplified Chinese. Mirrors
 * `catalogs/en/shared-notifications.ts` key for key; see that file for
 * the family rules (store copy is captured at push time — timeline
 * entries keep the locale they were pushed under). Mints: 时间线 =
 * timeline; 钥匙串 = keychain (macOS, Apple zh-CN vocabulary); 密钥环 =
 * keyring (Linux); 凭据存储 = credential store; 更新 = update; GitHub /
 * OAuth raw; ellipsis-suffixed menu-style actions keep en's `…`.
 */

import type { Catalog } from '../../types';

export const sharedNotifications = {
  // ── Tool window chrome ─────────────────────────────────────────────
  'shared.notifications.title': '通知',
  'shared.notifications.info.summary':
    '关于你的设置的建议，以及应用事件的会话时间线——更新可用性、后台任务结果和其他通知，都收集在这里，而不会打断你的工作。',
  'shared.notifications.suggestionsHeading': '建议',
  'shared.notifications.timelineHeading': '时间线',
  'shared.notifications.clearAll': '全部清除',
  'shared.notifications.suggestionsEmpty.title': '暂无建议',
  'shared.notifications.suggestionsEmpty.description': '关于你的设置的建议会显示在这里。',
  'shared.notifications.timelineEmpty.title': '暂无通知',
  'shared.notifications.timelineEmpty.description': '应用事件和更新会显示在这里。',
  'shared.notifications.dismiss': '忽略',
  'shared.notifications.moreActions': '更多操作',

  // ── Mute ("Don't show again") flow ─────────────────────────────────
  'shared.notifications.dontShowAgain': '不再显示',
  'shared.notifications.muted.title': '通知已禁用',
  'shared.notifications.muted.description': '“{title}”将不再显示。',
  'shared.notifications.muted.reEnable': '重新启用',
  'shared.notifications.muted.reEnableTooltip': '允许此通知再次显示',

  // ── Seed nudges ────────────────────────────────────────────────────
  'shared.notifications.seed.community.title': '社区聊天',
  'shared.notifications.seed.community.description': '提问、分享技巧，结识其他用户。',
  'shared.notifications.seed.community.action': '访问我们的 Discord',
  'shared.notifications.seed.community.tooltip': '打开 Discord 并清除通知',
  'shared.notifications.crash.title': '刚才出了点问题',
  'shared.notifications.crash.description': 'Open Headers 在出错后已重新加载。您仍可以报告此问题或寻求帮助。',
  'shared.notifications.crash.tooltip.report': '打开已填好崩溃信息的报告对话框',
  'shared.notifications.crash.tooltip.chat': '打开 Discord',
  'shared.notifications.seed.star.title': '帮助我们成长',
  'shared.notifications.seed.star.description': '把我们推荐给你的朋友和同事',
  'shared.notifications.seed.star.action': '在 GitHub 上给我们一颗星',
  'shared.notifications.seed.star.tooltip': '打开 GitHub 并清除通知',
  'shared.notifications.seed.report.title': '错误报告或功能请求',
  'shared.notifications.seed.report.description': '发现问题或有想法？告诉我们，我们会跟进。',
  'shared.notifications.seed.report.action.bug': '报告问题',
  'shared.notifications.seed.report.action.feature': '功能请求',
  'shared.notifications.seed.report.tooltip.bug': '报告错误并清除通知',
  'shared.notifications.seed.report.tooltip.feature': '请求功能并清除通知',

  // ── Desktop-app suggestion (browser hosts without the companion) ───
  'shared.notifications.desktopApp.title': '统一的一体化用户体验',
  'shared.notifications.desktopApp.rowTerminal': '集成终端——在工作区中获得完整 shell 访问',
  'shared.notifications.desktopApp.rowGit': '版本控制——工作区的 Git 提交与历史',
  'shared.notifications.desktopApp.rowProxy': '捕获浏览器标签页或系统的实时流量',
  'shared.notifications.desktopApp.rowMcp': '面向 AI 助手的 MCP 服务器——实时流量分析与调试',
  'shared.notifications.desktopApp.rowRequests': '构建并运行原生 API 请求——gRPC、WebSocket、SSE 等',
  'shared.notifications.desktopApp.action': '下载桌面应用',
  'shared.notifications.desktopApp.tooltip': '下载应用并清除建议',

  // ── App-update timeline entries ────────────────────────────────────
  'shared.notifications.appUpdate.title': '{version} 可用',
  'shared.notifications.appUpdate.securityTitle': '{version} 安全更新可用',
  'shared.notifications.appUpdate.securityDescription': '此版本修复了一个影响你当前所用版本的安全问题。请尽快更新。',
  'shared.notifications.appUpdate.download': '下载…',

  // ── Update corner balloon (AppUpdateToast) ─────────────────────────
  'shared.notifications.toast.settings': '设置…',
  'shared.notifications.toast.dontShowAgain': '不再显示',
  'shared.notifications.toast.optionsTooltip': '关闭或更改行为',
  'shared.notifications.toast.optionsAria': '更新通知选项',
  'shared.notifications.toast.close': '关闭',
  'shared.notifications.toast.upToDateTitle': '已是最新版本',
  'shared.notifications.toast.upToDateDescription': '{version} 已是最新版本。',
  'shared.notifications.toast.checkFailed': '更新检查失败',
  'shared.notifications.toast.downloadFailed': '更新下载失败',
  'shared.notifications.toast.available': '{version} 可用',
  'shared.notifications.toast.update': '更新…',
  'shared.notifications.toast.download': '下载',
  'shared.notifications.toast.packageManager': '请通过你的 Linux 软件包管理器更新。',
  'shared.notifications.toast.releaseNotes': '发行说明',
  'shared.notifications.toast.readyToInstall': '{version} 已就绪，可以安装',
  'shared.notifications.toast.restartToInstall': '重启以安装',
  'shared.notifications.toast.updatedTo': '已更新到 {version}',
  'shared.notifications.toast.seeWhatsNew': '查看新功能',
  'shared.notifications.toast.downloadSaved': '已保存 {filename}',
  'shared.notifications.toast.showInFolder': '在文件夹中显示',
  'shared.notifications.toast.saveFailed': '无法保存 {filename}',

  // ── Security-floor entry banner ────────────────────────────────────
  'shared.notifications.securityBanner.messageWithVersion':
    '{availableVersion} 修复了一个影响你当前所用版本（{currentVersion}）的安全问题。请尽快更新。',
  'shared.notifications.securityBanner.messageNoVersion':
    '已发布针对你当前所用版本（{currentVersion}）的安全修复。请尽快更新。',
  'shared.notifications.securityBanner.update': '更新…',

  // ── Secrets-storage suggestion ─────────────────────────────────────
  'shared.notifications.secrets.title': '机密存储已锁定',
  'shared.notifications.secrets.description': '本次会话无法读取或保存 Vault 机密和 OAuth token。{remedy}',
  'shared.notifications.secrets.relaunch': '重新启动应用',
  'shared.notifications.secrets.remedy.darwin':
    'Open Headers 被拒绝访问系统钥匙串。请重新启动应用，并在提示时允许钥匙串访问。',
  'shared.notifications.secrets.remedy.linux':
    '没有可用的密钥环后端。请设置一个（GNOME Keyring 或 KWallet），然后重新启动应用。',
  'shared.notifications.secrets.remedy.other': 'Open Headers 无法访问系统凭据存储。请重新启动应用重试。',

  // ── A move to the Windows package, as the package's start found it ──
  'shared.notifications.packageArrived.title': '现在以 Windows 应用包运行',
  'shared.notifications.packageArrived.description': '请重新将应用固定到任务栏，并更新你粘贴过的任何 MCP 客户端命令。',
  'shared.notifications.packageDataLeft.title': '你的数据未随之迁移',
  'shared.notifications.packageDataLeft.description': '数据仍在 {path}。',
} as const satisfies Catalog;
