/**
 * Daemon-admin family — Japanese. Mirrors
 * `catalogs/en/workbench-server-admin.ts` key for key. Raw by design
 * inside keyed sentences: capability ids (`daemon.admin`),
 * admission-status enum values and audit `reason` strings ({status} /
 * {reason} holes carry server data), license ids ({id}), the
 * `oh-license.` key prefix and `openheaders.com/pricing` URL, `IdP` /
 * `SSO` / `JSONL` vocabulary, and the ` · ` separator glyphs. デーモン
 * = daemon; シート / 個人シート + 個人シートキー（oh-license.…） reused
 * verbatim from `ja/web.ts`; メール = email; 付与 = grant (shipped
 * mints). MINTS: プール = the seat pool; ソロティア / チームティア = solo
 * / team tier (ティア = tier); 受け入れ = admission; ディレクトリユーザー
 * = directory user; 吸収 = absorb (seat into pool); 無効化 =
 * deactivate; サービスアカウント = service account.
 */

import type { Catalog } from '../../types';

export const workbenchServerAdmin = {
  // ── Console shell ──────────────────────────────────────────────────
  'workbench.serverAdmin.title': 'サーバー管理',
  'workbench.serverAdmin.intro':
    'ディレクトリユーザーはバインドされた token または SSO でサインインし、ここで付与されたワークスペースだけを見ます。無効化するとユーザーの token が取り消され、直ちに切断されます。',
  'workbench.serverAdmin.deniedDescription': 'このサーバーの管理には daemon.admin ケイパビリティが必要です。',
  'workbench.serverAdmin.cancel': 'キャンセル',

  // ── Server admin panel (the administration nav — one row per
  //    domain, each opening its own slim tab) ─────────────────────────
  'workbench.serverAdmin.panel.users': 'ユーザー',
  'workbench.serverAdmin.panel.usersHint': 'ディレクトリ、ロール、ワークスペースのアクセス',
  'workbench.serverAdmin.panel.devices': 'ペアリング済みデバイス',
  'workbench.serverAdmin.panel.devicesHint': 'token、ペアリング、サインイン中のセッション',
  'workbench.serverAdmin.panel.git': 'Git',
  'workbench.serverAdmin.panel.gitHint': 'ワークスペースをリポジトリにバインド',
  'workbench.serverAdmin.panel.audit': '監査',
  'workbench.serverAdmin.panel.auditHint': '監査証跡を照会',
  'workbench.serverAdmin.panel.server': 'サーバー',
  'workbench.serverAdmin.panel.serverHint': 'デバイスからのリクエスト、ビルド、バージョン、リリースノート',
  'workbench.serverAdmin.nav.workspaceGroup': 'ワークスペース',
  'workbench.serverAdmin.nav.organizationGroup': '組織',
  'workbench.serverAdmin.gate.unlockHeading': '利用できるようになること',

  // ── Release-notes card ─────────────────────────────────────────────
  'workbench.serverAdmin.build.sectionTitle': 'ビルド',
  'workbench.serverAdmin.build.sectionHint': 'このコンソールが管理するビルド。',
  'workbench.serverAdmin.build.versionLabel': 'バージョン',
  'workbench.serverAdmin.build.versionUnknown': '不明',
  'workbench.serverAdmin.notes.sectionTitle': 'リリースノート',
  'workbench.serverAdmin.notes.sectionHint': 'このコンソールが管理するビルドで出荷されたもの。',
  'workbench.serverAdmin.notes.empty': 'このビルドにはリリースノートが含まれていません。',
  'workbench.serverAdmin.requests.sectionTitle': 'デバイスからのリクエスト',
  'workbench.serverAdmin.requests.sectionHint':
    'このサーバーに参加したデバイスが、リクエストをこのサーバーで実行できるかどうか。',
  'workbench.serverAdmin.requests.allowLabel': '接続中のデバイスにこのサーバーでのリクエスト実行を許可',
  'workbench.serverAdmin.requests.allowDescription':
    '参加したデバイスから送信されたリクエストは、まずそのデバイスで組み立てられ、次にこのサーバーが自身のネットワークアクセスとアドレスで接続を開きます。既定でオン。各送信には引き続きワークスペースへの書き込みアクセスが必要です。オフにすると、再びオンにするまでこの種の送信はすべて拒否されます。',
  'workbench.serverAdmin.requests.enabledDone': 'デバイスからのリクエストをオンにしました。',
  'workbench.serverAdmin.requests.disabledDone': 'デバイスからのリクエストをオフにしました。',
  'workbench.serverAdmin.requests.updateFailed': '設定の変更に失敗しました：{message}',

  // ── Users section ──────────────────────────────────────────────────
  'workbench.serverAdmin.users.sectionTitle': 'ユーザー',
  'workbench.serverAdmin.users.nameRequired': '名前は必須です',
  'workbench.serverAdmin.users.workspaceRequired': 'ワークスペースを少なくとも 1 つ付与してください',
  'workbench.serverAdmin.users.emailPlaceholder': 'メール',
  'workbench.serverAdmin.users.emailRequired': 'メールは必須です。ユーザーはメールでサインインします。',
  'workbench.serverAdmin.users.emailInvalid': '有効なメールアドレスを入力してください',
  'workbench.serverAdmin.users.initialPasswordPlaceholder': '初期パスワード（省略可）',
  'workbench.serverAdmin.users.passwordTooShort': 'パスワードは 8 文字以上にしてください',
  'workbench.serverAdmin.users.seatKeyPlaceholder': '個人シートキー（oh-license.…）',
  'workbench.serverAdmin.users.addUser': 'ユーザーを追加',
  'workbench.serverAdmin.users.kindUser': 'ユーザー',
  'workbench.serverAdmin.users.kindService': 'サービスアカウント',
  'workbench.serverAdmin.users.serviceExplainer':
    'サービスアカウントは自動化のためにワークスペースの付与とバインドされた token を保持します。サインインすることはなく、シートも消費しません。その token は「ペアリング済みデバイス」ページで生成してください。',
  'workbench.serverAdmin.users.serviceNamePlaceholder': 'サービスアカウント名（例：CI deploy）',
  'workbench.serverAdmin.users.addService': 'サービスアカウントを追加',
  'workbench.serverAdmin.users.serviceTag': 'サービス',
  'workbench.serverAdmin.users.serviceLimit':
    '無料プランでは {limit} 個のサービスアカウントまで使えます。有料ライセンスがあれば上限はなくなります。',
  'workbench.serverAdmin.users.licensesSoldAt': 'ライセンスの販売先：',
  'workbench.serverAdmin.users.neverSeenService': '未使用',
  'workbench.serverAdmin.users.seatLimit':
    'このサーバーはシートの上限に達しています。チームライセンスにシートを追加するか、参加するユーザー自身の個人シートキーを上に貼り付けてください。プールのシートを使わずに受け入れられます。',
  'workbench.serverAdmin.users.seatsSoldAt': '個人シートの販売先：',
  'workbench.serverAdmin.users.emptyDirectory':
    'ディレクトリユーザーはまだいません。サーバーはソロティアで動作しています。ユーザーを追加するとチームティアが開きます。',
  'workbench.serverAdmin.users.deactivatedOn': '{date} に無効化',
  'workbench.serverAdmin.users.addedOn': '{date} に追加',
  'workbench.serverAdmin.users.lastSeenOn': '最終確認 {date}',
  'workbench.serverAdmin.users.neverSeen': 'サインイン履歴なし',
  'workbench.serverAdmin.users.loadFailed': 'ユーザーディレクトリの読み込みに失敗しました：{message}',
  'workbench.serverAdmin.users.addFailed': 'ユーザーの追加に失敗しました：{message}',
  'workbench.serverAdmin.users.description': 'この組織にサインインできるユーザーと、それぞれが開けるものです。',
  'workbench.serverAdmin.users.searchPlaceholder': '名前またはメールで検索',
  'workbench.serverAdmin.users.shownEveryone': 'すべて',
  'workbench.serverAdmin.users.shownPeople': 'ユーザーのみ',
  'workbench.serverAdmin.users.shownServices': 'サービスアカウント',
  'workbench.serverAdmin.users.shownDeactivated': '無効化済み',
  'workbench.serverAdmin.users.columnUser': 'ユーザー',
  'workbench.serverAdmin.users.columnAccess': 'ワークスペースへのアクセス',
  'workbench.serverAdmin.users.columnLastSeen': '最終確認',
  'workbench.serverAdmin.users.deactivatedTag': '無効化済み',
  'workbench.serverAdmin.users.signsInWithToken': 'トークンでサインイン',
  'workbench.serverAdmin.users.noEmail': 'メールなし',
  'workbench.serverAdmin.users.noMatch': '一致するユーザーはいません。',
  'workbench.serverAdmin.users.listHint': 'ユーザーはメールで、サービスアカウントはトークンでサインインします。',
  'workbench.serverAdmin.users.nameLabel': '名前',
  'workbench.serverAdmin.users.emailHint': 'このメールでサインインします。',
  'workbench.serverAdmin.users.accessHint': 'ワークスペースは後から追加できます。',
  'workbench.serverAdmin.users.signInTitle': 'サインイン',
  'workbench.serverAdmin.users.none': '未設定',
  'workbench.serverAdmin.users.saved': '変更を保存しました。',
  'workbench.serverAdmin.users.saveFailed': '一部の変更を保存できませんでした：{message}',

  // ── Personal-seat admission tag ────────────────────────────────────
  'workbench.serverAdmin.seat.tag': '個人シート',
  'workbench.serverAdmin.seat.healthyTooltip':
    '自身の個人シート（{id}）で受け入れられています。このサーバーのプールには数えられません。',
  'workbench.serverAdmin.seat.lapsedTooltip':
    'この個人シート（{id}）は {status} です。サインインは保たれ（失効で追い出されることはありません）、シートは更新されなくなります。',
  'workbench.serverAdmin.seat.absorbTitle': 'このシートをプールに吸収しますか？',
  'workbench.serverAdmin.seat.absorbDescription':
    'このユーザーは通常のプールシートになり、個人ライセンスはここでは更新されなくなります。この操作は元に戻せません。',
  'workbench.serverAdmin.seat.absorbOk': '吸収',
  'workbench.serverAdmin.seat.absorbCta': 'プールに吸収',
  'workbench.serverAdmin.seat.absorbed': 'シートをプールに吸収しました。',
  'workbench.serverAdmin.seat.absorbFailed': 'シートの吸収に失敗しました：{message}',

  // ── Deactivation ───────────────────────────────────────────────────
  'workbench.serverAdmin.deactivate.title': 'このユーザーを無効化しますか？',
  'workbench.serverAdmin.deactivate.description':
    'token が取り消され、ライブの接続が閉じられます。後で再び受け入れるには、同じメールを改めて追加してください。',
  'workbench.serverAdmin.deactivate.cta': '無効化',
  'workbench.serverAdmin.deactivate.done':
    'ユーザーを無効化しました。token は取り消され、ライブの接続は閉じられました。',
  'workbench.serverAdmin.deactivate.failed': '無効化に失敗しました：{message}',

  // ── Grants editor ──────────────────────────────────────────────────
  'workbench.serverAdmin.grants.roleViewer': '閲覧者',
  'workbench.serverAdmin.grants.roleEditor': '編集者',
  'workbench.serverAdmin.grants.roleOwner': '所有者',
  'workbench.serverAdmin.grants.none': 'ワークスペースへのアクセスはまだありません。',
  'workbench.serverAdmin.grants.idpTooltip':
    'ID プロバイダーのマッピングによって付与されています。取り消しは次の SSO ログインで再適用されるまでしか続きません。',
  'workbench.serverAdmin.grants.workspacePlaceholder': 'ワークスペース',
  'workbench.serverAdmin.grants.everyWorkspace': 'すべてのワークスペースに付与されています。',
  'workbench.serverAdmin.grants.grantFailed': '付与に失敗しました：{message}',
  'workbench.serverAdmin.grants.revokeFailed': '付与の取り消しに失敗しました：{message}',
  'workbench.serverAdmin.grants.remove': '削除',
  'workbench.serverAdmin.grants.undo': '元に戻す',
  'workbench.serverAdmin.grants.addPlaceholder': 'ワークスペースに追加',
  'workbench.serverAdmin.grants.add': '追加',

  // ── Password modal ─────────────────────────────────────────────────
  'workbench.serverAdmin.password.setTitle': 'パスワードを設定：{name}',
  'workbench.serverAdmin.password.resetTitle': 'パスワードをリセット：{name}',
  'workbench.serverAdmin.password.explainer':
    'ユーザーはサーバーの Web ゲートで、メールとこのパスワードでサインインします。直接本人に伝えてください。サーバー上ではハッシュ化され、読み戻すことはできません。',
  'workbench.serverAdmin.password.placeholder': '新しいパスワード（8 文字以上）',
  'workbench.serverAdmin.password.setCta': 'パスワードを設定',
  'workbench.serverAdmin.password.resetCta': 'パスワードをリセット',
  'workbench.serverAdmin.password.removeCta': 'パスワードを削除',
  'workbench.serverAdmin.password.setDone': 'パスワードを設定しました。',
  'workbench.serverAdmin.password.removedDone': 'パスワードを削除しました。',
  'workbench.serverAdmin.password.updateFailed': 'パスワードの更新に失敗しました：{message}',
  'workbench.serverAdmin.password.needsEmail': '先にメールを設定してください。ユーザーはメールでサインインします。',
  'workbench.serverAdmin.password.label': 'パスワード',
  'workbench.serverAdmin.password.isSet': '設定済み',

  // ── Email modal (the client sign-in plan D5) ────────────────────────
  'workbench.serverAdmin.email.setTitle': 'メールを設定：{name}',
  'workbench.serverAdmin.email.explainer':
    'ユーザーはサーバーのページと各クライアントからメールでサインインします。メールがないと、このユーザーはどの方法でもサインインできません。',
  'workbench.serverAdmin.email.setCta': 'メールを設定',
  'workbench.serverAdmin.email.setDone': 'メールを設定しました。',
  'workbench.serverAdmin.email.updateFailed': 'メールの設定に失敗しました：{message}',

  // ── Git email modal ────────────────────────────────────────────────
  'workbench.serverAdmin.gitEmail.setTitle': 'Git メールを設定：{name}',
  'workbench.serverAdmin.gitEmail.changeTitle': 'Git メールを変更：{name}',
  'workbench.serverAdmin.gitEmail.explainer':
    'このユーザーの作業を運ぶコミットはこのアドレスで作成されるため、ユーザーの Git ホスティングのプロファイルに結び付きます。設定がない場合はディレクトリのメール、次に noreply アドレスが使われます。',
  'workbench.serverAdmin.gitEmail.placeholder': 'コミット作成者のメール',
  'workbench.serverAdmin.gitEmail.setCta': 'Git メールを設定',
  'workbench.serverAdmin.gitEmail.changeCta': 'Git メールを変更',
  'workbench.serverAdmin.gitEmail.removeCta': '上書きを削除',
  'workbench.serverAdmin.gitEmail.setDone': 'Git メールを設定しました。',
  'workbench.serverAdmin.gitEmail.removedDone': 'Git メールの上書きを削除しました。',
  'workbench.serverAdmin.gitEmail.updateFailed': 'Git メールの更新に失敗しました：{message}',
  'workbench.serverAdmin.gitEmail.label': 'Git メール',
  'workbench.serverAdmin.gitEmail.sameAsEmail': 'メールと同じ',

  // ── Functional roles ───────────────────────────────────────────────
  'workbench.serverAdmin.roles.daemonAdmin': '管理者',
  'workbench.serverAdmin.roles.createWorkspaces': 'ワークスペースの作成',
  'workbench.serverAdmin.roles.daemonAdminGranted': '管理者になりました。',
  'workbench.serverAdmin.roles.daemonAdminRevoked': '管理者のロールを取り消しました。',
  'workbench.serverAdmin.roles.createWorkspacesGranted': 'ワークスペースを作成できるようになりました。',
  'workbench.serverAdmin.roles.createWorkspacesRevoked': 'ワークスペースを作成できなくなりました。',
  'workbench.serverAdmin.roles.lastAdmin': 'これが唯一の管理者です。先に別の人を管理者にしてください',
  'workbench.serverAdmin.roles.updateFailed': 'ロールの変更に失敗しました：{message}',
  'workbench.serverAdmin.roles.daemonAdminSays':
    'ユーザー、デバイス、レポートを管理します。これだけではワークスペースを開けません。',
  'workbench.serverAdmin.roles.createWorkspacesSays': 'この組織に新しいワークスペースを作成できます。',

  // ── Git section ────────────────────────────────────────────────────
  'workbench.serverAdmin.git.sectionTitle': 'Git',
  'workbench.serverAdmin.git.sectionHint':
    'サーバーのワークスペースをリポジトリにバインドし、コミット、プル、プッシュ、ブランチをリモートから操作します。パスはサーバー自身のファイルシステム上のものです。',
  'workbench.serverAdmin.git.workspaceLabel': 'ワークスペース',

  // ── Audit reports ──────────────────────────────────────────────────
  'workbench.serverAdmin.audit.sectionTitle': 'レポート',
  'workbench.serverAdmin.audit.sectionHint':
    'このサーバーが下すすべての権限の決定と、各デバイスの受け入れを、フィルターできる監査証跡として表示します。エクスポートは有効なフィルターに従います。',
  'workbench.serverAdmin.audit.capAdmission': '受け入れ（接続）',
  'workbench.serverAdmin.audit.capAdminPlane': '管理プレーン',
  'workbench.serverAdmin.audit.capOperatorPlane': '運用者のみ',
  'workbench.serverAdmin.audit.capSsoGrant': 'SSO 付与（マッピング）',
  'workbench.serverAdmin.audit.capSsoRevoke': 'SSO 取り消し（マッピング）',
  'workbench.serverAdmin.audit.capSsoAdmin': 'SSO 管理者（宣言）',
  'workbench.serverAdmin.audit.capDeviceLogin': 'デバイスのサインイン（承認済み）',
  'workbench.serverAdmin.audit.capWorkspaceRead': 'ワークスペースの読み取り',
  'workbench.serverAdmin.audit.capWorkspaceWrite': 'ワークスペースの書き込み',
  'workbench.serverAdmin.audit.capWorkspaceList': 'ワークスペースの一覧',
  'workbench.serverAdmin.audit.rangeLastHour': '過去 1 時間',
  'workbench.serverAdmin.audit.rangeLast24Hours': '過去 24 時間',
  'workbench.serverAdmin.audit.rangeLast7Days': '過去 7 日間',
  'workbench.serverAdmin.audit.rangeLast30Days': '過去 30 日間',
  'workbench.serverAdmin.audit.colTime': '時刻',
  'workbench.serverAdmin.audit.colEvent': 'イベント',
  'workbench.serverAdmin.audit.colCapability': 'ケイパビリティ',
  'workbench.serverAdmin.audit.colWorkspace': 'ワークスペース',
  'workbench.serverAdmin.audit.colActor': 'アクター',
  'workbench.serverAdmin.audit.eventAdmission': '受け入れ',
  'workbench.serverAdmin.audit.eventAdmissionRefused': '受け入れ拒否',
  'workbench.serverAdmin.audit.eventSsoGrant': 'SSO 付与',
  'workbench.serverAdmin.audit.eventSsoRevoke': 'SSO 取り消し',
  'workbench.serverAdmin.audit.eventSsoAdmin': 'SSO 管理者',
  'workbench.serverAdmin.audit.eventDeviceLogin': 'デバイスのサインイン',
  'workbench.serverAdmin.audit.eventAllow': '許可',
  'workbench.serverAdmin.audit.eventDeny': '拒否',
  'workbench.serverAdmin.audit.filterActor': 'アクター',
  'workbench.serverAdmin.audit.filterCapability': 'ケイパビリティ',
  'workbench.serverAdmin.audit.filterDecision': '決定',
  'workbench.serverAdmin.audit.filterWorkspace': 'ワークスペース',
  'workbench.serverAdmin.audit.filterAnyTime': '期間指定なし',
  'workbench.serverAdmin.audit.decisionAllow': '許可',
  'workbench.serverAdmin.audit.decisionDeny': '拒否',
  'workbench.serverAdmin.audit.refresh': '更新',
  'workbench.serverAdmin.audit.exportJsonl': 'JSONL をエクスポート',
  'workbench.serverAdmin.audit.emptyText': '一致する監査行はありません。',
  'workbench.serverAdmin.audit.loadMore': 'さらに読み込む',

  // ── Paired devices page ────────────────────────────────────────────
  'workbench.serverAdmin.devices.description': '接続できるデバイスと、開いているサインインセッション。',
  'workbench.serverAdmin.devices.searchPlaceholder': 'ラベルまたはユーザーで検索',
  'workbench.serverAdmin.devices.countConnected': '現在接続中',
  'workbench.serverAdmin.devices.groupDevices': 'デバイス',
  'workbench.serverAdmin.devices.groupSessions': 'サインインセッション',
  'workbench.serverAdmin.devices.countEnded': '取り消しまたは期限切れ',
  'workbench.serverAdmin.devices.devicesHint': 'それぞれが自身のアクセス token で接続します。',
  'workbench.serverAdmin.devices.sessionsHint': 'サインインで開始され、自動的に、または取り消されたときに終了します。',
  'workbench.serverAdmin.devices.columnDevice': 'デバイス',
  'workbench.serverAdmin.devices.columnStatus': '状態',
  'workbench.serverAdmin.devices.columnLastUsed': '最終使用',
  'workbench.serverAdmin.devices.stateConnected': '接続済み',
  'workbench.serverAdmin.devices.stateNotConnected': '未接続',
  'workbench.serverAdmin.devices.stateRevoked': '取り消し済み',
  'workbench.serverAdmin.devices.stateExpired': '期限切れ',
  'workbench.serverAdmin.devices.neverUsed': '未使用',
  'workbench.serverAdmin.devices.neverSeen': '確認なし',
  'workbench.serverAdmin.devices.noUser': 'ユーザーなし',
  'workbench.serverAdmin.devices.noLabel': 'ラベルなし',
  'workbench.serverAdmin.devices.kind.extension': 'ブラウザー拡張機能',
  'workbench.serverAdmin.devices.kind.desktop': 'デスクトップアプリ',
  'workbench.serverAdmin.devices.kind.web': 'ブラウザータブ',
  'workbench.serverAdmin.devices.kind.cli': 'コマンドライン',
  'workbench.serverAdmin.devices.kind.daemon': 'サーバー',
  'workbench.serverAdmin.devices.kind.agent': 'エージェント',
  'workbench.serverAdmin.devices.runsOn': '{os} の {what}',
  'workbench.serverAdmin.devices.factLabel': 'ラベル',
  'workbench.serverAdmin.devices.factId': 'ID',
  'workbench.serverAdmin.devices.empty':
    'デバイスはまだありません。token を生成してデバイスに貼り付けるか、デバイスをペアリングしてコードを入力させてください。',
  'workbench.serverAdmin.devices.noMatch': '一致するデバイスやセッションはありません。',
  'workbench.serverAdmin.devices.generateSays':
    'token は、デバイスに自分で貼り付けるか、スクリプトに渡す秘密の値です。表示されるのは一度だけです。',
  'workbench.serverAdmin.devices.generateNamePlaceholder': '例: CI deploy',
  'workbench.serverAdmin.devices.advanced': '詳細',
  'workbench.serverAdmin.devices.new.ownerLabel': '誰のためのものですか?',
  'workbench.serverAdmin.devices.new.ownerRequired': '誰のためのものかを選んでください。',
  'workbench.serverAdmin.devices.new.ownerPeople': 'ユーザー',
  'workbench.serverAdmin.devices.new.ownerServices': 'サービスアカウント',
  'workbench.serverAdmin.devices.new.ownerNobodyGroup': 'なし',
  'workbench.serverAdmin.devices.new.ownerNobody': 'なし — サーバー自身',
  'workbench.serverAdmin.devices.new.ownerSaysUser': '{name} として接続し、{name} にできることができます。',
  'workbench.serverAdmin.devices.new.ownerSaysNobody': 'サーバー自身として接続し、管理者にできることがすべてできます。',
  'workbench.serverAdmin.devices.new.nameLabel': '名前',
  'workbench.serverAdmin.devices.new.nameRequired': '名前を付けてください。',
  'workbench.serverAdmin.devices.new.nameHint': '一覧にはこの名前で表示されます。',
  'workbench.serverAdmin.devices.new.kindLabel': '何を接続しますか?',
  'workbench.serverAdmin.devices.new.kindRequired': '接続するものを選んでください。',
  'workbench.serverAdmin.devices.new.kindCli': 'コマンドラインまたはスクリプト',
  'workbench.serverAdmin.devices.new.kindSays.browsers': 'Chrome、Edge、Firefox、Safari',
  'workbench.serverAdmin.devices.new.kindSays.systems': 'macOS、Windows、Linux',
  'workbench.serverAdmin.devices.new.kindSays.desktop': 'コンピューター上のアプリ',
  'workbench.serverAdmin.devices.new.kindSays.extension': 'ブラウザー内のアプリ',
  'workbench.serverAdmin.devices.new.kindSays.cli': 'スクリプト、ジョブ、ターミナル',
  'workbench.serverAdmin.devices.new.ownerSearch': 'ユーザーとサービスアカウントを検索',
  'workbench.serverAdmin.devices.new.ownerNoMatch': '一致するものがありません。',
  'workbench.serverAdmin.devices.new.ownerNobodyUnder': 'ユーザーなし: 管理者にできることがすべてできます',
  'workbench.serverAdmin.devices.new.ownerChange': '変更',
  'workbench.serverAdmin.devices.pair.says':
    'デバイスは 6 桁のコードを入力します。token があなたの手を通ることはありません。',
  'workbench.serverAdmin.devices.pair.namePlaceholder': '例: Jane のノート PC',
  'workbench.serverAdmin.devices.pair.start': 'コードを取得',
  'workbench.serverAdmin.devices.pair.waiting': 'デバイスがコードを使うのを待っています…',
  'workbench.serverAdmin.devices.pair.otherAddresses': 'このサーバーのほかのアドレス',
  'workbench.serverAdmin.devices.pair.thisComputer': 'このコンピューター',
  'workbench.serverAdmin.devices.pair.linkSays':
    'デバイスにコードの入力欄がありませんか? そのデバイスでこのリンクを開いてください。貼り付ける token がページに表示されます。',
  'workbench.serverAdmin.devices.pair.pairedTitle': '{name} をペアリングしました',
  'workbench.serverAdmin.devices.pair.pairedSays': '一覧に追加され、自動で接続します。',
  'workbench.serverAdmin.devices.pair.expiredTitle': 'コードの有効期限が切れました',
  'workbench.serverAdmin.devices.pair.expiredSays': '何もペアリングされませんでした。新しいコードは 5 分間有効です。',
  'workbench.serverAdmin.devices.pair.again': '新しいコードを取得',
  'workbench.serverAdmin.devices.steps.settings': '設定',
  'workbench.serverAdmin.devices.steps.address.lead': 'そこの',
  'workbench.serverAdmin.devices.steps.address.tail': 'にこのアドレスを入力します:',
  'workbench.serverAdmin.devices.steps.code.lead': '続いて',
  'workbench.serverAdmin.devices.steps.code.tail': 'を選び、このコードを入力します:',
  'workbench.serverAdmin.devices.steps.token.lead': '続いて',
  'workbench.serverAdmin.devices.steps.token.tail': 'を選び、token を貼り付けます。',
  'workbench.serverAdmin.devices.steps.command': 'スクリプトを実行するマシンで、これを一度実行します:',
  'workbench.serverAdmin.devices.steps.commandOr':
    'または、スクリプトを実行する場所で token を OH_TOKEN に入れておきます。',
  'workbench.serverAdmin.devices.summary.forUser': '{kind} · {name} 用',
  'workbench.serverAdmin.devices.summary.forNobody': '{kind} · サーバー自身用',
  'workbench.serverAdmin.devices.cards.open.title': '{page} を開く',
  'workbench.serverAdmin.devices.cards.open.lead': 'デバイスの OpenHeaders で',
  'workbench.serverAdmin.devices.cards.open.tail': 'を開き、次へ進みます:',
  'workbench.serverAdmin.devices.cards.address.title': 'アドレスを入力',
  'workbench.serverAdmin.devices.cards.address.unknown': 'このサーバーのアドレス',
  'workbench.serverAdmin.devices.cards.code.title': 'コードを入力',
  'workbench.serverAdmin.devices.cards.paste.title': 'token を貼り付け',
  'workbench.serverAdmin.devices.token.title': 'token',
  'workbench.serverAdmin.devices.token.once': '表示は一度だけ',
  'workbench.serverAdmin.devices.revokeSessionBody':
    'ユーザーは直ちにサインアウトされ、切断されます。戻るには再度サインインします。',
  'workbench.serverAdmin.devices.openClient': 'クライアント',
  'workbench.serverAdmin.devices.openToken': 'token',
  'workbench.serverAdmin.devices.openSession': 'セッション',
  'workbench.serverAdmin.devices.factKind': '種類',
  'workbench.serverAdmin.devices.factBrowser': 'ブラウザー',
  'workbench.serverAdmin.devices.factSystem': 'オペレーティングシステム',
  'workbench.serverAdmin.devices.factMachine': 'マシン名',
  'workbench.serverAdmin.devices.factAdded': '追加日時',
  'workbench.serverAdmin.devices.factSignedIn': 'サインイン日時',
  'workbench.serverAdmin.devices.factExpires': '有効期限',
  'workbench.serverAdmin.devices.nothingSaid': 'クライアントは自身について何も伝えていません。',
} as const satisfies Catalog;
