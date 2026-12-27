/**
 * Workbench variables station — Japanese. Mirrors
 * `catalogs/en/workbench-variables.ts` key for key. Technical plane
 * raw inside keyed sentences: `{{live.NAME}}` reference syntax, TOTP
 * algorithm names, PEM / Base32 / TOTP spec vocabulary, {name} /
 * {message} holes. Page titles reuse the sidebar names quoted by the
 * variables doc body（ワークスペース変数、ライブ変数、環境、`Vault` raw）;
 * the Scope panel section titles ship the exact strings the doc body
 * quotes（スコープ内 / すべてのスコープ）; スコープ throughout (S19 law);
 * 裸の参照 = bare reference (docs-variables mint); 名前空間 =
 * namespace. Lowercase en `vault` in prose stays `vault` (per-case
 * token law); capitalized `Vault` stays Vault. seed rides raw
 * (docs-variables precedent); capture = キャプチャ. MINTS: リゾルバー =
 * the resolver; バインディング = binding; the live markers 下書き / オフ
 * / 上書き mirror the en draft / off / override chips; 証明書 =
 * certificate kind; パスフレーズ = passphrase; 発行者 = TOTP issuer;
 * シークレットマネージャー = Secret Manager (resolution-hints mint).
 */

import { plural } from '../../runtime';
import type { Catalog } from '../../types';

