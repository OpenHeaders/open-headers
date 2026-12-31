/**
 * Workbench settings — custom pane components — Japanese. Extends
 * the ja register contract (`ja/shared.ts`). Mirrors
 * `catalogs/en/workbench-settings-panes.ts` key for key. Raw by
 * design: バックエンド keeps the back-end mint, デーモン = daemon, vault
 * / workflow-seed `seed` / `Org` as dev loanwords, networking
 * vocabulary (loopback, LAN, WAN, TLS, `ws://` / `wss://`), IANA port
 * constants (1024 / 49152 / 65535), IP literals, `MCP` / `SSO` /
 * `CLI` / `oh` / streamable HTTP, snippet filenames
 * (claude_desktop_config.json), the `oh-license.…` key prefix, git
 * command vocabulary (`git remote add`, `--no-verify`, HEAD), and the
 * {chord} / {token} / {url} holes. Settings paths quote the ja shell
 * mints（バックアップと同期 › 同期）; シート / ティア / 無料ティア /
 * 取り消し = revoke; 発行 = mint (a token) reuses the chrome mint;
 * プリセット and ショートカット reuse workbench-settings-defs-keyboard;
 * ペアリング = pair carries the shared mint（ペアリングコード = pairing
 * code）. MINTS: ローテーション = rotate (a token); スタッシュ = git
 * stash; 信頼ストア = trust store; 認証局 = certificate authority (CA
 * raw in chip contexts); 救援ブランチ = rescue branch; 特権ヘルパー =
 * privileged helper; ルートプレビュー = route preview.
 */

import { formatMessage, plural } from '../../runtime';
import type { Catalog } from '../../types';

