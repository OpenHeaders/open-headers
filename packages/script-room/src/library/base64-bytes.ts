/**
 * Bytes as base64, and back — how bytes cross the room's wall, where
 * only a text may. Both sides of the wall use this one module: the
 * room's own functions outside the engine, and the library inside it.
 * It rests on `btoa` and `atob` alone, which the engine and every host
 * have.
 */

/** How many bytes are made into a text at once: few enough for the engine's own stack. */
const BYTES_AT_ONCE = 1024;

export function bytesToBase64(bytes: Uint8Array): string {
  const parts: string[] = [];
  for (let at = 0; at < bytes.length; at += BYTES_AT_ONCE) {
    parts.push(String.fromCharCode(...bytes.subarray(at, at + BYTES_AT_ONCE)));
  }
  return btoa(parts.join(''));
}

/** The bytes `text` holds. Throws, as `atob` does, on a text that is no base64. */
export function base64ToBytes(text: string): Uint8Array<ArrayBuffer> {
  const binary = atob(text);
  const bytes = new Uint8Array(binary.length);
  for (let at = 0; at < binary.length; at += 1) bytes[at] = binary.charCodeAt(at);
  return bytes;
}