export const workbenchVariables = {
  // ── Shared table chrome (VariableTable + VariableTableRow) ─────────
  'workbench.variables.table.headerVariable': '変数',
  'workbench.variables.table.headerSecret': 'シークレット',
  'workbench.variables.table.headerValue': '値',
  'workbench.variables.table.namePlaceholder': '名前',
  'workbench.variables.table.valuePlaceholder': '値',
  'workbench.variables.table.addVariable': '変数を追加…',
  'workbench.variables.table.addSecret': 'シークレットを追加…',
  'workbench.variables.table.enableRow': '変数を有効化',
  'workbench.variables.table.disableRow': '変数を無効化',
  'workbench.variables.table.markSensitive': '機微としてマーク',
  'workbench.variables.table.unmarkSensitive': '機微のマークを解除',
  'workbench.variables.table.showValue': '値を表示',
  'workbench.variables.table.hideValue': '値を隠す',
  'workbench.variables.table.kindText': 'テキスト',
  'workbench.variables.table.kindTotp': 'TOTP',
  'workbench.variables.table.kindCertificate': '証明書',
  'workbench.variables.table.kindSecretManager': 'シークレットマネージャー',
  'workbench.variables.table.smProvider.onepassword': '1Password',
  'workbench.variables.table.smProvider.bitwarden': 'Bitwarden',
  'workbench.variables.table.smProvider.oskeychain': 'OS の資格情報ストア',
  'workbench.variables.table.smProvider.awssm': 'AWS Secrets Manager',
  'workbench.variables.table.smProvider.azurekv': 'Azure Key Vault',
  'workbench.variables.table.smProvider.hashivault': 'HashiCorp Vault',
  'workbench.variables.table.smField.provider': 'プロバイダー',
  'workbench.variables.table.smField.vault': 'Vault',
  'workbench.variables.table.smField.item': 'アイテム',
  'workbench.variables.table.smField.field': 'フィールド',
  'workbench.variables.table.smField.account': 'アカウント',
  'workbench.variables.table.smField.secretId': 'シークレット ID',
  'workbench.variables.table.smField.service': 'サービス',
  'workbench.variables.table.smField.name': '名前',
  'workbench.variables.table.smField.stage': 'ステージ',
  'workbench.variables.table.smField.region': 'リージョン',
  'workbench.variables.table.smField.profile': 'プロファイル',
  'workbench.variables.table.smField.vaultUrl': 'Vault URL',
  'workbench.variables.table.smField.version': 'バージョン',
  'workbench.variables.table.smField.mount': 'マウント',
  'workbench.variables.table.smField.path': 'パス',
  'workbench.variables.table.smField.key': 'キー',
  'workbench.variables.table.smField.serverUrl': 'サーバー URL',
  'workbench.variables.table.smFieldOptional': '{label}（省略可）',
  'workbench.variables.table.smStatus.notTested': '未テスト',
  'workbench.variables.table.smStatus.connected': '接続済み',
  'workbench.variables.table.smStatus.connectedDetail': '最後の接続は {time} に成功しました。',
  'workbench.variables.table.smStatus.notInstalled': 'このデバイスでは利用できません',
  'workbench.variables.table.smStatus.integrationDisabled': '統合が無効',
  'workbench.variables.table.smStatus.noCredentials': '資格情報が設定されていません',
  'workbench.variables.table.smStatus.locked': 'ロック中',
  'workbench.variables.table.smStatus.denied': 'アクセス拒否',
  'workbench.variables.table.smStatus.unreachable': '到達できません',
  'workbench.variables.table.smStatus.brokerUnreachable': 'デスクトップアプリを接続',
  'workbench.variables.table.smStatus.noConnection': '接続が選択されていません',
  'workbench.variables.table.smStatus.guidance.onepassword.connected':
    '1Password は 10 分間操作がないと再び承認を求めます。次の使用時にプロンプトが表示されます。',
  'workbench.variables.table.smStatus.guidance.onepassword.unreachable':
    '1Password アプリが接続を受け付けませんでした。アカウント名がアプリのサイドバーと一致しているか、設定 › 開発者 › 1Password SDK との統合がオンになっているか確認してください。',
  'workbench.variables.table.smConnection': '接続',
  'workbench.variables.table.smConnectionPlaceholder': '接続…',
  'workbench.variables.table.smConnectionDesktopOnly': 'デスクトップアプリで設定します',
  'workbench.variables.table.smConnectionConnectDesktop': 'デスクトップアプリを接続',
  'workbench.variables.table.smConnectionNone': 'このプロバイダーの接続はまだありません',
  'workbench.variables.table.smConnectionManage': '管理…',
  'workbench.variables.table.smField.auth': '認証',
  'workbench.variables.table.smField.auth.app': 'デスクトップアプリ（生体認証）',
  'workbench.variables.table.smField.auth.serviceAccount': 'サービスアカウントトークン（環境変数）',
  'workbench.variables.table.smField.auth.appHint':
    '1Password アプリで設定 › 開発者 › 1Password SDK との統合をオンにする必要があります。アカウント名はサイドバーに表示されている名前です。',
  'workbench.variables.table.smField.namespace': '名前空間',
  'workbench.variables.table.smField.authMethod': '認証方式',
  'workbench.variables.table.smField.authMethod.token': 'トークン',
  'workbench.variables.table.smField.authMethod.approle': 'AppRole',
  'workbench.variables.table.smField.authMethod.oidc': 'OIDC',
  'workbench.variables.secretManagers.addDesktopOnly': '接続はデスクトップアプリで追加します。',
  'workbench.variables.secretManagers.editDesktopOnly': '接続の編集や削除はデスクトップアプリで行います。',
  'workbench.variables.secretManagers.add': '接続を追加',
  'workbench.variables.secretManagers.empty': 'シークレットマネージャーの接続はまだありません',
  'workbench.variables.secretManagers.emptyHint':
    'シークレットマネージャーを一度接続すると、ボールトのエントリはそれを通じてパスでシークレットを参照し、シークレットはリクエストの実行時にのみ取得されます。',
  'workbench.variables.secretManagers.header.label': '名前',
  'workbench.variables.secretManagers.header.provider': 'プロバイダー',
  'workbench.variables.secretManagers.header.target': 'アカウントまたはサーバー',
  'workbench.variables.secretManagers.header.status': '状態',
  'workbench.variables.secretManagers.row.test': 'テスト',
  'workbench.variables.secretManagers.row.edit': '編集',
  'workbench.variables.secretManagers.row.remove': '削除',
  'workbench.variables.secretManagers.form.provider': 'プロバイダー',
  'workbench.variables.secretManagers.form.label': '名前',
  'workbench.variables.secretManagers.form.labelPlaceholder': '仕事',
  'workbench.variables.secretManagers.form.save': '保存',
  'workbench.variables.secretManagers.form.cancel': 'キャンセル',
  'workbench.variables.secretManagers.form.incomplete': '必須項目を入力してください。',
  'workbench.variables.secretManagers.test.ok': '接続しました — {label} はこのデバイスで承認されています。',
  'workbench.variables.secretManagers.test.failed': '接続できませんでした: {detail}',
  'workbench.variables.secretManagers.saveFailedDetail': '接続を保存できませんでした: {message}',
  'workbench.variables.secretManagers.browserNote':
    'シークレットマネージャーの接続はデスクトップアプリにあります。追加やテストはそちらで行ってください。',
  'workbench.variables.secretManagers.browserNoteConnected':
    'これらの接続はデスクトップアプリのものです。ここからテストできます。追加や編集はデスクトップアプリで行ってください。',
  'workbench.variables.table.smInfo.exampleCaption': '接続と参照の例',
  'workbench.variables.table.smInfo.referenceTitle': '参照',
  'workbench.variables.table.smInfo.fieldsHeading': 'フィールド',
  'workbench.variables.table.smInfo.reference':
    'マネージャー内の 1 つのシークレットへのパスです。値はリクエストの実行時にのみ接続を通じて取得され、ここに保存されることはありません。',
  'workbench.variables.table.smInfo.label':
    'この接続に付けるあなた自身の名前です。ボールト行の接続セレクターに表示され、マネージャーに送られることはありません。',
  'workbench.variables.table.smInfo.provider.onepassword':
    'シークレットは 1Password に残ります。ボールトのエントリは vault、アイテム、フィールドを指定します。値はリクエストの実行時にのみ、このデバイスの 1Password アプリ（承認を求められます）またはサービスアカウントトークンを通じて取得されます。',
  'workbench.variables.table.smInfo.provider.bitwarden':
    'シークレットは Bitwarden Secrets Manager に残ります。ボールトのエントリはシークレットを ID で指定します。値はリクエストの実行時にのみ、このデバイスが保持するマシンアカウントのアクセストークンで取得されます。',
  'workbench.variables.table.smInfo.provider.oskeychain':
    'シークレットはこのコンピューターの資格情報ストア（macOS のキーチェーン、Windows の資格情報マネージャー、Linux の Secret Service）に残ります。ボールトのエントリはサービスとアカウントを指定します。値はリクエストの実行時にのみ読み取られます。',
  'workbench.variables.table.smInfo.provider.awssm':
    'シークレットは AWS Secrets Manager に残ります。ボールトのエントリはシークレットと、必要に応じてステージを指定します。値はリクエストの実行時にのみ、このデバイスが保持する AWS 認証情報で取得されます。',
  'workbench.variables.table.smInfo.provider.azurekv':
    'シークレットは Azure Key Vault に残ります。ボールトのエントリは 1 つの Key Vault 内のシークレットと、必要に応じてバージョンを指定します。値はリクエストの実行時にのみ、このデバイスが保持する Azure の ID で取得されます。',
  'workbench.variables.table.smInfo.provider.hashivault':
    'シークレットは HashiCorp Vault に残ります。ボールトのエントリはマウント、パス、キーを指定します。値はリクエストの実行時にのみ、選択した認証方式でサーバーから取得されます。',
  'workbench.variables.table.smInfo.connection.onepassword.account':
    '1Password アプリのサイドバーに表示されているとおりのアカウント名です。アプリはこの名前で照合します。',
  'workbench.variables.table.smInfo.connection.onepassword.auth':
    'このデバイスのサインイン方法です。1Password デスクトップアプリ（セッションごとに承認を求められ、利用可能なら Touch ID を使います）か、アプリのないマシン向けにこのアプリの環境変数 OP_SERVICE_ACCOUNT_TOKEN から読み取るサービスアカウントトークンです。',
  'workbench.variables.table.smInfo.connection.bitwarden.serverUrl':
    'bitwarden.com を使う場合は空のままにします。セルフホストまたは EU のサーバーならそのアドレスを指定します。',
  'workbench.variables.table.smInfo.connection.awssm.profile':
    'このデバイスの AWS 認証情報ファイルにある名前付きプロファイルです。空ならデフォルトの認証情報チェーンを使います。',
  'workbench.variables.table.smInfo.connection.awssm.region':
    'シークレットがあるリージョンです。空ならプロファイルまたは環境のデフォルトリージョンを使います。',
  'workbench.variables.table.smInfo.connection.azurekv.vaultUrl':
    'Key Vault 自体の URL（https://<name>.vault.azure.net）です。Key Vault ごとに 1 つの接続を作ります。',
  'workbench.variables.table.smInfo.connection.hashivault.serverUrl':
    'HashiCorp Vault サーバーのアドレス（ポートを含む）です。',
  'workbench.variables.table.smInfo.connection.hashivault.namespace':
    'Enterprise サーバーの名前空間です。空ならルート名前空間を使います。',
  'workbench.variables.table.smInfo.connection.hashivault.authMethod':
    'このデバイスがサーバーに認証する方法です。トークン、AppRole、または ID プロバイダー経由の OIDC から選びます。',
  'workbench.variables.table.smInfo.locator.onepassword.vault':
    'アイテムを含む 1Password の vault を名前で指定します。',
  'workbench.variables.table.smInfo.locator.onepassword.item': '1Password に表示されているアイテムのタイトルです。',
  'workbench.variables.table.smInfo.locator.onepassword.field':
    'アイテム内のフィールドです。password、credential、またはカスタムフィールドのラベルを指定し、フィールドがセクション内にある場合は セクション/フィールド と書きます。',
  'workbench.variables.table.smInfo.locator.bitwarden.secretId':
    'Bitwarden Secrets Manager でのシークレットの ID（そのページに表示される UUID）です。',
  'workbench.variables.table.smInfo.locator.oskeychain.service':
    'エントリが保存されているサービスです。キーチェーンアクセスでのアイテム名、または資格情報マネージャーでのターゲットにあたります。',
  'workbench.variables.table.smInfo.locator.oskeychain.account': 'そのエントリのアカウント名です。',
  'workbench.variables.table.smInfo.locator.awssm.name': 'シークレットの名前、または完全な ARN です。',
  'workbench.variables.table.smInfo.locator.awssm.stage':
    '読み取るステージングラベルです。空なら AWSCURRENT を読み取ります。',
  'workbench.variables.table.smInfo.locator.azurekv.name': 'Key Vault 内のシークレットの名前です。',
  'workbench.variables.table.smInfo.locator.azurekv.version':
    '読み取る特定のバージョンです。空なら最新を読み取ります。',
  'workbench.variables.table.smInfo.locator.hashivault.mount':
    'シークレットエンジンのマウントパスです。デフォルトの KV エンジンなら secret です。',
  'workbench.variables.table.smInfo.locator.hashivault.path': 'そのマウント配下のシークレットへのパスです。',
  'workbench.variables.table.smInfo.locator.hashivault.key': '値を読み取るシークレット内のキーです。',
  'workbench.variables.table.certPlaceholder': '証明書（PEM）',
  'workbench.variables.table.certKeyPlaceholder': '秘密鍵（PEM）',
  'workbench.variables.table.passphrasePlaceholder': '鍵のパスフレーズ（省略可）',
  'workbench.variables.table.showCertificate': '証明書を表示',
  'workbench.variables.table.hideCertificate': '証明書を隠す',
  'workbench.variables.table.seedPlaceholder': 'Base32 の seed',
  'workbench.variables.table.showSeed': 'seed を表示',
  'workbench.variables.table.hideSeed': 'seed を隠す',
  'workbench.variables.table.totpSummary': '{algorithm} · {digits} 桁 · {period} 秒',
  'workbench.variables.table.totpSummaryIssuer': '{algorithm} · {digits} 桁 · {period} 秒 · {issuer}',
  'workbench.variables.table.issuerPlaceholder': '発行者',

  // ── Shared page chrome ──────────────────────────────────────────────
  'workbench.variables.variablesCount': '変数（{count}）',

  // ── Workspace variables page ────────────────────────────────────────
  'workbench.variables.workspace.title': 'ワークスペース変数',
  'workbench.variables.workspace.description':
    'このワークスペースのすべての環境で共有されます。最も低い優先度で、コレクション、環境、vault のスコープに上書きされます。',
  'workbench.variables.workspace.saveFailed': 'ワークスペース変数の保存に失敗しました',
  'workbench.variables.workspace.saveFailedDetail': 'ワークスペース変数の保存に失敗しました：{message}',

  // ── Environment page ────────────────────────────────────────────────
  'workbench.variables.environment.notFound': '環境が見つかりません。',
  'workbench.variables.environment.activeTag': 'アクティブ',
  'workbench.variables.environment.defaultTag': 'デフォルト',
  'workbench.variables.environment.defaultTooltip':
    'アクティブな環境に変数がないとき、リゾルバーはここにフォールバックします。',
  'workbench.variables.environment.setActive': 'アクティブに設定',
  'workbench.variables.environment.setDefault': 'デフォルトに設定',
  'workbench.variables.environment.unsetDefault': 'デフォルトを解除',
  'workbench.variables.environment.setDefaultTooltip':
    'デフォルトに設定します。アクティブな環境に変数がないとき、リゾルバーはここにフォールバックします。',
  'workbench.variables.environment.unsetDefaultTooltip':
    'デフォルトを解除します。リゾルバーはこの環境へのフォールバックをやめます。',
  'workbench.variables.environment.deletedElsewhere': '環境が別のタブから削除されました',
  'workbench.variables.environment.updateFailed': '環境の更新に失敗しました',
  'workbench.variables.environment.updateFailedDetail': '環境の更新に失敗しました：{message}',

  // ── Collection variables page ───────────────────────────────────────
  'workbench.variables.collection.descriptionRule':
    'このコレクション内のすべてのルールで使える変数です。環境と vault のスコープに上書きされ、ワークスペースのスコープを上書きします。平文で保存されるため、シークレットには Vault を使ってください。',
  'workbench.variables.collection.descriptionRequest':
    'このコレクション内のすべてのリクエストで使える変数です。環境と vault のスコープに上書きされ、ワークスペースのスコープを上書きします。平文で保存されるため、シークレットには Vault を使ってください。',
  'workbench.variables.collection.descriptionTemplate':
    'このコレクション内のすべてのテンプレートで使える変数です。環境と vault のスコープに上書きされ、ワークスペースのスコープを上書きします。平文で保存されるため、シークレットには Vault を使ってください。',
  'workbench.variables.collection.deletedElsewhere': 'コレクションが別のタブから削除されました',
  'workbench.variables.collection.saveFailed': 'コレクション変数の保存に失敗しました',
  'workbench.variables.collection.saveFailedDetail': 'コレクション変数の保存に失敗しました：{message}',

  // ── Vault page ──────────────────────────────────────────────────────
  'workbench.variables.vault.title': 'Vault',
  'workbench.variables.vault.infoBanner':
    'Vault のシークレットは保存時に暗号化され、このデバイスから決して出ず、他のすべてのスコープより優先されます。',
  'workbench.variables.vault.trustedRootsNote':
    'CA 証明書をお探しですか？信頼された証明書はシークレットではなくワークスペースのデータで、専用のタブにあります。',
  'workbench.variables.vault.trustedRootsLink': '信頼された証明書を開く',
  'workbench.variables.vault.secretManagersNote':
    'シークレットマネージャーのアカウントやサーバーはデバイス設定であり、ボールトのエントリではありません。',
  'workbench.variables.vault.secretManagersLink': 'シークレットマネージャーを開く',
  'workbench.variables.vault.cipherLocked':
    'シークレットのストレージがロックされています。システムがキーチェーンへのアクセスを拒否したため、このセッションでは vault のシークレットを読み書きできません。',
  'workbench.variables.vault.cipherLockedRelaunch': 'アプリを再起動',
  'workbench.variables.vault.lockedTitle': 'Vault がロックされています。保存時の鍵が失われました',
  'workbench.variables.vault.lockedDescription':
    'この vault のシークレットはまだこのデバイスに保存されていますが、もう復号できません。それらを封印した保存時の鍵がなくなりました（ブラウザーデータの消去、新しいプロファイル、または拡張機能の鍵のリセット）。新しいエントリが封印されたデータを上書きしないよう、編集は無効になっています。vault のロックを解除するにはシークレットを再入力してください。既存のエントリは置き換えられます。',
  'workbench.variables.vault.secretsCount':
    'シークレット（{strings} 件の string · {totps} 件の TOTP · {certs} 件の証明書 · {refs} 件のシークレットマネージャー）',
  'workbench.variables.vault.saveFailed': 'vault の保存に失敗しました',
  'workbench.variables.vault.saveFailedDetail': 'vault の保存に失敗しました：{message}',

  // ── Live variables list page ────────────────────────────────────────
  'workbench.variables.live.title': 'ライブ変数',
  'workbench.variables.live.newVariable': '新しいライブ変数',
  'workbench.variables.live.descriptionPrefix':
    '各バインディングは、名前をワークフロー（スケジュール実行されるリクエストチェーン）のキャプチャに対応付けます。ルールとリクエストでの参照は次のとおりです：',
  'workbench.variables.live.descriptionSuffix': '.',
  'workbench.variables.live.headerName': '名前',
  'workbench.variables.live.headerValue': '値',
  'workbench.variables.live.headerWorkflow': 'ワークフロー',
  'workbench.variables.live.empty':
    'ライブ変数はまだありません。作成して、名前をワークフローのキャプチャ値にバインドしてください。',
  'workbench.variables.live.draftMarker': '下書き',
  'workbench.variables.live.offMarker': 'オフ',
  'workbench.variables.live.overrideMarker': '上書き',
  'workbench.variables.live.clickEyeToReveal': '目のアイコンをクリックすると表示',
  'workbench.variables.live.showValue': '値を表示',
  'workbench.variables.live.hideValue': '値を隠す',
  'workbench.variables.live.notCapturedYet': 'まだキャプチャされていません',
  'workbench.variables.live.missingWorkflow': 'ワークフローがありません',
  'workbench.variables.live.refreshNow': '今すぐワークフローを更新',
  'workbench.variables.live.refreshAria': '{name} を更新',
  'workbench.variables.live.editBinding': 'バインディングを編集（名前 / 有効 / 上書き）',
  'workbench.variables.live.editAria': '{name} を編集',
  'workbench.variables.live.delete': '削除',
  'workbench.variables.live.deleteAria': '{name} を削除',
  'workbench.variables.live.deleteFailed': '「{name}」の削除に失敗しました',

  // ── Variable Scope tool window (Scope panel) ────────────────────────
  'workbench.variables.panel.scope.vault': 'Vault',
  'workbench.variables.panel.scope.environment': '環境',
  'workbench.variables.panel.scope.collection': 'コレクション',
  'workbench.variables.panel.scope.workspace': 'ワークスペース',
  'workbench.variables.panel.scope.live': 'Live',
  'workbench.variables.panel.inContextTitle': 'スコープ内',
  'workbench.variables.panel.inContextTitleNamed': 'スコープ内：{name}',
  'workbench.variables.panel.inContextSummary':
    'アクティブなルール、リクエスト、テンプレートが参照する変数です。それぞれすべてのスコープを通して解決されるため、実際に適用される正確な値が見えます。いずれかを開くまでは空です。',
  'workbench.variables.panel.allScopesTitle': 'すべてのスコープ',
  'workbench.variables.panel.allScopesSummary':
    'すべてのスコープにわたって定義されたすべての変数を、解決の優先順位ごとにまとめたものです。参照方法と順位はスコープの (i) を開いてください。',
  'workbench.variables.panel.sectionAboutAria': '{title} について',
  'workbench.variables.panel.scopeAboutAria': '{scope} の変数について',
  'workbench.variables.panel.scopeSummary.vault':
    'ユーザーごとのシークレットです。vault に保存され、決して同期されません。',
  'workbench.variables.panel.scopeSummary.environment':
    'アクティブな環境の変数です。デフォルト環境へのフォールバック付き。',
  'workbench.variables.panel.scopeSummary.collection': 'アクティブなコレクションをスコープとする変数です。',
  'workbench.variables.panel.scopeSummary.workspace': 'ワークスペース全体で共有される変数です。',
  'workbench.variables.panel.scopeSummary.live': 'ワークフローに支えられた値で、最新の実行から解決されます。',
  'workbench.variables.panel.scopeInfo.title': '{label}{qualifier}',
  'workbench.variables.panel.scopeInfo.qualifierSecret': 'シークレット',
  'workbench.variables.panel.scopeInfo.qualifierVariable': '変数',
  'workbench.variables.panel.scopeInfo.writePrefix': '書き方：',
  'workbench.variables.panel.scopeInfo.liveOnlyMiddle': 'のみ。裸の',
  'workbench.variables.panel.scopeInfo.orJustMiddle': 'または単に',
  'workbench.variables.panel.scopeInfo.sentenceEnd': '.',
  'workbench.variables.panel.scopeInfo.barePrefix': '裸の',
  'workbench.variables.panel.scopeInfo.bareSuffix': 'は優先順位で解決されます：',
  'workbench.variables.panel.scopeInfo.liveOutside': 'Live はこの順序の外にあります。',
  'workbench.variables.panel.env.subtitleActiveDefault': '{active} · デフォルト：{default}',
  'workbench.variables.panel.env.subtitleNoneDefault': '環境なし · デフォルト：{default}',
  'workbench.variables.panel.env.subtitleNone': '環境なし',
  'workbench.variables.panel.env.editTooltip': '環境変数のエディターを開く',
  'workbench.variables.panel.env.createTooltip': '最初の環境を作成',
  'workbench.variables.panel.env.selectTooltip': 'アクティブな環境を選択',
  'workbench.variables.panel.collection.noneActive': 'アクティブなコレクションがありません',
  'workbench.variables.panel.live.resolvedCount': '{resolved}/{total} 件解決済み',
  'workbench.variables.panel.live.noneDefined': 'ライブ変数は定義されていません',
  'workbench.variables.panel.action.edit': '編集',
  'workbench.variables.panel.action.editTooltip': '{scope} の変数エディターを開く',
  'workbench.variables.panel.action.create': '作成',
  'workbench.variables.panel.action.select': '選択',
  'workbench.variables.panel.emptyScopeSecrets': 'シークレットは定義されていません。',
  'workbench.variables.panel.emptyScopeVariables': '変数は定義されていません。',
  'workbench.variables.panel.openHint': 'リクエストまたはルールを開くと、それが参照する変数が表示されます。',
  'workbench.variables.panel.noneReferenced': 'この{noun}で参照されている変数はありません。',
  'workbench.variables.panel.noun.rule': 'ルール',
  'workbench.variables.panel.noun.request': 'リクエスト',
  'workbench.variables.panel.noun.template': 'テンプレート',
  'workbench.variables.panel.allResolved': ({ count }, locale) =>
    plural(locale, Number(count), { other: '{count} 件の変数すべてが解決済み' }),
  'workbench.variables.panel.unresolvedCount': '{count} 件未解決',
  'workbench.variables.panel.valueUnresolved': '未解決',
  'workbench.variables.panel.valueEmpty': '（空）',
  'workbench.variables.panel.showValue': '値を表示',
  'workbench.variables.panel.hideValue': '値を隠す',
  'workbench.variables.panel.copyValue': '値をコピー',
  'workbench.variables.panel.copied': 'コピーしました',
  'workbench.variables.panel.errors.title': '解決の問題（{count}）',
  'workbench.variables.panel.errors.referenceTooltip': '{{…}} 内の生の参照',
  'workbench.variables.panel.errors.reason.unresolved': '未解決',
  'workbench.variables.panel.errors.reason.unsetInScope': 'スコープ外',
  'workbench.variables.panel.errors.reason.unknownNamespace': '不明な名前空間',
  'workbench.variables.panel.errors.reason.stepOutOfContext': 'ステップ参照がスコープ外',
  'workbench.variables.panel.errors.reason.callOutOfContext': '呼び出し参照がスコープ外',
  'workbench.variables.panel.errors.reason.mockOutOfContext': 'モック参照がスコープ外',
  'workbench.variables.panel.errors.reason.mockNotRunning': 'モック未実行',
  'workbench.variables.panel.errors.reason.mockNoPlace': 'ここではモックを実行不可',
  'workbench.variables.panel.errors.reason.mockUnasked': 'デスクトップアプリが応答なし',
  'workbench.variables.panel.errors.reason.mockUnreachable': 'モックに到達不可',
  'workbench.variables.panel.errors.reason.empty': '空',
  'workbench.variables.panel.errors.reason.invalidResolvedValue': '無効な値',
  'workbench.variables.panel.errors.reason.secretAuthorizationRequired': '認可が必要',
  'workbench.variables.panel.errors.reason.secretNotFound': 'シークレットが見つかりません',
  'workbench.variables.panel.errors.reason.secretUnavailable': 'マネージャーが利用不可',
  'workbench.variables.panel.errors.reason.secretBrokerUnreachable': 'デスクトップアプリ未接続',

  // ── TOTP preview (workbench-pane-shared component) ─────────────────
  'workbench.totpPreview.copyCode': 'コードをコピー',
  'workbench.totpPreview.copied': 'コピーしました',
  'workbench.totpPreview.refreshesTooltip': '{seconds} 秒後に更新',
  'workbench.totpPreview.refreshesAria': 'TOTP コードは {seconds} 秒後に更新されます',
} as const satisfies Catalog;