export const workbenchSettingsPanes = {
  // ── Backend pane body ──────────────────────────────────────────────
  'workbench.settings.backendPane.learnMore': '詳細',
  'workbench.settings.backendPane.rowMenuAria': '{label} の操作',
  'workbench.settings.backendPane.tierZero.title.extension': 'このブラウザー',
  'workbench.settings.backendPane.tierZero.title.desktop': 'このコンピューター',
  'workbench.settings.backendPane.tierZero.title.web': 'このサーバー',
  'workbench.settings.backendPane.tierZero.copy.extension':
    'ワークスペースはここにあります。バックアップと同期は下の場所を通じてのみ行われます。',
  'workbench.settings.backendPane.tierZero.copy.desktop':
    'ワークスペースはこのコンピューターのデスクトップアプリにあります。バックアップと同期は下の場所を通じてのみ行われます。',
  'workbench.settings.backendPane.tierZero.copy.web':
    'ワークスペースはこのサーバーにあります。ここにサインインするすべてのブラウザーとデバイスが同じコピーで作業します。',
  'workbench.settings.backendPane.tierZero.alwaysOn': '常にオン',
  'workbench.settings.backendPane.tierZero.administer': '管理…',

  // ── Backend pane: connections list ─────────────────────────────────
  'workbench.settings.backendPane.connections.title': '同期先',
  'workbench.settings.backendPane.connections.connectDesktop': 'デスクトップアプリを接続',
  'workbench.settings.backendPane.connections.signInServer': 'サーバーにサインイン…',
  'workbench.settings.backendPane.connections.emptyDesktopLine':
    'このコンピューターのブラウザー間で同期：デスクトップアプリを接続します。',
  'workbench.settings.backendPane.connections.emptyServerLine':
    'デバイス間やチームと同期：OpenHeaders Server にサインインします。',
  'workbench.settings.backendPane.connections.menu.connect': '接続',
  'workbench.settings.backendPane.connections.menu.disconnect': '切断',
  'workbench.settings.backendPane.connections.menu.rename': '名前を変更',
  'workbench.settings.backendPane.connections.menu.changeAddress': 'アドレスを変更…',
  'workbench.settings.backendPane.connections.menu.remove': '削除…',
  'workbench.settings.backendPane.connections.rename.label': '接続名',
  'workbench.settings.backendPane.connections.place.desktopApp': 'このコンピューターのデスクトップアプリ',
  'workbench.settings.backendPane.placement.section': '新しいワークスペース',
  'workbench.settings.backendPane.placement.label': '置き先',
  'workbench.settings.backendPane.placement.description':
    'いつでも変更できます。既存のワークスペースはそのままの場所に残ります。',
  'workbench.settings.backendPane.connections.writeFailed': '接続を保存できませんでした',
  'workbench.settings.backendPane.connections.status.connected': '接続済み',
  'workbench.settings.backendPane.connections.status.connecting': '接続中…',
  'workbench.settings.backendPane.connections.status.authRequired': '再ペアリングが必要',
  'workbench.settings.backendPane.connections.status.error': '接続断',
  'workbench.settings.backendPane.connections.status.off': 'オフ',
  'workbench.settings.backendPane.connections.autoConnect': '自動接続',
  'workbench.settings.backendPane.connections.orgConflict':
    'Org「{org}」は既に {provider} が提供しています。参加しません',
  'workbench.settings.backendPane.connections.removedBackend': '削除された接続',
  'workbench.settings.backendPane.connections.identityChanged.pending':
    'このアドレスでは別のサーバーが応答しています。現在は「{next}」、以前は「{previous}」でした。承認するまで参加しません。',
  'workbench.settings.backendPane.connections.identityChanged.accept': '新しい識別情報を承認',
  'workbench.settings.backendPane.connections.identityChanged.replaced':
    '{place} は以前とは別のインストールです。以前のワークスペースはローカルコピーとして保持されます。',
  'workbench.settings.backendPane.connections.identityChanged.dismiss': '閉じる',

  // ── Backend pane: the row in progress ──────────────────────────────
  'workbench.settings.backendPane.signInRow.address.label': 'サーバーのアドレス',
  'workbench.settings.backendPane.signInRow.address.placeholder': 'サーバーのアドレス — oh.example.com',
  'workbench.settings.backendPane.signInRow.signIn': 'サインイン',
  'workbench.settings.backendPane.signInRow.tryAgain': '再試行',
  'workbench.settings.backendPane.signInRow.connectAgain': 'もう一度接続',
  'workbench.settings.backendPane.signInRow.pair': 'ペアリング',
  'workbench.settings.backendPane.signInRow.openPlace': '{place} を開く',
  'workbench.settings.backendPane.signInRow.check.hint':
    '管理者から伝えられたアドレス：名前、名前:ポート、またはサーバーのページへのリンク。',
  'workbench.settings.backendPane.signInRow.check.invalid.title': 'アドレスとして読み取れません。',
  'workbench.settings.backendPane.signInRow.check.invalid.detail':
    '名前、名前:ポート、またはサーバーのページへのリンクを入力してください。',
  'workbench.settings.backendPane.signInRow.check.looking': '{host} でサーバーを探しています…',
  'workbench.settings.backendPane.signInRow.check.lookingQueued': '応答があり次第、サインインが開きます。',
  'workbench.settings.backendPane.signInRow.check.server': 'OpenHeaders Server',
  'workbench.settings.backendPane.signInRow.check.method.password':
    'サーバーのページで、ご自身のアカウントを使ってサインインします。',
  'workbench.settings.backendPane.signInRow.check.method.sso':
    'サーバーのページで、{provider} を使ってサインインします。',
  'workbench.settings.backendPane.signInRow.check.method.code':
    '管理者からのペアリングコードまたは token を受け付けます。',
  'workbench.settings.backendPane.signInRow.check.insecure':
    '暗号化されていません。サインインとデータは平文のままネットワークを通ります。',
  'workbench.settings.backendPane.signInRow.check.connected.title': '接続済みです — {place}。',
  'workbench.settings.backendPane.signInRow.check.connected.detail.extension':
    'このブラウザーはすでにそのサーバーと同期しています。',
  'workbench.settings.backendPane.signInRow.check.connected.detail.desktop':
    'このコンピューターはすでにそのサーバーと同期しています。',
  'workbench.settings.backendPane.signInRow.check.showInList': '一覧で表示',
  'workbench.settings.backendPane.signInRow.check.desktopApp.title':
    'これはこのコンピューターのデスクトップアプリです。',
  'workbench.settings.backendPane.signInRow.check.desktopApp.listed': 'すでに一覧にあります。',
  'workbench.settings.backendPane.signInRow.check.desktopApp.offer': 'サインインなしで、ワンクリックで接続できます。',
  'workbench.settings.backendPane.signInRow.check.other.title':
    '{host} は応答していますが、OpenHeaders Server ではありません。',
  'workbench.settings.backendPane.signInRow.check.other.detail': 'サーバー自身のページのアドレスを使ってください。',
  'workbench.settings.backendPane.signInRow.check.unclaimed.title': 'このサーバーにはまだ管理者がいません。',
  'workbench.settings.backendPane.signInRow.check.unclaimed.detail':
    'サーバーのページで作成してください。戻ってきたときにもう一度確認します。',
  'workbench.settings.backendPane.signInRow.check.refused.title':
    '{host} は応答していますが、この名前を受け付けません。',
  'workbench.settings.backendPane.signInRow.check.refused.detail':
    '管理者がサーバーの許可ホストにこの名前を追加します。IP アドレスならそのまま使えます。',
  'workbench.settings.backendPane.signInRow.waiting.window': 'ブラウザーでの操作を待っています…',
  'workbench.settings.backendPane.signInRow.waiting.code': 'ブラウザーでコードを承認してください…',
  'workbench.settings.backendPane.signInRow.waiting.openAgain': 'ページをもう一度開く',
  'workbench.settings.backendPane.signInRow.waiting.codeLabel': 'サインインコード',
  'workbench.settings.backendPane.signInRow.waiting.linkHint': 'ブラウザーが開きませんか？',
  'workbench.settings.backendPane.signInRow.syncing': 'ワークスペースを同期しています…',
  'workbench.settings.backendPane.signInRow.syncingAs':
    '{person} としてサインインしました。ワークスペースを同期しています…',
  'workbench.settings.backendPane.signInRow.credential.offer': 'ペアリングコードまたは token をお持ちですか？',
  'workbench.settings.backendPane.signInRow.credential.codeLabel': 'ペアリングコード',
  'workbench.settings.backendPane.signInRow.credential.tokenLabel': 'token',
  'workbench.settings.backendPane.signInRow.credential.tokenPlaceholder': 'token を貼り付け',
  'workbench.settings.backendPane.signInRow.credential.useToken': '代わりに token を使う',
  'workbench.settings.backendPane.signInRow.credential.useCode': '代わりにペアリングコードを使う',
  'workbench.settings.backendPane.signInRow.credential.usePage': '代わりにサーバーのページでサインイン',
  'workbench.settings.backendPane.signInRow.credential.codeRefused': 'そのコードは受け付けられませんでした。',
  'workbench.settings.backendPane.signInRow.credential.tokenRefused': 'その token は受け付けられませんでした。',
  'workbench.settings.backendPane.signInRow.credential.refusedDetail': '新しいものを入手して、もう一度お試しください。',
  'workbench.settings.backendPane.signInRow.landed.synced': ({ count }, locale) =>
    plural(locale, Number(count), { other: '{count} 個のワークスペースを同期しました。' }),
  'workbench.settings.backendPane.signInRow.landed.open': '{name} を開いています。',
  'workbench.settings.backendPane.signInRow.landed.none.title': '共有されているワークスペースはまだありません。',
  'workbench.settings.backendPane.signInRow.landed.none.detail': '管理者がアクセス権を付与します。',
  'workbench.settings.backendPane.signInRow.landed.signedInAs': '{person} としてサインインしました。',
  'workbench.settings.backendPane.signInRow.landed.signedInAgainAs': '{person} としてもう一度サインインしました。',
  'workbench.settings.backendPane.signInRow.landed.notYou': 'ご本人ではありませんか？',
  'workbench.settings.backendPane.signInRow.landed.dismiss': '閉じる',
  'workbench.settings.backendPane.signInRow.check.silent.title': '{host} からは何も応答がありませんでした。',
  'workbench.settings.backendPane.signInRow.check.silent.detail':
    'アドレスと、このデバイスがサーバーのネットワークまたは VPN 上にあることを確認してください。',
  'workbench.settings.backendPane.signInRow.check.throttled.title':
    '{host} は現在このデバイスからの要求を拒否しています。',
  'workbench.settings.backendPane.signInRow.check.throttled.detail': 'しばらくしてからもう一度お試しください。',
  'workbench.settings.backendPane.signInRow.ending.declined': 'サーバーのページでサインインが拒否されました。',
  'workbench.settings.backendPane.signInRow.ending.closed': 'ブラウザーでサインインが完了しませんでした。',
  'workbench.settings.backendPane.signInRow.ending.expired': 'サインイン要求は承認される前に期限切れになりました。',
  'workbench.settings.backendPane.signInRow.ending.lost': 'サーバーはこのサインイン要求を保持していません。',
  'workbench.settings.backendPane.signInRow.ending.tooManyPending.title': '{host} では待機中のサインインが多すぎます。',
  'workbench.settings.backendPane.signInRow.ending.tooManyPending.detail': '数分後にもう一度お試しください。',
  'workbench.settings.backendPane.signInRow.ending.forbidden':
    '{host} はこのデバイスからのサインイン要求を拒否しました。',
  'workbench.settings.backendPane.signInRow.ending.error': 'サインインを開始できませんでした。',
  'workbench.settings.backendPane.signInRow.ending.blocked.title':
    'サインインしましたが、ライブ接続がブロックされています。',
  'workbench.settings.backendPane.signInRow.ending.blocked.detail':
    'サーバーの手前にあるプロキシが WebSocket 接続を通す必要があります。',
  'workbench.settings.backendPane.signInRow.ending.credentialRefused':
    'サーバーはこのサインインを受け付けませんでした。',
  'workbench.settings.backendPane.signInRow.ending.serverNewer.title.extension':
    'このサーバーはこの拡張機能より新しいバージョンです。',
  'workbench.settings.backendPane.signInRow.ending.serverNewer.title.desktop':
    'このサーバーはこのアプリより新しいバージョンです。',
  'workbench.settings.backendPane.signInRow.ending.serverNewer.detail.extension':
    '拡張機能を更新してからサインインしてください。',
  'workbench.settings.backendPane.signInRow.ending.serverNewer.detail.desktop':
    'アプリを更新してからサインインしてください。',
  'workbench.settings.backendPane.signInRow.ending.serverOlder.title.extension':
    'このサーバーはこの拡張機能より古いバージョンです。',
  'workbench.settings.backendPane.signInRow.ending.serverOlder.title.desktop':
    'このサーバーはこのアプリより古いバージョンです。',
  'workbench.settings.backendPane.signInRow.ending.serverOlder.detail':
    '管理者がサーバーを更新してから、サインインしてください。',
  'workbench.settings.backendPane.signInRow.desktop.pairing': 'ペアリングしています…',
  'workbench.settings.backendPane.signInRow.desktop.notPaired': '未ペアリング',
  'workbench.settings.backendPane.signInRow.desktop.unanswered.title':
    'デスクトップアプリが応答しなかったか、このブラウザーを検証できませんでした。',
  'workbench.settings.backendPane.signInRow.desktop.unanswered.detail':
    'このコンピューターで開いてから、もう一度お試しください。',
  'workbench.settings.backendPane.signInRow.desktop.verifiedOnly':
    '「検証済みのペアリングを必須にする」がオンのため、ここではペアリングコードを使えません。',
  'workbench.settings.backendPane.signInRow.desktop.useCode': '代わりにコードでペアリング',
  'workbench.settings.backendPane.signInRow.desktop.useHandOff': '代わりに自動ペアリングを試す',
  'workbench.settings.backendPane.signInRow.desktop.codeLabel':
    'ペアリングコード（デスクトップアプリ：バックアップと同期 › あなたのデバイス › デバイスをペアリング）',
  'workbench.settings.backendPane.signInRow.desktop.toast.connected': 'デスクトップアプリに接続しました。',
  'workbench.settings.backendPane.signInRow.repair.signInNeeded': 'サインインが必要',
  'workbench.settings.backendPane.signInRow.repair.pairingNeeded': 'ペアリングが必要',
  'workbench.settings.backendPane.signInRow.repair.signInAgain': 'もう一度サインイン',
  'workbench.settings.backendPane.signInRow.repair.pairAgain': 'もう一度ペアリング',
  'workbench.settings.backendPane.signInRow.repair.checking': '確認中…',
  'workbench.settings.backendPane.signInRow.change.placeholder': '新しいアドレス',
  'workbench.settings.backendPane.signInRow.change.staysConnected':
    '保存するまで、{place} は現在のアドレスで接続されたままです。',
  'workbench.settings.backendPane.signInRow.change.answers': '{place} はこのアドレスで応答しています。',
  'workbench.settings.backendPane.signInRow.change.current': 'これは現在のアドレスです。',
  'workbench.settings.backendPane.signInRow.change.different.title': 'このアドレスでは別のサーバーが応答しています。',
  'workbench.settings.backendPane.signInRow.change.different.detail':
    'そのサーバーには別の接続としてサインインしてください。',
  'workbench.settings.backendPane.signInRow.change.blocked': 'このアドレスではライブ接続がブロックされています。',
  'workbench.settings.backendPane.signInRow.change.saved': '新しいアドレスで接続しました。',
  'workbench.settings.backendPane.signInRow.toast.connected': ({ place, count }, locale) =>
    plural(locale, Number(count), {
      other: `${String(place)} に接続しました。{count} 個のワークスペースを同期しました。`,
    }),
  'workbench.settings.backendPane.signInRow.toast.connectedNone':
    '{place} に接続しました。共有されているワークスペースはまだありません。',
  'workbench.settings.backendPane.signInRow.toast.signedInAgain': '{place} にもう一度サインインしました。',

  // ── Backend pane: probe-gated enable ───────────────────────────────
  'workbench.settings.backendPane.enable.orgNotJoined':
    '{label} は接続しましたが、その Org には参加していません。接続の行を確認してください。',

  // ── Backend pane: remove flow ──────────────────────────────────────
  'workbench.settings.backendPane.remove.confirmTitle': '{label} を削除しますか？',
  'workbench.settings.backendPane.remove.confirmBody':
    'そのアドレスとペアリングは忘れられます。そこからはまだ何も同期されていません。',
  'workbench.settings.backendPane.remove.aria': '{label} を削除',
  'workbench.settings.backendPane.remove.removed': '{label} を削除しました。',
  'workbench.settings.backendPane.remove.workspaceCount': ({ count }, locale) =>
    plural(locale, Number(count), { other: '{count} 個のワークスペース' }),
  'workbench.settings.backendPane.remove.body.prefix': 'この接続は',
  'workbench.settings.backendPane.remove.body.suffix':
    'を提供し、{workspaces}がこのデバイスに同期されています。接続側のデータには決して触れません。ローカルのコピーをどうするかを選んでください。',
  'workbench.settings.backendPane.remove.outcomeAria': '削除の結果',
  'workbench.settings.backendPane.remove.recommendedBadge': '推奨',
  'workbench.settings.backendPane.remove.keep.title': 'ローカルのコピーを保持',
  'workbench.settings.backendPane.remove.keep.description':
    '{orgs} の同期が止まります。{workspaces}はオフラインのローカルデータとしてこのデバイスに残ります。',
  'workbench.settings.backendPane.remove.discard.title': 'ローカルのコピーを破棄',
  'workbench.settings.backendPane.remove.discard.description':
    '各ワークスペースはまずダウンロードファイルにバックアップされ、その後このデバイスから削除されます。後で再び接続すると再度同期されます。',
  'workbench.settings.backendPane.remove.discard.includeSecrets':
    'バックアップファイルに vault のシークレットを含める（平文です。ファイルを安全に保管してください）',
  'workbench.settings.backendPane.remove.removeBackend': '接続を削除',
  'workbench.settings.backendPane.remove.backupThenRemove': 'バックアップしてから削除',
  'workbench.settings.backendPane.remove.progress.removing': '接続を削除中…',
  'workbench.settings.backendPane.remove.progress.preparing': 'バックアップを準備中…',
  'workbench.settings.backendPane.remove.progress.backingUp': '「{name}」をバックアップ中…',
  'workbench.settings.backendPane.remove.progress.deleting': '「{name}」を削除中…',
  'workbench.settings.backendPane.remove.keepDone':
    '{label} を削除しました。{orgs} の同期が止まり、{workspaces}はこのデバイスに残ります。',
  'workbench.settings.backendPane.remove.discardDone':
    '{label} を削除しました。{workspaces}をバックアップして削除し、{orgs} のバインドを解除しました。',
  'workbench.settings.backendPane.remove.discardStayedTitle': ({ label, count }, locale) =>
    plural(locale, Number(count), {
      other: `${String(label)} を削除しましたが、{count} 個のワークスペースが残りました`,
    }),
  'workbench.settings.backendPane.remove.discardStayedBody':
    '削除できませんでした：{names}。ローカルデータとして残ります。',
  'workbench.settings.backendPane.remove.backupFailedTitle': '「{name}」のバックアップに失敗しました',
  'workbench.settings.backendPane.remove.backupFailedBody':
    'エクスポートが完了しませんでした。何も削除されていません。',

  // ── Backend pane: pair with a code ─────────────────────────────────
  'workbench.settings.backendPane.pair.pairWithCode': 'コードでペアリング',
  'workbench.settings.backendPane.pair.fail.generic': 'ペアリングに失敗しました。もう一度お試しください。',

  // ── Backend pane: port validation hints ────────────────────────────
  // The IANA boundary numbers (1024 / 49152 / 65535) are protocol
  // constants, embedded literally rather than interpolated.
  'workbench.settings.backendPane.port.missing': 'ポートを入力してください。',
  'workbench.settings.backendPane.port.notInteger': 'ポートは整数である必要があります。',
  'workbench.settings.backendPane.port.privileged':
    '1024 未満のポートは特権ポートで、昇格した権限が必要です。1024 以上を選んでください。',
  'workbench.settings.backendPane.port.aboveMax': 'ポートは 65535 以下である必要があります。',
  'workbench.settings.backendPane.port.ephemeral':
    'ポート 49152–65535 は OS が送信接続用に配る範囲で、ここのリスナーは断続的にバインドに失敗することがあります。1024–49151 のポートのほうが確実です。',

  // ── Backend pane: LAN-peers confirm ────────────────────────────────
  'workbench.settings.backendPane.lan.confirmTitle': 'LAN のピアを許可しますか？',
  'workbench.settings.backendPane.lan.confirmOk': 'LAN のピアを許可',
  'workbench.settings.backendPane.lan.confirmCancel': 'ループバックのみのまま',
  'workbench.settings.backendPane.lan.confirmBody':
    'デスクトップアプリはすべてのローカルネットワークインターフェースでリッスンし、ネットワーク上の他のデバイスが接続できるようになります。ネットワークからでもこのコンピューターからでも、すべての接続はペアリング済みの token を提示する必要があり、token なしの経路はありません。デバイスはアプリが表示するコードでペアリングします（またはバックアップと同期 › 同期に token を貼り付けます）。',

  // ── Backend pane: offline fallback order ───────────────────────────
  'workbench.settings.backendPane.fallback.empty':
    'まだ登録されたホストはありません。このワークスペースの排他的なライブワークフローの seed を保持すると、ブラウザーはこの一覧に加わります。',
  'workbench.settings.backendPane.fallback.saveFailed': '新しい順序を保存できませんでした',
  'workbench.settings.backendPane.fallback.removeFailed': 'ホストを削除できませんでした',
  'workbench.settings.backendPane.fallback.dragAria': 'ドラッグして並べ替え',
  'workbench.settings.backendPane.fallback.selfTag': 'このブラウザー',
  'workbench.settings.backendPane.fallback.pruneTitle': 'このホストを削除しますか？',
  'workbench.settings.backendPane.fallback.pruneBody':
    '排他的なワークフローの seed をまだ保持していれば、自動的に再び加わります。',

  // ── Keymap pane body ───────────────────────────────────────────────
  'workbench.settings.keymapPane.searchPlaceholder': 'ショートカットを検索',
  'workbench.settings.keymapPane.noMatches': '検索に一致するショートカットはありません。',
  'workbench.settings.keymapPane.recording': 'キーを押してください…',
  'workbench.settings.keymapPane.unbound': '未割り当て',
  'workbench.settings.keymapPane.recordTip': 'クリックして新しいショートカットを記録',
  'workbench.settings.keymapPane.recordAria': '{label} のショートカットを変更',
  'workbench.settings.keymapPane.unbind': 'ショートカットを削除',
  'workbench.settings.keymapPane.unbindAria': '{label} のショートカットを削除',
  'workbench.settings.keymapPane.resetAria': '{label} のショートカットをリセット',
  'workbench.settings.keymapPane.conflictSummary': ({ count }, locale) =>
    plural(locale, Number(count), { other: '{count} 件のショートカットに競合する割り当てがあります' }),
  'workbench.settings.keymapPane.conflictShowOnly': '競合を表示',
  'workbench.settings.keymapPane.conflictShowAll': 'すべてのショートカットを表示',
  'workbench.settings.keymapPane.conflictBadgeAria': 'ショートカットの競合',
  'workbench.settings.keymapPane.conflictTooltip': '次にも割り当て済み：{labels}',
  'workbench.settings.keymapPane.reservedBadgeAria': '予約済みのショートカット',
  'workbench.settings.keymapPane.reservedBrowser':
    'ブラウザーがこのショートカットを予約しています。アプリに届く前にブラウザーが処理することがあります。',
  'workbench.settings.keymapPane.reservedSystem':
    'オペレーティングシステムがこのショートカットを予約しています。アプリに届く前にシステムが処理することがあります。',
  'workbench.settings.keymapPane.editorKeyBadgeAria': 'コードエディターのキー',
  'workbench.settings.keymapPane.editorKeyTaken':
    'コードエディターでは、このショートカットがエディター独自のキーの代わりに実行されます：{action}。',
  'workbench.settings.keymapPane.editorKeyOwn':
    'コードエディターでは、このショートカットはエディター独自のキーです：{action}。',
  'workbench.settings.keymapPane.editorAction.twoKeyShortcuts': '2 キーのショートカット',
  'workbench.settings.keymapPane.editorAction.outdentLine': '行のインデント解除',
  'workbench.settings.keymapPane.editorAction.indentLine': '行のインデント',
  'workbench.settings.keymapPane.editorAction.blockComment': 'ブロックコメントの切り替え',
  'workbench.settings.keymapPane.menuKeyBadgeAria': 'メニューのキー',
  'workbench.settings.keymapPane.menuKeyTaken':
    'このショートカットがアプリメニュー独自のキーの代わりに実行されます：{item}。',
  'workbench.settings.keymapPane.menuKeyOwn': 'このショートカットはアプリメニュー独自のキーです：{item}。',
  'workbench.settings.keymapPane.menuItem.closeWindow': 'ウィンドウを閉じる',
  'workbench.settings.keymapPane.textViewKeyBadgeAria': 'テキストまたは表示のキー',
  'workbench.settings.keymapPane.textViewKeyTaken': 'このショートカットが次の操作の代わりに実行されます：{item}。',
  'workbench.settings.keymapPane.textViewKeyOwn': 'このショートカットは次の操作のキーです：{item}。',
  'workbench.settings.keymapPane.textViewKey.cut': '切り取り',
  'workbench.settings.keymapPane.textViewKey.paste': '貼り付け',
  'workbench.settings.keymapPane.textViewKey.selectAll': 'すべて選択',
  'workbench.settings.keymapPane.textViewKey.undo': '元に戻す',
  'workbench.settings.keymapPane.textViewKey.redo': 'やり直す',
  'workbench.settings.keymapPane.textViewKey.zoomIn': '拡大',
  'workbench.settings.keymapPane.textViewKey.zoomOut': '縮小',
  'workbench.settings.keymapPane.alwaysAnswers': 'ターミナルとコードエディターの検索ボックスでも動作します。',
  'workbench.settings.keymapPane.alwaysAnswersFindBox': 'コードエディターの検索ボックスでも動作します。',
  'workbench.settings.keymapPane.lookupTip': 'ショートカットを押してアクションを探す',
  'workbench.settings.keymapPane.lookupAria': 'ショートカットでアクションを探す',
  'workbench.settings.keymapPane.lookupEmpty': '{chord} に割り当てられたアクションはありません。',
  'workbench.settings.keymapPane.conflictPrompt': '{chord} は既に次に割り当てられています：{labels}',
  'workbench.settings.keymapPane.conflictReassign': '割り当て直す',
  'workbench.settings.keymapPane.conflictKeepBoth': '両方を保持',
  'workbench.settings.keymapPane.presetAria': 'キーマップのプリセット',
  'workbench.settings.keymapPane.presetSection': 'キーマップ',
  'workbench.settings.keymapPane.presetRestore': ({ count }, locale) =>
    plural(locale, Number(count), { other: 'プリセットを復元（{count} 件のカスタマイズ）' }),
  'workbench.settings.keymapPane.presetRestoreTip':
    'カスタマイズしたすべてのショートカットをアクティブなプリセットにリセットします。',

  // ── Daemon token ledger (shared by Backend + MCP panes) ────────────
  'workbench.settings.backendTokens.sectionTitle': 'ペアリング済みデバイス',
  'workbench.settings.backendTokens.sectionBlurb':
    'このバックエンドに接続する各デバイスはアクセス token で認証します。接続中のデバイスは強調表示されます。token をローテーションすると新しいシークレットが発行され、古いものは退役します。',
  'workbench.settings.backendTokens.labelPlaceholder': 'ラベル（省略可）。例：「alice のスマートフォン」',
  'workbench.settings.backendTokens.bindUserPlaceholder': 'ユーザーにバインド（省略可）',
  'workbench.settings.backendTokens.generate': 'token を生成',
  'workbench.settings.backendTokens.pairDevice': 'デバイスをペアリング',
  'workbench.settings.backendTokens.explainer.intro': 'どちらも下に token を追加します。',
  'workbench.settings.backendTokens.explainer.generateText':
    'は、自分でデバイスにコピーして貼り付けるシークレットを表示します。',
  'workbench.settings.backendTokens.explainer.pairText':
    'は、デバイスがバックアップと同期 › 同期 › コードでペアリングで入力する短いコードを表示します（フォールバックとしてリンクも開きます）。他の人がデバイスをセットアップするときに使ってください。',
  'workbench.settings.backendTokens.empty':
    'デバイスはまだありません。token を生成してデバイスのバックアップと同期 › 同期に貼り付けるか、デバイスをペアリングしてそこでコードを入力させてください。',
  'workbench.settings.backendTokens.mintFailed': 'token の発行に失敗しました：{message}',
  'workbench.settings.backendTokens.rotateFailed': 'ローテーションに失敗しました：{message}',
  'workbench.settings.backendTokens.revokeFailed': '取り消しに失敗しました：{message}',
  'workbench.settings.backendTokens.revokedDevice':
    'token を取り消しました。それを使っていたデバイスは切断されました。',
  'workbench.settings.backendTokens.revokedSession': 'セッションを取り消しました。ユーザーはサインアウトされました。',
  'workbench.settings.backendTokens.rotate': 'ローテーション',
  'workbench.settings.backendTokens.revoke': '取り消し',
  'workbench.settings.backendTokens.rotateConfirmTitle': 'この token をローテーションしますか？',
  'workbench.settings.backendTokens.rotateConfirmBody':
    '新しいシークレットが発行され、現在のものは取り消されます。デバイスが再接続するには新しい token を渡す必要があります。',
  'workbench.settings.backendTokens.revokeConfirmTitle': 'この token を取り消しますか？',
  'workbench.settings.backendTokens.revokeConfirmBody':
    '現在それを使っているデバイスは直ちに切断され、再接続できません。',
  'workbench.settings.backendTokens.revokeSessionConfirmTitle': 'このセッションを取り消しますか？',
  'workbench.settings.backendTokens.revokeSessionConfirmBody':
    'ユーザーは直ちにサインアウトされ、切断されます。ID プロバイダーを通じて再度ログインする必要があります。',
  'workbench.settings.backendTokens.revokedTag': '{when} に取り消し',
  'workbench.settings.backendTokens.connectedTag': '接続済み',
  'workbench.settings.backendTokens.expiredTag': '期限切れ',
  'workbench.settings.backendTokens.unlabeled': '（ラベルなし）',
  'workbench.settings.backendTokens.unbound': '（未バインド）',
  'workbench.settings.backendTokens.meta.device': 'id {id} · 作成 {created} · 最終使用 {lastUsed}',
  'workbench.settings.backendTokens.meta.boundUser': 'ユーザー {user}',
  'workbench.settings.backendTokens.meta.session':
    'サインイン {signedIn} · 期限 {expires} · 最終確認 {lastSeen} · id {id}',
  'workbench.settings.backendTokens.ssoTitle': 'SSO セッション',
  'workbench.settings.backendTokens.ssoBlurb':
    '各 SSO ログインは自動的に期限切れになるセッションを発行します。取り消すとユーザーは直ちにサインアウトされ、ID プロバイダーを通じて再度ログインする必要があります。',
  'workbench.settings.backendTokens.secretTitle': 'この token を今すぐコピーしてください',
  'workbench.settings.backendTokens.secretTitleRotated': 'ローテーションした token を今すぐコピーしてください',
  'workbench.settings.backendTokens.secretBody':
    'バックエンドはこの値のハッシュだけを保存します。このダイアログを閉じるとシークレットは復元できません。失った場合は token を取り消して新しいものを発行してください。',
  'workbench.settings.backendTokens.secretBodyRotated':
    '以前の token は取り消されました。デバイスが再接続できるよう、この新しいシークレットを渡してください。バックエンドはこの値のハッシュだけを保存します。このダイアログを閉じるとシークレットは復元できません。失った場合は token を取り消して新しいものを発行してください。',
  'workbench.settings.backendTokens.secretSaved': '保存しました',

  // ── Daemon pairing modal ────────────────────────────────────────────
  'workbench.settings.backendTokens.pairModal.done': '完了',
  'workbench.settings.backendTokens.pairModal.allocating': 'コードを割り当て中…',
  'workbench.settings.backendTokens.pairModal.startFailed': 'ペアリングを開始できませんでした',
  'workbench.settings.backendTokens.pairModal.expiredTitle': 'ペアリングの期限切れ',
  'workbench.settings.backendTokens.pairModal.expiredBody':
    '確認のないまま 5 分の期限が過ぎました。このダイアログを閉じ、もう一度「デバイスをペアリング」をクリックしてやり直してください。',
  'workbench.settings.backendTokens.pairModal.pairedTitle': 'ペアリング完了',
  'workbench.settings.backendTokens.pairModal.pairedBody':
    'デバイスがコードを確認しました。新しいアクセス token が発行されてそのデバイスに保存され、下の一覧に表示されます。デバイスが接続できない場合は、エントリを取り消してもう一度ペアリングしてください。',
  'workbench.settings.backendTokens.pairModal.intro.part1': 'もう一方のデバイスで',
  'workbench.settings.backendTokens.pairModal.intro.settingsPath': 'バックアップと同期 › 同期',
  'workbench.settings.backendTokens.pairModal.intro.part2': 'を開き、その',
  'workbench.settings.backendTokens.pairModal.intro.address': 'バックエンドアドレス',
  'workbench.settings.backendTokens.pairModal.intro.part3': 'をこのアプリに向け、次に',
  'workbench.settings.backendTokens.pairModal.intro.part4': 'をクリックして次を入力してください：',
  'workbench.settings.backendTokens.pairModal.codeLabel': 'ペアリングコード',
  'workbench.settings.backendTokens.pairModal.expiresIn': '有効期限まで {remaining}',
  'workbench.settings.backendTokens.pairModal.addressListLabel': 'このアプリのバックエンドアドレス',
  'workbench.settings.backendTokens.pairModal.fallback.prefix': 'そのデバイスに',
  'workbench.settings.backendTokens.pairModal.fallback.suffix':
    'の選択肢がありませんか？代わりにそこでこれらのリンクのいずれかを開いてください。手動で貼り付ける token を渡すページが表示されます。',

  // ── Command-line access card (MCP pane) ────────────────────────────
  'workbench.settings.cliAccess.sectionTitle': 'CLI アクセス',
  'workbench.settings.cliAccess.sectionBlurb':
    'ワンクリックでこのマシンの oh コマンドラインツールをアプリに接続します。アクセス token が作成されて保存され、コピーは不要です。',
  'workbench.settings.cliAccess.statusUnconfigured': 'このマシンの CLI はまだ接続されていません。',
  'workbench.settings.cliAccess.statusConfigured': 'CLI は {label} として接続済みです。',
  'workbench.settings.cliAccess.statusStale':
    '保存された CLI の token はもう有効ではありません。再接続するにはアクセスをもう一度セットアップしてください。',
  'workbench.settings.cliAccess.statusExternal':
    'CLI は現在別のバックエンド（{url}）に接続されています。ここでアクセスをセットアップすると、代わりにこのアプリを指すようになります。',
  'workbench.settings.cliAccess.statusMalformed': 'CLI の設定ファイルを読み取れません：{message}',
  'workbench.settings.cliAccess.pathNote': '{path} に保存',
  'workbench.settings.cliAccess.setUp': 'CLI アクセスをセットアップ',
  'workbench.settings.cliAccess.rotate': 'CLI アクセスをローテーション',
  'workbench.settings.cliAccess.connectHere': 'このアプリに接続',
  'workbench.settings.cliAccess.provisioned':
    'CLI アクセスをセットアップしました。このマシンのどのターミナルでも oh が使えます。',
  'workbench.settings.cliAccess.rotated': 'CLI の token をローテーションしました。以前の token は取り消されました。',
  'workbench.settings.cliAccess.provisionFailed': 'CLI のセットアップに失敗しました：{message}',

  // ── MCP pane body ──────────────────────────────────────────────────
  'workbench.settings.mcpPane.connect.title': 'クライアントを接続',
  'workbench.settings.mcpPane.connect.blurb':
    'クライアントを選び、token のプレースホルダーをアクセス token に置き換え、別の場所にインストールした場合はアプリのパスを調整してください。クライアントが接続するにはアプリが動作している必要があります。',
  'workbench.settings.mcpPane.tokensHome': 'アクセス token の発行と取り消しは次の場所で行います：',
  'workbench.settings.mcpPane.aliasOff': 'このコマンドには、Windows でエイリアス「{name}」をオンにする必要があります。',
  'workbench.settings.mcpPane.snippet.claudeDesktopTitle': 'claude_desktop_config.json：既存のファイルにマージ',
  'workbench.settings.mcpPane.snippet.runOnceTitle': 'ターミナルで一度だけ実行',
  'workbench.settings.mcpPane.snippet.cliTitle': 'ターミナルで一度だけ実行。以後の oh の実行にフラグは不要です',
  'workbench.settings.mcpPane.snippet.httpTitle': 'streamable HTTP を直接話すクライアント向け',

  // ── MCP consent (Add-ons popover dialog + TUI-gate checkbox info) ──
  'workbench.settings.mcpConsent.title': 'MCP サーバーをオンにする',
  'workbench.settings.mcpConsent.body':
    'エージェントクライアントと oh TUI は MCP サーバーを通じてこのアプリと話しますが、現在はオフです。',
  'workbench.settings.mcpConsent.info.title': 'MCP サーバー',
  'workbench.settings.mcpConsent.info.summary':
    'MCP クライアントはバックエンドの /mcp エンドポイント（streamable HTTP 上の Model Context Protocol）を通じてこのアプリに到達します。mcp.enabled の設定がそのエンドポイントを制御し、オフの間は 404 を返します。クライアントは他のすべての接続と同じアクセス token で認証します。',
  'workbench.settings.mcpConsent.ok': 'オンにする',

  // ── License pane body ──────────────────────────────────────────────
  'workbench.settings.licensePane.invalid.malformed': 'インストールされたファイルはライセンスキーではありません。',
  'workbench.settings.licensePane.invalid.schema-mismatch':
    'インストールされたライセンスは、このバージョンが対応するどのスキーマにも一致しません。',
  'workbench.settings.licensePane.invalid.unknown-kid':
    'インストールされたライセンスは、このビルドが信頼しない鍵で署名されています。',
  'workbench.settings.licensePane.invalid.bad-signature':
    'インストールされたライセンスは署名検証に失敗しました。署名後にテキストが改変されています。',
  'workbench.settings.licensePane.installed': 'ライセンスをインストールしました',
  'workbench.settings.licensePane.removed': 'ライセンスを削除しました。無料ティアに戻りました',
  'workbench.settings.licensePane.removeFailed': 'ライセンスの削除に失敗しました：{message}',
  'workbench.settings.licensePane.freeTier.title': '無料ティア',
  'workbench.settings.licensePane.freeTier.body':
    '現在の Open Headers のすべての機能が含まれています。サーバーの最初の {limit} シートは無料です。シートの上限を上げるにはライセンスキーをインストールしてください。',
  'workbench.settings.licensePane.invalidAlert.title': 'インストールされたライセンスは使用できません',
  'workbench.settings.licensePane.invalidAlert.body':
    'アプリは無料ティア（最初の {limit} シート）で動作し続けます。下に新しいキーを貼り付けるか、サポートにお問い合わせください。',
  'workbench.settings.licensePane.grace.title': 'ライセンスの期限切れ。猶予期間中です',
  'workbench.settings.licensePane.grace.body':
    'このライセンスは {expiredOn} に期限切れになりました。{graceEndsOn} までに更新してください。それ以降、ユーザーの作成と再有効化は無料の上限 {limit} に戻ります。既存のユーザーは引き続きログインでき、データが影響を受けることはありません。',
  'workbench.settings.licensePane.expired.title': 'ライセンスと猶予期間が終了しました',
  'workbench.settings.licensePane.expired.body':
    '新しいユーザーの作成と再有効化は、無料の上限である {limit} シートに従います。既存のユーザーは引き続きログインでき、既存のワークスペースは動作し続け、データが影響を受けることはありません。ライセンス済みのシート数を戻すには、更新したキーをインストールしてください。',
  'workbench.settings.licensePane.getLicenseCta': 'ライセンスを入手',
  'workbench.settings.licensePane.renewLicenseCta': 'ライセンスを更新',
  'workbench.settings.licensePane.detailsSection': 'ライセンス',
  'workbench.settings.licensePane.detail.licensedTo': 'ライセンス先',
  'workbench.settings.licensePane.detail.contact': '連絡先',
  'workbench.settings.licensePane.detail.paidSeats': '有料シート',
  'workbench.settings.licensePane.paidSeats.ended': '{seats}（ライセンスとともに終了）',
  'workbench.settings.licensePane.seatsSection': 'シート',
  'workbench.settings.licensePane.detail.admits': '受け入れ',
  'workbench.settings.licensePane.detail.inUse': '使用中',
  'workbench.settings.licensePane.detail.paidSeatsNeeded': '必要な有料シート',
  'workbench.settings.licensePane.admits.withPaid': ({ count, free }, locale) =>
    plural(locale, Number(count), {
      other: `{count} シート（最初の ${String(free)} シートは無料）`,
    }),
  'workbench.settings.licensePane.admits.freeOnly': ({ count }, locale) =>
    plural(locale, Number(count), {
      other: '{count} シート（すべて無料）',
    }),
  'workbench.settings.licensePane.inUse.count': '{used} / {limit}',
  'workbench.settings.licensePane.needed.cover': ({ count, needed }, locale) =>
    plural(locale, Number(count), {
      other: `${String(needed)}（使用中の {count} シートをカバー）`,
    }),
  'workbench.settings.licensePane.needed.eachMore': '追加する 1 人につき、さらに 1',
  'workbench.settings.licensePane.needed.each': '追加する 1 人につき 1',
  'workbench.settings.licensePane.needed.none': ({ count }, locale) =>
    plural(locale, Number(count), {
      other: 'なし：{count} シートが空いています',
    }),
  'workbench.settings.licensePane.detail.validUntil': '有効期限',
  'workbench.settings.licensePane.detail.licenseId': 'ライセンス id',
  'workbench.settings.licensePane.tag.active': '有効',
  'workbench.settings.licensePane.tag.offline': 'オフラインライセンス',
  'workbench.settings.licensePane.removeConfirm.title': 'このライセンスを削除しますか？',
  'workbench.settings.licensePane.removeConfirm.body':
    'アプリは無料ティア（最初の {limit} シート）に戻ります。データは影響を受けません。',
  'workbench.settings.licensePane.removeConfirm.ok': '削除',
  'workbench.settings.licensePane.removeButton': 'ライセンスを削除',
  'workbench.settings.licensePane.replaceTitle': 'ライセンスを置き換え',
  'workbench.settings.licensePane.installTitle': 'ライセンスをインストール',
  'workbench.settings.licensePane.pastePlaceholder': 'ライセンスキーを貼り付け（oh-license.…）',
  'workbench.settings.licensePane.installButton': 'インストール',
  'workbench.settings.licensePane.loadFromFile': 'ファイルから読み込む…',

  // ── System-plane proxy section (the request-engine proxy design P3) ─
  'workbench.settings.systemProxy.section': 'プロキシ',
  'workbench.settings.systemProxy.previewSection': 'ルートプレビュー',
  'workbench.settings.systemProxy.introNote':
    'デバイスローカルで同期されません。リクエストが独自のプロキシモードを設定しない限り、すべてがこれに従います。',
  'workbench.settings.systemProxy.mode.label': 'モード',
  'workbench.settings.systemProxy.mode.infoTitle': 'プロキシモード',
  'workbench.settings.systemProxy.mode.infoSummary':
    'このデバイスが各リクエスト、WebSocket セッション、gRPC 呼び出しの経路をどう決めるかです。',
  'workbench.settings.systemProxy.mode.infoHeading': 'モード',
  'workbench.settings.systemProxy.mode.system': 'システム',
  'workbench.settings.systemProxy.mode.systemDesc':
    'ブラウザーと同じように、このマシン自身のプロキシ構成（システム設定、PAC ファイル、自動検出）に従います。デフォルトで、管理されていないマシンは単に直接接続します。',
  'workbench.settings.systemProxy.system.valuesLabel': 'システムの値',
  'workbench.settings.systemProxy.system.sourcedNote':
    'このマシン（{source}）から読み取りました。解決は引き続き URL ごとに行われます。',
  'workbench.settings.systemProxy.system.unavailable': 'システム構成を読み取れませんでした：{message}',
  'workbench.settings.systemProxy.mode.manual': '手動',
  'workbench.settings.systemProxy.mode.manualDesc':
    'すべてに対して 1 つのプロキシ（URL スキームに応じて HTTP、HTTPS、または SOCKS5）で、vault の資格情報とバイパス一覧を伴います。',
  'workbench.settings.systemProxy.mode.pac': 'PAC',
  'workbench.settings.systemProxy.mode.pacDesc':
    'URL またはローカルパスで指定した PAC ファイルが URL ごとに決めます。スクリプトはサンドボックス化されたブラウザーのネットワークスタック内でのみ実行され、アプリ内では決して実行されません。',
  'workbench.settings.systemProxy.mode.off': 'オフ',
  'workbench.settings.systemProxy.mode.offDesc': 'マシンの設定にかかわらず、常に直接接続します。',
  'workbench.settings.systemProxy.manual.url': 'プロキシ',
  'workbench.settings.systemProxy.manual.urlPlaceholder': 'プロキシなし：直接接続',
  'workbench.settings.systemProxy.manual.urlExample':
    '例：http://proxy.example:8080 または socks5://proxy.example:1080',
  'workbench.settings.systemProxy.manual.urlError':
    'host:port または http://、https://、socks5:// のプロキシ URL を入力してください。SOCKS4 には対応していません。',
  'workbench.settings.systemProxy.manual.credentials': '資格情報',
  'workbench.settings.systemProxy.manual.credentialsPlaceholder': '認証なし',
  'workbench.settings.systemProxy.manual.credentialsEmpty':
    'このデバイスの vault にはまだ文字列のエントリがありません。',
  'workbench.settings.systemProxy.manual.credentialsManage': 'vault で資格情報を管理',
  'workbench.settings.systemProxy.manual.bypass': 'バイパス一覧',
  'workbench.settings.systemProxy.manual.bypassPlaceholder': 'バイパスなし：すべてのホストがプロキシを使います',
  'workbench.settings.systemProxy.manual.bypassExample': '例：localhost, .internal.example, 10.0.0.0/8',
  'workbench.settings.systemProxy.manual.bypassError':
    'カンマ区切りのエントリのみです。エントリ内に空白を入れず、スキームは付けないでください。',
  'workbench.settings.systemProxy.manual.supported': '対応',
  'workbench.settings.systemProxy.pac.source': 'PAC',
  'workbench.settings.systemProxy.pac.sourcePlaceholder': 'PAC URL なし：直接接続',
  'workbench.settings.systemProxy.pac.sourceExample': '例：https://proxy.example/proxy.pac',
  'workbench.settings.systemProxy.pac.sourceError': 'http:// または https:// の PAC URL である必要があります。',
  'workbench.settings.systemProxy.pac.kindUrl': 'URL',
  'workbench.settings.systemProxy.pac.kindFile': 'ファイル',
  'workbench.settings.systemProxy.pac.filePlaceholder': 'PAC ファイルなし：直接接続',
  'workbench.settings.systemProxy.pac.fileExample': '例：/path/to/proxy.pac',
  'workbench.settings.systemProxy.pac.fileError': '絶対ファイルパスである必要があります。',
  'workbench.settings.systemProxy.pac.browse': '参照…',
  'workbench.settings.systemProxy.saveFailed': '設定を保存できませんでした：{message}',
  'workbench.settings.systemProxy.previewPlaceholder': 'URL をプレビュー：どの経路を取りますか？',
  'workbench.settings.systemProxy.previewButton': '解決',

  // ── Proxy trust pane body (the proxy-security design §2.3 consent posture) ─
  'workbench.settings.proxyTrustPane.intro':
    'HTTPS トラフィックの復号には、このマシンで作成された認証局が必要です。ここで信頼をセットアップするまで何もインストールされず、ここでインストールしたものはすべてここで削除できます。',
  'workbench.settings.proxyTrustPane.refresh': '再確認',
  'workbench.settings.proxyTrustPane.loadFailed': '信頼状態を読み取れませんでした：{message}',
  'workbench.settings.proxyTrustPane.ca.title': '認証局',
  'workbench.settings.proxyTrustPane.ca.none':
    '認証局はまだ存在しません。初めて信頼をセットアップするときにこのマシンで作成されます。アプリに同梱されることはなく、秘密鍵はこのコンピューターから決して出ません。',
  'workbench.settings.proxyTrustPane.ca.subject': 'サブジェクト',
  'workbench.settings.proxyTrustPane.ca.fingerprint': 'SHA-256 フィンガープリント',
  'workbench.settings.proxyTrustPane.ca.validity': '有効期間',
  'workbench.settings.proxyTrustPane.ca.validityRange': '{from} から {until} まで',
  'workbench.settings.proxyTrustPane.ca.deleteButton': '認証局を削除',
  'workbench.settings.proxyTrustPane.ca.deleteConfirm.title': '認証局を削除しますか？',
  'workbench.settings.proxyTrustPane.ca.deleteConfirm.body':
    '鍵ペアがこのマシンから削除されます。もう一度信頼をセットアップすると新しい認証局が作成されます。',
  'workbench.settings.proxyTrustPane.ca.deleteConfirm.ok': '削除',
  'workbench.settings.proxyTrustPane.ca.deleted': '認証局を削除しました',
  'workbench.settings.proxyTrustPane.ca.deleteFailed': '認証局を削除できませんでした：{message}',
  'workbench.settings.proxyTrustPane.stores.title': '信頼ストア',
  'workbench.settings.proxyTrustPane.stores.loginKeychain': 'ログインキーチェーン',
  'workbench.settings.proxyTrustPane.stores.systemKeychain': 'システムキーチェーン',
  'workbench.settings.proxyTrustPane.stores.firefoxProfile': 'Firefox プロファイル',
  'workbench.settings.proxyTrustPane.stores.firefox': 'Firefox',
  'workbench.settings.proxyTrustPane.stores.state.trusted': '信頼済み',
  'workbench.settings.proxyTrustPane.stores.state.absent': '未インストール',
  'workbench.settings.proxyTrustPane.stores.state.untrusted': '存在するが未信頼',
  'workbench.settings.proxyTrustPane.stores.state.mismatch': '別の証明書',
  'workbench.settings.proxyTrustPane.stores.state.unavailable': '読み取り不能',
  'workbench.settings.proxyTrustPane.stores.state.covered': 'OS のストアでカバー済み',
  'workbench.settings.proxyTrustPane.stores.empty': 'このマシンには見える信頼ストアがありません。',
  'workbench.settings.proxyTrustPane.mismatchAlert.title': '信頼ストアに別の証明書があります',
  'workbench.settings.proxyTrustPane.mismatchAlert.body':
    '当方の認証局の名前を持つ証明書がインストールされていますが、そのフィンガープリントはこのマシンの認証局のものではありません。このアプリはそれをインストールしておらず、決して使いません。それが置かれているストアを確認してください。',
  'workbench.settings.proxyTrustPane.recordedCount': ({ count }, locale) =>
    plural(locale, Number(count), { other: '記録されたインストール {count} 件' }),
  'workbench.settings.proxyTrustPane.installButton': '信頼をセットアップ…',
  'workbench.settings.proxyTrustPane.wizard.title': 'プロキシの認証局をインストール',
  'workbench.settings.proxyTrustPane.wizard.explain.whatTitle': 'インストールされるもの',
  'workbench.settings.proxyTrustPane.wizard.explain.whatBody':
    'このマシンで作成された、このインストールに固有のルート証明書です。秘密鍵は保存時に暗号化され、どこにも送られません。',
  'workbench.settings.proxyTrustPane.wizard.explain.enablesTitle': '可能になること',
  'workbench.settings.proxyTrustPane.wizard.explain.enablesBody':
    'それを保持する信頼ストアはキャプチャプロキシの証明書を受け入れるため、HTTPS を復号できます。対象は明示的にスコープに入れたホストだけで、それ以外はすべて手つかずで通過します。',
  'workbench.settings.proxyTrustPane.wizard.explain.removeTitle': '削除の方法',
  'workbench.settings.proxyTrustPane.wizard.explain.removeBody':
    'すべての変更が記録され、このページのワンクリックでまさにその変更を元に戻します。アプリのアンインストールでも同じです。',
  'workbench.settings.proxyTrustPane.wizard.explain.next': '信頼ストアを選択',
  'workbench.settings.proxyTrustPane.wizard.choose.blurb':
    'インストール先を選んでください。確定するまで何も変わりません。',
  'workbench.settings.proxyTrustPane.wizard.choose.loginNote':
    'あなたとして実行されるアプリ向け。管理者の承認は不要です。',
  'workbench.settings.proxyTrustPane.wizard.choose.systemNote':
    'このマシンのすべてのユーザー向け。管理者の承認を求めます。',
  'workbench.settings.proxyTrustPane.wizard.choose.systemUnavailable':
    'システム全体の信頼はこのビルドではまだ利用できません。OpenHeaders ヘルパーが必要です。当面はログインキーチェーンを使ってください。',
  'workbench.settings.proxyTrustPane.wizard.choose.firefoxNote':
    'Firefox は独自の信頼ストアを持ちます。見つかったすべてのプロファイルにインストールします。',
  'workbench.settings.proxyTrustPane.wizard.choose.firefoxNone':
    'このマシンに Firefox プロファイルは見つかりませんでした。',
  'workbench.settings.proxyTrustPane.wizard.choose.firefoxUnavailable':
    'Firefox プロファイルは見つかりましたが、certutil（NSS ツール）がインストールされていません。その信頼ストアはこのマシンから管理できません。',
  'workbench.settings.proxyTrustPane.wizard.choose.firefoxOsNote':
    'Firefox は OS のストアを自動的に信頼します（Firefox 120 以降）。上のキーチェーンがカバーします。',
  'workbench.settings.proxyTrustPane.wizard.choose.confirm': ({ count }, locale) =>
    plural(locale, Number(count), { other: '{count} 個のストアにインストール' }),
  'workbench.settings.proxyTrustPane.wizard.results.allOk': '選んだすべてのストアに信頼をインストールしました。',
  'workbench.settings.proxyTrustPane.wizard.results.partial':
    '一部のストアは変更されませんでした。自動で再試行はされません。原因を修正してもう一度信頼をセットアップするか、信頼を削除してロールバックしてください。',
  'workbench.settings.proxyTrustPane.wizard.results.ok': 'インストールして信頼済み',
  'workbench.settings.proxyTrustPane.wizard.results.elevation':
    '管理者の承認が拒否されました。ストアは変更されていません。',
  'workbench.settings.proxyTrustPane.wizard.results.residue':
    '証明書は追加されましたが信頼できませんでした。「信頼を削除」でクリーンアップしてください。',
  'workbench.settings.proxyTrustPane.wizard.results.failed': '失敗：{message}',
  'workbench.settings.proxyTrustPane.wizard.installFailed': '信頼のセットアップに失敗しました：{message}',
  'workbench.settings.proxyTrustPane.wizard.done': '完了',
  'workbench.settings.proxyTrustPane.removeButton': '信頼を削除',
  'workbench.settings.proxyTrustPane.removeConfirm.title': '記録されたすべてのストアから証明書を削除しますか？',
  'workbench.settings.proxyTrustPane.removeConfirm.body':
    '記録された各インストールが元に戻され、クリーンであることを検証してから記録が破棄されます。認証局そのものは後の再インストールのために保持されます。',
  'workbench.settings.proxyTrustPane.removeConfirm.ok': '削除',
  'workbench.settings.proxyTrustPane.removed':
    '信頼を削除しました。記録されたすべてのストアがクリーンであることを検証しました。',
  'workbench.settings.proxyTrustPane.removePartial':
    '一部のストアはクリーンであることを検証できませんでした。記録は保持されます。原因を修正したら削除をもう一度実行してください。',
  'workbench.settings.proxyTrustPane.removeFailed': '削除に失敗しました：{message}',
  'workbench.settings.proxyTrustPane.helper.title': '特権ヘルパー',
  'workbench.settings.proxyTrustPane.helper.blurb':
    'システムキーチェーンの信頼は、macOS にバックグラウンド項目として登録された署名済みヘルパーを介します。ヘルパーは証明書のバイト列を動かすだけで、すべての信頼の決定は引き続き macOS の管理者ダイアログを通ります。',
  'workbench.settings.proxyTrustPane.helper.notPresent':
    'このビルドには含まれていません。パッケージ化された macOS ビルドのみです。',
  'workbench.settings.proxyTrustPane.helper.registrationLabel': '登録',
  'workbench.settings.proxyTrustPane.helper.serverLabel': 'サーバー',
  'workbench.settings.proxyTrustPane.helper.state.enabled': '登録済み',
  'workbench.settings.proxyTrustPane.helper.state.requiresApproval': '承認待ち',
  'workbench.settings.proxyTrustPane.helper.state.notRegistered': '未登録',
  'workbench.settings.proxyTrustPane.helper.state.notFound':
    '見つかりません。macOS に記録がありません。もう一度登録してください',
  'workbench.settings.proxyTrustPane.helper.state.unknown': '不明',
  'workbench.settings.proxyTrustPane.helper.probe.ok': '応答あり',
  'workbench.settings.proxyTrustPane.helper.probe.down': '応答なし',
  'workbench.settings.proxyTrustPane.helper.approvalHint':
    'macOS が承認を待っています。ログイン項目 › “Allow in the Background” で OpenHeaders を有効にしてから、もう一度確認してください。',
  'workbench.settings.proxyTrustPane.helper.registerButton': '登録',
  'workbench.settings.proxyTrustPane.helper.unregisterButton': '登録解除',
  'workbench.settings.proxyTrustPane.helper.loginItemsButton': 'ログイン項目を開く',
  'workbench.settings.proxyTrustPane.helper.actionFailed': 'ヘルパーの操作に失敗しました：{message}',

  // ── Git pane (workspace-tree binding card, the git-sync plan §9) ─────────
  'workbench.settings.gitPane.notBound.title': 'フォルダーがバインドされていません',
  'workbench.settings.gitPane.notBound.body':
    'このワークスペースをフォルダーにバインドすると、すべてのルール、リクエスト、環境のライブの YAML ツリーが保たれます。バックアップ、差分、手編集、そして（まもなく）git に備えられます。',
  'workbench.settings.gitPane.pathPlaceholder': 'フォルダーの絶対パス',
  'workbench.settings.gitPane.chooseFolder': 'フォルダーを選択…',
  'workbench.settings.gitPane.bindButton': 'フォルダーをバインド',
  'workbench.settings.gitPane.willCreateFolder': 'フォルダーを作成します：{path}',
  'workbench.settings.gitPane.bound': 'フォルダーをバインドしました。',
  'workbench.settings.gitPane.boundInitialized': 'フォルダーを新しいワークスペースツリーとして初期化しました。',
  'workbench.settings.gitPane.boundBody':
    '編集は継続的にこのフォルダーに書き出され、ファイルへの変更はアプリに戻ります。',
  'workbench.settings.gitPane.unbindButton': 'バインド解除',
  'workbench.settings.gitPane.unbindConfirm.title': 'このフォルダーのバインドを解除しますか？',
  'workbench.settings.gitPane.unbindConfirm.body':
    'フォルダーはディスク上で有効なワークスペースツリーのままです。アプリがその読み書きをやめるだけです。',
  'workbench.settings.gitPane.unbindConfirm.ok': 'バインド解除',
  'workbench.settings.gitPane.unbound': 'フォルダーのバインドを解除しました。',
  'workbench.settings.gitPane.issuesTitle': ({ count }, locale) =>
    plural(locale, Number(count), { other: '{count} 個のファイルは取り込まれず、手つかずのままです' }),
  'workbench.settings.gitPane.issuesInside': ({ count }, locale) =>
    plural(locale, Number(count), { other: 'および、その中の {count} 個のファイル' }),
  'workbench.settings.gitPane.issuesUncontained': ({ count }, locale) =>
    plural(locale, Number(count), { other: 'どのコレクションにもフォルダーにも入っていない {count} 個のファイル' }),
  'workbench.settings.gitPane.refusal.locked':
    'このフォルダーは既に別の実行中のエンジン（プロセス {pid}）にバインドされています。',
  'workbench.settings.gitPane.refusal.uuidCollision':
    'このフォルダーには、別のソース経由でこのホストに既に存在するワークスペースが入っています。',
  'workbench.settings.gitPane.refusal.identityMismatch': 'このフォルダーは別のワークスペース（{uid}）のものです。',
  'workbench.settings.gitPane.refusal.invalidManifest': 'フォルダーの workspace.yaml を読み取れませんでした：{message}',
  'workbench.settings.gitPane.refusal.alreadyBound': 'このワークスペースは既にフォルダーにバインドされています。',
  'workbench.settings.gitPane.refusal.unknownWorkspace': 'バインドするワークスペースがありません。',
  'workbench.settings.gitPane.refusal.folderOutsideRoot':
    'このサーバーでは、ワークスペースのフォルダーは {root} の下に置きます。',
  'workbench.settings.gitPane.refusal.folderNoRoot':
    'フォルダーは、それがあるコンピューター上のアプリでバインドしてください。',
  'workbench.settings.gitPane.refusal.folderOverlapsBinding':
    'このフォルダーは別のワークスペースのフォルダーの中にあるか、それを含んでいます。',
  'workbench.settings.gitPane.refusal.folderReservedName':
    'ワークスペースのフォルダーは .git や .oh の中には置けません。',
  'workbench.settings.gitPane.adoptHint':
    '代わりにここで独自のワークスペースとして開けます。フォルダーは ID を保持するため、チームがプッシュするワークスペースのままです。サーバーからすでに使用しているワークスペースのプライベートなコピーが必要な場合は、そのワークスペースを複製してください。',
  'workbench.settings.gitPane.adoptButton': 'ワークスペース「{name}」として開く',
  'workbench.settings.gitPane.adopted': '「{name}」をフォルダーから新しいワークスペースとして開きました。',
  'workbench.settings.gitPane.refusal.notAWorkspace': 'このフォルダーには workspace.yaml がありません。',
  'workbench.settings.gitPane.refusal.adoptFailed': 'フォルダーをワークスペースとして開けませんでした: {detail}',
  'workbench.settings.gitPane.git.available': 'Git {version} が見つかりました',
  'workbench.settings.gitPane.needsRepo':
    'このページにはリポジトリを持つバインド済みフォルダーが必要です。次の場所でバインドしてください：',
  'workbench.settings.gitPane.section.workingTree': '作業ツリー',
  'workbench.settings.gitPane.section.branches': 'ブランチ',
  'workbench.settings.gitPane.section.commit': 'コミット',
  'workbench.settings.gitPane.section.history': '履歴',
  'workbench.settings.gitPane.git.missing.title': 'Git がインストールされていません',
  'workbench.settings.gitPane.git.missing.body':
    'このフォルダーの履歴をコミットするには git をインストールしてください。それ以外はすべて git なしで動作し続けます。',
  'workbench.settings.gitPane.git.belowFloor.body':
    'インストールされている git（{version}）はこの機能には古すぎます。コミットを有効にするには git を更新してください。',
  'workbench.settings.gitPane.git.dirtyCount': ({ count }, locale) =>
    plural(locale, Number(count), { other: '{count} 件の未コミットの変更' }),
  'workbench.settings.gitPane.git.clean': '作業ツリーはクリーンです',
  'workbench.settings.gitPane.git.indexBusy':
    'あなた自身の git インデックスにステージ済みの変更がある間、自動コミットは一時停止します。',
  'workbench.settings.gitPane.git.messagePlaceholder': 'コミットメッセージ',
  'workbench.settings.gitPane.git.commitButton': 'コミット',
  'workbench.settings.gitPane.git.committed': '{sha} をコミットしました。',
  'workbench.settings.gitPane.git.nothingToCommit':
    'コミットするものはありません。ツリーは最後のコミットと一致しています。',
  'workbench.settings.gitPane.git.commitFailed': 'コミットに失敗しました：{detail}',
  'workbench.settings.gitPane.git.cadenceLabel': '自動コミット',
  'workbench.settings.gitPane.git.cadenceDescription':
    'エンジンが編集を自動的にコミットとして記録するタイミングです。オフにするとすべてのコミットが明示的な操作になります。',
  'workbench.settings.gitPane.git.cadenceOff': 'オフ：手動でコミット',
  'workbench.settings.gitPane.git.cadenceAuto': '編集が落ち着いた後',
  'workbench.settings.gitPane.git.cadenceOnBlur': 'フォーカスがアプリを離れたとき',
  'workbench.settings.gitPane.git.cadenceEvery': '{minutes} 分ごと',
  'workbench.settings.gitPane.git.bypassHooksLabel': 'git フックをバイパス',
  'workbench.settings.gitPane.git.bypassHooksDescription':
    'エンジンのコミットを --no-verify で実行し、pre-commit と commit-msg のフックをスキップします。',
  'workbench.settings.gitPane.git.bypassHooksWarning':
    'これがオンの間、エンジンのコミットは pre-commit と commit-msg のフックをスキップします。',
  'workbench.settings.gitPane.git.remoteInSync': '{upstream}：同期済み',
  'workbench.settings.gitPane.git.remoteStatus': '{upstream}：{ahead} 件先行、{behind} 件遅れ',
  'workbench.settings.gitPane.git.noUpstream':
    'リモートが設定されていません。git remote add と git push -u で追加すると「プル」が有効になります。',
  'workbench.settings.gitPane.git.pullButton': 'プル',
  'workbench.settings.gitPane.git.pulled': '{sha} をマージしました。',
  'workbench.settings.gitPane.git.upToDate': '既に最新です。',
  'workbench.settings.gitPane.git.pullFailed': 'プルに失敗しました：{detail}',
  'workbench.settings.gitPane.git.pushButton': 'プッシュ',
  'workbench.settings.gitPane.git.pushed': '{sha} をプッシュしました。',
  'workbench.settings.gitPane.git.nothingToPush': 'プッシュするものはありません。既に同期済みです。',
  'workbench.settings.gitPane.git.pushFailed': 'プッシュに失敗しました：{detail}',
  'workbench.settings.gitPane.git.pushRejected':
    'リモートに新しいコミットがあります。まずプルしてから、もう一度プッシュしてください。',
  'workbench.settings.gitPane.git.pushNoPermission.title': 'プッシュ権限がありません',
  'workbench.settings.gitPane.git.pushNoPermission.body':
    'このリモートはあなたには読み取り専用です。コミットはローカルに留まります。新しいブランチとして公開し、git ホストからマージリクエストを開けます。',
  'workbench.settings.gitPane.git.exportBranchPlaceholder': 'new-branch-name',
  'workbench.settings.gitPane.git.exportBranchButton': '新しいブランチとしてプッシュ',
  'workbench.settings.gitPane.git.exportedBranch': 'ブランチ {branch} をプッシュしました。',
  'workbench.settings.gitPane.git.autoPushLabel': 'コミットのたびにプッシュ',
  'workbench.settings.gitPane.git.autoPushDescription':
    'エンジンがコミットを記録するたびに、現在のブランチをその上流に直ちにプッシュします。',
  'workbench.settings.gitPane.log.compactReferencesLabel': '参照のコンパクト表示',
  'workbench.settings.gitPane.log.compactReferencesDescription':
    '行ごとにラベルを1つ表示し、ホバーで全リストを表示します。オフにするとすべてのブランチとタグを行内に表示します。',
  'workbench.settings.gitPane.log.referencesOnLeftLabel': '参照を左側に',
  'workbench.settings.gitPane.log.referencesOnLeftDescription':
    'ブランチとタグのラベルを件名の後ではなく前に配置します。',
  'workbench.settings.gitPane.log.tagNamesLabel': 'タグ名',
  'workbench.settings.gitPane.log.tagNamesDescription':
    'コミット行にタグ名を表示します。オフの場合、タグはアイコンのみで表示されます。',
  'workbench.settings.gitPane.log.commitTimestampLabel': 'コミットのタイムスタンプ',
  'workbench.settings.gitPane.log.commitTimestampDescription': '昨日より古い日付の横に時刻を表示します。',
  'workbench.settings.gitPane.log.mergeCommitsLabel': 'マージコミットを強調',
  'workbench.settings.gitPane.log.mergeCommitsDescription':
    'マージコミットの件名を薄くして、直線的な履歴を際立たせます。',
  'workbench.settings.gitPane.log.currentBranchLabel': '現在のブランチを強調',
  'workbench.settings.gitPane.log.currentBranchDescription':
    'チェックアウト中のブランチにあるコミットの行に色を付けます。',
  'workbench.settings.gitPane.log.authorColumnLabel': '作成者列',
  'workbench.settings.gitPane.log.authorColumnDescription': 'コミット行に作成者名を表示します。',
  'workbench.settings.gitPane.log.hashColumnLabel': 'ハッシュ列',
  'workbench.settings.gitPane.log.hashColumnDescription': 'コミット行に短いコミットハッシュを表示します。',
  'workbench.settings.gitPane.log.dateColumnLabel': '日付列',
  'workbench.settings.gitPane.log.dateColumnDescription': 'コミット行にコミット日付を表示します。',
  'workbench.settings.gitPane.log.signatureColumnLabel': '署名列',
  'workbench.settings.gitPane.log.signatureColumnDescription':
    'コミット行で署名付きコミットを示し、各署名を Git が検証できたかどうかも表示します。',
  'workbench.settings.gitPane.log.viewModeLabel': '表示モード',
  'workbench.settings.gitPane.log.viewModeDescription':
    '変更ファイルの各一覧の表示方法です。ワークスペース（ファイルがワークスペース内で属するものを名前で一覧）か、ファイル（パスで一覧）かを選びます。',
  'workbench.settings.gitPane.log.groupByDirectoryLabel': 'ディレクトリでグループ化',
  'workbench.settings.gitPane.log.groupByDirectoryDescription':
    'コミットの変更ファイルをディレクトリの下に入れ子にします。オフではフラットに一覧します。',
  'workbench.settings.gitPane.log.showDetailsLabel': '詳細を表示',
  'workbench.settings.gitPane.log.showDetailsDescription': '変更ファイルの下にコミットの詳細を表示し続けます。',
  'workbench.settings.gitPane.log.doubleClickLabel': 'ダブルクリックで開くもの',
  'workbench.settings.gitPane.log.doubleClickDescription':
    '変更ファイルをダブルクリックしたときに開くもの：その差分、またはそのファイルが属するエンティティのエディター。',
  'workbench.settings.gitPane.log.softWrapLabel': 'ソフトラップ',
  'workbench.settings.gitPane.log.softWrapDescription': '長いコマンド行と出力をペインの端で折り返します。',
  'workbench.settings.gitPane.log.foldOptionsLabel': 'オプションを折りたたむ',
  'workbench.settings.gitPane.log.foldOptionsDescription':
    '各コマンドの固定されたグローバルオプションを 1 つのチップにまとめます。ホバーで読み、クリックで展開します。',
  'workbench.settings.gitPane.log.shortenPathsLabel': 'パスを短縮',
  'workbench.settings.gitPane.log.shortenPathsDescription':
    '絶対パスの中間を省略します。ホバーでパス全体を表示します。',
  'workbench.settings.gitPane.git.branch.current': 'ブランチ {branch} 上',
  'workbench.settings.gitPane.git.branch.detached':
    'Detached HEAD です。この履歴を保つにはブランチを作成してください。',
  'workbench.settings.gitPane.git.branch.switchLabel': '切り替え先',
  'workbench.settings.gitPane.git.branch.switched': '{branch} に切り替えました。',
  'workbench.settings.gitPane.git.branch.switchFailed': '切り替えに失敗しました：{detail}',
  'workbench.settings.gitPane.git.branch.dirtyTitle': '未コミットの変更があります',
  'workbench.settings.gitPane.git.branch.dirtyBody': ({ count, branch }, locale) =>
    formatMessage(
      plural(locale, Number(count), {
        other:
          '{branch} に切り替える前に、{count} 件の未コミットの変更をコミット、スタッシュ、または破棄してください。',
      }),
      { branch: String(branch) },
    ),
  'workbench.settings.gitPane.git.branch.dirtyCommit': 'コミットして切り替え',
  'workbench.settings.gitPane.git.branch.dirtyStash': 'スタッシュして切り替え',
  'workbench.settings.gitPane.git.branch.dirtyDiscard': '変更を破棄',
  'workbench.settings.gitPane.git.branch.dirtyDiscardConfirm.title': '未コミットの変更を破棄しますか？',
  'workbench.settings.gitPane.git.branch.dirtyDiscardConfirm.body':
    '新しいファイルを含め、すべての未コミットの変更が削除されます。この操作は元に戻せません。',
  'workbench.settings.gitPane.git.branch.dirtyDiscardConfirm.ok': '破棄',
  'workbench.settings.gitPane.git.branch.createPlaceholder': 'new-branch-name',
  'workbench.settings.gitPane.git.branch.createButton': '作成して切り替え',
  'workbench.settings.gitPane.git.branch.created': 'ブランチ {branch} を作成しました。',
  'workbench.settings.gitPane.git.branch.createFailed': 'ブランチを作成できませんでした：{detail}',
  'workbench.settings.gitPane.git.branch.mergeLabel': '現在のブランチにマージ',
  'workbench.settings.gitPane.git.branch.mergeButton': 'マージ',
  'workbench.settings.gitPane.git.branch.merged': '{sha} をマージしました。',
  'workbench.settings.gitPane.git.branch.mergeUpToDate': '既に最新です。',
  'workbench.settings.gitPane.git.branch.mergeFailed': 'マージに失敗しました：{detail}',
  'workbench.settings.gitPane.git.forcePush.title': 'リモートの履歴が書き換えられました',
  'workbench.settings.gitPane.git.forcePush.body':
    'リモートのブランチには、最後に同期した履歴（{sha}）がもう含まれていません。進め方を選んでください。決めるまで何も変わりません。',
  'workbench.settings.gitPane.git.forcePush.abandon': 'ローカルの変更を放棄',
  'workbench.settings.gitPane.git.forcePush.abandonConfirm.title': 'ローカルの変更を放棄しますか？',
  'workbench.settings.gitPane.git.forcePush.abandonConfirm.body':
    '最後の同期以降のローカルのコミットは破棄され、書き換えられたリモートの履歴がワークスペースの状態になります。',
  'workbench.settings.gitPane.git.forcePush.abandonConfirm.ok': '放棄',
  'workbench.settings.gitPane.git.forcePush.rescue': '救援ブランチに保存',
  'workbench.settings.gitPane.git.forcePush.reapply': '上に再適用',
  'workbench.settings.gitPane.git.forcePush.resolved': '書き換えられた履歴を受け入れました（{sha}）。',
  'workbench.settings.gitPane.git.forcePush.rescued': 'ローカルの履歴を {branch} に保存しました。',
  'workbench.settings.gitPane.git.forcePush.failed': '解決できませんでした：{detail}',
  'workbench.settings.gitPane.git.history.show': '履歴を表示',
  'workbench.settings.gitPane.git.history.hide': '非表示',
  'workbench.settings.gitPane.git.history.empty': 'コミットはまだありません。',
  'workbench.settings.gitPane.git.history.loadFailed': '履歴を読み取れませんでした：{detail}',
  'workbench.settings.gitPane.git.history.authorLine': '{author} · {date}',
  'workbench.settings.gitPane.git.history.coAuthors': '共同作成者：{authors}',
  'workbench.settings.gitPane.git.history.fileTitle': '履歴：{path}',
  'workbench.settings.gitPane.git.history.fileEmpty': 'このファイルに触れたコミットはまだありません。',

  // ── Roles and permissions pane (the Permissions plan, slice 11) ───────────
  'workbench.settings.rolesPane.workspaceThing.workspace': 'ワークスペース',
  'workbench.settings.rolesPane.workspaceThing.rule': 'ルール',
  'workbench.settings.rolesPane.workspaceThing.request': 'リクエスト',
  'workbench.settings.rolesPane.workspaceThing.template': 'テンプレート',
  'workbench.settings.rolesPane.workspaceThing.environment': '環境',
  'workbench.settings.rolesPane.workspaceThing.workflow': 'ワークフロー',
  'workbench.settings.rolesPane.workspaceThing.mock': 'モック',
  'workbench.settings.rolesPane.workspaceThing.spec': '仕様',
  'workbench.settings.rolesPane.workspaceThing.file': 'ファイル',
  'workbench.settings.rolesPane.workspaceThing.script': 'スクリプト',
  'workbench.settings.rolesPane.workspaceThing.certificate': '証明書',
  'workbench.settings.rolesPane.workspaceThing.activity': 'アクティビティ',
  'workbench.settings.rolesPane.workspaceThing.cookie': 'Cookies',
  'workbench.settings.rolesPane.workspaceThing.member': 'メンバー',
  'workbench.settings.rolesPane.workspaceThing.git': 'Git',
  'workbench.settings.rolesPane.serverThing.user': 'ユーザー',
  'workbench.settings.rolesPane.serverThing.token': 'token',
  'workbench.settings.rolesPane.serverThing.audit': 'レポート',
  'workbench.settings.rolesPane.serverThing.license': 'ライセンス',
  'workbench.settings.rolesPane.serverThing.cli': 'コマンドライン',
  'workbench.settings.rolesPane.serverThing.server': 'サーバー',
  'workbench.settings.rolesPane.serverThing.workspace': 'ワークスペース',
  'workbench.settings.rolesPane.verb.seeEverything': '中身をすべて表示',
  'workbench.settings.rolesPane.verb.rename': '名前・色・位置の変更',
  'workbench.settings.rolesPane.verb.delete': '削除',
  'workbench.settings.rolesPane.verb.changeVisibility': '公開範囲の変更',
  'workbench.settings.rolesPane.verb.publishLink': 'リンクの公開',
  'workbench.settings.rolesPane.verb.create': '作成',
  'workbench.settings.rolesPane.verb.edit': '編集',
  'workbench.settings.rolesPane.verb.pause': '一時停止',
  'workbench.settings.rolesPane.verb.send': '送信',
  'workbench.settings.rolesPane.verb.run': '実行',
  'workbench.settings.rolesPane.verb.stop': '停止',
  'workbench.settings.rolesPane.verb.openCalls': '呼び出しを開く',
  'workbench.settings.rolesPane.verb.change': '変更',
  'workbench.settings.rolesPane.verb.see': '表示',
  'workbench.settings.rolesPane.verb.markRead': '既読にする',
  'workbench.settings.rolesPane.verb.revert': '元に戻す',
  'workbench.settings.rolesPane.verb.clear': '消去',
  'workbench.settings.rolesPane.verb.manageMembers': '追加・変更・削除',
  'workbench.settings.rolesPane.verb.seeHistory': '履歴の表示',
  'workbench.settings.rolesPane.verb.commit': 'コミット',
  'workbench.settings.rolesPane.verb.sync': 'プル・プッシュ・ブランチ',
  'workbench.settings.rolesPane.verb.setUp': 'セットアップ',
  'workbench.settings.rolesPane.verb.add': '追加',
  'workbench.settings.rolesPane.verb.deactivate': '無効化',
  'workbench.settings.rolesPane.verb.revoke': '取り消し',
  'workbench.settings.rolesPane.verb.setUpAccess': 'アクセスの設定',
  'workbench.settings.rolesPane.verb.seeSettings': '設定の表示',
  'workbench.settings.rolesPane.verb.changeSettings': '設定の変更',
  'workbench.settings.rolesPane.verb.administer': '管理',
  'workbench.settings.rolesPane.yourRole': '「{name}」でのあなたのロール:',
  'workbench.settings.rolesPane.you': 'あなた',
  'workbench.settings.rolesPane.inWorkspace': 'このワークスペース内',
  'workbench.settings.rolesPane.onServer': 'このサーバー上',
  'workbench.settings.rolesPane.anyoneWithLink': 'リンクを知っている全員',
  'workbench.settings.rolesPane.readsPublishedCopy': '公開されたコピーを閲覧',
  'workbench.settings.rolesPane.publicLinksOff': 'このサーバーでは公開リンクがオフです',
  'workbench.settings.rolesPane.permission.seeWorkspace': 'ワークスペースとその中身をすべて表示',
  'workbench.settings.rolesPane.permission.changeWorkspace': '名前・色・アイコン・一覧での位置の変更',
  'workbench.settings.rolesPane.permission.deleteIt': '削除',
  'workbench.settings.rolesPane.permission.changeWhoSees': '閲覧できる人の変更',
  'workbench.settings.rolesPane.permission.publishLink': 'コピーへのリンクの公開',
  'workbench.settings.rolesPane.permission.pauseAndResume': '一時停止と再開',
  'workbench.settings.rolesPane.permission.openCall': '受信した呼び出しを開く',
  'workbench.settings.rolesPane.permission.changeCertificates': '信頼する証明書の変更',
  'workbench.settings.rolesPane.permission.markActivity': '既読にする、ミュート',
  'workbench.settings.rolesPane.permission.revertChange': '変更を元に戻す',
  'workbench.settings.rolesPane.permission.seeMembers': 'メンバーの表示',
  'workbench.settings.rolesPane.permission.manageMembers': '追加・変更・削除',
  'workbench.settings.rolesPane.permission.seeHistory': '履歴の表示',
  'workbench.settings.rolesPane.permission.syncBranches': 'プル・プッシュ・ブランチの切り替え',
  'workbench.settings.rolesPane.permission.setUpRepository': 'リポジトリのセットアップ',
  'workbench.settings.rolesPane.permission.seeSettings': '設定の表示',
  'workbench.settings.rolesPane.permission.changeSettings': '設定の変更',
  'workbench.settings.rolesPane.buildsOn.viewer': '閲覧者ができることすべてに加えて:',
  'workbench.settings.rolesPane.buildsOn.editor': '編集者ができることすべてに加えて:',
  'workbench.settings.rolesPane.yourRoleTag': 'あなたのロール',
  'workbench.settings.rolesPane.holds': 'はい',
} as const satisfies Catalog;
