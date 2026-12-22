/**
 * Host capability registry — the seam between shared UI code and the
 * platform-specific features each shell happens to support. Conceptually
 * the same shape as the other host-neutral seams (`hostBridge`,
 * `hostLogger`, `hostStorage`): UI imports the capability accessor and
 * doesn't care which shell is running.
 *
 * **Why this exists.** The shared `@openheaders/ui` package is
 * chrome-free; it can't assume the host has a popup, a tray, a
 * declarativeNetRequest engine, or a multi-window model. Hosts (the
 * desktop renderer, the extension popup / panel / sidepanel, a future
 * web app) install only the capabilities they support at boot;
 * everything else reads as `undefined`, and shared code branches
 * cleanly off `hasCapability`.
 *
 * **Compared to `hostBridge`.** `hostBridge` is a single typed RPC
 * channel. Capabilities are a heterogeneous map of named features with
 * varying signatures (sync state readers, async one-shots, subscription
 * registrations). Anything that's universal to every host long-term
 * belongs in a dedicated seam (`hostBridge`, `hostStorage`, …);
 * anything that's optional per host belongs here.
 *
 * **What a capability is.** A typed function value. Optional in the
 * {@link Capabilities} interface (`name?: signature`) means the
 * capability is host-specific; required means every shell must
 * register it (typecheck doesn't enforce this — it's a contract).
 *
 * **Usage.**
 *
 * ```ts
 * // boot — desktop renderer
 * registerCapability('getActiveWorkspaceId', () =>
 *   hostBridge.call('getActiveWorkspaceId'));
 *
 * // shared UI
 * const probe = getCapability('getActiveWorkspaceId');
 * if (probe) {
 *   const { activeWorkspaceId } = await probe();
 *   …
 * }
 * ```
 *
 * Calling twice replaces the prior implementation — tests use this to
 * swap in fakes; production code installs once at boot.
 */

import type { ChangelogIndexRow } from '../changelog-feed';
import type { DiagnosticsLogFile } from '../diagnostics/bundle';
import type { DiagnosticsRoot } from '../diagnostics/redact';
import type { ProbeConnectionResult, ProbeOptions } from '../identity/probe-connection';
import type { LocalDataRemovalResult } from '../protocol/channels/local-data';
import type { PackageSwitchState } from '../protocol/channels/package-switch';
import type { CompanionRevealTarget } from '../protocol/messages';
import type { PublicWorkspaceSnapshotSummary } from '../protocol/public-workspace-snapshot';
import type {
  EditedRequest,
  RequestToEditAnswer,
  SendAgainAnswer,
  SendEditedAnswer,
  SentBodyAnswer,
  StreamSendAnswer,
  StreamSendMessage,
} from '../request-lifecycle';
import type { ScriptExecutionMode } from '../scripts';

/**
 * The online release-history reader behind
 * {@link Capabilities.whatsNewHistory}. Both verbs are enhancement-only
 * reads of the static changelog feed and answer null on ANY failure
 * (offline, non-200, unparseable) — callers hide the history section,
 * never surface an error; the bundled current entry is the floor.
 */
export interface WhatsNewHistoryApi {
  /** This host's stream view rows, newest first; null = feed unreachable. */
  list(): Promise<readonly ChangelogIndexRow[] | null>;
  /** One release's prose body (asset URLs absolute); null = absent/unreachable. */
  entryBody(version: string): Promise<string | null>;
}

/**
 * Why an Inspect window stays where it is though another tab is in front:
 * the tab is one it cannot show, or its page holds an unsaved edit that a
 * move would drop.
 */
export type HeldInspectorWindowStays = 'cannot-show' | 'unsaved-edit';

/**
 * What a panel page shows of the Inspect window it is held in, read through
 * {@link Capabilities.heldInspectorWindow}.
 */
export interface HeldInspectorWindowView {
  /**
   * The tab the window is on: its name, in the page's own words, the host
   * of its address, and where its site's icon is read from (`null` = it has
   * none). `null` while the window holds no tab.
   */
  readonly tab: {
    readonly id: number;
    readonly title: string;
    readonly host: string;
    readonly iconUrl: string | null;
  } | null;
  /** Whether the window moves to the tab in front. */
  readonly follow: boolean;
  /** Why the window stays where it is though another tab is in front (`null` = it does not). */
  readonly stays: HeldInspectorWindowStays | null;
  /**
   * The browser window the person was last in — the one whose active tab
   * counts as focused. Never the Inspect window itself. `null` = none known.
   */
  readonly focusedWindowId: number | null;
}

/** A tab of a browser window, as {@link Capabilities.browserWindows} lists it. */
export interface BrowserTabView {
  readonly tabId: number;
  /** Its name, in the page's own words — shown as text, cut to length. */
  readonly title: string;
  /** Where its site's icon is read from on this page (`null` = it has none, or the host shows none). */
  readonly iconUrl: string | null;
  /** Whether it is the active tab of its window. */
  readonly active: boolean;
}

/** A browser window and its tabs, in their order in the window. */
export interface BrowserWindowView {
  readonly windowId: number;
  readonly tabs: readonly BrowserTabView[];
}

/** The reader behind {@link Capabilities.browserWindows}. */
export interface BrowserWindowsApi {
  /** The windows as last read — the same list until it changes. Empty before the first read. */
  get(): readonly BrowserWindowView[];
  /**
   * Hear the list change. The browser is read only while someone listens:
   * the first listener starts the read, the last to leave stops it. Returns
   * the unsubscribe handle.
   */
  subscribe(onChange: () => void): () => void;
}

/** The reader behind {@link Capabilities.heldInspectorWindow}. */
export interface HeldInspectorWindowApi {
  /**
   * The view as it stands — the same object until it changes. `null` while
   * the host holds no such window on this page.
   */
  get(): HeldInspectorWindowView | null;
  /** Hear the view change. Returns the unsubscribe handle. */
  subscribe(onChange: () => void): () => void;
  /**
   * Ask the host to turn following on or off. `ok: false` — the host did
   * not take the ask. The view changes when the host's own record does.
   */
  setFollow(follow: boolean): Promise<{ ok: boolean }>;
  /**
   * Tell the host whether the page holds an edit not yet saved: while it
   * does the host keeps the window on its tab. `ok: false` — the host did
   * not take the word.
   */
  setUnsaved(unsaved: boolean): Promise<{ ok: boolean }>;
}

/**
 * Input to {@link Capabilities.pairWithCode}. `url` is the back-end's
 * WebSocket URL exactly as the user configured it (`backend.url`); the
 * host implementation derives the matching HTTP origin for the daemon's
 * `/pair/<code>/confirm` route, which rides the same bound socket.
 */
export interface PairWithCodeInput {
  /** The configured back-end WebSocket URL, e.g. `ws://127.0.0.1:8137`. */
  readonly url: string;
  /** The numeric pairing code the daemon displayed. */
  readonly code: string;
  /** Optional label recorded against the minted token (Known devices, A6). */
  readonly deviceLabel?: string;
}

/**
 * Result of a code→token exchange. `unknown`/`expired`/`consumed` mirror
 * the daemon's pairing-state reasons; `unreachable`/`error` are
 * client-side transport faults (back-end down, bad URL, non-JSON reply).
 */
export type PairWithCodeResult =
  | { readonly ok: true; readonly token: string; readonly tokenId: string }
  | {
      readonly ok: false;
      readonly reason: 'unknown' | 'expired' | 'consumed' | 'unreachable' | 'error';
      readonly message?: string;
    };

