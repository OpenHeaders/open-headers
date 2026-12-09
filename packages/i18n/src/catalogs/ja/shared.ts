/**
 * Shared namespace — Japanese. Mirrors `catalogs/en/shared.ts` key for
 * key; see that file for the namespace rules. Register contract for the
 * ja catalogs (pattern-setter): polite です・ます in every sentence
 * (never plain だ・である); labels, buttons and menu rows are bare
 * nouns or dictionary-form verbs (保存, 閉じる), never imperatives;
 * requests to the user read ～してください. Full-width punctuation
 * 、。：？！（） in prose; the en aside dash restructures into 。or ：
 * and, where kept, renders as an unspaced full-width —; half-width
 * punctuation stays inside code/wire fragments and raw tokens; a
 * half-width space separates Latin/digit tokens from Japanese text
 * (zh-CN law carries); UI labels quoted in prose use 「」 (en's “” and
 * "" alike); JSON-wire quotes stay ASCII. Katakana loanwords for dev
 * nouns with the JIS long-vowel mark kept (サーバー, ヘッダー, ブラウザー,
 * ユーザー, エディター, フォルダー — never サーバ); en's unspaced
 * `{percent}%` figure style kept. Plurals are `other`-only (CLDR ja);
 * counters mint per noun — 件 for rules. Dev nouns retain English
 * liberally: the glossary raw-token laws carry over unchanged
 * (WebSocket, URL, token lowercase raw). Mints: ワークスペース =
 * workspace; バックエンド = back-end; ハンドシェイク = handshake;
 * ペアリング = pair; 切り替え = Switch; 設定 = Settings; ポップアップ =
 * popup; プローブ = probe; デスクトップアプリ = desktop app.
 */

import { plural } from '../../runtime';
import type { Catalog } from '../../types';

export const shared = {
  'shared.action.save': '保存',
  'shared.action.cancel': 'キャンセル',
  'shared.action.close': '閉じる',
  'shared.action.copy': 'コピー',
  'shared.action.remove': '削除',
  'shared.action.openWindowsSettings': 'Windows の設定を開く',
  'shared.permissions.readOnlyLine': 'このワークスペースは閲覧のみ可能です。ここでの変更は保存されません。',
  'shared.toast.copiedToClipboard': 'クリップボードにコピーしました',
  'shared.toast.copyFailed': 'クリップボードへのアクセスが拒否されました。値を手動でコピーしてください',
  'shared.count.rules': ({ count }, locale) => plural(locale, Number(count), { other: '{count} 件のルール' }),

  // ── Top-level error boundary ─────────────────────────────────────────
  'shared.errorBoundary.title': '問題が発生しました',
  'shared.errorBoundary.reload': '再読み込み',
  'shared.errorBoundary.rootSubtitle':
    'Open Headers で回復できないエラーが発生しました。再読み込みして続行してください。データは安全です。',
  'shared.errorBoundary.reportIssue': '問題を報告',
  'shared.errorBoundary.communityChat': 'Discord でチャット',
  'shared.errorBoundary.unit.tabTitle': 'このタブでエラーが発生しました',
  'shared.errorBoundary.unit.windowTitle': 'このツールウィンドウでエラーが発生しました',
  'shared.errorBoundary.unit.hint': 'アプリの他の部分は引き続き動作します。再読み込みすると再度マウントされます。',
  'shared.errorBoundary.unit.closeTab': 'タブを閉じる',
  'shared.errorBoundary.unit.hideWindow': 'ウィンドウを隠す',

  // ── Invalidated-context notice (DevTools panel orphan watch) ────────
  'shared.contextInvalidated.title': 'Open Headers が更新または再読み込みされました',
  'shared.contextInvalidated.body': '続行するには DevTools を閉じてから開き直してください。',
} as const satisfies Catalog;
