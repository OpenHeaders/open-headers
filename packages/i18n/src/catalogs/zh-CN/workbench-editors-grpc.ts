/**
 * Workbench editors — gRPC client + gRPC response examples —
 * Simplified Chinese. Mirrors `catalogs/en/workbench-editors-grpc.ts`
 * key for key. Raw by design: gRPC status-code names (OK, CANCELLED,
 * …) with their lead-ins rendered as 状态码 N NAME, rpc/service
 * identifiers ({rpc}), Protobuf / `.proto` / TLS / SSL / lowercase
 * `base64` vocabulary, `host:port` and `authorization: Bearer
 * <token>` wire syntax, `Metadata` / `Trailers` tab nouns kept as the
 * gRPC protocol terms, `Docs` / `Streaming` raw, and the {count} /
 * {ms} / {bytes} / {name} / {message} holes. Settings tab = 设置;
 * 时间线 = timeline; 帧 = frame; streaming modes reuse the
 * editors-spec mints（一元 / 流式）; 授权 / 标头-family tab nouns per
 * editors-websocket. MINTS: 调用 = invoke / the call; 服务定义 = the
 * Service definition tab; 封顶于 = capped at (byte cap).
 */

import { plural } from '../../runtime';
import type { Catalog } from '../../types';

export const workbenchEditorsGrpc = {
  // ── gRPC request editor ─────────────────────────────────────────────
  'workbench.editors.grpc.notFound': '未找到 gRPC 请求。',
  'workbench.editors.grpc.urlPlaceholder': '输入 URL',
  'workbench.editors.grpc.tls.disable': '停用 TLS',
  'workbench.editors.grpc.tls.enable': '启用 TLS',
  'workbench.editors.grpc.tls.secured': '此调用通过安全连接发送。',
  'workbench.editors.grpc.tls.plaintext': '此调用以明文发送，未受保护。',
  'workbench.editors.grpc.tls.settings': 'TLS 与信任设置',
  'workbench.editors.grpc.method.placeholder': '选择一个方法',
  'workbench.editors.grpc.method.noSpecPlaceholder': '关联一个 Protobuf 规范以挑选方法',
  'workbench.editors.grpc.method.unresolvedGroup': '不在已关联的规范中',
  'workbench.editors.grpc.method.unresolvedOption': '{rpc}（未解析）',
  'workbench.editors.grpc.method.linkGroup': '关联一个 Protobuf 规范',
  'workbench.editors.grpc.method.importProto': '导入 .proto 文件…',
  'workbench.editors.grpc.invoke.label': '调用',
  'workbench.editors.grpc.invoke.stop': '停止',
  'workbench.editors.grpc.invoke.needsMethod': '挑选一个能在已关联规范中解析的方法以调用',
  'workbench.editors.grpc.invoke.needsUrl': '输入目标主机以调用',
  'workbench.editors.grpc.invoke.failed': '调用失败——主机没有应答此次调用',
  'workbench.editors.grpc.response.title': '响应',
  'workbench.editors.grpc.response.empty.prompt': '调用一个方法以获取响应。',
  'workbench.editors.grpc.response.empty.invoking': '正在调用…',
  'workbench.editors.grpc.status.kicker': 'gRPC 状态',
  // Canonical gRPC status vocabulary — the official per-code
  // descriptions, so the pill popover reads exactly like the protocol
  // documentation.
  'workbench.editors.grpc.status.desc.unknownCode': '一个不在 gRPC 词汇表内的非标准状态码。',
  'workbench.editors.grpc.status.desc.OK': '状态码 0 OK 是成功调用 gRPC 方法的标准响应。',
  'workbench.editors.grpc.status.desc.CANCELLED': '状态码 1 CANCELLED 在操作被调用方取消时返回。',
  'workbench.editors.grpc.status.desc.UNKNOWN':
    '状态码 2 UNKNOWN 在操作因未知错误而无法完成时返回。例如，当从另一个地址空间收到的 Status 值属于本地址空间' +
    '不认识的错误空间时，可能返回此错误。未返回足够错误信息的 API 抛出的错误也可能被转换为此错误。',
  'workbench.editors.grpc.status.desc.INVALID_ARGUMENT':
    '状态码 3 INVALID_ARGUMENT 在客户端指定了无效参数时返回。它代表无论系统状态如何都成问题的参数（例如格式' +
    '错误的文件名）。',
  'workbench.editors.grpc.status.desc.DEADLINE_EXCEEDED':
    '状态码 4 DEADLINE_EXCEEDED 在截止时间先于操作完成到期时返回。对改变系统状态的操作，即使操作已成功完成也' +
    '可能返回此错误。例如，服务器的成功响应可能被延迟了太久。',
  'workbench.editors.grpc.status.desc.NOT_FOUND': '状态码 5 NOT_FOUND 在请求的实体（例如文件或目录）未找到时返回。',
  'workbench.editors.grpc.status.desc.ALREADY_EXISTS':
    '状态码 6 ALREADY_EXISTS 在你试图创建的实体（例如文件或目录）已存在时返回。',
  'workbench.editors.grpc.status.desc.PERMISSION_DENIED':
    '状态码 7 PERMISSION_DENIED 在调用方没有权限执行指定操作时返回。此错误码并不意味着请求有效、请求的实体存在' +
    '或满足其他前置条件。',
  'workbench.editors.grpc.status.desc.RESOURCE_EXHAUSTED':
    '状态码 8 RESOURCE_EXHAUSTED 在按用户的配额耗尽、或整个文件系统空间不足时返回。',
  'workbench.editors.grpc.status.desc.FAILED_PRECONDITION':
    '状态码 9 FAILED_PRECONDITION 在系统未处于执行该操作所需的状态、操作因此被拒绝时返回。例如，要删除的目录' +
    '非空、对非目录执行 rmdir 操作等。',
  'workbench.editors.grpc.status.desc.ABORTED':
    '状态码 10 ABORTED 在操作被中止时返回，通常因为并发问题，例如序列器检查失败或事务中止。',
  'workbench.editors.grpc.status.desc.OUT_OF_RANGE':
    '状态码 11 OUT_OF_RANGE 在操作试图越过有效范围时返回。例如，寻址或读取越过了文件末尾。',
  'workbench.editors.grpc.status.desc.UNIMPLEMENTED':
    '状态码 12 UNIMPLEMENTED 在操作未实现、或在此服务中不受支持 / 未启用时返回。',
  'workbench.editors.grpc.status.desc.INTERNAL':
    '状态码 13 INTERNAL 在出现内部错误时返回。这意味着底层系统所期待的某些不变量被破坏了。',
  'workbench.editors.grpc.status.desc.UNAVAILABLE': '状态码 14 UNAVAILABLE 在服务当前不可用时返回。',
  'workbench.editors.grpc.status.desc.DATA_LOSS': '状态码 15 DATA_LOSS 在出现不可恢复的数据丢失或损坏时返回。',
  'workbench.editors.grpc.status.desc.UNAUTHENTICATED':
    '状态码 16 UNAUTHENTICATED 在请求没有该操作的有效身份验证凭据时返回。',
  'workbench.editors.grpc.response.error.title': '调用失败',
  'workbench.editors.grpc.response.error.localGuidance': '调用从未得到应答。检查目标、TLS 模式，以及服务器是否可达。',
  'workbench.editors.grpc.response.error.statusGuidance': '检查消息后再次调用该方法。',
  'workbench.editors.grpc.response.tab.response': '响应',
  'workbench.editors.grpc.response.tab.metadata': 'Metadata',
  'workbench.editors.grpc.response.tab.metadataCount': 'Metadata（{count}）',
  'workbench.editors.grpc.response.tab.trailers': 'Trailers',
  'workbench.editors.grpc.response.tab.trailersCount': 'Trailers（{count}）',
  'workbench.editors.grpc.response.filterMetadata': '筛选 metadata',
  'workbench.editors.grpc.response.filterTrailers': '筛选 trailers',
  'workbench.editors.grpc.response.duration': '{ms} ms',
  'workbench.editors.grpc.response.noStatus': '没有 gRPC 状态',
  'workbench.editors.grpc.response.connectionLost': '连接丢失',
  'workbench.editors.grpc.response.includeDefaultValues': '包含默认值',
  'workbench.editors.grpc.response.noMessage': '应答未携带响应消息。',
  'workbench.editors.grpc.response.noMetadata': '没有 metadata',
  'workbench.editors.grpc.response.noTrailers': '没有 trailers',
  'workbench.editors.grpc.response.trailersOnly': '仅 trailers 的应答——状态随初始 metadata 到达，之后没有消息。',
  'workbench.editors.grpc.response.compressed': '响应帧被压缩——压缩未经协商，因此无法解码。',
  'workbench.editors.grpc.response.structuralNotice': '结构化解码（字段编号）——响应类型未能在已关联的规范中解析。',
  'workbench.editors.grpc.response.rawNotice': '消息未能解码；原始字节以 base64 显示。',
  'workbench.editors.grpc.response.extraFrames': '到达了 {count} 个消息帧——一元应答只携带一个；显示第一个。',
  'workbench.editors.grpc.response.incompleteTail': '响应在帧中途结束；显示完整的帧。',
  'workbench.editors.grpc.response.truncated': '响应封顶于 {bytes} 字节。',
  'workbench.editors.grpc.tab.docs': 'Docs',
  'workbench.editors.grpc.tab.message': '消息',
  'workbench.editors.grpc.tab.metadata': 'Metadata',
  'workbench.editors.grpc.tab.scripts': '脚本',
  'workbench.editors.grpc.tab.settings': '设置',
  'workbench.editors.grpc.messagePlaceholder': '以 JSON 编写请求消息',
  'workbench.editors.grpc.example.label': '使用示例消息',
  'workbench.editors.grpc.example.needsMethod': '先挑选一个能在已关联规范中解析的方法',
  'workbench.editors.grpc.metadata.keyPlaceholder': '键',
  'workbench.editors.grpc.metadata.valuePlaceholder': '值',
  'workbench.editors.grpc.spec.selectLabel': 'Protobuf 规范',
  'workbench.editors.grpc.spec.selectPlaceholder': '关联一个 Protobuf 规范…',
  'workbench.editors.grpc.spec.summary': '{services} 个服务 · {methods} 个方法',
  'workbench.editors.grpc.spec.parseFailure': '{path}：{message}',
  'workbench.editors.grpc.spec.issue': '{kind}：{reference}',
  'workbench.editors.grpc.spec.importReadFailed': '读取文件失败：{message}',
  'workbench.editors.grpc.spec.importFailed': '导入 .proto 文件失败',
  'workbench.editors.grpc.method.usingSpec': '使用 {name}',
  'workbench.editors.grpc.method.refreshSpec': '按规范当前的文件重建',
  // ── Service definition tab — the definition's source, server reflection ──
  'workbench.editors.grpc.tab.definition': '服务定义',
  'workbench.editors.grpc.method.usingReflection': '使用服务器反射',
  'workbench.editors.grpc.method.refreshReflection': '再次询问服务器',
  'workbench.editors.grpc.method.reflecting': '正在向服务器询问其方法…',
  'workbench.editors.grpc.method.reflectRetry': '重试',
  'workbench.editors.grpc.method.unresolvedGroupReflected': '不在服务器的定义中',
  'workbench.editors.grpc.invoke.asksFirst': '调用——先向服务器询问其定义',
  'workbench.editors.grpc.invoke.picksFirst': '调用——请先选择一个方法',
  'workbench.editors.grpc.example.needsMethodReflected': '先挑选一个服务器定义中声明的方法',
  'workbench.editors.grpc.definition.sourceLabel': '定义来源',
  'workbench.editors.grpc.definition.source.reflection': '服务器反射',
  'workbench.editors.grpc.definition.source.spec': '已关联的 Protobuf 规范',
  'workbench.editors.grpc.definition.notReflected': '尚未反射——服务将通过此请求的认证、元数据和设置从服务器加载。',
  'workbench.editors.grpc.definition.reflectedAt': '反射于 {when}',
  'workbench.editors.grpc.definition.reflectedAtFrom': '反射于 {when}，来自 {address}',
  'workbench.editors.grpc.definition.reflect': '使用服务器反射',
  'workbench.editors.grpc.definition.needsUrl': '请先输入服务器地址。',
  'workbench.editors.grpc.definition.failed': '反射失败：{message}',
  'workbench.editors.grpc.definition.failure.unavailable': '服务器不提供反射。',
  'workbench.editors.grpc.definition.failure.refused': '服务器拒绝了反射：{message}（状态 {code}）。',
  'workbench.editors.grpc.definition.failure.refusedNoMessage': '服务器拒绝了反射（状态 {code}）。',
  'workbench.editors.grpc.definition.failure.refusedNoStatus': '服务器未给出状态就结束了反射。',
  'workbench.editors.grpc.definition.failure.unreadable': '无法读取服务器的回答：{message}',
  'workbench.editors.grpc.definition.failure.unreadableFile': '无法读取服务器的文件 {file}：{message}',
  'workbench.editors.grpc.definition.failure.incomplete': '服务器在回答完所有请求之前就结束了。',
  'workbench.editors.grpc.definition.failure.tooLarge': '服务器的定义超过 {size}。',
  'workbench.editors.grpc.definition.failure.stopped': '反射已停止。',
  'workbench.editors.grpc.definition.services': ({ count }, locale) =>
    plural(locale, Number(count), { other: '{count} 个服务' }),
  'workbench.editors.grpc.definition.methods': ({ count }, locale) =>
    plural(locale, Number(count), { other: '{count} 个方法' }),
  'workbench.editors.grpc.definition.refusedName': '{name}：{message}（状态 {code}）',
  'workbench.editors.grpc.definition.noSpecLinked': '未关联 Protobuf 规范。',
  'workbench.editors.grpc.definition.hint':
    '定义用于方法列表、示例消息以及调用的写入与读取方式——可通过此请求的认证和设置从服务器反射获得、来自已关联的 Protobuf 规范，或来自导入的 .proto 文件。',
  'workbench.editors.grpc.definition.fault.imports': '部分 import 指令无法解析。',
  'workbench.editors.grpc.definition.fault.importDetail': '未解析的 import：{path}',
  'workbench.editors.grpc.definition.fault.unreadable': '规范的文本无法读取。',
  'workbench.editors.grpc.definition.fault.names': '规范中的部分名称无法解析。',
  'workbench.editors.grpc.definition.fault.reflection': '服务器未返回其定义。',
  'workbench.editors.grpc.definition.fault.refused': '服务器保留了部分名称未返回。',
  'workbench.editors.grpc.method.useSpecLead': '使用 Protobuf 规范加载服务和方法。',
  'workbench.editors.grpc.method.moreSpecs': '查看更多规范',
  'workbench.editors.grpc.method.faultDetails': '查看错误详情',
  'workbench.editors.grpc.method.importProtoLine': '从您的计算机选择一个 .proto 文件。',
  'workbench.editors.grpc.method.useReflectionLine': '通过服务器反射加载方法。',
  'workbench.editors.grpc.settings.exampleCaption': '示例调用',
  'workbench.editors.grpc.settings.group.connection': '连接',
  'workbench.editors.grpc.settings.group.tls': 'TLS 与信任',
  'workbench.editors.grpc.settings.group.messages': '消息',
  'workbench.editors.grpc.settings.groupInfo.connection':
    '调用如何到达服务器：通道的去向、调用所寻址的名称、整个调用的时间上限，以及在调用中途发现连接已死的保活。',
  'workbench.editors.grpc.settings.groupInfo.tls':
    'TLS 通道如何建立信任：是否根据系统根证书验证服务器证书、此设备出示的客户端证书、握手时的 TLS 版本范围和密码套件列表，以及提供的 SNI 名称。',
  'workbench.editors.grpc.settings.groupInfo.messages':
    '工作台如何处理无法解析的消息——这是与「API 请求」设置共享的应用级姿态，不是按请求的字段。',
  'workbench.editors.grpc.settings.unixSocketLabel': 'Unix 套接字',
  'workbench.editors.grpc.settings.unixSocketHelp':
    '连接到此本地套接字——绝对 Unix 套接字路径，或形如 \\\\.\\pipe\\name 的 Windows 命名管道——而不是打开 TCP 连接。目标仍决定 :authority 头、TLS 服务器名和证书验证；只有连接的去向发生变化。留空则使用普通 TCP 连接。',
  'workbench.editors.grpc.settings.unixSocketPlaceholder': 'TCP 连接（默认）',
  'workbench.editors.grpc.settings.timeoutLabel': '调用超时',
  'workbench.editors.grpc.settings.timeoutHelp':
    '整个调用的墙钟时间上限——作为 gRPC 截止时间发送以便服务器强制执行，并在本地强制执行。留空则不设截止时间。',
  'workbench.editors.grpc.settings.timeoutPlaceholder': '不限制（默认）',
  'workbench.editors.grpc.settings.authorityLabel': 'Authority',
  'workbench.editors.grpc.settings.authorityHelp':
    '调用在线路上所寻址的 :authority——服务器据以路由的名称——而连接仍然发往目标。适用于按 authority 路由的网关，或按 IP 访问但期望自己名称的服务器。TLS 服务器名和证书验证保持目标主机不变；SNI 服务器名设置才改变那一项。留空则发送目标本身。',
  'workbench.editors.grpc.settings.authorityPlaceholder': '目标（默认）',
  'workbench.editors.grpc.settings.keepaliveIntervalLabel': '保活 ping',
  'workbench.editors.grpc.settings.keepaliveIntervalHelp':
    '调用打开期间按此节奏发送 HTTP/2 PING，让安静的服务器流或缓慢的一元调用及时发现连接已死，而不是等待截止时间。每个连接只服务一次调用，调用之间没有需要保活的东西。服务器会拒绝比其下限更频繁的 ping——默认为无数据流动时 5 分钟——并以 too_many_pings 关闭连接；调用随后会指明原因。留空则不发送 ping。',
  'workbench.editors.grpc.settings.keepaliveIntervalPlaceholder': '不发送 ping（默认）',
  'workbench.editors.grpc.settings.keepaliveTimeoutLabel': '保活超时',
  'workbench.editors.grpc.settings.keepaliveTimeoutHelp':
    '等待 ping 确认多久后即判定连接已死并结束调用并指明原因。留空则使用默认的 20 秒。',
  'workbench.editors.grpc.settings.keepaliveTimeoutPlaceholder': '20 秒（默认）',
  'workbench.editors.grpc.settings.sendInvalidMessageLabel': '发送无效消息',
  'workbench.editors.grpc.settings.sendInvalidMessageHelp':
    '消息不是有效 JSON 时，仍以空消息发起调用并让服务器应答——通常是 INVALID_ARGUMENT。默认关闭：调用在上线路之前失败，并给出确切的解析错误。适用于所有 gRPC 请求。',
  'workbench.editors.grpc.tab.auth': '授权',
  'workbench.editors.grpc.auth.inheritUnsupported': '{type}——来自 {source}——无法应用于 gRPC 调用。',
  'workbench.editors.grpc.auth.helpOwn':
    '每次调用生成一次，作为 authorization（或密钥自身名称的）metadata 随调用发送——查询位置绝不会随 gRPC 调用发送。同名的显式 metadata 行优先。',
  'workbench.editors.grpc.auth.ownUnsupported': '{type}无法应用于 gRPC 调用。',
  'workbench.editors.grpc.auth.help':
    '作为 authorization: Bearer <token> metadata 随调用发送。显式的 authorization metadata 行优先。',
  // ── gRPC streaming pane + message timeline ──────────────────────────
  'workbench.editors.grpc.stream.streamingBadge': 'Streaming',
  'workbench.editors.grpc.stream.stoppedBadge': '已停止',
  'workbench.editors.grpc.stream.tab.timeline': '时间线',
  'workbench.editors.grpc.stream.trailersPending': 'Trailers 在调用完成时到达。',
  'workbench.editors.grpc.stream.sendMessage': '发送消息',
  'workbench.editors.grpc.stream.endStreaming': '结束流式传输',
  'workbench.editors.grpc.stream.controlsIdle': '先调用以打开流',
  'workbench.editors.grpc.stream.sendFailed': '消息未发送',
  'workbench.editors.grpc.timeline.requestSent': '请求已发送',
  'workbench.editors.grpc.timeline.noMetadataSent': '未发送元数据。',
  'workbench.editors.grpc.timeline.receivedMetadata': '已接收{metadata}。',
  'workbench.editors.grpc.timeline.receivedMetadataLink': '元数据',
  'workbench.editors.grpc.timeline.noMetadataReceived': '未接收元数据。',
  'workbench.editors.grpc.timeline.responseReceived': '响应已接收',
  'workbench.editors.grpc.timeline.completed': '调用已完成',
  'workbench.editors.grpc.timeline.stopped': '调用已停止',
  'workbench.editors.grpc.timeline.failed': '调用失败',
  'workbench.editors.grpc.timeline.lost': '连接丢失',
  'workbench.editors.grpc.timeline.noMatches': '没有匹配的消息。',
  'workbench.editors.grpc.timeline.searchMessages': '搜索消息',
  'workbench.editors.grpc.timeline.filterAll': '全部',
  'workbench.editors.grpc.timeline.filterSent': '已发送',
  'workbench.editors.grpc.timeline.filterReceived': '已接收',
  'workbench.editors.grpc.timeline.filterLifecycle': '仅生命周期',
  'workbench.editors.grpc.timeline.messageCount': ({ count }, locale) =>
    plural(locale, Number(count), { other: '{count} 条消息' }),
  'workbench.editors.grpc.timeline.sortOrder': '排序',
  'workbench.editors.grpc.timeline.newestFirst': '最新在前',
  'workbench.editors.grpc.timeline.oldestFirst': '最早在前',
  'workbench.editors.grpc.timeline.showTypes': '显示消息类型',
  'workbench.editors.grpc.timeline.groupByType': '按消息类型分组',
  'workbench.editors.grpc.timeline.groupByDirection': '按方向分组',
  'workbench.editors.grpc.timeline.rowsPerGroup': '每组行数',
  'workbench.editors.grpc.timeline.noLimit': '无限制',
  'workbench.editors.grpc.timeline.clearMessages': '清除消息（仅显示层）',
  'workbench.editors.grpc.timeline.filterAllMessages': '所有消息',
  'workbench.editors.grpc.timeline.directionFilter': '消息方向',
  'workbench.editors.grpc.timeline.clear': '清除',
  'workbench.editors.grpc.timeline.sortBy': '排序方式',
  'workbench.editors.grpc.timeline.view': '视图',
  'workbench.editors.grpc.timeline.viewTooltip': '显示选项',
  'workbench.editors.grpc.timeline.viewGroup': '分组',
  'workbench.editors.grpc.timeline.viewShow': '显示',
  'workbench.editors.grpc.timeline.messageCountFiltered': '{total} 条消息中的 {shown} 条',
  'workbench.editors.grpc.timeline.trustCertificate': '信任证书',
  'workbench.editors.grpc.timeline.newMessages': '新消息',
  'workbench.editors.grpc.timeline.sentAria': '已发送的消息',
  'workbench.editors.grpc.timeline.receivedAria': '已接收的消息',
  'workbench.editors.grpc.timeline.copyMessage': '复制消息',
  'workbench.editors.grpc.timeline.info.label': '消息详情',
  'workbench.editors.grpc.timeline.info.size': '大小',
  'workbench.editors.grpc.timeline.script': '{hook} — {levels}',
  'workbench.editors.grpc.timeline.scriptFailed': '{hook} 失败 — {error}',
  'workbench.editors.grpc.response.tab.scripts': '脚本',
  'workbench.editors.grpc.scripts.empty': '本次调用中没有脚本运行。',
  'workbench.editors.grpc.scripts.console': '控制台',
  'workbench.editors.grpc.scripts.tests': '测试',
  'workbench.editors.grpc.scripts.consoleEmpty': '没有日志输出。',
  'workbench.editors.grpc.scripts.testsEmpty': '未注册任何断言。',
  'workbench.editors.grpc.scripts.attempt': '第 {attempt} 次尝试',
  'workbench.editors.grpc.scripts.atMessage': '消息 {index}',
  'workbench.editors.grpc.scripts.tag': '脚本 · {count}',
  'workbench.editors.grpc.scripts.tagTitle': '调用脚本',
  'workbench.editors.grpc.scripts.tagSummary': '本次调用中运行的钩子，以及参与的各层级。',
  'workbench.editors.grpc.scripts.tagSummaryFailed': '有钩子失败 — 其最近一次错误列在其下方。',
  'workbench.editors.grpc.scripts.runs': '{count} 次运行',
  'workbench.editors.grpc.scripts.runsOne': '1 次运行',
  'workbench.editors.grpc.scripts.failed': '{count} 次失败',
  'workbench.editors.grpc.scripts.dropped': '{count} 条被丢弃',
  'workbench.editors.grpc.scripts.marksCapped':
    '逐消息详情在 {count} 次运行后停止记录；钩子仍在继续运行，完整计数将在调用结束时给出。',
  'workbench.editors.grpc.toast.deletedOtherTab': 'gRPC 请求已从另一个标签页中被删除',
  'workbench.editors.grpc.toast.updateFailed': '更新 gRPC 请求失败',
  'workbench.editors.grpc.toast.updateFailedDetail': '更新 gRPC 请求失败：{message}',
  'workbench.editors.grpc.response.saveResponse': '保存响应',
  'workbench.editors.grpc.toast.savedExample': '已保存示例“{name}”',
  'workbench.editors.grpc.toast.saveExampleFailed': '保存示例失败',
  'workbench.editors.grpc.toast.saveExampleFailedDetail': '保存示例失败：{message}',
  'workbench.editors.grpcExample.loading': '正在加载示例…',
  'workbench.editors.grpcExample.notFound': '未找到示例。',
  'workbench.editors.grpcExample.toast.deletedOtherTab': '示例已从另一个标签页中被删除',
  'workbench.editors.grpcExample.toast.saveFailed': '保存示例失败',
  'workbench.editors.grpcExample.toast.saveFailedDetail': '保存示例失败：{message}',
  'workbench.editors.grpcExample.openInRequest': '在请求中打开',
  'workbench.editors.grpcExample.openInRequestTooltip':
    '把此示例捕获的调用复制到父 gRPC 请求的编辑器中，作为未保存的编辑',
  'workbench.editors.grpcExample.noMethod': '未记录方法',
  'workbench.editors.grpcExample.capturedTooltip': '捕获于 {date}',
  'workbench.editors.grpcExample.result.title': '捕获的响应',
} as const satisfies Catalog;