/**
 * The client side of a person's sign-in from a native client (the
 * client sign-in plan §14.9): the client is a registered PUBLIC OAuth
 * 2.0 client of the server's own authorization server. `start` reads
 * the server's metadata and answers which grant the host is running:
 *
 *   - `redirect` — the authorization code grant with PKCE: the host
 *     has opened the authorize URL in a browser (the system browser,
 *     or the identity API's window) and will collect the redirect
 *     itself; the person sees nothing here but a waiting state.
 *   - `device` — the device authorization grant (RFC 8628): the person
 *     is shown the user code and the verification link (the browser
 *     open is a convenience; the link may be pasted anywhere).
 *
 * Either way the step polls the `handle` until the flow settles; the
 * `approved` answer carries the bound session credential ONCE, and it
 * rides the same candidate → HELLO → persist path a pasted token rides.
 * `expiresAt` is epoch ms.
 */
export interface ServerSignInStartInput {
  /** The configured back-end WebSocket URL, e.g. `ws://10.0.0.5:8137`. */
  readonly url: string;
  /** Optional label the server's consent page names the device by (≤ 64 chars). */
  readonly deviceLabel?: string;
}

/**
 * `too-many-pending` is the server's cap on waiting sign-ins (retry in
 * a few minutes, not a throttle); `throttled` is the admission limiter
 * refusing this peer for now; `forbidden` is the admission matrix
 * refusing the caller (a foreign page); `offline` nothing answered;
 * `error` a malformed answer, a non-`ws(s)` URL, or a server whose
 * metadata names no grant this client can use.
 */
export type ServerSignInStartResult =
  | { readonly ok: true; readonly kind: 'redirect'; readonly handle: string; readonly expiresAt: number }
  | {
      readonly ok: true;
      readonly kind: 'device';
      readonly handle: string;
      readonly userCode: string;
      readonly verificationUri: string;
      /** `verification_uri_complete` — the link that carries the code. */
      readonly verificationUriComplete: string;
      readonly expiresAt: number;
      /** The server's poll cadence in seconds — a CLI sleeps this long before its first poll. */
      readonly intervalSeconds: number;
    }
  | { readonly ok: false; readonly reason: 'too-many-pending' | 'throttled' | 'forbidden' | 'offline' | 'error' };

export interface ServerSignInPollInput {
  /** The handle `start` answered — never a code, never the verifier. */
  readonly handle: string;
}

/**
 * `pending` carries how long to wait before the next poll (the device
 * grant's `interval`, grown by every `slow_down`; a poll made early is
 * answered without a dial). `approved` carries the bound session secret
 * exactly once. `abandoned` is the browser leg ending without an
 * approval (the window closed, the redirect malformed). `unknown` is a
 * handle this host does not hold (a restarted host, or the server
 * refusing the device code as unknown); `offline` is a transport fault
 * worth polling past until the flow's own expiry.
 */
export type ServerSignInPollResult =
  | { readonly status: 'pending'; readonly retryAfterMs: number }
  | { readonly status: 'approved'; readonly secret: string }
  | { readonly status: 'denied' }
  | { readonly status: 'expired' }
  | { readonly status: 'abandoned' }
  | { readonly status: 'unknown' }
  | { readonly status: 'offline' };

export interface ServerSignInSignOutInput {
  readonly url: string;
  /** The session credential to revoke — the client's own sign-out. */
  readonly token: string;
}

/**
 * What a GET of a meta route came back with. `json` is a JSON 2xx — the
 * only answer a parser reads. `other` is any other HTTP answer, with
 * its status: a page, a refusal, another product at the address. `none`
 * is no HTTP answer at all — a dead socket, a name that does not
 * resolve, the abort.
 */
export type ServerMetaRead =
  | { readonly answer: 'json'; readonly payload: unknown }
  | { readonly answer: 'other'; readonly status: number }
  | { readonly answer: 'none' };

export interface ServerSignInApi {
  start(input: ServerSignInStartInput): Promise<ServerSignInStartResult>;
  poll(input: ServerSignInPollInput): Promise<ServerSignInPollResult>;
  /** Forget an in-flight handle — the step's Cancel; the server's record expires on its own clock. */
  cancel(input: ServerSignInPollInput): Promise<void>;
  /** RFC 7009 revocation of the presented credential; `ok` false when the server did not take it. */
  signOut(input: ServerSignInSignOutInput): Promise<{ readonly ok: boolean }>;
  /**
   * A GET of `path` on the back-end's HTTP origin — the seam the shared
   * gate resolver and the address check read the three meta routes
   * through. Only a JSON 2xx carries a payload; the gate's parsers fail
   * every other answer towards the safe reading, and the check tells an
   * address that answered something else from one that answered nothing.
   */
  fetchMeta(input: { readonly url: string; readonly path: string }): Promise<ServerMetaRead>;
}

/**
 * Result of one {@link Capabilities.nmAutoPair} attempt. `refused` is
 * the daemon's identity chain saying no (unsigned browser, unlisted
 * signer); `unreachable` means the host ran but no daemon answered;
 * `unavailable` means no native host is registered at all (desktop not
 * installed, no NM permission). The token, when granted, is a minted
 * `nmSession` secret ready to write into `backend.authToken`.
 */
export type NmAutoPairResult =
  | { readonly ok: true; readonly token: string; readonly browser: string }
  | { readonly ok: false; readonly reason: 'refused' | 'unreachable' | 'unavailable' };

/**
 * What the NM presence probe learned. `present` — a registered host
 * binary exists and runs (any framed answer proves it; a spawn error
 * refutes it). `anchored` — that host could actually launch the app it
 * shipped with: a host running from the dev layout has no install root
 * and reports `anchored: false`, so launch affordances know not to
 * offer a gesture that is guaranteed to refuse. Never `anchored`
 * without `present`.
 */
export interface NmHostPresenceVerdict {
  readonly present: boolean;
  readonly anchored: boolean;
}

/**
 * A newer app build the host knows about. `version` is the display
 * string ("2026.7.2"); `url` is where the user gets it (release page
 * or direct installer download). Hosts with an in-app updater (the
 * desktop app) omit `url` — the affordance then routes to the
 * Settings update row, where download/restart run in-app.
 */
export interface AppUpdateInfo {
  readonly version: string;
  readonly url?: string;
}

/**
 * A caller-chosen shell for {@link TerminalHostApi.spawn} — a terminal
 * profile. The host still owns the environment (TERM etc.) and falls
 * back to its defaults for anything omitted; `cwd` falls back to the
 * home directory when absent or unusable.
 */
export interface TerminalSpawnProfile {
  readonly shell: string;
  readonly args: readonly string[];
  readonly cwd?: string;
}

/**
 * Options for {@link TerminalHostApi.spawn}. Without `profile` the host
 * owns command resolution (the user's shell, login-mode args, home cwd,
 * TERM env) — callers describe the viewport so the pty is born at the
 * right size instead of resizing on first paint, and optionally which
 * shell to run. `cwd` is the starting directory when the profile names
 * none (or there is no profile); the host still falls back to the home
 * directory when it is absent or unusable.
 */
export interface TerminalSpawnOptions {
  readonly cols: number;
  readonly rows: number;
  readonly profile?: TerminalSpawnProfile;
  readonly cwd?: string;
}

/**
 * A live pty session. `write` carries user keystrokes verbatim;
 * `onData` streams the pty's output bytes (UTF-8 decoded) in order.
 * `onExit` fires once when the child exits — after it, every other
 * call on the session is a no-op. `dispose` kills the child and
 * releases the host-side session; unmounting UI must call it.
 */
export interface TerminalSession {
  readonly id: string;
  write(data: string): void;
  resize(cols: number, rows: number): void;
  onData(listener: (data: string) => void): () => void;
  onExit(listener: (exitCode: number) => void): () => void;
  /** True while the shell has at least one live child process — lets
   *  the UI confirm before a close terminates running work. */
  hasChildren(): Promise<boolean>;
  dispose(): void;
}

/**
 * The pty surface behind the workbench Terminal tool window. A session
 * is a REAL pty running the user's shell — the embedded program can
 * never tell it isn't in a stand-alone terminal, and nothing rides a
 * side channel past it.
 */
