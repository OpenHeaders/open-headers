/**
 * Build-time stamp of what this build is: `binary`, one executable that
 * holds the whole command line (the compiled binary, the Node
 * single-file build), or `script`, a file a Node is handed (the npm
 * build). `script` when running unbundled (tests, tsx).
 */

export type CliBuildKind = 'binary' | 'script';

declare const __CLI_BUILD__: CliBuildKind | undefined;

export const CLI_BUILD_KIND: CliBuildKind = typeof __CLI_BUILD__ === 'string' ? __CLI_BUILD__ : 'script';
