/// <reference types="vite/client" />

import type { ExecutionPlaceMarkers } from '@openheaders/core/execution-place';

/**
 * Build metadata injected by electron-vite at build time. See
 * `electron.vite.config.ts` — the renderer target's `define` block.
 * `src/renderer/host/install-build-info.ts` feeds this into
 * `@openheaders/ui/shared/build-info`, the typed accessor seam consumers
 * should use.
 */
declare global {
  /**
   * Build metadata injected by electron-vite at build time. See
   * `electron.vite.config.ts` — the renderer target's `define` block.
   * `src/renderer/host/install-build-info.ts` feeds this into
   * `@openheaders/ui/shared/build-info`, the typed accessor seam consumers
   * should use.
   */
  const __BUILD_INFO__: {
    version: string;
    commit: string;
    build: number;
    date: string;
    channel: 'stable' | 'beta';
  };

  /**
   * App version string injected by electron-vite at build time. See
   * `electron.vite.config.ts` — the renderer target's `define` block.
   * Consumed by `@openheaders/ui`'s status bar components.
   */
  const __APP_VERSION__: string;

  /**
   * Whether this build authors a workflow's session steps — injected by
   * electron-vite from the build's `OH_WORKFLOW_SESSION_AUTHORING`, on
   * unless it is `0`. `src/renderer/host/install-capabilities.ts` is its
   * one reader.
   */
  const __WORKFLOW_SESSION_AUTHORING__: boolean;

  /**
   * Preload-exposed RPC surface to the main-process engine host. Set up
   * by `apps/desktop/src/preload.ts` through `contextBridge`. Only the
   * IPC `HostBridge` adapter (`renderer/host/ipc-bridge.ts`) should
   * reach for this; everything else goes through `@openheaders/core/bridge`'s
   * `hostBridge` proxy.
   */
  interface Window {
    oh: {
      platform: 'darwin' | 'win32' | 'linux' | 'aix' | 'freebsd' | 'openbsd' | 'sunos' | 'cygwin' | 'netbsd';
      /**
       * Synchronous first-paint data (`preload/startup-data.ts`) —
       * populated via `sendSync` before any HTML script runs.
       */
      startupData: {
        platform: 'darwin' | 'win32' | 'linux' | 'aix' | 'freebsd' | 'openbsd' | 'sunos' | 'cygwin' | 'netbsd';
        version: string;
        isPackaged: boolean;
        locale: string;
        theme: 'light' | 'dark';
        mcpClientCommand: string | null;
        updateChannelDefault: 'stable' | 'beta';
        windowsPackage: boolean;
        localDataRemoval: boolean;
        packageSwitch: boolean;
        packageDataTakenIn: boolean;
        packageDataLeftAt: string | null;
        placeMarkers: ExecutionPlaceMarkers;
      };
      invoke(message: Record<string, unknown>): Promise<unknown>;
      onBroadcast(handler: (envelope: { type: string; payload: unknown }) => void): () => void;
      storage: {
        get(req: { key: string }): Promise<{ value: unknown; seq: number }>;
        set(req: { key: string; value: unknown }): Promise<{ seq: number }>;
        getMany(req: { keys: string[] }): Promise<{
          entries: Array<{ key: string; value: unknown; seq: number }>;
        }>;
        setMany(req: { writes: Array<{ key: string; value: unknown }> }): Promise<{
          seqs: Array<{ key: string; seq: number }>;
        }>;
        remove(req: { keys: string[] }): Promise<{
          seqs: Array<{ key: string; seq: number }>;
        }>;
        subscribe(req: { key: string; lastSeenSeq?: number }): Promise<{
          value: unknown;
          seq: number;
          stale: boolean;
        }>;
        unsubscribe(req: { key: string }): Promise<void>;
        onChange(handler: (envelope: { key: string; value: unknown; seq: number }) => void): () => void;
      };
      lifeline: {
        open(req: { portId: string; name: string }): Promise<{ ok: boolean; error?: string }>;
        message(req: { portId: string; message: unknown }): void;
        close(req: { portId: string }): void;
        onHostMessage(handler: (envelope: { portId: string; message: unknown }) => void): () => void;
        onHostDisconnect(handler: (envelope: { portId: string; errorMessage?: string }) => void): () => void;
      };
      openExternal(url: string): Promise<{ ok: boolean; error?: string }>;
      openInBrowser(url: string, browser: 'chrome' | 'edge' | 'firefox'): Promise<{ ok: boolean; error?: string }>;
      logs: {
        read(): Promise<Array<{ name: string; text: string; note?: string }>>;
        roots(): Promise<Array<{ path: string; placeholder: string; collapse?: boolean }>>;
      };
      downloads: {
        reveal(path: string): Promise<void>;
      };
      appMenu: {
        popup(anchor: { x: number; y: number }): Promise<void>;
      };
      menuShortcuts: {
        apply(shortcuts: {
          newItem: string;
          newTab: string;
          import: string;
          closeTab: string;
          settings: string;
        }): Promise<void>;
      };
      packageAliases: {
        read(): Promise<{ app: { on: boolean; name: string }; helper: { on: boolean; name: string } }>;
        openSettings(): Promise<void>;
      };
      windowChrome: {
        apply(palette: { background: string; symbolColor: string }): Promise<void>;
      };
      protocol: {
        onUrl(handler: (url: string) => void): () => void;
      };
      terminal: {
        spawn(req: {
          cols: number;
          rows: number;
          profile?: { shell: string; args: string[]; cwd?: string };
        }): Promise<{ ok: true; id: string } | { ok: false; error: string }>;
        write(req: { id: string; data: string }): void;
        resize(req: { id: string; cols: number; rows: number }): void;
        hasChildren(req: { id: string }): Promise<boolean>;
        kill(req: { id: string }): void;
        onData(handler: (envelope: { id: string; data: string }) => void): () => void;
        onExit(handler: (envelope: { id: string; exitCode: number }) => void): () => void;
      };
    };
  }
}