export interface TerminalHostApi {
  spawn(options: TerminalSpawnOptions): Promise<TerminalSession>;
}

/**
 * One grant on a server workspace as the members plane projects it —
 * the owner self-service surface (the access-foundation plan §8 F4).
 * `kind`, `role`, and `origin` are wire strings wider than the
 * authoring unions: unknown values from a newer server render verbatim
 * (the forward-tolerant decode law), and the UI treats any role it
 * doesn't recognize — and any `origin` at all — as immutable.
 */
export interface WorkspaceMemberRow {
  readonly userId: string;
  readonly displayName: string;
  readonly email: string | null;
  readonly kind: string;
  readonly role: string;
  /** Provenance when the grant is managed (`'idp'` today); absent = manual. */
  readonly origin?: string;
  /** True for the serving host's own operator identity. */
  readonly operator?: boolean;
  /** True on the caller's own line; a server that predates the word says it of no line. */
  readonly self?: boolean;
}

/** An active directory principal the caller may grant — the add picker's row. */
export interface WorkspaceMemberCandidate {
  readonly userId: string;
  readonly displayName: string;
  readonly email: string | null;
  readonly kind: string;
}

export interface WorkspaceMembersListResult {
  readonly ok: boolean;
  /** The caller's own role on the workspace, verbatim; null when role-less (a server admin). */
  readonly callerRole?: string | null;
  readonly members?: readonly WorkspaceMemberRow[];
  /** Grantable principals — present only when the caller is an owner. */
  readonly candidates?: readonly WorkspaceMemberCandidate[];
  readonly reason?: string;
  readonly error?: string;
}

export interface WorkspaceMembersMutationResult {
  readonly ok: boolean;
  readonly reason?: string;
  readonly error?: string;
}

/**
 * The owner self-service member plane behind
 * {@link Capabilities.workspaceMembers}. `grant` is an upsert (add a
 * principal or change a non-owner role); both mutations are refused
 * in-band by the server unless the caller owns the workspace, and
 * owner rows / managed (`origin`-stamped) rows refuse mutation on any
 * caller — those stay on the admin plane.
 */
export interface WorkspaceMembersApi {
  list(workspaceId: string): Promise<WorkspaceMembersListResult>;
  grant(workspaceId: string, userId: string, role: 'editor' | 'viewer'): Promise<WorkspaceMembersMutationResult>;
  revoke(workspaceId: string, userId: string): Promise<WorkspaceMembersMutationResult>;
}

export interface WorkspacePublicShareStatus {
  readonly ok: boolean;
  /** The server's `publicWorkspaces` master switch. */
  readonly enabled?: boolean;
  /** ISO timestamp of the standing publication; null = none. */
  readonly publishedAt?: string | null;
  /** The stable page path (`/public/<id>`) — present when published. */
  readonly path?: string;
  /** Where the copy is read: the path on the server's own address as this host reaches it — the host's word. */
  readonly address?: string;
  readonly reason?: string;
  readonly error?: string;
}

export interface WorkspacePublicSharePreview {
  readonly ok: boolean;
  /** The review-moment summary (`PublicWorkspaceSnapshotSummary` from `@openheaders/core/protocol`). */
  readonly summary?: PublicWorkspaceSnapshotSummary;
  readonly reason?: string;
  readonly error?: string;
}

export interface WorkspacePublicShareMutationResult {
  readonly ok: boolean;
  readonly publishedAt?: string;
  readonly path?: string;
  /** Where the copy is read, as {@link WorkspacePublicShareStatus.address} says it. */
  readonly address?: string;
  readonly reason?: string;
  readonly error?: string;
}

/**
 * The public snapshot plane behind
 * {@link Capabilities.workspacePublicShare} (the access-foundation plan
 * §8 F5b). All four verbs are OWNER-gated by the server; `publish`
 * additionally refuses when the `publicWorkspaces` master switch is off
 * or the workspace's visibility is not `public`. `preview` returns the
 * review-moment summary computed from the exact projection a publish
 * would store.
 */
export interface WorkspacePublicShareApi {
  status(workspaceId: string): Promise<WorkspacePublicShareStatus>;
  preview(workspaceId: string): Promise<WorkspacePublicSharePreview>;
  publish(workspaceId: string): Promise<WorkspacePublicShareMutationResult>;
  unpublish(workspaceId: string): Promise<WorkspacePublicShareMutationResult>;
}

/**
 * The network stack that executes this surface's API requests (the
 * workbench `executeRequest` channel). `'browser'` = the browser's
 * fetch inside an extension context; `'node'` = a Node fetch stack —
 * the desktop app's main process, or the daemon a web surface is
 * connected to.
 */
export type RequestRuntimeKind = 'browser' | 'node';

/**
 * Browsers an {@link Capabilities.openUrlInBrowser} call can target —
 * the extension-store install CTAs' vocabulary.
 */
export type InstallTargetBrowser = 'chrome' | 'edge' | 'firefox';

/**
 * The top bar's palette under the active theme variant (the
 * {@link Capabilities.applyWindowChrome} payload) — what a host paints
 * on the title-bar overlay that sits inside that row. The mode itself
 * is not here: it is a persisted setting the host reads for itself.
 */
export interface WindowChrome {
  /** The top bar's background — the overlay's fill. */
  readonly background: string;
  /** The top bar's text colour — the overlay's glyphs. */
  readonly symbolColor: string;
}

/** The items of a host's own menu that mirror an action of the Keymap. */
export type MenuShortcutId = 'newItem' | 'newTab' | 'import' | 'closeTab' | 'settings';

/**
 * The Keymap's live chord for each of those items (the
 * {@link Capabilities.applyMenuShortcuts} payload), in the chord strings
 * the Keymap stores (`mod+n`, `alt+w`); empty for an action with no
 * chord.
 */
export type MenuShortcuts = Readonly<Record<MenuShortcutId, string>>;

/** One launch alias of a Windows package, as Windows keeps it now. */
export interface PackageAliasState {
  /** Whether Windows keeps the alias; false once a person switched it off. */
  readonly on: boolean;
  /** The name Windows Settings lists the alias under. */
  readonly name: string;
}

/** The {@link Capabilities.packageAliases} value. */
export interface PackageAliases {
  /** Both aliases, read from Windows at the call. */
  read(): Promise<{ readonly app: PackageAliasState; readonly helper: PackageAliasState }>;
  /** Opens the Windows Settings page that holds the alias switches. */
  openSettings(): void;
}

/** The {@link Capabilities.packageDataMove} value. */
export interface PackageDataMove {
  /** This start took in the data a move from the classic install handed over. */
  readonly takenIn: boolean;
  /** Where a move's data still lies while the package runs on a folder of its own; null where none was left. */
  readonly leftAt: string | null;
}

/** The {@link Capabilities.packageSwitch} value. */
export interface PackageSwitch {
  /** Whether a switch may begin, read from this PC and the feed at the call. */
  read(): Promise<PackageSwitchState>;
  /** Starts the switch where it may begin; answers the state it left. */
  start(): Promise<PackageSwitchState>;
}

/**
 * The universe of capabilities. Optional members (`name?:`) are
 * host-specific; required members are universal contracts every host
 * must implement.
 *
 * Grow this interface as the migration progresses. Each entry is a
 * typed function signature; the registry stores `(...args) => unknown`
 * under the hood but the accessor preserves the declared type.
 */
export interface Capabilities {
  /**
   * Resolve the runtime-active workspace id for the current surface.
   * Used by shared eager-mirror init to pin per-workspace mirrors to
   * the right id on mount. Returns `null` when no workspace is active
   * (fresh install, no seed yet).
   */
  getActiveWorkspaceId?: () => Promise<{ activeWorkspaceId: string | null }>;

