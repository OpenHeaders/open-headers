/**
 * The globals a script can reach — declared for Monaco's TypeScript
 * service beside the `oh.*` ambient, with the ECMAScript lib alone
 * underneath (no browser lib: the Scripts tab would otherwise offer
 * `window`'s hundreds of handlers that no runtime of ours provides, and
 * a `console.table` the capturing console does not have).
 *
 * Two forms, of the same pieces but two.
 *
 * {@link SANDBOX_GLOBALS_DTS} is the intersection of the runtimes a
 * script may meet when its host's own room is not the engine's (the
 * desktop's sandboxed page and Developer worker, the served tab's
 * sandbox iframe): the script console the runner injects, the timers,
 * the base64 pair, the text codecs, the URL pair, Web Crypto,
 * `structuredClone`, `queueMicrotask` and `performance.now`. Nothing a
 * single host adds (`fetch`, `Buffer`, `process`, `require`) —
 * `oh.sendRequest` is the sanctioned egress.
 *
 * {@link ROOM_GLOBALS_DTS} is what the engine's room has, for a host
 * whose scripts run there: the same names, with `crypto.subtle` as the
 * room gives it (digests, and HMAC keys of raw bytes that sign and
 * verify — every other method and algorithm answers a script that it is
 * not available) and `TextDecoder` reading UTF-8 alone. A room has no
 * `Intl` either; that name is the language library's and no list of
 * ours, so the editor says it by a check of its own
 * (`./room-absent-name`).
 *
 * The catalog test typechecks every shipped snippet against both, so
 * the promise and the snippets never drift, and holds the room's form
 * to a real room.
 */

const BEFORE_THE_DECODER = `
/** The console a script writes to — captured into the run's log,
 *  one entry per call, shown in the Console view. */
interface OhConsole {
  log(...args: unknown[]): void;
  info(...args: unknown[]): void;
  warn(...args: unknown[]): void;
  error(...args: unknown[]): void;
  debug(...args: unknown[]): void;
}
declare const console: OhConsole;

declare function setTimeout(handler: () => void, timeout?: number): number;
declare function clearTimeout(id: number | undefined): void;
declare function setInterval(handler: () => void, timeout?: number): number;
declare function clearInterval(id: number | undefined): void;
declare function queueMicrotask(callback: () => void): void;
declare function structuredClone<T>(value: T): T;

/** Base64 text → the bytes as a binary string. */
declare function atob(data: string): string;
/** A binary string → base64 text. */
declare function btoa(data: string): string;

type BufferSource = ArrayBufferView | ArrayBuffer;

declare class TextEncoder {
  readonly encoding: 'utf-8';
  encode(input?: string): Uint8Array;
}

`;

const DECODER_EVERY_RUNTIME = `declare class TextDecoder {
  constructor(label?: string, options?: { fatal?: boolean; ignoreBOM?: boolean });
  readonly encoding: string;
  decode(input?: BufferSource): string;
}
`;

const DECODER_IN_A_ROOM = `/** Reads UTF-8, the one encoding a script has. */
declare class TextDecoder {
  constructor(label?: 'utf-8', options?: { fatal?: boolean; ignoreBOM?: boolean });
  readonly encoding: 'utf-8';
  decode(input?: BufferSource): string;
}
`;

const ADDRESSES = `
declare class URLSearchParams {
  constructor(init?: string | Record<string, string> | Array<[string, string]> | URLSearchParams);
  readonly size: number;
  append(name: string, value: string): void;
  delete(name: string, value?: string): void;
  get(name: string): string | null;
  getAll(name: string): string[];
  has(name: string, value?: string): boolean;
  set(name: string, value: string): void;
  sort(): void;
  forEach(callback: (value: string, key: string, parent: URLSearchParams) => void): void;
  keys(): IterableIterator<string>;
  values(): IterableIterator<string>;
  entries(): IterableIterator<[string, string]>;
  toString(): string;
  [Symbol.iterator](): IterableIterator<[string, string]>;
}

declare class URL {
  constructor(url: string, base?: string | URL);
  static canParse(url: string, base?: string | URL): boolean;
  static parse(url: string, base?: string | URL): URL | null;
  hash: string;
  host: string;
  hostname: string;
  href: string;
  readonly origin: string;
  password: string;
  pathname: string;
  port: string;
  protocol: string;
  search: string;
  readonly searchParams: URLSearchParams;
  username: string;
  toString(): string;
  toJSON(): string;
}

`;

