/**
 * Resolution-hint family — Simplified Chinese. Mirrors
 * `catalogs/en/shared-resolution-hints.ts` key for key; see that file
 * for the core-mirror rules. Raw by design inside keyed sentences:
 * `{{name}}` / `{{namespace.name}}` / `{{dynamic.uuid}}` /
 * `{{step.<stepId>.<captureName>}}` reference syntax, namespace ids
 * (env, vault, …), `requestDomains` / sha256 / punycode technical
 * vocabulary, Vault the surface name, the Live product prefix
 * (Live 变量 / Live 工作流). MINTS: 命名空间 = namespace; 环境 =
 * environment; 集合 = collection; 工作流 = workflow; 作用域 = scope;
 * 机密 = secret; 槽位 = slot; 裸主机名 = bare hostname; 清理 =
 * sanitization; 后备 = fallback.
 */

import type { Catalog } from '../../types';

export const sharedResolutionHints = {
  'shared.resolutionHint.empty': '引用为空。请使用 {{name}} 或 {{namespace.name}}。',
  'shared.resolutionHint.unknownNamespace':
    '未知的命名空间。有效的命名空间：env、vault、collection、workspace、file、live、step、dynamic、call、mock。',
  'shared.resolutionHint.unset.envActive': '在“环境”→ 活动环境中设置此变量（或在默认环境中设置，作为后备）。',
  'shared.resolutionHint.unset.envNoActive': '未选择活动环境。请在“环境”中选择一个，或设置默认环境。',
  'shared.resolutionHint.unset.vault': '在 Vault 中设置此机密。',
  'shared.resolutionHint.unset.collection': '在当前集合中设置此变量。',
  'shared.resolutionHint.unset.workspace': '在工作区变量中设置此变量。',
  'shared.resolutionHint.unset.file': '通过其 sha256 哈希引用此文件。',
  'shared.resolutionHint.unset.live': '没有同名的 Live 变量。请在“Live 变量”中创建一个，或等待其首次刷新填充数据。',
  'shared.resolutionHint.unset.step': '在此工作流运行中找不到该步骤 id 或捕获名称。请检查工作流步骤配置。',
  'shared.resolutionHint.unset.dynamic':
    '没有同名的内置生成器。请从建议列表中选择一个（{{dynamic.uuid}}、{{dynamic.timestamp}} 等）。',
  'shared.resolutionHint.unset.mock': '没有 Mock 使用这个键。Mock 的键在它的“设置”选项卡中。',
  'shared.resolutionHint.unset.generic': '在此作用域中未设置。',
  'shared.resolutionHint.stepOutOfContext': '步骤引用（{{step.<stepId>.<captureName>}}）只在 Live 工作流步骤内有效。',
  'shared.resolutionHint.callOutOfContext': '调用引用（{{call.<value>}}）只在 Mock 的响应内有效。',
  'shared.resolutionHint.mockOutOfContext': 'Mock 引用（{{mock.<key>}}）只在编写请求的地方有效。',
  'shared.resolutionHint.mockNotRunning': '这个 Mock 没有在运行。请启动它，然后重新发送。',
  'shared.resolutionHint.mockNoPlace': '这里无法运行 Mock：Mock 需要桌面应用。',
  'shared.resolutionHint.mockUnasked': '桌面应用没有应答，因此无法得知这个 Mock 是否在运行。请重试。',
  'shared.resolutionHint.mockUnreachable':
    '这个 Mock 在桌面应用上运行，在服务器上运行的请求无法访问它。请在这台计算机上运行请求。',
  'shared.resolutionHint.unresolved': '在 vault、环境、集合或工作区中都找不到。请在其中一个作用域中定义它。',
  'shared.resolutionHint.secretAuthorizationRequired':
    '存放此条目的机密管理器需要授权。请在管理器中解锁或批准访问后重试。',
  'shared.resolutionHint.secretNotFound': '机密管理器未在此引用处找到机密。请检查 Vault 条目中的引用字段。',
  'shared.resolutionHint.secretUnavailable': '此条目对应的机密管理器在此设备上不可用。请先安装或配置后重试。',
  'shared.resolutionHint.secretBrokerUnreachable': '此条目通过本机的桌面应用解析。请连接桌面应用后重试。',
  'shared.resolutionHint.invalidDomain.whitespace':
    '变量解析出的值被 Chrome 在此槽位拒绝——包含空白字符（请用逗号分隔主机名）。请使用以逗号分隔的裸主机名。',
  'shared.resolutionHint.invalidDomain.scheme':
    '变量解析出的值被 Chrome 在此槽位拒绝——包含 scheme——请去掉协议前缀。请使用以逗号分隔的裸主机名。',
  'shared.resolutionHint.invalidDomain.wildcard':
    '变量解析出的值被 Chrome 在此槽位拒绝——包含通配符——requestDomains 会自动匹配子域。请使用以逗号分隔的裸主机名。',
  'shared.resolutionHint.invalidDomain.port':
    '变量解析出的值被 Chrome 在此槽位拒绝——包含端口——requestDomains 只按主机名匹配。请使用以逗号分隔的裸主机名。',
  'shared.resolutionHint.invalidDomain.path':
    '变量解析出的值被 Chrome 在此槽位拒绝——包含路径——requestDomains 只按主机名匹配。请使用以逗号分隔的裸主机名。',
  'shared.resolutionHint.invalidDomain.uppercase':
    '变量解析出的值被 Chrome 在此槽位拒绝——包含大写字符——requestDomains 只接受小写 ASCII。请使用以逗号分隔的裸主机名。',
  'shared.resolutionHint.invalidDomain.nonAscii':
    '变量解析出的值被 Chrome 在此槽位拒绝——包含 Chrome 拒绝的字符（IDN 名称请使用 punycode）。请使用以逗号分隔的裸主机名。',
  'shared.resolutionHint.invalidDomain.empty':
    '变量解析出的值被 Chrome 在此槽位拒绝——清理后为空。请使用以逗号分隔的裸主机名。',
} as const satisfies Catalog;