  /**
   * Open a URL outside the current surface — the user's default
   * browser on desktop, a new tab on the extension. Implementations
   * decide which schemes to allow (typically http(s) + mailto).
   * Resolves with `{ ok: false, error }` when the URL is rejected or
   * the OS handoff fails.
   */
  openExternalUrl?: (url: string) => Promise<{ ok: boolean; error?: string }>;

  /**
   * Open a URL in a NAMED browser rather than the OS default — the
   * extension-install CTAs' seam: a store listing must land in the
   * browser that will install the extension, which the default-browser
   * path can't guarantee. Implementations fall back to the default
   * browser when the named one isn't installed. Registered only by
   * hosts with an OS process plane under them (the desktop renderer);
   * surfaces without it branch to {@link Capabilities.openExternalUrl}.
   */
  openUrlInBrowser?: (url: string, browser: InstallTargetBrowser) => Promise<{ ok: boolean; error?: string }>;

  /**
   * Read the host's log files for the diagnostic bundle (the
   * crash-and-error-reports plan §4.5) — the current file and its
   * rotated predecessor, text as written. Registered only by hosts that
   * write a log file the person can hand over (the desktop renderer,
   * whose funnel lines land in `main.log`); browser surfaces have no
   * file and no entry. Presence decides whether the bundle carries a
   * `logs/` folder.
   */
  readLogFiles?: () => Promise<DiagnosticsLogFile[]>;

  /**
   * The host's own folders for the diagnostic bundle's redaction — its
   * home directory, the app, its data and its logs, each with the
   * placeholder that stands in for it inside the archive. Never a part
   * of the bundle: the composer rewrites every file through them so no
   * absolute path leaves. Registered by hosts that have a filesystem.
   */
  diagnosticsRoots?: () => Promise<DiagnosticsRoot[]>;

  /**
   * Reveal a file the host reported through the `downloadDone`
   * broadcast in the platform's file manager — the "Show in folder"
   * action of the saved-download toast. The host reveals only paths it
   * reported itself. Registered by hosts whose downloads end in a
   * native save dialog (the desktop renderer); browser surfaces leave
   * revealing to their own download shelf.
   */
  revealDownload?: (path: string) => Promise<void>;

  /**
   * Pop the host's application menu (File / Edit / View / Window /
   * Help) under an anchor given in the surface's CSS pixels — the top
   * bar's menu button. Registered only by hosts whose window has no
   * native menu bar to hold that menu (the desktop renderer on
   * Windows / Linux, where the window is frameless); macOS keeps the
   * system menu bar and browser surfaces have no application menu, so
   * neither registers it and the button stays hidden. Resolves when the
   * menu CLOSES — the native menu owns the pointer while it is up, so
   * the caller ends its hover affordances on the resolution, not on a
   * leave event it will never get.
   */
  openAppMenu?: (anchor: { x: number; y: number }) => Promise<void>;

  /**
   * Dismiss the current surface — the extension popup closes its own
   * window; the extension sidepanel can self-close. Desktop windows
   * have no equivalent (the workbench is long-lived), so the desktop
   * shell intentionally doesn't register this capability and shared
   * UI no-ops via `getCapability(...)?.()`.
   */
  closeSurface?: () => void;

  /**
   * Fire-and-forget notification that the surface just mounted and
   * would like a fresh broadcast of host state. Extension surfaces
   * use this to kick the SW into emitting current rules / connection /
   * workspaces in case the surface load raced past an earlier event.
   * Desktop doesn't need this — the mirror snapshot fetches on mount
   * already cover the resync — so it doesn't register the capability
   * and shared UI no-ops via `getCapability(...)?.()`.
   */
  announceSurfaceReady?: () => Promise<void>;

  /**
   * Tell the host that rule data changed and any out-of-band rule
   * engine (extension `declarativeNetRequest`, future native proxy
   * rebuild paths) should refresh. The sync mutation itself already
   * propagated the data — this is the secondary nudge for engines
   * that live outside the sync data plane. Desktop's header / proxy
   * pipeline reads rules live from the engine state, so it doesn't
   * register this capability and shared UI no-ops via
   * `getCapability(...)?.()`.
   */
  notifyRulesChanged?: () => Promise<void>;

  /**
   * Exchange a daemon pairing code for a long-lived auth token (WS-A2).
   * Host-specific because the wire is a localhost/LAN HTTP fetch to the
   * back-end's `/pair/<code>/confirm` route, which only a host with the
   * reachability + permission to dial that origin can perform — the
   * extension's surfaces dial it themselves; the desktop renderer, a
   * file origin, relays to its MAIN process (`oh.pairWithCode`). The
   * chrome-free UI calls it and writes the returned token into
   * `backend.authToken`. Hosts that pair by some other gesture (or not
   * at all) simply don't register it, and the UI hides the in-app
   * pairing affordance via `hasCapability`.
   */
  pairWithCode?: (input: PairWithCodeInput) => Promise<PairWithCodeResult>;

  /**
   * A person's sign-in from this client (the client sign-in plan D4):
   * the wizard's primary "Sign in on <host>" — start a pair, open the
   * server's own page, poll until the person approves the device
   * there, and write the bound session credential the poll answers
   * into `backend.authToken`. Host-specific because every call is an
   * HTTP request the running shell must be able to make: the extension
   * fetches page-side from its own origin; the desktop renderer is a
   * file origin refused everywhere, so its shim relays to the MAIN
   * process (F0-b), which also fronts the app when the poll lands. A
   * host without it (or a server in its no-login state) leaves the
   * admin-issued code / token path as the only way in.
   */
  serverSignIn?: () => ServerSignInApi;

  /**
   * A reachability + handshake probe of a back-end address — behind the
   * wizard's sign-in step, Test connection and the enable gate — run by
   * the host's long-lived process: the desktop renderer's CSP forbids a
   * dial and its file Origin is refused, so MAIN opens the probe's socket
   * over the bridge (`oh.backendProbe`), the sign-in grant's posture. A
   * host that registers nothing probes over the surface's own socket.
   */
  backendProbe?: (url: string, opts: ProbeOptions) => Promise<ProbeConnectionResult>;

  /**
   * Exchange OS-verified process identity for a daemon token over the
   * desktop's native-messaging host (the observability plan Phase 7) —
   * the pairing path with no code to type: the browser spawns the
   * desktop-registered host, the daemon verifies WHO is asking from OS
   * truth, and an `nmSession` secret comes back. Registered only by
   * extension surfaces whose manifest carries the `nativeMessaging`
   * permission (Chrome/Edge); the wizard keys the desktop-app
   * scenario's automatic pairing off its presence and falls back to
   * {@link Capabilities.pairWithCode} everywhere else.
   */
  nmAutoPair?: (input: { readonly url: string }) => Promise<NmAutoPairResult>;

  /**
   * Whether the desktop app's native-messaging host is registered for
   * this browser — OS truth for "was the desktop app ever installed
   * here", plus whether that host is anchored to a launchable install
   * (see {@link NmHostPresenceVerdict}). Says nothing about the daemon
   * RUNNING (connection state answers that). Same registration surface
   * as {@link Capabilities.nmAutoPair}; absent on hosts without the NM
   * plane, where the status surface degrades to a neutral
   * not-connected row.
   */
  nmHostPresence?: () => Promise<NmHostPresenceVerdict>;

  /**
   * Ask the companion desktop app on this machine to front its window
   * and reveal `target` (a desktop-only tool window, the MCP settings
   * category, or just the workbench). Registered only by surfaces that
   * relay to a companion over the backend wire (the extension surfaces,
   * through the SW's `companionReveal` bridge RPC); the desktop shell
   * IS the companion and never registers it. Callers gate the
   * affordance on LIVE loopback connection state — the capability
   * resolves `{ ok: false, reason }` rather than launching anything
   * when no companion answers.
   */
  companionReveal?: (target: CompanionRevealTarget) => Promise<{ ok: boolean; reason?: string }>;