const SUBTLE_EVERY_RUNTIME = `type OhCryptoAlgorithm = string | { name: string; [parameter: string]: unknown };

interface CryptoKey {
  readonly algorithm: { name: string };
  readonly extractable: boolean;
  readonly type: 'public' | 'private' | 'secret';
  readonly usages: string[];
}

interface CryptoKeyPair {
  publicKey: CryptoKey;
  privateKey: CryptoKey;
}

/** Web Crypto — the same API in every runtime. */
interface SubtleCrypto {
  digest(algorithm: OhCryptoAlgorithm, data: BufferSource): Promise<ArrayBuffer>;
  encrypt(algorithm: OhCryptoAlgorithm, key: CryptoKey, data: BufferSource): Promise<ArrayBuffer>;
  decrypt(algorithm: OhCryptoAlgorithm, key: CryptoKey, data: BufferSource): Promise<ArrayBuffer>;
  sign(algorithm: OhCryptoAlgorithm, key: CryptoKey, data: BufferSource): Promise<ArrayBuffer>;
  verify(algorithm: OhCryptoAlgorithm, key: CryptoKey, signature: BufferSource, data: BufferSource): Promise<boolean>;
  generateKey(algorithm: OhCryptoAlgorithm, extractable: boolean, keyUsages: string[]): Promise<CryptoKey | CryptoKeyPair>;
  importKey(
    format: 'raw' | 'pkcs8' | 'spki' | 'jwk',
    keyData: BufferSource | Record<string, unknown>,
    algorithm: OhCryptoAlgorithm,
    extractable: boolean,
    keyUsages: string[],
  ): Promise<CryptoKey>;
  exportKey(format: 'raw' | 'pkcs8' | 'spki' | 'jwk', key: CryptoKey): Promise<ArrayBuffer | Record<string, unknown>>;
  deriveBits(algorithm: OhCryptoAlgorithm, baseKey: CryptoKey, length: number): Promise<ArrayBuffer>;
  deriveKey(
    algorithm: OhCryptoAlgorithm,
    baseKey: CryptoKey,
    derivedKeyType: OhCryptoAlgorithm,
    extractable: boolean,
    keyUsages: string[],
  ): Promise<CryptoKey>;
}
`;

const SUBTLE_IN_A_ROOM = `type OhDigestName = 'SHA-1' | 'SHA-256' | 'SHA-384' | 'SHA-512';
type OhDigestAlgorithm = OhDigestName | { name: OhDigestName };
type OhHmacAlgorithm = 'HMAC' | { name: 'HMAC' };
type OhHmacUsage = 'sign' | 'verify';

/** What an HMAC key is made as: its hash, and its length in bits where it is not one block of the hash. */
interface OhHmacKeyAlgorithm {
  name: 'HMAC';
  hash: OhDigestAlgorithm;
  length?: number;
}

interface CryptoKey {
  readonly algorithm: { name: 'HMAC'; hash: { name: OhDigestName }; length: number };
  readonly extractable: boolean;
  readonly type: 'secret';
  readonly usages: OhHmacUsage[];
}

/** Hashing and HMAC signing — all of Web Crypto a script has. */
interface SubtleCrypto {
  digest(algorithm: OhDigestAlgorithm, data: BufferSource): Promise<ArrayBuffer>;
  sign(algorithm: OhHmacAlgorithm, key: CryptoKey, data: BufferSource): Promise<ArrayBuffer>;
  verify(algorithm: OhHmacAlgorithm, key: CryptoKey, signature: BufferSource, data: BufferSource): Promise<boolean>;
  generateKey(algorithm: OhHmacKeyAlgorithm, extractable: boolean, keyUsages: OhHmacUsage[]): Promise<CryptoKey>;
  importKey(
    format: 'raw',
    keyData: BufferSource,
    algorithm: OhHmacKeyAlgorithm,
    extractable: boolean,
    keyUsages: OhHmacUsage[],
  ): Promise<CryptoKey>;
  exportKey(format: 'raw', key: CryptoKey): Promise<ArrayBuffer>;
}
`;

const AFTER_SUBTLE = `
interface Crypto {
  readonly subtle: SubtleCrypto;
  getRandomValues<T extends ArrayBufferView>(array: T): T;
  randomUUID(): string;
}
declare const crypto: Crypto;

declare const performance: {
  /** Milliseconds since the runtime started, sub-millisecond precision. */
  now(): number;
  readonly timeOrigin: number;
};
`;

/** The surface every runtime shares, for a host whose own room is not the engine's. */
export const SANDBOX_GLOBALS_DTS = `${BEFORE_THE_DECODER}${DECODER_EVERY_RUNTIME}${ADDRESSES}${SUBTLE_EVERY_RUNTIME}${AFTER_SUBTLE}`;

/** The surface of the engine's room, for a host whose scripts run there. */
export const ROOM_GLOBALS_DTS = `${BEFORE_THE_DECODER}${DECODER_IN_A_ROOM}${ADDRESSES}${SUBTLE_IN_A_ROOM}${AFTER_SUBTLE}`;

/** The globals a host's editor declares: the room's where its scripts run in the engine's room, else every runtime's. */
export function scriptGlobalsDts(inEngineRoom: boolean): string {
  return inEngineRoom ? ROOM_GLOBALS_DTS : SANDBOX_GLOBALS_DTS;
}