  /**
   * Launch the desktop app installed on this machine — the explicit
   * user gesture for a disconnected companion, riding the desktop's
   * native-messaging host (`launch` verb): the host opens the app it
   * shipped inside, anchored by its own install root, never by
   * anything a caller passes. Same registration surface as
   * {@link Capabilities.nmAutoPair} (extension surfaces whose manifest
   * carries the `nativeMessaging` permission); callers pair it with
   * {@link Capabilities.nmHostPresence} — the anchored verdict — so
   * the affordance only shows where a launch can succeed. Resolves
   * `{ ok: false }` on every failure — no registered host, an
   * unanchored dev host, a failed spawn — and the disconnected
   * affordance it replaced remains the honest fallback.
   */
  desktopLaunch?: () => Promise<{ ok: boolean }>;

  /**
   * Marker capability for the opt-in request-inspection path that attaches
   * the browser's debugging protocol to tabs with their developer tools
   * open. Present only on hosts whose runtime exposes that protocol; absent
   * elsewhere (the Firefox / Safari extension surfaces), where shared UI
   * gates the master-switch row off via `hasCapability` and renders it
   * disabled. Presence is the whole signal — the boolean return is a
   * formality so the capability is a typed function like the others.
   */
  cdpInspection?: () => boolean;

  /**
   * Open the request panel in a window of its own on a browser tab, held
   * there by the host. Present only where the host can do it (the
   * Chromium-family extension surfaces); absent elsewhere, where shared UI
   * keeps showing the way to the panel inside the browser's developer
   * tools. `ok: false` — the host refused: the tab is not a page it may
   * enter, or the window could not be opened.
   */
  inspectorWindow?: (tabId: number) => Promise<{ ok: boolean }>;

  /**
   * A panel page's view of the window {@link Capabilities.inspectorWindow}
   * opened it in: the tab the host holds it on, and the window's own choice
   * to follow the tab in front. Present only on a page of a host that opens
   * such windows; absent elsewhere, where shared UI draws nothing of it. Its
   * view is `null` on a page the host does not hold.
   */
  heldInspectorWindow?: () => HeldInspectorWindowApi;

  /**
   * The browser's windows and their tabs, for a drawing of the browser.
   * Present only on a page that can read them (the Chromium-family
   * extension surfaces); absent elsewhere, where shared UI draws no browser.
   * The Inspect window is never among them.
   */
  browserWindows?: () => BrowserWindowsApi;

  /**
   * Have one listed request of the tab this page inspects made again by
   * the page that made it, named by its row. Present only on a page of a
   * host that can run it in the document that made it (the Chromium-family
   * extension surfaces); absent elsewhere, where shared UI offers no
   * "Send again". `confirmed` is the person's yes, asked for one request:
   * anything but a GET or a HEAD is sent only with it. `ok: false` carries
   * why nothing was sent.
   */
  sendRequestAgain?: (requestId: string, confirmed: boolean) => Promise<SendAgainAnswer>;

  /**
   * Read the body one listed request of the tab this page inspects was sent
   * with, where its record left it with the debugger that watched it. Present
   * only on a page of a host with such a debugger (the Chromium-family
   * extension surfaces); absent elsewhere, where shared UI shows a request
   * body only where the record holds it. `ok: false` carries why none is
   * handed back.
   */
  readSentBody?: (requestId: string) => Promise<SentBodyAnswer>;

  /**
   * Read the request one listed request of the tab this page inspects would
   * be sent again as, its body whole, for an editor that changes it by hand.
   * Present where `sendEditedRequest` is. `ok: false` carries why the request
   * cannot be sent again, and so is not handed over.
   */
  readRequestToEdit?: (requestId: string) => Promise<RequestToEditAnswer>;

  /**
   * Have the page that made one listed request of the tab this page inspects
   * send it once more, changed by hand. Present only on a page of a host that
   * sends a request again (see `sendRequestAgain`); absent elsewhere, where
   * shared UI offers no edit. The host fills in the request's references as
   * a Send fills them, then judges it, before any page is asked. `confirmed`
   * is the person's yes, as for a request sent again unchanged. `ok: true`
   * carries the address it went to, under which the request it made is
   * listed; `ok: false` carries why nothing was sent.
   */
  sendEditedRequest?: (requestId: string, request: EditedRequest, confirmed: boolean) => Promise<SendEditedAnswer>;

  /**
   * Pass a message written by hand on one listed socket of the tab this page
   * inspects, named by its row: sent on it to its server, or handed to the
   * page as if the server had sent it. Present only on a page of a host whose
   * debugger reaches the page's own socket (the Chromium-family extension
   * surfaces); absent elsewhere, where shared UI offers no way to write one.
   * `confirmed` is the person's yes: a message to the server goes only with
   * it. `ok: false` carries why nothing was passed on.
   */
  sendStreamMessage?: (requestId: string, message: StreamSendMessage, confirmed: boolean) => Promise<StreamSendAnswer>;

  /**
   * Marker capability for origin-scoped site-data clearing (the Storage
   * tool window's "Clear site data" gesture). Present only on hosts
   * whose runtime can wipe an origin's cookies / DOM storage /
   * IndexedDB / Cache Storage / service workers in one call (the
   * extension surfaces whose manifest holds the browsing-data
   * permission — Chrome / Edge / Firefox); absent elsewhere (Safari),
   * where shared UI hides the clear affordance instead of offering a
   * button that can only fail. Presence is the whole signal, like
   * {@link Capabilities.cdpInspection}.
   */
  originDataClearing?: () => boolean;

  /**
   * Marker capability for a host whose UI can move between the popup and
   * the side panel. Present on the extension surfaces whose browser has a
   * side panel (Chrome / Edge / Firefox); absent elsewhere (Safari), where
   * shared UI hides the switch instead of offering one that leaves the
   * toolbar button opening nothing. Presence is the whole signal, like
   * {@link Capabilities.cdpInspection}.
   */
  surfaceSwitch?: () => boolean;

  /**
   * Report a newer app build than the one running, or `null` when
   * up to date. Registered only by hosts that own their update story
   * (the desktop app checking its release feed); extension surfaces
   * update through the browser store and never register it, which
   * hides every update affordance in shared UI (the settings gear's
   * download item + attention dot).
   */
  getAppUpdate?: () => Promise<AppUpdateInfo | null>;

  /**
   * Whether the host can execute inject-rule code exempt from the page
   * CSP (header AND `<meta>`). Registered only by extension surfaces
   * whose manifest declares the `userScripts` permission (Chrome/Edge);
   * the probe reflects the browser's per-extension "Allow user scripts"
   * toggle at call time. When it resolves `false`, a bypassCSP inject
   * rule degrades to the `<script>`-tag + header-strip path — header
   * CSP is cleared but a `<meta http-equiv>` CSP still blocks the
   * script — and the rule editor surfaces an inline hint. Hosts where
   * the toggle doesn't exist (desktop, Firefox / Safari surfaces)
   * leave it absent and the editor stays quiet.
   */
  cspExemptInjection?: () => Promise<boolean>;

  /**
   * End this surface's daemon session and return to the login gate.
   * Registered only by the web host, whose session is an origin-scoped
   * token it can drop on its own; the extension / desktop shells manage
   * backend connections through settings and never register it, which
   * hides the settings-menu "Sign out" item in shared UI. App-scoped by
   * design — it drops the local session, not the identity provider's,
   * so an SSO re-login can proceed without re-entering the password.
   */
  signOut?: () => void;

  /**
   * Give up the caller's own grant on a server workspace (the
   * access-foundation plan §8 F2, QD). Registered only by the web
   * host, where every listed workspace is one the serving daemon
   * granted; the daemon's `leaveWorkspace` peer verb drops the row and
   * the retraction push evicts the workspace from the caller's open
   * tabs — the UI needs no removal step of its own. Resolves the
   * verb's in-band shape: `ok: false` carries the refusal (`reason:
   * 'managed'` for an IdP-owned grant, which cannot be left).
   * Extension / desktop shells never register it — their workspaces
   * are local or Discard-managed, not grant-held.
   */
  leaveWorkspace?: (workspaceId: string) => Promise<{ ok: boolean; reason?: string; error?: string }>;

  /**
   * Owner self-service member management on a server workspace (the
   * access-foundation plan §8 F4). The workspace's own server answers:
   * the serving daemon on the web host, the joined server a workspace's
   * Org is bound to on the extension and the desktop app. The server
   * gates every mutation on the CALLER's owner role — never
   * `daemon.admin` — and any granted user may list. A host that does
   * not register it lists no Members and no Access page.
   */
  workspaceMembers?: () => WorkspaceMembersApi;

  /**
   * The public snapshot plane on a server workspace (the
   * access-foundation plan §8 F5b) — owner-gated publish / re-publish /
   * unpublish of the read-only anonymous copy at `/public/<id>`. The
   * workspace's own server answers, as it does for
   * {@link Capabilities.workspaceMembers}, and the host says the address
   * the copy is read at. A host that does not register it offers no
   * Public choice and no public link. The user-facing wording is "Share
   * publicly" — "Publish" is taken by the duplicate-into-Org flow.
   */
  workspacePublicShare?: () => WorkspacePublicShareApi;

  /**
   * The network runtime that executes this surface's API requests —
   * what actually answers the workbench Send button. Hosts whose
   * requests run on a Node fetch stack register `'node'`: the desktop
   * renderer (execution happens in the Electron main process) and the
   * web app (execution happens on the connected daemon). Extension
   * surfaces leave it absent and shared UI defaults to `'browser'`.
   * The request editor's Settings tab keys knob visibility and its
   * runtime-managed fact sheet off this value.
   */
  requestRuntime?: () => RequestRuntimeKind;

  /**
   * Declares that this surface's gRPC Invoke HONOURS an explicit
   * execution place: the call's executor stays on the surface — the
   * registry built from the linked spec it holds, the message encoded
   * here, the scripts run here, the capture kept here — and only the
   * HTTP/2 session opens on the named backend through the delegated
   * gRPC leg (the Execution Place plan: the request half for a unary
   * call, the socket half for the streaming shapes). The browser has
   * no HTTP/2 stack that surfaces trailers, so on a browser runtime
   * the shared reader offers the legs only where this is registered —
   * the connected desktop app on this device, the workspace's server
   * — and the editor's Invoke gates off the LIVE connection state:
   * a leg up → Invoke enabled; none → an honest "connect the desktop
   * app" affordance (compose/spec/examples stay fully usable either
   * way). Registered by the extension workbench's page-realm invoke
   * host.
   */
  delegatedGrpcDispatch?: () => boolean;

  /**
   * Declares that this surface executes WebSocket sessions IN its own
   * page realm over the platform-native socket — the extension
   * workbench's posture, where the browser `WebSocket` needs no
   * companion for the base case. Registered only there; node-runtime
   * surfaces answer through their own execution plane
   * ({@link Capabilities.requestRuntime} stays `'node'` and untouched)
   * and other browser surfaces leave it absent, which keeps the
   * WebSocket editor's Connect honestly disabled. The editor enables
   * Connect when EITHER the runtime is node or this marker is present;
   * on the page-session path it also names the configured node-only
   * knobs (custom handshake headers, SSL-verification off) in a
   * Connect-side honesty notice — the platform constructor cannot
   * apply them, and a named limit beats a silent drop.
   */
  wsPageSession?: () => boolean;

  /**
   * Declares that this surface executes MQTT-over-WebSocket sessions
   * IN its own page realm — the {@link Capabilities.wsPageSession}
   * sibling for the MqttRequest plane (same host, same posture: the
   * extension workbench, browser `WebSocket` with the `mqtt`
   * subprotocol and binary frames). ws(s):// schemes only — mqtt(s)://
   * dial a raw TCP socket no browser page can open, so the MQTT
   * editor's Connect keys off this marker AND the URL scheme: ws(s)://
   * enables, a tcp scheme renders the honest named affordance (never a
   * silent downgrade to ws). Node-only knobs configured on a
   * page-realm session (SSL verification off) surface in the
   * Connect-side honesty notice, the wsPageSession discipline.
   */
  mqttPageSession?: () => boolean;

  /**
   * Declares that the surface's OWN context RUNS pre-request /
   * post-response scripts and the sessions' hooks, and names the
   * runtime roster it offers — the modes the host registered. The
   * desktop renderer declares Safe and Developer (its two brokers): the
   * Settings tab renders the per-workspace chooser. The served web tab
   * declares Safe alone (its sandbox iframe — a browser tab has no
   * full-Node runtime): the fact sheet states the Safe posture and no
   * chooser renders, so a pick that could only run Safe is never
   * offered. The LIVE per-workspace mode is not this capability's
   * answer — it rides the host-local `OH.scriptExecutionModes` slot,
   * read and written by `useScriptExecutionMode` behind the chooser.
   * A surface whose sends execute on a connected back-end reports that
   * host's posture as {@link Capabilities.remoteScriptRuntime} instead.
   * Browser-runtime surfaces (the extension) never register it — their
   * offscreen sandbox story is not a node-sheet fact.
   */
  scriptRuntime?: () => readonly ScriptExecutionMode[];

  /**
   * Declares that the scripts this surface edits run, on this host, in
   * the engine's room when they ride Safe mode: an engine of their own
   * with the room's own library beside `oh`, and nothing of the
   * browser's or the node runtime's. The script editor then says what
   * that room has: it offers `crypto.subtle` as the room gives it
   * (hashing and HMAC signing), reads `TextDecoder` as UTF-8 alone, and
   * underlines `Intl`, which a room has not. Registered by the
   * extension's workbench where its manifest serves the script sandbox,
   * by a served tab that runs scripts, and by the desktop app, where a
   * workspace in Developer mode runs its scripts elsewhere and its
   * editor reads as before. A host whose own room is not the engine's
   * leaves it absent, and its editor declares the surface every runtime
   * shares, as before.
   */
  scriptEngineRoom?: () => boolean;

  /**
   * Declares that this surface's Sends open their sockets on a remote
   * answering host — its serving place — and names that host as the
   * user knows it (the tab's serving origin). The response's egress IP
   * and network locale belong to that host, not this device — the
   * execution-place reader and the response meta strip's "Sent from"
   * attribution key off it. With {@link Capabilities.delegatedRequestDispatch}
   * beside it the HTTP send is DELEGATED (resolved on this surface, the
   * serving place opens the socket — the web tab since Phase W);
   * without it the send is a context send, resolved there (gRPC on the
   * web tab). Registered only by the web app; desktop and extension
   * surfaces execute on their own machine and leave it absent, which
   * keeps those surfaces free of remote-execution copy.
   */
  remoteRequestDispatch?: () => string;

  /**
   * Declares that this surface's HTTP / GraphQL-query Send HONOURS an
   * explicit execution place (`executionPlace` on the channel): the
   * surface still resolves, signs, runs scripts and builds the
   * snapshot as the context, and only the round-trip rides the
   * `delegateRequest` family to the named backend (the Execution
   * Place plan, Phase C). The shared reader offers the delegated legs
   * — the connected desktop app, the workspace's server — only where
   * this is registered; a surface without it never shows a choice it
   * could not honour. Registered by the extension, the desktop
   * renderer, and the web tab (whose one wire is its serving place:
   * beside `remoteRequestDispatch` the reader reads a delegated send
   * with no alternatives).
   */
  delegatedRequestDispatch?: () => boolean;

  /**
   * Declares that this surface's session Connect (WebSocket, MQTT,
   * GraphQL subscription) HONOURS an explicit execution place: the
   * session's executor stays on the surface — the handshake resolved
   * here, the scripts run here, the timeline kept here — and only the
   * SOCKET opens on the named backend through the delegated socket
   * family (the Execution Place plan, Phase D). The shared reader
   * offers the legs only where this is registered — and through them
   * an mqtt(s):// dial no browser page can make becomes runnable from
   * the extension with the desktop app connected. On the web tab
   * (Phase W) it turns the serving place's session rows from the
   * honest "not forwarded" state into a delegated session: the tab
   * runs the executor, the serving daemon opens the socket.
   */
  delegatedSessionDispatch?: () => boolean;

  /**
   * Declares that this surface's OWN engine runs mocks: a Start here
   * hands the mock to the engine's door, which listens on this machine
   * (the context family — the engine reads its own copy). The shared
   * reader resolves a mock to this surface only where this is
   * registered; a node runtime alone says nothing about mocks.
   * Registered by the desktop renderer, whose main process composes the
   * door. A surface without it never runs a mock itself — the extension
   * hands one to a place ({@link Capabilities.delegatedMockDispatch}),
   * the web tab offers none.
   */
  mockRunner?: () => boolean;

  /**
   * Declares that this surface's mock Start HONOURS an explicit
   * execution place: the surface's engine reads the mock and resolves
   * its values, and the named backend runs it (the delegated mock
   * frames). The shared reader offers a place only where this is
   * registered AND that place's welcome said it runs mocks
   * (`OH.backendMockPlaces`) — a connected place that did not say so is
   * a disabled row, never a leg. Registered by the extension workbench,
   * whose worker answers the mock channels with the wire's door as its
   * way out.
   */
  delegatedMockDispatch?: () => boolean;

  /**
   * Declares that FORWARDED sends run scripts on the answering
   * back-end, and names the mode they run under — always `'safe'`: a
   * peer-forwarded send never rides anything else, so this is a fact,
   * not a choice. Registered by the web app once the serving daemon
   * reports a script runtime over the wire
   * (`getScriptRuntimeInfo`); left absent against a runtime-less
   * daemon (the SEA/Docker single binary), where shared UI keeps the
   * honest "don't run here" fact row. Never renders a chooser — the
   * mode slot is the EXECUTING host's, out of a remote surface's
   * reach by design.
   */
  remoteScriptRuntime?: () => ScriptExecutionMode;

  /**
   * The release notes bundled into this build, as markdown, or `null`
   * when the build carries none. Registered only by hosts that ship a
   * What's New surface (the desktop app bundles the notes at build
   * time — they are never fetched, the updates plan). Extension
   * surfaces update through the store and leave it absent, which hides
   * the What's New affordances in shared UI.
   */
  getWhatsNew?: () => string | null;

  /**
   * Online release history for this host's changelog stream — the
   * What's New tab's "Previous releases" section (enhancement-only:
   * the feed adds history, never the current entry, which
   * {@link Capabilities.getWhatsNew} bundles). Registered by hosts
   * with a transport that can reach the static feed: the desktop
   * renderer bridges to a main-process fetch (its CSP blocks direct
   * connects), the extension fetches directly under its host
   * permissions. Hosts without one (the served web tab — the browser
   * never dials the feed) leave it absent and the section hides.
   */
  whatsNewHistory?: () => WhatsNewHistoryApi;

  /**
   * Access to real pty sessions for the workbench Terminal tool
   * window. Registered only by hosts with an OS process plane under
   * them (the desktop renderer, whose main process owns node-pty);
   * browser surfaces have no pty and leave it absent, which drops the
   * Terminal tool window from the dock registry entirely via
   * `requiresCapability` filtering.
   */
  terminal?: () => TerminalHostApi;

  /**
   * Availability gate for the workbench Proxy tool window — the L7
   * capture proxy's control surface + capture feed. Registered only by
   * hosts that run the daemon spine in-process and expose its lifecycle
   * lifeline (the desktop renderer); browser surfaces have no daemon and
   * leave it absent, which drops the Proxy tool window from the dock
   * registry via `requiresCapability` filtering. The control RPCs ride
   * `hostBridge` and the capture stream rides the lifeline — this flag
   * only says "this host has a capture proxy to drive."
   */
  proxyCapture?: () => boolean;

  /**
   * Availability gate for the workbench Live Network tool window — the
   * always-on live view of browser traffic streamed from the extension
   * through the daemon spine's telemetry relay (the observability plan
   * Phase 1). Registered only by hosts that run the daemon spine
   * in-process and expose its lifeline server (the desktop renderer).
   * The tab-inventory RPC rides `hostBridge`; the lifecycle stream
   * rides the qualified lifecycle lifeline — presence is the signal.
   */
  liveNetwork?: () => boolean;

  /**
   * Availability gate for the workbench Git tool window — the log/history
   * surface over the workspace-tree git verbs (`oh.workspaceTree.log` /
   * `fileLog`, the git-sync plan §9). Registered only by hosts whose bridge
   * reaches a workspace-tree runtime in-process (the desktop renderer);
   * browser surfaces have no filesystem tree and leave it absent, which
   * drops the Git tool window from the dock registry via
   * `requiresCapability` filtering. Presence is the whole signal.
   */
  workspaceGit?: () => boolean;

  /**
   * Availability gate for the workbench Activity Monitor tool window —
   * what the app is running and what each part costs (the activity
   * monitor plan §7). Registered only by hosts with an OS process plane
   * under them whose bridge answers `oh.activityMonitor.sample`; hosts
   * without one leave it absent and the window's body is the desktop
   * teaser. Presence is the whole signal.
   */
  activityMonitor?: () => boolean;

  /**
   * Availability gate for the server-admin plane — whether this host
   * has a daemon to administer at all. Registered by hosts whose bridge
   * reaches a daemon's `oh.daemon.*` admin channels: the desktop
   * renderer (the spine runs in-process and answers as the operator)
   * and the signed web tab (every call forwards up the wire to the
   * serving daemon's gated peer plane). The extension forwards the
   * channel nowhere and leaves it absent, so the admin-status store
   * settles `denied` without a probe and the Server admin window never
   * enters its dock registry. Presence says only "there is a plane to
   * ask"; WHO may administer is the per-user probe's answer on top,
   * re-gated by the server on every admin call.
   */
  serverAdmin?: () => boolean;

  /**
   * Hand the host the top bar's palette under the resolved theme (see
   * {@link WindowChrome}) for the chrome it paints outside the document
   * — the desktop renderer's Windows / Linux title-bar overlay. Browser
   * surfaces paint nothing outside their document and leave it absent.
   * The theme provider calls it on every change; the host keeps the
   * last report for windows it opens later.
   */
  applyWindowChrome?: (chrome: WindowChrome) => void;

  /**
   * Hand the host the Keymap's live chords for the items of its own
   * menu that mirror a Keymap action (see {@link MenuShortcuts}) — the
   * desktop app's native menu shows them and takes them as its keys. A
   * host with no menu of its own leaves it absent. The workbench calls
   * it on every change; the host keeps the last report.
   */
  applyMenuShortcuts?: (shortcuts: MenuShortcuts) => void;

  /**
   * The command an MCP client runs to reach this app over stdio: the
   * app's own program as something outside the app can start it.
   * Registered by a host that knows where it is installed — the desktop
   * on Windows, where the place differs by installer and a Windows
   * package can only be started through its launch alias. Hosts that
   * leave it absent get the platform's standard install location in the
   * client configuration snippets.
   */
  mcpClientCommand?: () => string;

  /**
   * The two launch aliases of a Windows package, as Windows keeps them
   * now (see {@link PackageAliases}). Registered only by the desktop app
   * installed as a Windows package: nothing outside the package can start
   * the app or its browser helper but through them, and a person can
   * switch either off in Windows Settings. Where it is present, the
   * surface that hands an alias out says so when the alias is off.
   */
  packageAliases?: () => PackageAliases;

  /**
   * Remove everything this app keeps on the device outside its own
   * install — its data folder and the capture trust it set up — and close
   * the app (see {@link LocalDataRemovalResult}). `force` goes on past a
   * trust store that kept the certificate. Registered only by the desktop
   * app installed as a Windows package: Windows removes a package without
   * asking it anything, so the person removes its data here first. Where
   * it is absent the surface offers no removal.
   */
  removeLocalData?: (options: { readonly force: boolean }) => Promise<LocalDataRemovalResult>;

  /**
   * This install switching to the Windows package (see
   * {@link PackageSwitch}). Registered only by the desktop app installed
   * by the classic Windows installer, which carries the installer program
   * that makes the move. Where it is absent the surface names no install
   * type and offers no switch.
   */
  packageSwitch?: () => PackageSwitch;

  /**
   * What became of the data a move to the Windows package handed over,
   * as this start found it (see {@link PackageDataMove}). Registered only
   * by the desktop app installed as a Windows package, and only at a
   * start that took the data in or found it left behind. Where it is
   * present the notifications timeline says which.
   */
  packageDataMove?: () => PackageDataMove;

  /**
   * Declares that this install downloads an update only when the person
   * asks for it, never ahead by itself. Registered only by the desktop
   * app installed as a Windows package, where Windows cannot withdraw a
   * downloaded update. Where it is present the setting that downloads
   * updates ahead is not offered. Presence is the whole signal.
   */
  updatesOnRequest?: () => boolean;

  /**
   * The update channel this install follows while its person has chosen
   * none. Registered only by a desktop app whose build was released on
   * the Beta channel, so that whoever installed a beta gets the betas
   * after it. Where it is absent an unset channel is Stable.
   */
  updateChannelDefault?: () => 'stable' | 'beta';

  /**
   * Declares that this surface has NO realm that runs a workflow on a
   * person's press. Registered only by the web host's anonymous public
   * view, which has no wire to the server its steps would go out
   * through; the signed-in web tab, the extension and the desktop app
   * run workflows and leave it absent. Where it is present every Refresh
   * of a workflow is off with an (i) that says so, and the workflow tab
   * offers no Run view. Presence is the whole signal.
   */
  workflowRunUnavailable?: () => boolean;

  /**
   * Declares that this surface's host runs a workflow's session steps —
   * `listen`, `send`, `expect` (the workflow runs plan, slices D and E).
   * Registered by the desktop app, whose main process opens the
   * session, and by the extension's workbench page and the signed-in
   * web tab, which run such a workflow themselves; the extension's
   * other surfaces leave it absent. Every surface edits a session step;
   * where this is present a workflow that holds one is run on a press
   * and shown in the Run view, and where it is absent its Refresh is off
   * with an (i) that names the surface that runs it. Presence is the
   * whole signal.
   */
  workflowSessionSteps?: () => boolean;

  /**
   * Declares that this surface's host fires the schedule of a workflow
   * that holds a session step (the workflow runs plan, Decisions log,
   * S86): its scheduler hands a fire to a runner that runs such a
   * workflow whole. Registered by the desktop app, whose main process
   * fires and opens the session, and by the signed-in web tab, whose
   * server does; the extension leaves it absent on every surface — its
   * schedule fires in a worker that holds no session, so such a
   * workflow's schedule is another host's. Every surface sets the
   * schedule; where this is absent an (i) beside a schedule that is set
   * names the hosts that run it. Presence is the whole signal.
   */
  workflowSessionSchedule?: () => boolean;

  /**
   * Declares that this surface offers Listen, Send and Expect in a
   * step's type selector (the workflow runs plan, Decisions log, S16 and
   * S88): every build declares it unless it opts out at build time, and
   * one that opts out leaves it absent. A session step that exists is
   * edited whether or not this is present. Presence is the whole signal.
   */
  workflowSessionAuthoring?: () => boolean;

  /**
   * Declares that this surface's host stops a workflow run a person
   * started (the workflow runs plan, Decisions log, S45): it answers
   * `stopLiveWorkflowRun`, cuts the step in flight and writes nothing.
   * Registered by the desktop app, by the extension's workbench page and
   * by the signed-in web tab; a surface that stops no run leaves it
   * absent. Where it is present a workflow's Run reads Stop while a run
   * by hand goes, in the workflow's tab and on its row of Workflow
   * Status; where it is absent Run stays as it is. Presence is the whole
   * signal.
   */
  workflowRunStop?: () => boolean;

  /**
   * Declares that this surface's own page runs a workflow that holds a
   * session (the workflow runs plan, Laws — "The run lives with its
   * session"): the page's engine stores are empty, so the workbench
   * shell publishes the renderer scopes such a run resolves from.
   * Registered only by the extension's workbench page; a host that runs
   * workflows in the realm of its stores leaves it absent and publishes
   * nothing. Presence is the whole signal.
   */
  workflowPageRun?: () => boolean;

  /**
   * Declares that this surface's page keeps an identity mirror of its
   * own, in a realm apart from the host that holds the workspace list:
   * what a back end said the person holds on a workspace reaches that
   * mirror only once the page hands in the list it shows. Registered by
   * the extension's pages and the desktop app's window. The web tab
   * shares its host's realm, where the host's start hands the list in,
   * and leaves it absent. Where it is present the page's identity feed
   * hands in the page's own workspace list and follows what the back
   * ends said, and whether the person holds an act on a workspace is not
   * known until that list is read. Presence is the whole signal.
   */
  pageIdentityRealm?: () => boolean;

  /**
   * Declares that this surface checks a spec's text with its own
   * readers alone while the same app on another browser also checks it
   * against rules. Registered only by the extension on a browser whose
   * manifest serves no rules page (Firefox and Safari). A host that runs
   * the rules installs their runner instead, and a host that does
   * neither — the desktop app, the web tab — shows a spec's problems as
   * it always has. Where this is present the strip under a spec's text
   * says in one sentence where the rules run. Presence is the whole
   * signal.
   */
  specRulesElsewhere?: () => boolean;

  /**
   * Open the page a new install of this host opens on, in a tab of its
   * own. Registered only by a host that has such a page (the extension).
   * Where it is absent shared UI draws no way to the page and the key
   * for it is quiet.
   */
  onboardingPage?: () => void;
}

export type CapabilityName = keyof Capabilities;

// Underlying store — typed as `unknown` so we can hold heterogeneous
// signatures without per-name conditionals. The accessor below restores
// the declared type at the call site.
const installed = new Map<CapabilityName, unknown>();

/**
 * Install (or replace) a capability. Hosts call this once at boot for
 * every capability they support. Calling twice replaces the prior
 * implementation; tests use this to swap fakes.
 */
export function registerCapability<K extends CapabilityName>(name: K, impl: NonNullable<Capabilities[K]>): void {
  installed.set(name, impl);
}

/**
 * Drop a capability — primarily for test teardown so registrations
 * from one test don't bleed into the next. Production rarely needs it.
 */
export function unregisterCapability<K extends CapabilityName>(name: K): void {
  installed.delete(name);
}

/**
 * Return the installed implementation for `name`, or `undefined` when
 * the current host doesn't support that capability. Callers branch on
 * the return value; never throw.
 */
export function getCapability<K extends CapabilityName>(name: K): Capabilities[K] | undefined {
  return installed.get(name) as Capabilities[K] | undefined;
}

/** Convenience predicate — same answer as `getCapability(name) !== undefined`. */
export function hasCapability<K extends CapabilityName>(name: K): boolean {
  return installed.has(name);
}
